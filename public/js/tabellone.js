import { anonymous, configured, connectionWatch, subscribe } from './cloud.js';
import { ROW_W, COLS } from './engine.js';
import { $, showConnection, showScores } from './ui.js';

let prevRound = null, prevEvent = null, cells = [], last = null, xTimer;
for (const ch of 'FLORA PERINI') {
  const el = document.createElement('i');
  if (ch === ' ') el.className = 'sp'; else el.textContent = ch;
  $('name').appendChild(el);
}
function showX() {
  const el = $('xmark');
  clearTimeout(xTimer); el.hidden = false;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  $('board').classList.remove('shake'); void $('board').offsetWidth; $('board').classList.add('shake');
  xTimer = setTimeout(() => { el.hidden = true; el.classList.remove('show'); }, 1400);
}
function makeCells(rows) {
  $('grid').textContent = ''; cells = [];
  for (let r = 0; r < 4; r++) {
    cells[r] = [];
    for (let c = 0; c < COLS; c++) {
      const outside = c < (COLS - ROW_W[r]) / 2 || c >= COLS - (COLS - ROW_W[r]) / 2;
      const ch = rows[r]?.[c] || ' ';
      const el = document.createElement('div');
      if (outside) el.className = 'void';
      else if (ch === ' ') el.className = 'blank';
      else {
        el.className = 'tile';
        const front = document.createElement('span'); front.className = 'face front';
        const back = document.createElement('span'); back.className = 'face back';
        el.append(front, back);
      }
      $('grid').appendChild(el);
      cells[r][c] = el;
    }
  }
}
function paint(state) {
  last = state;
  if (!state) { $('welcome').textContent = 'Partita non inizializzata. Contattare il conduttore.'; return; }
  $('intro').hidden = state.phase !== 'setup';
  if (state.phase === 'setup') {
    prevRound = null; prevEvent = null; cells = [];
    clearTimeout(xTimer); $('xmark').hidden = true; $('xmark').classList.remove('show');
    $('board').classList.remove('done','shake'); $('board').setAttribute('aria-label','Tabellone');
    $('end-screen').hidden = true;
    for (const id of ['final-message','final-scores','grid','num','clue','scores']) $(id).textContent = '';
    $('count').textContent = '0 / 0 lettere';
    $('public-message').textContent = 'In attesa della partita…'; $('public-message').dataset.tone = '';
    return;
  }
  const board = state.board;
  if (!board) return;
  const newRound = prevRound !== state.round;
  if (newRound) makeCells(board.rows);
  $('num').innerHTML = state.tieTeams ? 'Spareggio' : `Frase <b>${state.round + 1}</b> / ${state.config.rounds}`;
  $('clue').textContent = board.clue;
  $('count').textContent = `${board.found} / ${board.total} lettere`;
  $('board').classList.toggle('done', state.phase === 'roundEnded' || state.phase === 'gameEnded');
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < COLS; c++) {
      const ch = board.rows[r]?.[c] || ' ', el = cells[r][c];
      if (!el?.classList.contains('tile')) continue;
      el.lastChild.textContent = ch === '_' ? '' : ch;
      if (ch === '_') el.classList.remove('revealed');
      else {
        if (newRound) { el.classList.add('instant', 'revealed'); }
        else el.classList.add('revealed');
      }
    }
  }
  if (newRound) requestAnimationFrame(() => { for (const row of cells) for (const e of row) e.classList.remove('instant'); });
  prevRound = state.round;
  $('board').setAttribute('aria-label', `Frase: ${board.rows.join(' / ')}, ${board.found} lettere su ${board.total} scoperte`);
  $('public-message').textContent = state.phase === 'spinning' ? 'La ruota sta girando…' : state.lastEvent?.message || 'In attesa…';
  $('public-message').dataset.tone = state.lastEvent?.tone || '';
  showScores($('scores'), state);
  if (prevEvent !== null && prevEvent !== state.lastEvent?.id &&
      (state.lastEvent?.type === 'wrong' || (state.lastEvent?.type === 'letter' && !state.lastEvent.hit))) showX();
  prevEvent = state.lastEvent?.id;
  $('end-screen').hidden = state.phase !== 'gameEnded';
  if (state.phase === 'gameEnded') {
    $('final-message').textContent = state.lastEvent?.message;
    showScores($('final-scores'), state);
    const box=$('final-scores'); [...box.children].sort((a,b)=>{const i=[...box.children].indexOf(a),j=[...box.children].indexOf(b);return (state.finalWinners.includes(j)?1:0)-(state.finalWinners.includes(i)?1:0)||state.stars[j]-state.stars[i];}).forEach(e=>box.append(e));
  }
}
async function boot() {
  if (!configured) { $('welcome').textContent = 'Firebase non configurato: vedere la guida README.'; return; }
  try {
    await anonymous();
    connectionWatch(ok => showConnection($('conn'), ok));
    subscribe(paint, err => { $('welcome').textContent = `Accesso negato: ${err.message}`; });
  } catch (e) { $('welcome').textContent = e.message; }
}
boot();
