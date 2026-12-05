/**
 * QuizMaster — contrats WebSocket partagés
 * Source de vérité des événements Socket.IO entre backend, Master, Joueur et Board.
 *
 * Convention de "rooms" côté serveur :
 *   - game:<pin>          → tous les participants (master + board + joueurs)
 *   - game:<pin>:master   → master + board uniquement (infos sensibles : bonnes réponses)
 */

export type PowerType =
  | 'STEAL_HALF'
  | 'DOUBLE_POINTS'
  | 'HIDE_TWO'
  | 'REDUCE_TIME';

export type GameStatus =
  | 'LOBBY'
  | 'INTRO'
  | 'QUESTION'
  | 'REVEAL'
  | 'SCOREBOARD'
  | 'PODIUM'
  | 'FINISHED';

export type Role = 'MASTER' | 'BOARD' | 'PLAYER';

// ── Vues publiques (sans divulguer les bonnes réponses aux joueurs) ──

export interface PublicAnswer {
  id: string;
  text: string;
  position: number;
}

export interface PublicPlayer {
  id: string;
  nickname: string;
  avatar: string;
  score: number;
  connected: boolean;
}

export interface QuestionView {
  index: number;
  total: number;
  categoryName: string;
  categoryColor: string;
  text: string;
  type: 'SINGLE' | 'MULTIPLE';
  mediaUrl?: string;
  answers: PublicAnswer[];
  timeLimitSec: number;
  // pour le joueur ciblé par HIDE_TWO : ids de réponses masquées
  hiddenAnswerIds?: string[];
  // pour le joueur ciblé par REDUCE_TIME : temps réduit
  effectiveTimeSec?: number;
}

export interface RevealView {
  index: number;
  correctAnswerIds: string[];
  // répartition des réponses des joueurs par answerId
  distribution: Record<string, number>;
  leaderboard: PublicPlayer[];
}

export interface ScoreRow {
  player: PublicPlayer;
  rank: number;
  lastGain: number;
}

// ─────────────────────────────────────────────
//  Événements CLIENT → SERVEUR
// ─────────────────────────────────────────────

export interface ClientToServer {
  // Master
  'master:create': (
    payload: { questionCount?: number; categoryKeys?: string[] },
    ack: (res: { pin: string; gameId: string }) => void,
  ) => void;
  'master:setCategories': (payload: { pin: string; categoryKeys: string[] }) => void;
  'master:start': (payload: { pin: string }) => void;
  'master:showIntro': (payload: { pin: string }) => void;
  'master:nextQuestion': (payload: { pin: string }) => void;
  'master:reveal': (payload: { pin: string }) => void;
  'master:showScoreboard': (payload: { pin: string }) => void;
  'master:showPodium': (payload: { pin: string }) => void;
  'master:grantPower': (payload: {
    pin: string;
    ownerId: string;
    type: PowerType;
  }) => void;
  'master:kickPlayer': (payload: { pin: string; playerId: string }) => void;

  // Board (écran TV)
  'board:join': (payload: { pin: string }) => void;

  // Joueur
  'player:join': (
    payload: { pin: string; nickname: string; avatar?: string },
    ack: (res: { playerId: string } | { error: string }) => void,
  ) => void;
  'player:choosePower': (payload: {
    pin: string;
    playerId: string;
    type: PowerType;
    targetId?: string;
  }) => void;
  'player:answer': (payload: {
    pin: string;
    playerId: string;
    answerIds: string[];
  }) => void;
}

// ─────────────────────────────────────────────
//  Événements SERVEUR → CLIENT
// ─────────────────────────────────────────────

export interface ServerToClient {
  'game:state': (payload: {
    status: GameStatus;
    pin: string;
    players: PublicPlayer[];
    categoryKeys: string[];
  }) => void;
  'game:players': (payload: { players: PublicPlayer[] }) => void;
  'game:intro': (payload: { title: string; rules: string[] }) => void;
  'game:question': (payload: QuestionView) => void;
  'game:tick': (payload: { index: number; remainingSec: number }) => void;
  'game:lockAnswers': (payload: { index: number }) => void;
  'game:reveal': (payload: RevealView) => void;
  'game:scoreboard': (payload: { rows: ScoreRow[] }) => void;
  'game:podium': (payload: { rows: ScoreRow[] }) => void;
  // confirmation côté joueur
  'player:answerAck': (payload: { index: number; received: boolean }) => void;
  'player:powerAck': (payload: { type: PowerType; ok: boolean; message?: string }) => void;
  // notification : un pouvoir a été appliqué contre ce joueur
  'player:powerHit': (payload: { type: PowerType; byNickname: string }) => void;
  'error': (payload: { message: string }) => void;
}
