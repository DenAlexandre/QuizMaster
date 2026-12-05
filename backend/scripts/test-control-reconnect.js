/* Vérifie la reconnexion Master & Board : récupération de la question en cours,
 * et du reveal. */
const { io } = require('socket.io-client');
const URL = process.argv[2] || 'http://localhost:3010';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ack = (s, e, p) => new Promise((r) => s.emit(e, p, r));
const conn = () => io(URL, { transports: ['websocket'], reconnection: false });

(async () => {
  const master = conn(), board = conn();
  await new Promise((r) => { let n = 0; [master, board].forEach((s) => s.on('connect', () => { if (++n === 2) r(); })); });

  const { pin } = await ack(master, 'master:create', { questionCount: 2, categoryKeys: ['cinema'] });
  board.emit('board:join', { pin });
  await sleep(200);

  master.emit('master:start', { pin });
  await sleep(300);
  master.emit('master:nextQuestion', { pin });
  await sleep(500);

  // --- Master se reconnecte pendant la QUESTION ---
  master.close();
  await sleep(300);
  const m2 = conn();
  await new Promise((r) => m2.on('connect', r));
  let mState = null, mQ = null;
  m2.on('game:state', (s) => (mState = s));
  m2.on('game:question', (q) => (mQ = q));
  m2.emit('master:rejoin', { pin });
  await sleep(500);
  console.log(mState?.status === 'QUESTION' && mQ ? '✓ Master a récupéré la question après reconnexion' : '❌ Master KO (state=' + (mState && mState.status) + ', q=' + !!mQ + ')');

  // --- Board se reconnecte pendant la QUESTION ---
  board.close();
  await sleep(300);
  const b2 = conn();
  await new Promise((r) => b2.on('connect', r));
  let bQ = null, bState = null;
  b2.on('game:state', (s) => (bState = s));
  b2.on('game:question', (q) => (bQ = q));
  b2.emit('board:join', { pin });
  await sleep(500);
  console.log(bState?.status === 'QUESTION' && bQ ? '✓ Board a récupéré la question après reconnexion' : '❌ Board KO');

  // --- Reveal, puis reconnexion master pendant le REVEAL ---
  m2.emit('master:reveal', { pin });
  await sleep(600);
  m2.close();
  await sleep(300);
  const m3 = conn();
  await new Promise((r) => m3.on('connect', r));
  let mReveal = null, mState3 = null;
  m3.on('game:state', (s) => (mState3 = s));
  m3.on('game:reveal', (r) => (mReveal = r));
  m3.emit('master:rejoin', { pin });
  await sleep(500);
  console.log(mState3?.status === 'REVEAL' && mReveal ? '✓ Master a récupéré le REVEAL après reconnexion' : '❌ Master reveal KO (state=' + (mState3 && mState3.status) + ', reveal=' + !!mReveal + ')');

  const ok = mState?.status === 'QUESTION' && mQ && bQ && mReveal;
  console.log(ok ? '\n✅ RECONNEXION MASTER & BOARD OK' : '\n❌ ÉCHEC');
  b2.close(); m3.close();
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error('❌', e.message); process.exit(1); });
