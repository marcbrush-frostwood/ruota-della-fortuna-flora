import { manualPlan, wheelAngle } from './physics.js';
import { configured, auth, db, refs, connectionWatch, onAuthStateChanged, signInWithEmailAndPassword, signOut, get, ref, onValue, remove, transact } from './cloud.js';
import { ORDER, initialState, startRound, applySpin, finishSpin, applyMystery, finishMystery, guessLetter, correctSolution, revealSolution, wrongSolution, adjustStars, setActive, undoLetter, finishGame, chooseJolly, useJolly, startTie, canActivateJolly, activateJolly, cancelHint, canSetActive } from './engine.js';
import { $, visiblePhase } from './ui.js';

let online = false, verified = false, state = null, phrases = null;
let spinRequest = null, mysteryRequest = null, processingSpin = false, processingMystery = false;
let tiePhrase = null;
let subs = [], timer = null, lastEventId = null, authSeq = 0;
function feedback(message, error = false) { $('feedback').textContent = message; $('feedback').classList.toggle('error', error); }
function readableError(e) { return e?.message || String(e); }
function canWrite() { if (!verified || !online || !state || !phrases) { feedback('Connessione, dati o autorizzazione non disponibili.', true); return false; } return true; }
function currentPhrase(s) { return (s.tieTeams ? tiePhrase : phrases?.[s.round]) || null; }
function secureIndex(limit) {
  // Riduzione senza bias per 24 spicchi; Fisher-Yates non serve.
  const max = Math.floor(4294967296 / limit) * limit;
  const a = new Uint32Array(1); do { crypto.getRandomValues(a); } while (a[0] >= max);
  return a[0] % limit;
}
async function write(change, quiet = false) {
  if (!canWrite()) return false;
  try {
    const done = await transact(change);
    if (!done && !quiet) feedback('Azione non applicata: il turno potrebbe essere già cambiato.', true);
    return done;
  } catch (e) { feedback('Scrittura non riuscita: ' + readableError(e), true); return false; }
}

function draw() {
  if (!verified) return;
  $('round').textContent = !state || state.phase === 'setup' ? 'Partita da iniziare' : state.tieTeams ? 'Spareggio' : `Manche ${state.round + 1} di ${state.config.rounds}`;
  $('phase').textContent = visiblePhase(state);
  const p = currentPhrase(state || {});
  $('solution').textContent = p ? p.p : 'Partita non ancora iniziata';
  $('clue').textContent = p ? `Indizio: ${p.c}` : '';
  $('teams').textContent = '';
  if (!state) return;
  for (let i = 0; i < 3; i++) {
    const el = document.createElement('div'); el.className = 'team' + (state.active === i ? ' active' : '');
    const h = document.createElement('h4'); h.textContent = `Squadra ${i + 1}`;
    const b = document.createElement('strong'); b.textContent = `${state.stars[i]} ★`;
    const j = document.createElement('span'); j.className = 'jolly'; j.textContent = state.jolly[i] ? '★ Jolly Flora' : '—';
    const corrections = document.createElement('div'); corrections.className = 'corrections';
    for (const delta of [-5, -1, 1, 5]) {
      const button = document.createElement('button'); button.textContent = (delta > 0 ? '+' : '') + delta;
      button.title = `Modifica stelle Squadra ${i + 1} di ${delta}`;
      button.disabled = !online || !!state.tieTeams || !['ready', 'letter', 'mystery', 'roundEnded'].includes(state.phase);
      button.addEventListener('click', () => write(s => adjustStars(s, i, delta)));
      corrections.appendChild(button);
    }
    const choose = document.createElement('button'); choose.className = 'choose'; choose.textContent = 'Dai il turno';
    choose.disabled = !online || !canSetActive(state, i);
    choose.addEventListener('click', () => write(s => setActive(s, i)));
    el.append(h, b, j, corrections, choose); $('teams').appendChild(el);
  }
  $('tried').textContent = `Lettere provate: ${(state.tried || []).join(' · ') || '—'}`;
  const phase = state.phase;
  $('activate-jolly').disabled = !online || !canActivateJolly(state);
  $('cancel-hint').hidden = phase !== 'hint';
  $('cancel-hint').disabled = !online || phase !== 'hint';
  $('try').disabled = !online || !['letter','hint'].includes(phase);
  $('buy').disabled = !online || phase !== 'ready' || (state.stars[state.active] < 5 && !state.freeVowel && !state.tieTeams);
  $('undo').disabled = !online || !['ready', 'letter'].includes(phase) || !(state.tried || []).length;
  $('start').hidden = phase !== 'setup';
  $('correct').disabled = !online || !['ready', 'letter'].includes(phase);
  $('wrong').disabled = $('correct').disabled;
  $('reveal').disabled = $('correct').disabled;
  $('next').hidden = !['roundEnded','tiePending'].includes(phase);
  $('settings').hidden = phase !== 'setup';
  $('spin-mode').value = state.config.spinMode || 'manual';
  $('spin-mode').disabled = !online || !['setup','ready','roundEnded'].includes(phase);
  $('next').disabled = !online;
  $('next').textContent = phase === 'tiePending' ? 'Avvia spareggio' : state.round >= state.config.rounds - 1 ? 'Mostra classifica finale' : 'Manche successiva';
  $('reset').disabled = !online;
}

function onState(data) {
  state = data;
  draw();
  if (data && lastEventId !== null && lastEventId !== data.lastEvent?.id) {
    feedback(data.lastEvent?.message || 'Stato aggiornato', false);
  }
  if (data) lastEventId = data.lastEvent?.id;
  scheduleSettling(); processRequests();
}
function scheduleSettling() {
  clearTimeout(timer);
  if (!online || !verified || !state) return;
  const s = state;
  if (s.phase !== 'spinning' && s.phase !== 'mysteryReveal') return;
  const ms = Math.max(0, (s.animationUntil || 0) - Date.now());
  timer = setTimeout(async () => {
    await write(x => s.phase === 'spinning' ? finishSpin(x, Date.now()) : finishMystery(x, Date.now()), true);
  }, ms + 40);
}
function processRequests() {
  if (!online || !verified || !state) return;
  if (spinRequest && !processingSpin) {
    processingSpin = true;
    (async () => {
      try {
        if (state.phase === 'ready' && state.turnId === spinRequest.turnId) {
          const req = {...spinRequest};
          const randomSlot = req.mode === 'auto' ? secureIndex(ORDER.length) : null;
          await write(s => {
            if(s.turnId !== req.turnId || s.phase !== 'ready') return null;
            if((s.config.spinMode || 'manual') === 'auto' && req.mode === 'auto') return applySpin(s, randomSlot, Date.now());
            const plan = manualPlan(s, req);
            return plan ? applySpin(s, plan.slot, Date.now(), {start:wheelAngle(s),drag:req.drag,speed:req.speed,duration:plan.duration,angle:plan.angle}) : {...s,turnId:s.turnId+1};
          }, true);
        }
        // Request univoca per turno; se obsoleta si elimina senza assegnare premi.
        await remove(refs.spinRequest);
      } catch (e) { feedback('Richiesta giro: ' + readableError(e), true); }
      finally { processingSpin = false; }
    })();
  }
  if (mysteryRequest && !processingMystery) {
    processingMystery = true;
    (async () => {
      try {
        if (state.phase === 'mystery' && state.spinSeq === mysteryRequest.spinSeq) {
          const win = secureIndex(2) === 0;
          await write(s => s.spinSeq === mysteryRequest.spinSeq ? applyMystery(s, win, Date.now()) : null, true);
        }
        await remove(refs.mysteryRequest);
      } catch (e) { feedback('Richiesta Mistero: ' + readableError(e), true); }
      finally { processingMystery = false; }
    })();
  }
}
function unsubscribeAll() { clearTimeout(timer); subs.forEach(stop => stop()); subs = []; verified = false; state = null; phrases = null; }
async function openConsole(user) {
  const seq = ++authSeq; unsubscribeAll();
  try {
    const role = await get(ref(db, `conductors/${user.uid}`));
    if (seq !== authSeq) return;
    if (role.val() !== true) { $('login-error').textContent = 'Utente autenticato ma non abilitato alla conduzione.'; await signOut(auth); return; }
    verified = true;
    $('login').hidden = true; $('console').hidden = false;
    subs.push(connectionWatch(ok => {
      online = ok;
      $('conn').textContent = ok ? '● Online' : '● Offline'; $('conn').classList.toggle('offline', !ok);
      draw(); if (ok) { scheduleSettling(); processRequests(); }
    }));
    subs.push(onValue(refs.private, snap => {
      phrases = snap.val(); draw();
      if (!Array.isArray(phrases) || !phrases.length) feedback('Frasi riservate mancanti: importare il file iniziale.', true);
    }, e => feedback('Non posso leggere le frasi: ' + readableError(e), true)));
    subs.push(onValue(refs.public, snap => onState(snap.val()), e => feedback('Non posso leggere la partita: ' + readableError(e), true)));
    subs.push(onValue(ref(db, `games/${refs.public.parent.key}/private/tiePhrase`), snap => { tiePhrase=snap.val(); draw(); }));
    subs.push(onValue(refs.jollyRequest, async snap => { const r=snap.val(); if(!r || !online) return; await write(s=>s.turnId===r.turnId ? (s.phase==='jollyChoice'?chooseJolly(s,r.key):useJolly(s,r.key,currentPhrase(s))) : null,true); await remove(refs.jollyRequest); }));
    subs.push(onValue(refs.spinRequest, snap => { spinRequest = snap.val(); processRequests(); }, e => feedback('Richieste di giro: ' + readableError(e), true)));
    subs.push(onValue(refs.mysteryRequest, snap => { mysteryRequest = snap.val(); processRequests(); }, e => feedback('Richieste Mistero: ' + readableError(e), true)));
  } catch (e) { $('login-error').textContent = 'Accesso non disponibile: ' + readableError(e); }
}
$('login-form').addEventListener('submit', async e => {
  e.preventDefault(); $('login-error').textContent = '';
  if (!configured) { $('login-error').textContent = 'Firebase non configurato: vedere README.'; return; }
  try { await signInWithEmailAndPassword(auth, $('email').value, $('password').value); $('password').value = ''; }
  catch (err) { $('login-error').textContent = 'Accesso non riuscito: ' + readableError(err); }
});
$('logout').addEventListener('click', async () => { unsubscribeAll(); await signOut(auth); });
$('guess').addEventListener('submit', async e => {
  e.preventDefault();
  const L = $('letter').value.trim().toUpperCase();
  if ((state?.tried || []).includes(L)) return feedback('Lettera già provata: nessuna modifica.', true);
  if (!/^[A-ZÀ-Ú]$/.test(L)) return feedback('Inserire una sola lettera.', true);
  const done = await write(s => guessLetter(s, currentPhrase(s), L));
  if (done) $('letter').value = '';
});
$('buy').addEventListener('click', async () => {
  const L = $('letter').value.trim().toUpperCase();
  if (!'AEIOU'.includes(L) || L.length !== 1) return feedback('Per comprare una vocale inserisci A, E, I, O o U.', true);
  if ((state?.tried || []).includes(L)) return feedback('Lettera già provata: nessuna stella spesa.', true);
  const done = await write(s => guessLetter(s, currentPhrase(s), L, true));
  if (done) $('letter').value = '';
});
$('undo').addEventListener('click', () => {
  const L = $('letter').value.trim().toUpperCase();
  if (!L) return feedback('Scrivi la lettera da rimuovere nel campo.', true);
  if (!window.confirm(`Rimuovere la lettera ${L}? Il turno e le stelle non vengono automaticamente ricalcolati.`)) return;
  write(s => undoLetter(s, currentPhrase(s), L));
});
$('spin-mode').addEventListener('change', e => { const mode=e.target.value; write(s => ['setup','ready','roundEnded'].includes(s.phase) ? {...s,turnId:s.turnId+1,config:{...s.config,spinMode:mode}} : null); });
$('start').addEventListener('click', () => write(s => phrases?.[s.round + 1] ? startRound({...s,config:{...s.config,flora:Number($('flora').value),rounds:Math.min(phrases.length,Math.max(1,Number($('rounds').value)||10))}}, phrases[s.round + 1], s.round + 1) : null));
$('correct').addEventListener('click', () => {
  if (window.confirm(`Confermi la frase indovinata dalla Squadra ${state.active + 1}?`)) write(s => correctSolution(s, currentPhrase(s)));
});
$('wrong').addEventListener('click', () => write(wrongSolution));
$('reveal').addEventListener('click', () => {
  if (window.confirm('Svelare la frase senza assegnare un vincitore?')) write(s => revealSolution(s, currentPhrase(s)));
});
$('next').addEventListener('click', () => write(s => {
  if(s.phase==='tiePending') { if(!tiePhrase) { feedback('Importare una frase di spareggio riservata.',true); return null; } return startTie(s,tiePhrase); }
  if (s.round >= s.config.rounds - 1) return finishGame(s);
  return startRound(s, phrases[s.round + 1], s.round + 1);
}));
$('reset').addEventListener('click', () => {
  if (window.confirm('Vuoi cancellare TUTTI i punteggi e tornare alla prima manche?') && window.confirm('Ultima conferma: ricominciare tutta la partita?')) {
    write(() => initialState());
  }
});
if (!configured) $('login-error').textContent = 'Configura Firebase in public/js/firebase-config.js prima di pubblicare.';
else onAuthStateChanged(auth, user => {
  if (user && !user.isAnonymous) openConsole(user);
  else { ++authSeq; unsubscribeAll(); $('login').hidden = false; $('console').hidden = true; }
});

$('activate-jolly').addEventListener('click', async () => {
  if (!canActivateJolly(state) || !canWrite()) return;
  const turn = state.turnId, phase = state.phase;
  if (!confirm('Offrire a Flora la scelta di un nuovo Jolly?')) return;
  await write(s => s.turnId === turn && s.phase === phase ? activateJolly(s) : null);
});

$('cancel-hint').addEventListener('click', () => write(cancelHint));
