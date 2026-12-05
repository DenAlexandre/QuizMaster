import { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useMaster, useCategories } from './src/useMaster';
import { theme } from './src/theme';
import { Category, POWERS, PowerType, PublicPlayer } from './src/types';

// Serveur de production (exposé via Cloudflare Tunnel).
// En dev local : http://localhost:3000 ; sur tél en LAN : http://<IP_PC>:3000.
const DEFAULT_URL = 'https://quizmaster.geekinfo.org';

export default function App() {
  const m = useMaster();
  const { state } = m;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {state.status === 'IDLE' ? (
        <SetupScreen onCreate={m.createGame} />
      ) : (
        <ControlScreen m={m} />
      )}
    </View>
  );
}

// ───────────────────────── Setup ─────────────────────────

function SetupScreen({
  onCreate,
}: {
  onCreate: (url: string, count: number, cats: string[]) => void;
}) {
  const [url, setUrl] = useState(DEFAULT_URL);
  const [count, setCount] = useState('10');
  const [selected, setSelected] = useState<string[]>([]);
  const [initialized, setInitialized] = useState(false);
  const cats: Category[] = useCategories(url, true);

  // Par défaut : toutes les catégories incluses (cochées) dès leur chargement.
  useEffect(() => {
    if (!initialized && cats.length > 0) {
      setSelected(cats.map((c) => c.key));
      setInitialized(true);
    }
  }, [cats, initialized]);

  const toggle = (key: string) =>
    setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]));

  return (
    <ScrollView contentContainerStyle={styles.pad}>
      <Text style={styles.logo}>🎯</Text>
      <Text style={styles.h1}>QuizMaster — Animateur</Text>

      <Text style={styles.label}>Serveur</Text>
      <TextInput style={styles.input} value={url} onChangeText={setUrl} autoCapitalize="none" />

      <Text style={styles.label}>Nombre de questions</Text>
      <TextInput
        style={styles.input}
        value={count}
        onChangeText={(t) => setCount(t.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
      />

      <Text style={styles.label}>Catégories à inclure</Text>
      <Text style={styles.hint}>Toutes incluses par défaut — décoche pour exclure</Text>
      <View style={styles.catGrid}>
        {cats.map((c) => {
          const on = selected.includes(c.key);
          return (
            <Pressable
              key={c.key}
              onPress={() => toggle(c.key)}
              style={[
                styles.catCard,
                { borderColor: on ? c.color : 'transparent' },
                on && { backgroundColor: c.color + '33' },
              ]}
            >
              <Text style={styles.catIcon}>{c.icon}</Text>
              <Text style={styles.catName}>{c.name}</Text>
              <Text style={styles.hint}>{c._count?.questions ?? 0} questions</Text>
              {on && <Text style={styles.catCheck}>✓ inclus</Text>}
            </Pressable>
          );
        })}
      </View>

      <Pressable
        style={styles.primaryBtn}
        onPress={() => onCreate(url, parseInt(count || '10', 10), selected)}
      >
        <Text style={styles.primaryBtnText}>Créer la partie</Text>
      </Pressable>
    </ScrollView>
  );
}

// ───────────────────────── Control ─────────────────────────

function ControlScreen({ m }: { m: ReturnType<typeof useMaster> }) {
  const { state } = m;
  return (
    <ScrollView contentContainerStyle={styles.pad}>
      <View style={styles.pinRow}>
        <Text style={styles.pinLabel}>PIN</Text>
        <Text style={styles.pinValue}>{state.pin}</Text>
        <Text style={styles.statusChip}>{state.status}</Text>
      </View>
      <Text style={styles.hint}>
        Ouvre l’écran : apps/board/index.html → saisis ce PIN
      </Text>

      {state.status === 'LOBBY' && <LobbyControls m={m} />}
      {state.status === 'INTRO' && <IntroControls m={m} />}
      {(state.status === 'QUESTION') && <QuestionControls m={m} />}
      {(state.status === 'REVEAL' || state.status === 'SCOREBOARD') && (
        <MidGameControls m={m} />
      )}
      {state.status === 'PODIUM' && <PodiumControls m={m} />}
    </ScrollView>
  );
}

function PlayersList({
  players,
  onKick,
}: {
  players: PublicPlayer[];
  onKick?: (id: string) => void;
}) {
  return (
    <View style={{ gap: 8, width: '100%' }}>
      {players.length === 0 && <Text style={styles.hint}>Aucun joueur connecté.</Text>}
      {players.map((p, i) => (
        <View key={p.id} style={styles.playerRow}>
          <Text style={styles.playerName}>
            {i + 1}. {p.avatar} {p.nickname}
          </Text>
          <Text style={styles.playerScore}>{p.score}</Text>
          {onKick && (
            <Pressable onPress={() => onKick(p.id)} style={styles.kickBtn}>
              <Text style={styles.kickText}>✕</Text>
            </Pressable>
          )}
        </View>
      ))}
    </View>
  );
}

function LobbyControls({ m }: { m: ReturnType<typeof useMaster> }) {
  return (
    <>
      <Text style={styles.h2}>Joueurs ({m.state.players.length})</Text>
      <PlayersList players={m.state.players} onKick={m.kickPlayer} />
      <Pressable
        style={[styles.primaryBtn, m.state.players.length === 0 && styles.btnDisabled]}
        disabled={m.state.players.length === 0}
        onPress={m.start}
      >
        <Text style={styles.primaryBtnText}>▶ Lancer la partie</Text>
      </Pressable>
    </>
  );
}

function IntroControls({ m }: { m: ReturnType<typeof useMaster> }) {
  return (
    <>
      <Text style={styles.h2}>Présentation diffusée</Text>
      <Text style={styles.hint}>
        Les joueurs et l’écran voient les règles. Lance la 1ʳᵉ question quand tu es prêt.
      </Text>
      <PlayersList players={m.state.players} />
      <Pressable style={styles.primaryBtn} onPress={m.nextQuestion}>
        <Text style={styles.primaryBtnText}>▶ Première question</Text>
      </Pressable>
    </>
  );
}

function QuestionControls({ m }: { m: ReturnType<typeof useMaster> }) {
  const q = m.state.question;
  if (!q) return null;
  return (
    <>
      <Text style={[styles.chip, { backgroundColor: q.categoryColor }]}>
        {q.categoryName} · {q.index + 1}/{q.total}
      </Text>
      <Text style={styles.question}>{q.text}</Text>
      <View style={styles.answerList}>
        {q.answers.map((a) => (
          <View
            key={a.id}
            style={[styles.answerChip, { backgroundColor: theme.answerColors[a.position % 6] }]}
          >
            <Text style={styles.answerChipText}>
              {theme.answerSymbols[a.position % 6]} {a.text}
            </Text>
          </View>
        ))}
      </View>
      <Text style={[styles.hint, { textAlign: 'center', marginTop: 16 }]}>
        ⏳ Les résultats s’afficheront automatiquement à la fin du temps.
      </Text>
    </>
  );
}

function MidGameControls({ m }: { m: ReturnType<typeof useMaster> }) {
  const { state } = m;
  const [grantTarget, setGrantTarget] = useState<string | null>(null);
  const reveal = state.reveal;

  return (
    <>
      {reveal && state.question && (
        <>
          <Text style={styles.h2}>Réponses</Text>
          <View style={styles.answerList}>
            {state.question.answers.map((a) => {
              const correct = reveal.correctAnswerIds.includes(a.id);
              return (
                <View
                  key={a.id}
                  style={[
                    styles.answerChip,
                    { backgroundColor: theme.answerColors[a.position % 6] },
                    correct && styles.answerCorrect,
                    !correct && { opacity: 0.4 },
                  ]}
                >
                  <Text style={styles.answerChipText}>
                    {theme.answerSymbols[a.position % 6]} {a.text}{' '}
                    {correct ? '✓' : ''} ({reveal.distribution[a.id] ?? 0})
                  </Text>
                </View>
              );
            })}
          </View>
        </>
      )}

      <Text style={styles.h2}>Classement</Text>
      <PlayersList players={state.players} />

      <Text style={styles.h2}>Octroyer un pouvoir</Text>
      <Text style={styles.hint}>
        Sélectionne un joueur, puis un pouvoir à lui ajouter dans son inventaire.
      </Text>
      <View style={styles.rowWrap}>
        {state.players.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => setGrantTarget(p.id === grantTarget ? null : p.id)}
            style={[styles.smallChip, grantTarget === p.id && styles.smallChipActive]}
          >
            <Text style={styles.smallChipText}>
              {p.avatar} {p.nickname}
            </Text>
          </Pressable>
        ))}
      </View>
      {grantTarget && (
        <View style={styles.rowWrap}>
          {POWERS.map((pw) => (
            <Pressable
              key={pw.key}
              style={styles.powerBtn}
              onPress={() => {
                m.grantPower(grantTarget, pw.key as PowerType);
                setGrantTarget(null);
              }}
            >
              <Text style={styles.powerBtnText}>
                {pw.icon} {pw.name}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      <View style={styles.btnRow}>
        {state.status === 'REVEAL' && (
          <Pressable style={[styles.secondaryBtn, { flex: 1 }]} onPress={m.showScoreboard}>
            <Text style={styles.secondaryBtnText}>📊 Classement</Text>
          </Pressable>
        )}
        <Pressable style={[styles.primaryBtn, { flex: 1, marginTop: 0 }]} onPress={m.nextQuestion}>
          <Text style={styles.primaryBtnText}>Question suivante ▶</Text>
        </Pressable>
      </View>
      <Pressable style={styles.linkBtn} onPress={m.showPodium}>
        <Text style={styles.linkText}>Terminer et afficher le podium 🏆</Text>
      </Pressable>
    </>
  );
}

function PodiumControls({ m }: { m: ReturnType<typeof useMaster> }) {
  const medals = ['🥇', '🥈', '🥉'];
  return (
    <>
      <Text style={styles.logo}>🏆</Text>
      <Text style={styles.h1}>Podium final</Text>
      {m.state.players.map((p, i) => (
        <View key={p.id} style={styles.playerRow}>
          <Text style={styles.playerName}>
            {medals[i] ?? `#${i + 1}`} {p.avatar} {p.nickname}
          </Text>
          <Text style={styles.playerScore}>{p.score}</Text>
        </View>
      ))}
    </>
  );
}

// ───────────────────────── Styles ─────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  pad: { padding: 20, gap: 10, backgroundColor: theme.bg, flexGrow: 1 },
  logo: { fontSize: 56, textAlign: 'center' },
  h1: { fontSize: 26, fontWeight: '800', color: theme.text, textAlign: 'center' },
  h2: { fontSize: 18, fontWeight: '800', color: theme.text, marginTop: 14 },
  label: { color: theme.text, fontWeight: '700', marginTop: 12 },
  hint: { color: theme.muted, fontSize: 13 },
  input: {
    backgroundColor: theme.card,
    color: theme.text,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: theme.accent,
  },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  catCard: {
    width: 150,
    backgroundColor: theme.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 2,
  },
  catIcon: { fontSize: 26 },
  catName: { color: theme.text, fontWeight: '700', marginTop: 4 },
  catCheck: { color: theme.good, fontWeight: '700', marginTop: 4 },
  primaryBtn: {
    backgroundColor: theme.accent,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 18,
  },
  primaryBtnText: { color: 'white', fontWeight: '800', fontSize: 17 },
  secondaryBtn: {
    backgroundColor: theme.card,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.accent,
  },
  secondaryBtnText: { color: theme.text, fontWeight: '800', fontSize: 15 },
  btnDisabled: { opacity: 0.4 },
  linkBtn: { alignItems: 'center', paddingVertical: 14 },
  linkText: { color: theme.muted, fontWeight: '600' },

  pinRow: { flexDirection: 'row', alignItems: 'center', gap: 12, justifyContent: 'center' },
  pinLabel: { color: theme.muted, fontSize: 18 },
  pinValue: { color: theme.accent, fontSize: 40, fontWeight: '900', letterSpacing: 4 },
  statusChip: {
    color: theme.text,
    backgroundColor: theme.card,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 12,
  },

  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.card,
    borderRadius: 10,
    padding: 12,
    gap: 10,
  },
  playerName: { color: theme.text, fontSize: 16, fontWeight: '600', flex: 1 },
  playerScore: { color: theme.accent, fontSize: 16, fontWeight: '900' },
  kickBtn: {
    backgroundColor: theme.bad,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kickText: { color: 'white', fontWeight: '900' },

  chip: {
    color: 'white',
    fontWeight: '700',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: 'hidden',
    alignSelf: 'flex-start',
  },
  question: { color: theme.text, fontSize: 20, fontWeight: '800', marginVertical: 8 },
  answerList: { gap: 8 },
  answerChip: { borderRadius: 10, padding: 12 },
  answerChipText: { color: 'white', fontWeight: '700', fontSize: 15 },
  answerCorrect: { borderWidth: 3, borderColor: theme.good },

  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  smallChip: {
    backgroundColor: theme.card,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  smallChipActive: { borderColor: theme.accent },
  smallChipText: { color: theme.text, fontWeight: '600' },
  powerBtn: {
    backgroundColor: theme.bg2,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.accent,
  },
  powerBtnText: { color: theme.text, fontWeight: '700' },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 16, alignItems: 'stretch' },
});
