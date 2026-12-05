/* Smoke-test du flux temps réel QuizMaster.
 * Simule 1 master + 2 joueurs et déroule une question avec pouvoir DOUBLE_POINTS.
 * Lancer (backend démarré) : node scripts/smoke-ws.js
 */
const { io } = require('socket.io-client');
const URL = 'http://localhost:3000';

const log = (...a) => console.log(...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const connect = () => io(URL, { transports: ['websocket'] });

function emitAck(sock, event, payload) {
  return new Promise((resolve) => sock.emit(event, payload, resolve));
}

(async () => {
  const master = connect();
  const alice = connect();
  const bob = connect();

  await new Promise((r) => {
    let n = 0;
    [master, alice, bob].forEach((s) =>
      s.on('connect', () => { if (++n === 3) r(); }),
    );
  });
  log('✓ 3 sockets connectées');

  // 1) Master crée la partie
  const { pin } = await emitAck(master, 'master:create', {
    questionCount: 1,
    categoryKeys: ['cinema'],
  });
  log(`✓ Partie créée, PIN=${pin}`);

  // 2) Joueurs rejoignent
  const aRes = await emitAck(alice, 'player:join', { pin, nickname: 'Alice' });
  const bRes = await emitAck(bob, 'player:join', { pin, nickname: 'Bob' });
  log(`✓ Alice=${aRes.playerId} Bob=${bRes.playerId}`);

  // Écoute des events joueur
  let aliceQuestion = null;
  alice.on('game:question', (q) => { aliceQuestion = q; });
  let revealPayload = null;
  master.on('game:reveal', (r) => { revealPayload = r; });

  // 3) Alice choisit DOUBLE_POINTS avant la question
  await emitAck(alice, 'player:choosePower', {
    pin, playerId: aRes.playerId, type: 'DOUBLE_POINTS',
  });
  // Bob cache 2 réponses à Alice (HIDE_TWO)
  await emitAck(bob, 'player:choosePower', {
    pin, playerId: bRes.playerId, type: 'HIDE_TWO', targetId: aRes.playerId,
  });
  log('✓ Pouvoirs choisis (Alice: DOUBLE, Bob: HIDE_TWO sur Alice)');

  // 4) Master lance et passe à la question
  master.emit('master:start', { pin });
  await sleep(400);
  master.emit('master:nextQuestion', { pin });
  await sleep(500);

  if (!aliceQuestion) throw new Error('Alice n’a pas reçu de question');
  log(`✓ Question reçue: "${aliceQuestion.text}"`);
  log(`  Réponses visibles Alice: ${aliceQuestion.answers.length} (HIDE_TWO => attendu ${4 - 2}) , temps=${aliceQuestion.effectiveTimeSec}s`);

  // 5) Les deux répondent correctement (toutes les bonnes réponses du MULTIPLE)
  // On récupère la vraie question via REST pour connaître les bonnes réponses
  const https = require('http');
  const qlist = await new Promise((res) => {
    https.get(`${URL}/api/questions?category=cinema`, (r) => {
      let d = ''; r.on('data', (c) => (d += c)); r.on('end', () => res(JSON.parse(d)));
    });
  });
  const full = qlist.find((q) => q.text === aliceQuestion.text);
  const correctIds = full.answers.filter((a) => a.isCorrect).map((a) => a.id);

  alice.emit('player:answer', { pin, playerId: aRes.playerId, answerIds: correctIds });
  bob.emit('player:answer', { pin, playerId: bRes.playerId, answerIds: correctIds });
  await sleep(400);

  // 6) Reveal
  master.emit('master:reveal', { pin });
  await sleep(600);

  if (!revealPayload) throw new Error('Pas de reveal reçu');
  log('✓ Reveal reçu. Classement:');
  revealPayload.leaderboard.forEach((p) =>
    log(`   ${p.nickname}: ${p.score} pts`),
  );

  const aliceScore = revealPayload.leaderboard.find((p) => p.nickname === 'Alice').score;
  const bobScore = revealPayload.leaderboard.find((p) => p.nickname === 'Bob').score;
  log(`\nVérif: Alice (DOUBLE) ${aliceScore} vs Bob ${bobScore} → Alice doit avoir ~2x Bob`);
  const ratio = aliceScore / bobScore;
  if (ratio > 1.8 && ratio < 2.2) log('✅ DOUBLE_POINTS fonctionne (ratio ≈ 2)');
  else log(`⚠️ Ratio inattendu: ${ratio.toFixed(2)}`);

  master.close(); alice.close(); bob.close();
  process.exit(0);
})().catch((e) => { console.error('❌', e); process.exit(1); });
