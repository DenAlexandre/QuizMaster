import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useGame } from './src/useGame';
import { theme } from './src/theme';
import { POWERS, PowerType, PublicPlayer } from './src/types';

// Serveur de production (exposé via Cloudflare Tunnel).
// En dev local : http://localhost:3000 ; sur tél en LAN : http://<IP_PC>:3000.
const DEFAULT_URL = 'https://quizmaster.geekinfo.org';
const AVATARS = ['🙂', '😎', '🦊', '🐸', '🦄', '🐙', '🤖', '👽', '🐼', '🦁'];

export default function App() {
  const { state, connect, choosePower, submitAnswer, clearError } = useGame();

  if (!state.playerId) {
    return <JoinScreen onConnect={connect} error={state.error} clearError={clearError} />;
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {state.status === 'QUESTION' && !state.answered ? (
        <QuestionScreen state={state} onSubmit={submitAnswer} />
      ) : state.status === 'QUESTION' && state.answered ? (
        <AnsweredScreen state={state} />
      ) : state.status === 'REVEAL' ? (
        <RevealScreen state={state} />
      ) : state.status === 'PODIUM' ? (
        <PodiumScreen players={state.players} playerId={state.playerId} />
      ) : (
        // LOBBY / INTRO / SCOREBOARD → choix du pouvoir pour la prochaine question
        <PrepScreen state={state} onChoose={choosePower} />
      )}
    </View>
  );
}

// ───────────────────────── Join ─────────────────────────

function JoinScreen({
  onConnect,
  error,
  clearError,
}: {
  onConnect: (url: string, pin: string, nick: string, avatar: string) => void;
  error: string | null;
  clearError: () => void;
}) {
  const [url, setUrl] = useState(DEFAULT_URL);
  const [pin, setPin] = useState('');
  const [nick, setNick] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[0]);

  return (
    <ScrollView contentContainerStyle={styles.joinWrap}>
      <StatusBar style="light" />
      <Text style={styles.logo}>🎯</Text>
      <Text style={styles.h1}>QuizMaster</Text>
      <Text style={styles.muted}>Rejoins la partie</Text>

      <Text style={styles.label}>Serveur</Text>
      <TextInput style={styles.input} value={url} onChangeText={setUrl} autoCapitalize="none" />

      <Text style={styles.label}>Code PIN</Text>
      <TextInput
        style={[styles.input, styles.pinInput]}
        value={pin}
        onChangeText={(t) => setPin(t.replace(/[^0-9]/g, '').slice(0, 6))}
        keyboardType="number-pad"
        placeholder="123456"
        placeholderTextColor={theme.muted}
      />

      <Text style={styles.label}>Pseudo</Text>
      <TextInput
        style={styles.input}
        value={nick}
        onChangeText={setNick}
        placeholder="Ton pseudo"
        placeholderTextColor={theme.muted}
      />

      <Text style={styles.label}>Avatar</Text>
      <View style={styles.avatarRow}>
        {AVATARS.map((a) => (
          <Pressable
            key={a}
            onPress={() => setAvatar(a)}
            style={[styles.avatarBtn, avatar === a && styles.avatarBtnActive]}
          >
            <Text style={styles.avatarEmoji}>{a}</Text>
          </Pressable>
        ))}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        style={[styles.primaryBtn, (!pin || !nick) && styles.btnDisabled]}
        disabled={!pin || !nick}
        onPress={() => {
          clearError();
          onConnect(url, pin, nick.trim(), avatar);
        }}
      >
        <Text style={styles.primaryBtnText}>Rejoindre</Text>
      </Pressable>
    </ScrollView>
  );
}

// ───────────────────────── Préparation / pouvoir ─────────────────────────

function PrepScreen({
  state,
  onChoose,
}: {
  state: ReturnType<typeof useGame>['state'];
  onChoose: (type: PowerType, targetId?: string) => void;
}) {
  const others = state.players.filter((p) => p.id !== state.playerId);
  const [pendingPower, setPendingPower] = useState<PowerType | null>(null);

  const waitingLabel =
    state.status === 'LOBBY'
      ? 'En attente du lancement de la partie…'
      : 'Prochaine question bientôt…';

  const needTarget = pendingPower
    ? POWERS.find((p) => p.key === pendingPower)?.needsTarget
    : false;

  const self = state.players.find((p) => p.id === state.playerId);

  return (
    <ScrollView contentContainerStyle={styles.centerWrap}>
      <Text style={styles.myName}>Tu joues</Text>
      <Text style={styles.selfBadge}>
        {self?.avatar} {self?.nickname}
      </Text>
      <Text style={styles.muted}>{waitingLabel}</Text>

      {state.chosenPower ? (
        <View style={styles.powerChosen}>
          <Text style={styles.powerChosenText}>
            Pouvoir armé : {POWERS.find((p) => p.key === state.chosenPower)?.icon}{' '}
            {POWERS.find((p) => p.key === state.chosenPower)?.name}
          </Text>
        </View>
      ) : (
        <>
          <Text style={[styles.label, { marginTop: 24 }]}>
            Choisis un pouvoir pour la prochaine question
          </Text>
          <View style={styles.powerGrid}>
            {POWERS.map((p) => (
              <Pressable
                key={p.key}
                onPress={() => {
                  if (p.needsTarget) setPendingPower(p.key);
                  else onChoose(p.key);
                }}
                style={[styles.powerCard, pendingPower === p.key && styles.powerCardActive]}
              >
                <Text style={styles.powerIcon}>{p.icon}</Text>
                <Text style={styles.powerName}>{p.name}</Text>
                <Text style={styles.powerDesc}>{p.description}</Text>
              </Pressable>
            ))}
          </View>

          {needTarget && (
            <View style={styles.targetBox}>
              <Text style={styles.label}>Sur quel joueur ?</Text>
              {others.length === 0 && (
                <Text style={styles.muted}>Aucun autre joueur pour l’instant.</Text>
              )}
              {others.map((p: PublicPlayer) => (
                <Pressable
                  key={p.id}
                  style={styles.targetBtn}
                  onPress={() => {
                    onChoose(pendingPower!, p.id);
                    setPendingPower(null);
                  }}
                >
                  <Text style={styles.targetText}>
                    {p.avatar} {p.nickname} · {p.score} pts
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

// ───────────────────────── Question (6 boutons) ─────────────────────────

function QuestionScreen({
  state,
  onSubmit,
}: {
  state: ReturnType<typeof useGame>['state'];
  onSubmit: (ids: string[]) => void;
}) {
  const q = state.question!;
  const multiple = q.type === 'MULTIPLE';
  const [selected, setSelected] = useState<string[]>([]);

  const toggle = (id: string) => {
    if (state.answerLocked) return;
    if (multiple) {
      // plusieurs réponses : on accumule / retire
      setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    } else {
      // réponse unique : on (dé)sélectionne, SANS envoyer tout de suite
      setSelected((s) => (s.includes(id) ? [] : [id]));
    }
  };

  const urgent = state.remainingSec <= 3;

  return (
    <View style={styles.qRoot}>
      <View style={styles.qHeader}>
        <Text style={[styles.chip, { backgroundColor: q.categoryColor }]}>
          {q.categoryName}
        </Text>
        <Text style={styles.muted}>
          {q.index + 1} / {q.total}
        </Text>
        <View style={[styles.timer, urgent && styles.timerUrgent]}>
          <Text style={[styles.timerText, urgent && { color: theme.bad }]}>
            {state.remainingSec}
          </Text>
        </View>
      </View>

      <Text style={styles.question}>{q.text}</Text>
      {multiple && <Text style={styles.muted}>🔀 Plusieurs réponses possibles</Text>}

      <View style={styles.answerGrid}>
        {q.answers.map((a) => {
          const color = theme.answerColors[a.position % 6];
          const sym = theme.answerSymbols[a.position % 6];
          const isSel = selected.includes(a.id);
          return (
            <Pressable
              key={a.id}
              onPress={() => toggle(a.id)}
              style={[
                styles.answerBtn,
                { backgroundColor: color },
                isSel && styles.answerSelected,
              ]}
            >
              <Text style={styles.answerSym}>{sym}</Text>
              <Text style={styles.answerText}>{a.text}</Text>
              {isSel && <Text style={styles.answerCheck}>✓</Text>}
            </Pressable>
          );
        })}
      </View>

      <Pressable
        style={[styles.primaryBtn, selected.length === 0 && styles.btnDisabled]}
        disabled={selected.length === 0}
        onPress={() => onSubmit(selected)}
      >
        <Text style={styles.primaryBtnText}>Valider ma réponse</Text>
      </Pressable>
    </View>
  );
}

// ───────────────── Réponse envoyée (chrono jusqu'à la fin) ─────────────────

function AnsweredScreen({ state }: { state: ReturnType<typeof useGame>['state'] }) {
  const urgent = state.remainingSec <= 3;
  return (
    <View style={styles.centerWrap}>
      <Text style={styles.h1}>Réponse envoyée ✅</Text>
      <View style={[styles.timerBig, urgent && styles.timerUrgent]}>
        <Text style={[styles.timerBigText, urgent && { color: theme.bad }]}>
          {state.remainingSec}
        </Text>
      </View>
      <Text style={styles.muted}>
        {state.answerLocked ? 'Temps écoulé !' : 'Fin du temps en cours…'}
      </Text>
    </View>
  );
}

// ───────────────────────── Reveal ─────────────────────────

function RevealScreen({ state }: { state: ReturnType<typeof useGame>['state'] }) {
  const me = state.reveal?.leaderboard.find((p) => p.id === state.playerId);
  const rank =
    (state.reveal?.leaderboard.findIndex((p) => p.id === state.playerId) ?? -1) + 1;

  const correctIds = state.reveal?.correctAnswerIds ?? [];
  const correctAnswers = (state.question?.answers ?? []).filter((a) =>
    correctIds.includes(a.id),
  );
  const answered = state.lastAnswerIds.length > 0;
  const mine = [...state.lastAnswerIds].sort();
  const sol = [...correctIds].sort();
  const isCorrect =
    answered && mine.length === sol.length && mine.every((id, i) => id === sol[i]);
  const plural = correctAnswers.length > 1;

  return (
    <ScrollView contentContainerStyle={styles.centerWrap}>
      <Text style={styles.h1}>Résultats</Text>

      <Text
        style={[
          styles.verdict,
          { color: !answered ? theme.muted : isCorrect ? theme.good : theme.bad },
        ]}
      >
        {!answered ? '⏱️ Pas de réponse' : isCorrect ? '✅ Bonne réponse !' : '❌ Raté'}
      </Text>

      <Text style={styles.label}>
        Bonne{plural ? 's' : ''} réponse{plural ? 's' : ''} :
      </Text>
      <View style={{ gap: 8, width: '100%' }}>
        {correctAnswers.map((a) => (
          <View
            key={a.id}
            style={[styles.solAns, { backgroundColor: theme.answerColors[a.position % 6] }]}
          >
            <Text style={styles.answerSym}>{theme.answerSymbols[a.position % 6]}</Text>
            <Text style={styles.answerText}>{a.text}</Text>
            <Text style={styles.answerCheck}>✓</Text>
          </View>
        ))}
      </View>

      {state.lastPowerHit && (
        <Text style={styles.hit}>
          ⚡ {state.lastPowerHit.byNickname} t’a utilisé un pouvoir !
        </Text>
      )}
      <View style={styles.scoreCard}>
        <Text style={styles.scoreBig}>{me?.score ?? 0}</Text>
        <Text style={styles.muted}>points {rank > 0 ? `· #${rank}` : ''}</Text>
      </View>
      <Text style={styles.muted}>En attente de la suite…</Text>
    </ScrollView>
  );
}

// ───────────────────────── Podium ─────────────────────────

function PodiumScreen({
  players,
  playerId,
}: {
  players: PublicPlayer[];
  playerId: string;
}) {
  const medals = ['🥇', '🥈', '🥉'];
  return (
    <ScrollView contentContainerStyle={styles.centerWrap}>
      <Text style={styles.logo}>🏆</Text>
      <Text style={styles.h1}>Fin de partie</Text>
      {players.map((p, i) => (
        <View
          key={p.id}
          style={[styles.rankRow, p.id === playerId && styles.rankRowMe]}
        >
          <Text style={styles.rankNum}>{medals[i] ?? `#${i + 1}`}</Text>
          <Text style={styles.rankName}>
            {p.avatar} {p.nickname}
          </Text>
          <Text style={styles.rankScore}>{p.score}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

// ───────────────────────── Styles ─────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  joinWrap: { padding: 24, backgroundColor: theme.bg, flexGrow: 1, gap: 8 },
  centerWrap: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
    backgroundColor: theme.bg,
  },
  logo: { fontSize: 72, textAlign: 'center' },
  h1: { fontSize: 32, fontWeight: '800', color: theme.text, textAlign: 'center' },
  muted: { color: theme.muted, fontSize: 15, textAlign: 'center' },
  label: { color: theme.text, fontWeight: '700', marginTop: 12, marginBottom: 4 },
  input: {
    backgroundColor: theme.card,
    color: theme.text,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    borderWidth: 1,
    borderColor: theme.accent,
  },
  pinInput: { fontSize: 24, letterSpacing: 8, textAlign: 'center' },
  avatarRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  avatarBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  avatarBtnActive: { borderColor: theme.accent, backgroundColor: theme.bg2 },
  avatarEmoji: { fontSize: 24 },
  error: { color: theme.bad, marginTop: 12, textAlign: 'center' },
  primaryBtn: {
    backgroundColor: theme.accent,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 20,
  },
  primaryBtnText: { color: 'white', fontWeight: '800', fontSize: 18 },
  btnDisabled: { opacity: 0.4 },

  myName: { color: theme.muted, fontSize: 14 },
  selfBadge: { color: theme.text, fontSize: 26, fontWeight: '800' },
  powerChosen: {
    backgroundColor: theme.good,
    padding: 16,
    borderRadius: 14,
    marginTop: 20,
  },
  powerChosenText: { color: 'white', fontWeight: '700', fontSize: 16 },
  powerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  powerCard: {
    width: 150,
    backgroundColor: theme.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  powerCardActive: { borderColor: theme.accent },
  powerIcon: { fontSize: 30 },
  powerName: { color: theme.text, fontWeight: '800', fontSize: 16, marginTop: 6 },
  powerDesc: { color: theme.muted, fontSize: 12, marginTop: 4 },
  targetBox: { marginTop: 20, width: '100%', gap: 8 },
  targetBtn: {
    backgroundColor: theme.card,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.accent,
  },
  targetText: { color: theme.text, fontSize: 16, fontWeight: '600' },

  qRoot: { flex: 1, padding: 16, backgroundColor: theme.bg, gap: 10 },
  qHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chip: {
    color: 'white',
    fontWeight: '700',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  timer: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 4,
    borderColor: theme.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerUrgent: { borderColor: theme.bad },
  timerText: { color: theme.text, fontWeight: '900', fontSize: 22 },
  timerBig: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 8,
    borderColor: theme.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
  },
  timerBigText: { color: theme.text, fontWeight: '900', fontSize: 64 },
  verdict: { fontSize: 24, fontWeight: '900', marginVertical: 4 },
  solAns: {
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  question: { color: theme.text, fontSize: 22, fontWeight: '800', marginVertical: 8 },
  answerGrid: { flex: 1, gap: 12, marginTop: 8 },
  answerBtn: {
    flex: 1,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    gap: 12,
    borderWidth: 4,
    borderColor: 'transparent',
  },
  answerSelected: { borderColor: 'white' },
  answerSym: { fontSize: 24, color: 'white' },
  answerText: { color: 'white', fontSize: 18, fontWeight: '800', flex: 1 },
  answerCheck: { color: 'white', fontSize: 24, fontWeight: '900' },

  hit: { color: theme.bad, fontWeight: '700', fontSize: 16 },
  scoreCard: {
    backgroundColor: theme.card,
    borderRadius: 20,
    paddingVertical: 24,
    paddingHorizontal: 48,
    alignItems: 'center',
    marginVertical: 12,
  },
  scoreBig: { color: theme.accent, fontSize: 56, fontWeight: '900' },

  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.card,
    borderRadius: 12,
    padding: 14,
    width: '100%',
    gap: 12,
  },
  rankRowMe: { borderWidth: 2, borderColor: theme.accent },
  rankNum: { fontSize: 22, width: 44 },
  rankName: { color: theme.text, fontSize: 18, fontWeight: '700', flex: 1 },
  rankScore: { color: theme.accent, fontSize: 18, fontWeight: '900' },
});
