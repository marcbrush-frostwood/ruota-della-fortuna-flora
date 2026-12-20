import { norm as angleNorm } from './physics.js';
// Motore di gioco puro: nessun SDK Firebase, nessuna frase pubblicata.
export const ORDER = '1 P 3 5 2 B 4 1 M 3 P 2 10 1 4 B 2 3 J 1 5 P 2 3'.split(' ');
export const ROW_W = [12, 14, 14, 12];
export const COLS = 14;
export const SPIN_MS = 8500;
export const MYSTERY_MS = 1700;
const norm = ch => ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const letter = ch => /^[A-Z]$/.test(norm(ch));
const clone = v => JSON.parse(JSON.stringify(v));
const event = (s, type, message, tone = '', extra = {}) => {
  s.lastEvent = { id: (s.lastEvent?.id || 0) + 1, type, message, tone, ...extra };
};

export const JOLLIES = { immunity: "Immunità", double: "Stelle doppie", retry: "Seconda possibilità", vowel: "Vocale gratuita", bonus: "Bonus speciale", hint: "Aiutino", super: "Super Jolly" };
export function initialState(config = {}) {
  return { phase: 'setup', round: -1, active: 0, stars: [0, 0, 0],
    config: { spinMode: 'manual', flora: 0, rounds: 10, base: 20, perHidden: 2, ...config }, powers: {}, jolly: [false, false, false], turnId: 0, spinSeq: 0,
    tried: [], board: null, winner: null, lastEvent: { id: 0, type: 'setup', message: 'In attesa del conduttore', tone: '' } };
}

// Riutilizza l'algoritmo delle righe del tabellone originale (limite 4 righe).
export function layout(phrase) {
  const words = phrase.normalize('NFC').toUpperCase().trim().split(/\s+/).filter(Boolean);
  const n = words.length;
  if (!n || n > 22) return null;
  let best = null;
  // Potatura: non provare oltre 4 righe né parole che superano i 14 caratteri.
  const walk = (i, lines, cur) => {
    if (i === n) {
      const ll = [...lines, cur];
      if (ll.length > 4) return;
      const mean = ll.reduce((a, l) => a + l.length, 0) / ll.length;
      let spread = ll.reduce((a, l) => a + (l.length - mean) ** 2, 0);
      ll.slice(0, -1).forEach(l => { if (l.split(' ').pop().length <= 2) spread += 8; });
      for (let start = 0; start <= 4 - ll.length; start++) {
        if (!ll.every((l, k) => l.length <= ROW_W[start + k])) continue;
        const score = spread + Math.abs(start - (4 - ll.length) / 2) * 2;
        if (!best || score < best.score) best = { score, lines: ll.map((text, k) => ({ row: start + k, text })) };
      }
      return;
    }
    if (cur.length + 1 + words[i].length <= 14) walk(i + 1, lines, cur + ' ' + words[i]);
    if (lines.length < 3) walk(i + 1, [...lines, cur], words[i]);
  };
  if (words[0].length > 14) return null;
  walk(1, [], words[0]);
  return best?.lines || null;
}

export function phraseRows(phrase) {
  const lines = phrase.l
    ? phrase.l.map((text, row) => ({ row, text: text.toUpperCase() }))
    : layout(phrase.p);
  if (!lines || lines.some(l => l.row > 3 || l.text.length > ROW_W[l.row])) {
    throw new Error('Frase troppo lunga per il tabellone: ' + phrase.p);
  }
  const mat = Array.from({ length: 4 }, () => Array(COLS).fill(' '));
  lines.forEach(({ row, text }) => {
    const base = (COLS - ROW_W[row]) / 2;
    const off = Math.floor((ROW_W[row] - text.length) / 2);
    Array.from(text).forEach((ch, i) => { mat[row][base + off + i] = ch; });
  });
  return mat.map(row => row.join(''));
}

export function maskRows(rows, tried = []) {
  const known = new Set(tried);
  return rows.map(line => Array.from(line, ch => letter(ch) && !known.has(norm(ch)) ? '_' : ch).join(''));
}

function boardFor(phrase) {
  const rows = phraseRows(phrase);
  const total = rows.join('').split('').filter(letter).length;
  return { clue: phrase.c, rows: maskRows(rows), total, found: 0 };
}

export function startRound(state, phrase, index) {
  if (state.phase !== 'setup' && state.phase !== 'roundEnded') return null;
  if (index !== state.round + 1) return null;
  const s = clone(state);
  s.round = index;
  s.active = index === 0 ? s.config.flora : ((state.winner ?? state.active) + 1) % 3;
  delete s.pendingValue; delete s.penalty; delete s.freeVowel; delete s.double;
  s.phase = 'ready'; s.turnId += 1; s.tried = [];
  s.board = boardFor(phrase); s.winner = null;
  delete s.lastSpin; delete s.nextPhase; delete s.animationUntil;
  event(s, 'round', `Manche ${index + 1}: tocca a Squadra ${s.active + 1}`);
  return s;
}

function nextTeam(s) { delete s.freeVowel; delete s.double; delete s.pendingValue; const eligible = s.tieTeams || [0,1,2]; s.active = eligible[(eligible.indexOf(s.active)+1)%eligible.length]; }
function owned(s, key) { return s.active === s.config.flora && s.powers?.[key] === 'owned'; }
function consume(s,key) { s.powers[key] = 'used'; s.jolly[s.config.flora] = Object.values(s.powers).includes('owned'); }
function penalty(s, kind) {
  const team = s.active;
  const power = kind === 'letter' ? 'retry' : 'immunity';
  if (!s.tieTeams && (owned(s,power) || owned(s,'super'))) { s.penalty = kind; return `${kind}: Flora può usare un Jolly`; }
  if (kind === 'B' && !s.tieTeams) s.stars[team] = 0;
  nextTeam(s); return `${kind === 'B' ? 'BANCAROTTA' : kind === 'P' ? 'PASSA' : 'Lettera assente'}: ora Squadra ${s.active+1}`;
}
// Il conduttore apre la scelta senza alterare l'esito della ruota.
export function canActivateJolly(s) {
  return !!s && !s.tieTeams && s.active === s.config.flora &&
    ['ready','letter','mystery','hint','penalty'].includes(s.phase) &&
    Object.keys(JOLLIES).some(k => !s.powers?.[k]);
}
export function activateJolly(state) {
  if (!canActivateJolly(state)) return null;
  const s = clone(state);
  s.jollyResume = s.phase; s.phase = 'jollyChoice'; s.turnId++;
  event(s,'jolly','Jolly Flora speciale: scegli un nuovo potere');
  return s;
}
export function chooseJolly(state, key) {
  if (state.phase !== 'jollyChoice' || state.active !== state.config.flora || !Object.hasOwn(JOLLIES,key) || state.powers?.[key]) return null;
  const s=clone(state); s.powers ||= {}; s.powers[key]='owned'; s.jolly[s.active]=true; s.phase=s.jollyResume || 'ready'; delete s.jollyResume; s.turnId++; event(s,'jolly',`Flora acquisisce ${JOLLIES[key]}`); return s;
}
export function useJolly(state,key,phrase) {
  const s=clone(state); if (s.tieTeams || s.active !== s.config.flora) return null;
  if (s.phase === 'penalty') {
    if (key !== 'decline' && (!owned(s,key) || ![s.penalty === 'letter' ? 'retry' : 'immunity','super'].includes(key))) return null;
    if (key === 'decline') { if(s.penalty==='B') s.stars[s.active]=0; nextTeam(s); } else consume(s,key);
    delete s.penalty; s.phase='ready'; s.turnId++; event(s,'jolly',key==='decline'?'Penalità applicata':`Flora usa ${JOLLIES[key]}`); return s;
  }
  if (!owned(s,key) || !['ready','letter'].includes(s.phase)) return null;
  if (key==='double' && s.phase==='letter' && !s.double) s.double=true;
  else if (key==='vowel' && s.phase==='ready' && !s.freeVowel) s.freeVowel=true;
  else if (key==='bonus' && s.phase==='ready') s.stars[s.active]+=20;
  else if (key==='hint' && s.phase==='ready') {
    if (!phrase) return null;
    const hidden = phraseRows(phrase).some((row,r) => [...row].some((ch,c) => letter(ch) && !'AEIOU'.includes(norm(ch)) && s.board.rows[r][c] === '_'));
    if (!hidden) { s.turnId++; event(s,'hintUnavailable','Aiutino non disponibile: nessuna consonante nascosta','miss'); return s; }
    consume(s,key); s.phase='hint'; s.turnId++; event(s,'jolly','Aiutino: il conduttore sceglie una consonante presente'); return s; }
  else return null;
  consume(s,key); s.turnId++; event(s,'jolly',`Flora usa ${JOLLIES[key]}`); return s;
}
export function cancelHint(state) {
  if (state.phase !== 'hint') return null;
  const s = clone(state); s.phase = 'ready'; s.turnId++;
  s.powers.hint = 'owned'; s.jolly[s.config.flora] = true;
  event(s,'jolly','Aiutino annullato: potere restituito'); return s;
}
function winRound(s, hidden) {
  s.winner=s.active; s.phase='roundEnded';
  if (!s.tieTeams) s.stars[s.active]+=s.config.base+s.config.perHidden*hidden;
  event(s,'winner',`Vince Squadra ${s.active+1}${s.tieTeams?' — spareggio':` (+${s.config.base+s.config.perHidden*hidden} ★)`}`,'hit');
}
export function applySpin(state, slot, time, motion = null) {
  if (state.phase !== 'ready' || !Number.isInteger(slot) || slot < 0 || slot >= ORDER.length) return null;
  const s = clone(state), code = ORDER[slot], team = s.active;
  let message, nextPhase = 'ready', tone = '';
  if (/^\d+$/.test(code)) {
    s.pendingValue = Number(code);
    message = `Squadra ${team + 1}: ${code} ★ per consonante`; tone = 'hit'; nextPhase = 'letter';
  } else if (code === 'P') { message = penalty(s, "P"); tone = 'miss'; }
  else if (code === 'B') { message = penalty(s, "B"); tone = 'miss'; }
  else if (code === 'J') {
    if (!s.tieTeams && team === s.config.flora && Object.keys(s.powers || {}).length < Object.keys(JOLLIES).length) { nextPhase='jollyChoice'; message='Flora sceglie un nuovo Jolly'; }
    else message='Jolly Flora non disponibile: gira ancora';
  } else { message = `Squadra ${team + 1}: MISTERO! Scopri la carta`; nextPhase = 'mystery'; }
  s.phase = 'spinning'; s.nextPhase = s.penalty ? 'penalty' : nextPhase; s.animationUntil = time + (motion?.duration ?? SPIN_MS);
  s.spinSeq += 1;
  s.lastSpin = { id: s.spinSeq, slot, code, team, ...(motion ? {motion} : {}) };
  s.wheelAngle = motion ? motion.angle : angleNorm(360-(slot+.5)*15);
  event(s, 'spin', message, tone, { code, team });
  return s;
}

export function finishSpin(state, time) {
  if (state.phase !== 'spinning' || time < state.animationUntil) return null;
  const s = clone(state);
  s.phase = s.nextPhase;
  if (s.phase === 'ready') s.turnId += 1;
  delete s.nextPhase; delete s.animationUntil;
  return s;
}

export function applyMystery(state, win, time) {
  if (state.phase !== 'mystery' || typeof win !== 'boolean') return null;
  const s = clone(state), team = s.active;
  let message, tone;
  if (win) {
    if (!s.tieTeams) s.stars[team] += 10;
    message = `MISTERO: Squadra ${team + 1} vince 10 ★`;
    tone = 'hit';
  } else {
    message = `MISTERO: ${penalty(s, "B")}`;
    tone = 'miss';
  }
  s.phase = 'mysteryReveal'; s.animationUntil = time + MYSTERY_MS;
  event(s, 'mystery', message, tone, { result: win ? '10 ★' : 'BANCAROTTA', team });
  return s;
}

export function finishMystery(state, time) {
  if (state.phase !== 'mysteryReveal' || time < state.animationUntil) return null;
  const s = clone(state); s.phase = s.penalty ? 'penalty' : 'ready'; s.turnId += 1;
  delete s.animationUntil;
  return s;
}

function isAllowedGuess(state, vowel) {
  return vowel ? state.phase === 'ready' && (state.freeVowel || state.stars[state.active] >= 5 || state.tieTeams) : ['letter','hint'].includes(state.phase);
}
export function guessLetter(state, phrase, raw, vowel = false) {
  const L = norm(String(raw || '').normalize('NFC').toUpperCase().trim());
  if (!/^[A-Z]$/.test(L) || !isAllowedGuess(state, vowel)) return null;
  if (vowel !== 'AEIOU'.includes(L)) return null;
  if ((state.tried || []).includes(L)) return null;
  const s = clone(state);
  if (vowel && !s.freeVowel && !s.tieTeams) s.stars[s.active] -= 5;
  if (vowel) delete s.freeVowel;
  s.tried = s.tried || []; s.tried.push(L);
  const full = phraseRows(phrase);
  const prev = s.board.rows;
  s.board.rows = maskRows(full, s.tried);
  const hits = full.join('').split('').filter(ch => letter(ch) && norm(ch) === L).length;
  s.board.found = s.board.rows.join('').split('').filter(ch => letter(ch)).length;
  if (s.phase === "hint" && !hits) return null;
  if (!vowel && !s.tieTeams) s.stars[s.active] += (s.pendingValue || 0) * hits * (s.double ? 2 : 1);
  delete s.pendingValue; delete s.double;
  if (hits) {
    if (s.board.found === s.board.total) {
      winRound(s,0);
    } else {
      s.phase = 'ready'; s.turnId += 1;
      event(s, 'letter', `${L}: ${hits} ${hits === 1 ? 'occorrenza' : 'occorrenze'} — Squadra ${s.active + 1} continua`, 'hit', { hit: true, letter: L });
    }
  } else {
    const prior = s.active;
    const msg = penalty(s,'letter'); s.phase = s.penalty ? 'penalty' : 'ready'; s.turnId += 1;
    event(s, 'letter', `${L}: non c’è! ${msg}`, 'miss', { hit: false, letter: L });
  }
  return s;
}

export function correctSolution(state, phrase) {
  if (!['ready', 'letter'].includes(state.phase) || (state.tieTeams && !state.tieTeams.includes(state.active))) return null;
  const s = clone(state);
  const rows = phraseRows(phrase);
  s.board.rows = rows; s.board.found = s.board.total;
  winRound(s,state.board.total-state.board.found);
  return s;
}
export function revealSolution(state, phrase) {
  if (!['ready', 'letter'].includes(state.phase)) return null;
  const s = clone(state);
  s.board.rows = phraseRows(phrase); s.board.found = s.board.total;
  s.winner = null; s.phase = 'roundEnded';
  event(s, 'reveal', 'Frase svelata: nessun vincitore della manche');
  return s;
}
export function wrongSolution(state) {
  if (!['ready', 'letter'].includes(state.phase)) return null;
  const s = clone(state);
  nextTeam(s); s.phase='ready'; s.turnId++; delete s.pendingValue; delete s.double; delete s.freeVowel; event(s, 'wrong', 'Frase sbagliata! Cambio turno', 'miss');
  return s;
}
export function adjustStars(state, team, delta) {
  if (state.tieTeams || state.phase === 'setup' || state.phase === 'gameEnded' || state.phase === 'spinning' || state.phase === 'mysteryReveal') return null;
  if (![0, 1, 2].includes(team) || !Number.isInteger(delta)) return null;
  const s = clone(state);
  s.stars[team] = Math.max(0, s.stars[team] + delta);
  event(s, 'correction', `Correzione stelle: Squadra ${team + 1} → ${s.stars[team]} ★`);
  return s;
}
export function canSetActive(state, team) {
  return ['ready', 'letter'].includes(state.phase) && [0,1,2].includes(team) && (!state.tieTeams || state.tieTeams.includes(team));
}
export function setActive(state, team) {
  if (!canSetActive(state, team)) return null;
  const s = clone(state); s.active = team; s.turnId += 1;
  // Restituisce soltanto i poteri attivati ma non ancora sfruttati.
  if (state.active === state.config.flora) {
    if (s.freeVowel) s.powers.vowel = 'owned';
    if (s.double) s.powers.double = 'owned';
    s.jolly[s.config.flora] = Object.values(s.powers).includes('owned');
  }
  delete s.freeVowel; delete s.double; delete s.pendingValue;
  s.phase = 'ready';
  event(s, 'correction', `Turno corretto: Squadra ${team + 1}`);
  return s;
}
export function undoLetter(state, phrase, raw) {
  if (!['ready', 'letter'].includes(state.phase)) return null;
  const L = norm(String(raw || '').toUpperCase().trim());
  if (!(state.tried || []).includes(L)) return null;
  const s = clone(state);
  s.tried = s.tried.filter(ch => ch !== L);
  s.board.rows = maskRows(phraseRows(phrase), s.tried);
  s.board.found = s.board.rows.join('').split('').filter(letter).length;
  event(s, 'correction', `Lettera ${L} rimossa: controllare punti e turno`);
  return s;
}
export function finishGame(state) {
  if (state.phase !== 'roundEnded') return null;
  const s = clone(state), max = Math.max(...s.stars);
  if (s.tieTeams && s.winner != null && !s.tieTeams.includes(s.winner)) return null;
  const winners = s.tieTeams ? (s.winner != null ? [s.winner] : s.tieTeams) : [0, 1, 2].filter(i => s.stars[i] === max);
  if (winners.length > 1) { s.tieTeams=winners; s.phase="tiePending"; event(s,"tie","Parità: serve una frase di spareggio"); return s; }
  s.phase = 'gameEnded'; s.finalWinners = winners;
  event(s, 'final', winners.length === 1
    ? `Vince la partita Squadra ${winners[0] + 1} con ${s.stars[winners[0]]} ★!`
    : `Parità finale tra ${winners.map(i => 'Squadra ' + (i + 1)).join(' e ')}: ${max} ★!`, 'hit');
  return s;
}

export function startTie(state,phrase) { if(state.phase!=='tiePending') return null; const s=clone(state); s.round++; s.active=s.tieTeams[0]; s.phase='ready'; s.turnId++; s.tried=[]; s.board=boardFor(phrase); delete s.winner; delete s.pendingValue; delete s.freeVowel; delete s.double; event(s,'round','Spareggio: vince chi indovina'); return s; }
