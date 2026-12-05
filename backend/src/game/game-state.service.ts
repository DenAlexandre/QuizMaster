import { Injectable, Logger } from '@nestjs/common';
import { Server } from 'socket.io';
import { PrismaService } from '../prisma/prisma.service';
import { computePoints, isSelectionCorrect } from './scoring';

type PowerType = 'STEAL_HALF' | 'DOUBLE_POINTS' | 'HIDE_TWO' | 'REDUCE_TIME';

const REDUCED_TIME_SEC = 5;

interface RuntimePlayer {
  id: string;
  nickname: string;
  avatar: string;
  score: number;
  connected: boolean;
  socketId?: string;
  inventory: PowerType[]; // pouvoirs encore disponibles
}

interface LoadedAnswer {
  id: string;
  text: string;
  isCorrect: boolean;
  position: number;
}

interface LoadedQuestion {
  id: string;
  text: string;
  type: 'SINGLE' | 'MULTIPLE';
  mediaUrl: string | null;
  timeLimitSec: number;
  points: number;
  categoryName: string;
  categoryColor: string;
  answers: LoadedAnswer[];
}

interface PendingPower {
  ownerId: string;
  type: PowerType;
  targetId?: string;
  questionIndex: number;
}

interface SubmittedAnswer {
  answerIds: string[];
  responseMs: number;
  correct: boolean;
  rawPoints: number;
}

interface Runtime {
  pin: string;
  gameId: string;
  status: string;
  categoryKeys: string[];
  questionCount: number;
  questionOrder: string[];
  currentIndex: number;
  players: Map<string, RuntimePlayer>;
  current?: LoadedQuestion;
  questionStartedAt?: number;
  effectiveLimitMs: Map<string, number>; // par joueur pour la question courante
  hiddenAnswers: Map<string, string[]>; // réponses masquées par joueur
  submitted: Map<string, SubmittedAnswer>; // réponses de la question courante
  pendingPowers: PendingPower[];
  locked: boolean;
  timer?: NodeJS.Timeout;
  revealTimer?: NodeJS.Timeout; // auto-révélation après la fin du temps
  lastReveal?: {
    index: number;
    correctAnswerIds: string[];
    distribution: Record<string, number>;
    leaderboard: ReturnType<GameStateService['publicPlayers']>;
  };
}

@Injectable()
export class GameStateService {
  private readonly logger = new Logger(GameStateService.name);
  private server!: Server;
  private runtimes = new Map<string, Runtime>();

  constructor(private prisma: PrismaService) {}

  setServer(server: Server) {
    this.server = server;
  }

  // ───────────────────────── Helpers ─────────────────────────

  private get(pin: string): Runtime {
    const rt = this.runtimes.get(pin);
    if (!rt) throw new Error(`Partie ${pin} introuvable`);
    return rt;
  }

  private room(pin: string) {
    return `game:${pin}`;
  }
  private masterRoom(pin: string) {
    return `game:${pin}:master`;
  }
  // Room personnelle d'un joueur : stable malgré les reconnexions de socket.
  private playerRoom(pin: string, playerId: string) {
    return `game:${pin}:p:${playerId}`;
  }

  // Vue personnalisée de la question courante pour un joueur (pouvoirs appliqués),
  // ou null s'il n'y a pas de question en cours.
  private buildQuestionView(rt: Runtime, playerId: string) {
    const q = rt.current;
    if (!q) return null;
    const publicAnswers = q.answers.map((a) => ({
      id: a.id,
      text: a.text,
      position: a.position,
    }));
    const hidden = rt.hiddenAnswers.get(playerId);
    const effSec =
      (rt.effectiveLimitMs.get(playerId) ?? q.timeLimitSec * 1000) / 1000;
    return {
      index: rt.currentIndex,
      total: rt.questionOrder.length,
      categoryName: q.categoryName,
      categoryColor: q.categoryColor,
      text: q.text,
      type: q.type,
      mediaUrl: q.mediaUrl ?? undefined,
      answers: hidden
        ? publicAnswers.filter((a) => !hidden.includes(a.id))
        : publicAnswers,
      hiddenAnswerIds: hidden,
      effectiveTimeSec: effSec,
    };
  }

  private publicPlayers(rt: Runtime) {
    return [...rt.players.values()]
      .map((p) => ({
        id: p.id,
        nickname: p.nickname,
        avatar: p.avatar,
        score: p.score,
        connected: p.connected,
      }))
      .sort((a, b) => b.score - a.score);
  }

  private emitPlayers(rt: Runtime) {
    this.server
      .to(this.room(rt.pin))
      .emit('game:players', { players: this.publicPlayers(rt) });
  }

  private emitState(rt: Runtime) {
    this.server.to(this.room(rt.pin)).emit('game:state', {
      status: rt.status,
      pin: rt.pin,
      players: this.publicPlayers(rt),
      categoryKeys: rt.categoryKeys,
    });
  }

  // Vue complète de la question (master/board) : toutes les réponses, sans masquage.
  private buildFullQuestionView(rt: Runtime) {
    const q = rt.current;
    if (!q) return null;
    return {
      index: rt.currentIndex,
      total: rt.questionOrder.length,
      categoryName: q.categoryName,
      categoryColor: q.categoryColor,
      text: q.text,
      type: q.type,
      mediaUrl: q.mediaUrl ?? undefined,
      answers: q.answers.map((a) => ({ id: a.id, text: a.text, position: a.position })),
      timeLimitSec: q.timeLimitSec,
    };
  }

  private scoreRows(rt: Runtime) {
    return this.publicPlayers(rt).map((player, i) => ({
      player,
      rank: i + 1,
      lastGain: 0,
    }));
  }

  private introPayload() {
    return {
      title: 'QuizMaster 🎯',
      rules: [
        'Réponds le plus vite possible : plus tu es rapide, plus tu marques.',
        'Certaines questions ont plusieurs bonnes réponses !',
        'Avant chaque question, choisis un pouvoir pour prendre l’avantage.',
        '10 secondes par question. Prêt ?',
      ],
    };
  }

  /**
   * (Re)synchronise un socket master/board : rejoint les rooms et renvoie
   * l'état courant + l'écran correspondant à la phase en cours.
   */
  private syncControl(pin: string, socketId: string) {
    const rt = this.get(pin);
    this.server.in(socketId).socketsJoin([this.room(pin), this.masterRoom(pin)]);
    this.server.in(socketId).emit('game:state', {
      status: rt.status,
      pin: rt.pin,
      players: this.publicPlayers(rt),
      categoryKeys: rt.categoryKeys,
    });

    if (rt.status === 'INTRO') {
      this.server.in(socketId).emit('game:intro', this.introPayload());
    } else if (rt.status === 'QUESTION' && rt.current && rt.questionStartedAt) {
      const view = this.buildFullQuestionView(rt);
      if (view) this.server.in(socketId).emit('game:question', view);
      const remaining = Math.max(
        0,
        Math.ceil((rt.questionStartedAt + rt.current.timeLimitSec * 1000 - Date.now()) / 1000),
      );
      this.server.in(socketId).emit('game:tick', { index: rt.currentIndex, remainingSec: remaining });
    } else if (rt.status === 'REVEAL' && rt.lastReveal) {
      this.server.in(socketId).emit('game:reveal', rt.lastReveal);
    } else if (rt.status === 'SCOREBOARD') {
      this.server.in(socketId).emit('game:scoreboard', { rows: this.scoreRows(rt) });
    } else if (rt.status === 'PODIUM') {
      this.server.in(socketId).emit('game:podium', { rows: this.scoreRows(rt) });
    }
  }

  private genPin(): string {
    let pin: string;
    do {
      pin = Math.floor(100000 + Math.random() * 900000).toString();
    } while (this.runtimes.has(pin));
    return pin;
  }

  // ───────────────────────── Cycle de vie ─────────────────────────

  async createGame(opts: { questionCount?: number; categoryKeys?: string[] }) {
    const pin = this.genPin();
    const questionCount = opts.questionCount ?? 10;
    const categoryKeys = opts.categoryKeys ?? [];

    const game = await this.prisma.game.create({
      data: { pin, questionCount, categoryKeys, status: 'LOBBY' },
    });

    const rt: Runtime = {
      pin,
      gameId: game.id,
      status: 'LOBBY',
      categoryKeys,
      questionCount,
      questionOrder: [],
      currentIndex: -1,
      players: new Map(),
      effectiveLimitMs: new Map(),
      hiddenAnswers: new Map(),
      submitted: new Map(),
      pendingPowers: [],
      locked: false,
    };
    this.runtimes.set(pin, rt);
    this.logger.log(`Partie créée pin=${pin} id=${game.id}`);
    return { pin, gameId: game.id };
  }

  setMasterSocket(pin: string, socketId: string) {
    this.syncControl(pin, socketId);
  }

  // Reconnexion du master : re-synchronise sans recréer de partie.
  rejoinMaster(pin: string, socketId: string): { ok: boolean; error?: string } {
    if (!this.runtimes.has(pin)) return { ok: false, error: 'Partie introuvable' };
    this.syncControl(pin, socketId);
    return { ok: true };
  }

  // (Re)connexion du board : idempotent, resynchronise l'écran courant.
  joinBoard(pin: string, socketId: string) {
    if (!this.runtimes.has(pin)) return;
    this.syncControl(pin, socketId);
  }

  async setCategories(pin: string, categoryKeys: string[]) {
    const rt = this.get(pin);
    rt.categoryKeys = categoryKeys;
    await this.prisma.game.update({
      where: { id: rt.gameId },
      data: { categoryKeys },
    });
    this.emitState(rt);
  }

  async joinPlayer(
    pin: string,
    nickname: string,
    avatar: string | undefined,
    socketId: string,
  ): Promise<{ playerId: string } | { error: string }> {
    const rt = this.runtimes.get(pin);
    if (!rt) return { error: 'Partie introuvable' };
    if (rt.status !== 'LOBBY')
      return { error: 'La partie a déjà commencé' };
    const name = nickname.trim();
    if (!name) return { error: 'Pseudo vide' };
    const exists = [...rt.players.values()].some(
      (p) => p.nickname.toLowerCase() === name.toLowerCase(),
    );
    if (exists) return { error: 'Pseudo déjà pris' };

    const player = await this.prisma.player.create({
      data: {
        gameId: rt.gameId,
        nickname: name,
        avatar: avatar || '🙂',
        socketId,
      },
    });

    rt.players.set(player.id, {
      id: player.id,
      nickname: name,
      avatar: player.avatar,
      score: 0,
      connected: true,
      socketId,
      // inventaire par défaut : 1 de chaque pouvoir
      inventory: ['STEAL_HALF', 'DOUBLE_POINTS', 'HIDE_TWO', 'REDUCE_TIME'],
    });

    this.server
      .in(socketId)
      .socketsJoin([this.room(pin), this.playerRoom(pin, player.id)]);
    this.emitPlayers(rt);
    this.logger.log(`Joueur "${name}" rejoint pin=${pin}`);
    return { playerId: player.id };
  }

  /**
   * Reconnexion : réassocie un joueur existant à son nouveau socket,
   * le remet dans les rooms et lui renvoie l'état courant (+ la question si en cours).
   */
  rejoinPlayer(
    pin: string,
    playerId: string,
    socketId: string,
  ): { ok: boolean; error?: string } {
    const rt = this.runtimes.get(pin);
    if (!rt) return { ok: false, error: 'Partie introuvable' };
    const p = rt.players.get(playerId);
    if (!p) return { ok: false, error: 'Joueur introuvable (partie terminée ?)' };

    p.socketId = socketId;
    p.connected = true;
    this.server
      .in(socketId)
      .socketsJoin([this.room(pin), this.playerRoom(pin, playerId)]);

    // État courant pour ce socket précis
    this.server.in(socketId).emit('game:state', {
      status: rt.status,
      pin: rt.pin,
      players: this.publicPlayers(rt),
      categoryKeys: rt.categoryKeys,
    });

    // Si une question est en cours, on la renvoie (+ le temps restant)
    if (rt.status === 'QUESTION' && rt.current && rt.questionStartedAt) {
      const view = this.buildQuestionView(rt, playerId);
      if (view) this.server.in(socketId).emit('game:question', view);
      const limitMs =
        rt.effectiveLimitMs.get(playerId) ?? rt.current.timeLimitSec * 1000;
      const remaining = Math.max(
        0,
        Math.ceil((rt.questionStartedAt + limitMs - Date.now()) / 1000),
      );
      this.server
        .in(socketId)
        .emit('game:tick', { index: rt.currentIndex, remainingSec: remaining });
    }

    this.emitPlayers(rt);
    this.logger.log(`Joueur "${p.nickname}" reconnecté pin=${pin}`);
    return { ok: true };
  }

  grantPower(pin: string, ownerId: string, type: PowerType) {
    const rt = this.get(pin);
    const p = rt.players.get(ownerId);
    if (!p) return;
    p.inventory.push(type);
  }

  kickPlayer(pin: string, playerId: string) {
    const rt = this.get(pin);
    const p = rt.players.get(playerId);
    if (p?.socketId) {
      this.server.in(p.socketId).socketsLeave(this.room(pin));
    }
    rt.players.delete(playerId);
    this.emitPlayers(rt);
  }

  markDisconnected(socketId: string) {
    for (const rt of this.runtimes.values()) {
      for (const p of rt.players.values()) {
        if (p.socketId === socketId) {
          p.connected = false;
          this.emitPlayers(rt);
          return;
        }
      }
    }
  }

  // ───────────────────────── Déroulé du jeu ─────────────────────────

  async start(pin: string) {
    const rt = this.get(pin);
    // Construit l'ordre des questions selon les catégories retenues
    const questions = await this.prisma.question.findMany({
      where:
        rt.categoryKeys.length > 0
          ? { category: { key: { in: rt.categoryKeys } } }
          : undefined,
      select: { id: true },
    });
    const shuffled = questions
      .map((q) => q.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, rt.questionCount);

    rt.questionOrder = shuffled;
    rt.currentIndex = -1;
    rt.status = 'INTRO';
    await this.prisma.game.update({
      where: { id: rt.gameId },
      data: {
        questionOrder: shuffled,
        status: 'INTRO',
        startedAt: new Date(),
      },
    });
    this.emitState(rt);
    this.showIntro(pin);
  }

  showIntro(pin: string) {
    const rt = this.get(pin);
    rt.status = 'INTRO';
    this.server.to(this.room(pin)).emit('game:intro', {
      title: 'QuizMaster 🎯',
      rules: [
        'Réponds le plus vite possible : plus tu es rapide, plus tu marques.',
        'Certaines questions ont plusieurs bonnes réponses !',
        'Avant chaque question, choisis un pouvoir pour prendre l’avantage.',
        '10 secondes par question. Prêt ?',
      ],
    });
    this.emitState(rt);
  }

  choosePower(
    pin: string,
    playerId: string,
    type: PowerType,
    targetId?: string,
  ): { ok: boolean; message?: string } {
    const rt = this.get(pin);
    const p = rt.players.get(playerId);
    if (!p) return { ok: false, message: 'Joueur inconnu' };
    const idx = p.inventory.indexOf(type);
    if (idx === -1)
      return { ok: false, message: 'Pouvoir non disponible' };

    const needsTarget = type === 'STEAL_HALF' || type === 'HIDE_TWO' || type === 'REDUCE_TIME';
    if (needsTarget && !targetId)
      return { ok: false, message: 'Ce pouvoir nécessite une cible' };

    const upcoming = rt.currentIndex + 1;
    // un seul pouvoir par joueur et par question
    rt.pendingPowers = rt.pendingPowers.filter(
      (pp) => !(pp.ownerId === playerId && pp.questionIndex === upcoming),
    );
    rt.pendingPowers.push({
      ownerId: playerId,
      type,
      targetId,
      questionIndex: upcoming,
    });
    p.inventory.splice(idx, 1); // consomme le pouvoir
    return { ok: true };
  }

  private async loadQuestion(id: string): Promise<LoadedQuestion | null> {
    const q = await this.prisma.question.findUnique({
      where: { id },
      include: { answers: { orderBy: { position: 'asc' } }, category: true },
    });
    if (!q) return null;
    return {
      id: q.id,
      text: q.text,
      type: q.type,
      mediaUrl: q.mediaUrl,
      timeLimitSec: q.timeLimitSec,
      points: q.points,
      categoryName: q.category.name,
      categoryColor: q.category.color,
      answers: q.answers.map((a) => ({
        id: a.id,
        text: a.text,
        isCorrect: a.isCorrect,
        position: a.position,
      })),
    };
  }

  async nextQuestion(pin: string) {
    const rt = this.get(pin);
    if (rt.timer) clearInterval(rt.timer);
    if (rt.revealTimer) clearTimeout(rt.revealTimer);

    const nextIndex = rt.currentIndex + 1;
    if (nextIndex >= rt.questionOrder.length) {
      return this.showPodium(pin);
    }
    const question = await this.loadQuestion(rt.questionOrder[nextIndex]);
    if (!question) {
      rt.currentIndex = nextIndex;
      return this.nextQuestion(pin); // saute une question manquante
    }

    rt.currentIndex = nextIndex;
    rt.current = question;
    rt.status = 'QUESTION';
    rt.submitted.clear();
    rt.effectiveLimitMs.clear();
    rt.hiddenAnswers.clear();
    rt.locked = false;

    // Applique les pouvoirs "avant question" : REDUCE_TIME, HIDE_TWO
    const powers = rt.pendingPowers.filter(
      (pp) => pp.questionIndex === nextIndex,
    );
    const wrongIds = question.answers
      .filter((a) => !a.isCorrect)
      .map((a) => a.id);

    for (const p of rt.players.values()) {
      rt.effectiveLimitMs.set(p.id, question.timeLimitSec * 1000);
    }
    for (const pw of powers) {
      if (pw.type === 'REDUCE_TIME' && pw.targetId) {
        rt.effectiveLimitMs.set(pw.targetId, REDUCED_TIME_SEC * 1000);
      }
      if (pw.type === 'HIDE_TWO' && pw.targetId) {
        const toHide = [...wrongIds].sort(() => Math.random() - 0.5).slice(0, 2);
        rt.hiddenAnswers.set(pw.targetId, toHide);
        const owner = rt.players.get(pw.ownerId);
        this.server.to(this.playerRoom(pin, pw.targetId)).emit('player:powerHit', {
          type: 'HIDE_TWO',
          byNickname: owner?.nickname ?? '?',
        });
      }
      if (pw.type === 'REDUCE_TIME' && pw.targetId) {
        const owner = rt.players.get(pw.ownerId);
        this.server.to(this.playerRoom(pin, pw.targetId)).emit('player:powerHit', {
          type: 'REDUCE_TIME',
          byNickname: owner?.nickname ?? '?',
        });
      }
    }

    // Master / board : vue complète
    this.server.to(this.masterRoom(pin)).emit('game:question', {
      index: nextIndex,
      total: rt.questionOrder.length,
      categoryName: question.categoryName,
      categoryColor: question.categoryColor,
      text: question.text,
      type: question.type,
      mediaUrl: question.mediaUrl ?? undefined,
      answers: question.answers.map((a) => ({ id: a.id, text: a.text, position: a.position })),
      timeLimitSec: question.timeLimitSec,
    });

    // Chaque joueur : vue personnalisée (pouvoirs appliqués), via sa room perso
    for (const p of rt.players.values()) {
      const view = this.buildQuestionView(rt, p.id);
      if (view) this.server.to(this.playerRoom(pin, p.id)).emit('game:question', view);
    }

    rt.questionStartedAt = Date.now();
    this.emitState(rt);

    // Timer serveur autoritatif (basé sur le temps plein)
    let remaining = question.timeLimitSec;
    this.server
      .to(this.room(pin))
      .emit('game:tick', { index: nextIndex, remainingSec: remaining });
    rt.timer = setInterval(() => {
      remaining -= 1;
      this.server
        .to(this.room(pin))
        .emit('game:tick', { index: nextIndex, remainingSec: Math.max(0, remaining) });
      if (remaining <= 0) {
        this.scheduleReveal(pin); // fin du temps → révélation automatique
      }
    }, 1000);
  }

  /**
   * Verrouille les réponses puis révèle automatiquement après un court délai.
   * Appelé quand le temps est écoulé OU que tous les joueurs ont répondu.
   */
  private scheduleReveal(pin: string) {
    const rt = this.runtimes.get(pin);
    if (!rt || rt.locked) return; // déjà verrouillé → on ne planifie qu'une fois
    if (rt.timer) clearInterval(rt.timer);
    rt.locked = true;
    this.server
      .to(this.room(pin))
      .emit('game:lockAnswers', { index: rt.currentIndex });
    if (rt.revealTimer) clearTimeout(rt.revealTimer);
    rt.revealTimer = setTimeout(() => {
      this.reveal(pin).catch((e) => this.logger.error(e));
    }, 1200);
  }

  submitAnswer(pin: string, playerId: string, answerIds: string[]) {
    const rt = this.get(pin);
    if (rt.status !== 'QUESTION' || !rt.current || !rt.questionStartedAt)
      return { received: false, index: rt.currentIndex };
    const p = rt.players.get(playerId);
    if (!p) return { received: false, index: rt.currentIndex };
    if (rt.submitted.has(playerId))
      return { received: false, index: rt.currentIndex }; // déjà répondu

    const responseMs = Date.now() - rt.questionStartedAt;
    const limitMs =
      rt.effectiveLimitMs.get(playerId) ?? rt.current.timeLimitSec * 1000;

    // Hors-délai (ex. REDUCE_TIME) → réponse rejetée
    const late = responseMs > limitMs;
    const correct = !late && isSelectionCorrect(rt.current.answers, answerIds);
    const rawPoints = late
      ? 0
      : computePoints(rt.current.points, responseMs, limitMs, correct);

    rt.submitted.set(playerId, {
      answerIds,
      responseMs,
      correct,
      rawPoints,
    });

    // Tous les joueurs ont répondu → verrouille et révèle automatiquement
    if (rt.submitted.size >= rt.players.size && rt.players.size > 0) {
      this.scheduleReveal(pin);
    }
    return { received: true, index: rt.currentIndex };
  }

  async reveal(pin: string) {
    const rt = this.get(pin);
    if (!rt.current) return;
    if (rt.status === 'REVEAL') return; // évite une double révélation (scores doublés)
    if (rt.timer) clearInterval(rt.timer);
    if (rt.revealTimer) clearTimeout(rt.revealTimer);
    rt.status = 'REVEAL';
    const index = rt.currentIndex;
    const powers = rt.pendingPowers.filter((pp) => pp.questionIndex === index);

    // 1) Gains bruts + DOUBLE_POINTS
    const gains = new Map<string, number>();
    for (const [playerId, ans] of rt.submitted.entries()) {
      let pts = ans.rawPoints;
      const doubled = powers.some(
        (pw) => pw.type === 'DOUBLE_POINTS' && pw.ownerId === playerId,
      );
      if (doubled) pts *= 2;
      gains.set(playerId, pts);
    }

    // Applique les gains de la question
    for (const [playerId, pts] of gains.entries()) {
      const p = rt.players.get(playerId);
      if (p) p.score += pts;
    }

    // 2) STEAL_HALF : vole la moitié du score total de la cible
    for (const pw of powers) {
      if (pw.type !== 'STEAL_HALF' || !pw.targetId) continue;
      const owner = rt.players.get(pw.ownerId);
      const target = rt.players.get(pw.targetId);
      if (!owner || !target) continue;
      const stolen = Math.floor(target.score / 2);
      target.score -= stolen;
      owner.score += stolen;
      this.server.to(this.playerRoom(pin, target.id)).emit('player:powerHit', {
        type: 'STEAL_HALF',
        byNickname: owner.nickname,
      });
    }

    // 3) Persistance (historique)
    await Promise.all(
      [...rt.submitted.entries()].map(([playerId, ans]) =>
        this.prisma.playerAnswer.upsert({
          where: {
            gameId_playerId_questionIndex: {
              gameId: rt.gameId,
              playerId,
              questionIndex: index,
            },
          },
          create: {
            gameId: rt.gameId,
            playerId,
            questionId: rt.current!.id,
            questionIndex: index,
            answerIds: ans.answerIds,
            isCorrect: ans.correct,
            responseMs: ans.responseMs,
            pointsAwarded: gains.get(playerId) ?? 0,
          },
          update: {
            pointsAwarded: gains.get(playerId) ?? 0,
            isCorrect: ans.correct,
          },
        }),
      ),
    );
    await Promise.all(
      [...rt.players.values()].map((p) =>
        this.prisma.player.update({
          where: { id: p.id },
          data: { score: p.score },
        }),
      ),
    );

    // 4) Distribution des réponses
    const distribution: Record<string, number> = {};
    for (const a of rt.current.answers) distribution[a.id] = 0;
    for (const ans of rt.submitted.values()) {
      for (const id of ans.answerIds) {
        distribution[id] = (distribution[id] ?? 0) + 1;
      }
    }

    const correctAnswerIds = rt.current.answers
      .filter((a) => a.isCorrect)
      .map((a) => a.id);

    rt.lastReveal = {
      index,
      correctAnswerIds,
      distribution,
      leaderboard: this.publicPlayers(rt),
    };
    this.server.to(this.room(pin)).emit('game:reveal', rt.lastReveal);
    this.emitState(rt);
  }

  showScoreboard(pin: string) {
    const rt = this.get(pin);
    rt.status = 'SCOREBOARD';
    const players = this.publicPlayers(rt);
    const rows = players.map((player, i) => ({
      player,
      rank: i + 1,
      lastGain: 0,
    }));
    this.server.to(this.room(pin)).emit('game:scoreboard', { rows });
    this.emitState(rt);
  }

  async showPodium(pin: string) {
    const rt = this.get(pin);
    if (rt.timer) clearInterval(rt.timer);
    rt.status = 'PODIUM';
    await this.prisma.game.update({
      where: { id: rt.gameId },
      data: { status: 'FINISHED', finishedAt: new Date() },
    });
    const players = this.publicPlayers(rt);
    const rows = players.map((player, i) => ({
      player,
      rank: i + 1,
      lastGain: 0,
    }));
    this.server.to(this.room(pin)).emit('game:podium', { rows });
    this.emitState(rt);
  }
}
