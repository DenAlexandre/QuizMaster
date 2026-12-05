/* QuizMaster — Écran de diffusion (Board).
 * Se connecte au backend en WebSocket et affiche l'état du jeu en direct.
 */
const SYMBOLS = ['▲', '◆', '●', '■', '★', '⬟'];
let socket = null;
let currentPin = '';

const $ = (id) => document.getElementById(id);
const screens = [
  'connect', 'lobby', 'intro', 'question', 'reveal', 'scoreboard', 'podium',
];
function show(name) {
  screens.forEach((s) => $(`screen-${s}`).classList.toggle('active', s === name));
}

$('btn-join').addEventListener('click', connect);

function connect() {
  const url = $('server-url').value.trim();
  currentPin = $('pin-input').value.trim();
  if (!currentPin) {
    $('connect-status').textContent = 'Entrez un PIN.';
    return;
  }
  socket = io(url, {
    transports: ['websocket'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 800,
  });

  // Ré-émis à chaque (re)connexion → l'écran récupère l'état courant.
  socket.on('connect', () => {
    $('connect-status').textContent = 'Connecté, inscription de l’écran…';
    socket.emit('board:join', { pin: currentPin });
  });
  socket.on('connect_error', (e) => {
    $('connect-status').textContent = 'Erreur de connexion : ' + e.message;
  });

  wireGameEvents();
}

function wireGameEvents() {
  socket.on('game:state', (st) => {
    $('lobby-pin').textContent = st.pin;
    renderLobbyPlayers(st.players);
    if (st.status === 'LOBBY') show('lobby');
  });

  socket.on('game:players', ({ players }) => renderLobbyPlayers(players));

  socket.on('game:intro', ({ title, rules }) => {
    $('intro-title').textContent = title;
    $('intro-rules').innerHTML = rules.map((r) => `<li>${r}</li>`).join('');
    show('intro');
  });

  socket.on('game:question', (q) => renderQuestion(q));
  socket.on('game:tick', ({ remainingSec }) => renderTimer(remainingSec));
  socket.on('game:lockAnswers', () => renderTimer(0));
  socket.on('game:reveal', (r) => renderReveal(r));
  socket.on('game:scoreboard', ({ rows }) => renderScoreboard(rows));
  socket.on('game:podium', ({ rows }) => renderPodium(rows));
}

function renderLobbyPlayers(players) {
  const el = $('lobby-players');
  el.innerHTML = players
    .map((p) => `<div class="player-chip">${p.avatar} ${escapeHtml(p.nickname)}</div>`)
    .join('');
}

let lastAnswers = [];
function renderQuestion(q) {
  lastAnswers = q.answers;
  $('q-category').textContent = q.categoryName;
  $('q-category').style.background = q.categoryColor;
  $('q-progress').textContent = `${q.index + 1} / ${q.total}`;
  $('q-text').textContent = q.text;
  $('q-multi').classList.toggle('hidden', q.type !== 'MULTIPLE');
  $('q-answers').innerHTML = q.answers
    .map(
      (a, i) =>
        `<div class="answer a${a.position}"><span class="sym">${SYMBOLS[a.position] || '?'}</span>${escapeHtml(a.text)}</div>`,
    )
    .join('');
  renderTimer(q.timeLimitSec);
  show('question');
}

function renderTimer(sec) {
  const t = $('q-timer');
  t.textContent = sec;
  t.classList.toggle('urgent', sec <= 3);
}

function renderReveal(r) {
  // Bannière : la/les bonne(s) réponse(s) en grand
  const correctAnswers = lastAnswers.filter((a) => r.correctAnswerIds.includes(a.id));
  const plural = correctAnswers.length > 1;
  $('reveal-solution').innerHTML =
    `<span class="sol-label">✅ Bonne${plural ? 's' : ''} réponse${plural ? 's' : ''}</span>` +
    correctAnswers
      .map(
        (a) =>
          `<span class="sol-item a${a.position}">${SYMBOLS[a.position] || '?'} ${escapeHtml(a.text)}</span>`,
      )
      .join('');

  $('reveal-answers').innerHTML = lastAnswers
    .map((a) => {
      const correct = r.correctAnswerIds.includes(a.id);
      const count = r.distribution[a.id] || 0;
      return `<div class="answer a${a.position} ${correct ? 'correct' : 'wrong'}">
        <span class="sym">${SYMBOLS[a.position] || '?'}</span>${escapeHtml(a.text)}
        <span class="count">${count} ${correct ? '✓' : ''}</span></div>`;
    })
    .join('');
  $('reveal-board').innerHTML = topRows(r.leaderboard, 5);
  show('reveal');
}

function renderScoreboard(rows) {
  $('scoreboard-list').innerHTML = rows
    .map(
      (r) =>
        `<div class="row"><span class="rank">#${r.rank}</span>${r.player.avatar} ${escapeHtml(r.player.nickname)}<span class="score">${r.player.score}</span></div>`,
    )
    .join('');
  show('scoreboard');
}

function renderPodium(rows) {
  const top3 = rows.slice(0, 3);
  const order = [top3[1], top3[0], top3[2]].filter(Boolean); // 2e, 1er, 3e
  const medals = { 1: '🥇', 2: '🥈', 3: '🥉' };
  $('podium').innerHTML = order
    .map(
      (r) =>
        `<div class="step p${r.rank}"><div class="medal">${medals[r.rank]}</div>
         <div class="name">${r.player.avatar} ${escapeHtml(r.player.nickname)}</div>
         <div class="score">${r.player.score} pts</div></div>`,
    )
    .join('');
  $('podium-rest').innerHTML = topRows(rows.map((r) => r.player).slice(3), 10);
  show('podium');
}

function topRows(players, n) {
  return players
    .slice(0, n)
    .map(
      (p, i) =>
        `<div class="row"><span class="rank">#${i + 1}</span>${p.avatar} ${escapeHtml(p.nickname)}<span class="score">${p.score}</span></div>`,
    )
    .join('');
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]),
  );
}

show('connect');
