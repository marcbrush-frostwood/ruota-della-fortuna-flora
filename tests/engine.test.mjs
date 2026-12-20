import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { initialState, startRound, applySpin, finishSpin, applyMystery, finishMystery, guessLetter, correctSolution, revealSolution, wrongSolution, adjustStars, setActive, undoLetter, finishGame, chooseJolly, useJolly, startTie, activateJolly, phraseRows, ORDER, SPIN_MS, MYSTERY_MS } from '../public/js/engine.js';
const phrases = JSON.parse(fs.readFileSync(new URL('../seed/phrases.json', import.meta.url), 'utf8'));
const start = (i = 0, s = initialState()) => startRound(s, phrases[i], i);
const settle = s => finishSpin(s, s.animationUntil + 1);
const spin = (s, code) => {
  const i = ORDER.indexOf(code); assert.notEqual(i, -1); return applySpin(s, i, 1000);
};

test('originali: 10 frasi tutte impaginabili in 4 righe 14 colonne senza perdite', () => {
  for (const p of phrases) {
    const rows = phraseRows(p);
    assert.equal(rows.length, 4);
    assert.ok(rows.every(r => r.length === 14));
    const all = rows.join('').replace(/\s/g, '').toUpperCase();
    const phrase = p.p.replace(/\s/g, '').toUpperCase();
    assert.equal(all, phrase);
  }
});
test('partenza Flora e successiva alla vincitrice',()=>{let s=start(0,initialState({flora:2})); assert.equal(s.active,2); s=correctSolution(s,phrases[0]); assert.equal(s.stars[2],20+2*s.board.total); assert.equal(start(1,s).active,0);});
test('stelle per occorrenza, blocco doppio giro e vocali',()=>{let s=spin(start(),'3'); assert.equal(s.stars[0],0); assert.equal(spin(s,'3'),null); s=settle(s); assert.equal(guessLetter(s,phrases[0],'E'),null); let r=guessLetter(s,phrases[0],'T'); assert.equal(r.stars[0],3*r.board.found); assert.equal(guessLetter(r,phrases[0],'T'),null);});
test('Jolly esclusivo, scelta unica, immunità volontaria',()=>{let s=settle(spin(start(),'J')); assert.equal(s.phase,'jollyChoice'); s=chooseJolly(s,'immunity'); s=settle(spin(s,'J')); assert.equal(chooseJolly(s,'immunity'),null); s=chooseJolly(s,'bonus'); s=useJolly(s,'bonus'); assert.equal(s.stars[0],20); s=settle(spin(s,'B')); assert.equal(s.phase,'penalty'); s=useJolly(s,'immunity'); assert.equal(s.stars[0],20); assert.equal(s.active,0); assert.equal(s.powers.immunity,'used'); s=settle(spin(s,'B')); assert.equal(s.stars[0],0); assert.equal(s.active,1); assert.equal(settle(spin(s,'J')).phase,'ready');});
test('Mistero positivo assegna 10, è deciso solo dopo Scopri', () => {
  const m = settle(spin(start(), 'M'));
  assert.equal(m.phase, 'mystery');
  assert.equal(m.lastEvent.result, undefined);
  const won = applyMystery(m, true, 4000);
  assert.equal(won.stars[0], 10);
  assert.equal(won.lastEvent.result, '10 ★');
  assert.equal(finishMystery(won, 4000 + MYSTERY_MS).phase, 'ready');
});
test('comprare vocale costa 5, le ripetute non costano niente', () => {
  const s = start();
  assert.equal(guessLetter(s, phrases[0], 'E', true), null);
  const paid = adjustStars(s, 0, 5);
  assert.equal(guessLetter(paid, phrases[0], 'X', true), null);
  const result = guessLetter(paid, phrases[0], 'E', true);
  assert.equal(result.stars[0], 0); assert.equal(result.active, 0);
  assert.equal(guessLetter(result, phrases[0], 'E', true), null);
});
test('correzione lettera, turno e stelle non richiede reset', () => {
  const s = settle(spin(start(), '2'));
  const guessed = guessLetter(s, phrases[0], 'K');
  const undo = undoLetter(guessed, phrases[0], 'K');
  assert.equal(undo.tried.includes('K'), false);
  assert.equal(undo.board.found, 0);
  assert.equal(setActive(undo, 2).active, 2);
  assert.equal(adjustStars(undo, 0, -99).stars[0], 0);
});
test('soluzione errata e spareggio',()=>{let s=start(); assert.equal(wrongSolution(s).active,1); s=revealSolution(s,phrases[0]); s=finishGame(s); assert.equal(s.phase,'tiePending'); s=startTie(s,phrases[1]); s=correctSolution(s,phrases[1]); s=finishGame(s); assert.deepEqual(s.finalWinners,[0]);});
test('isolamento frasi: nella vista pubblica ci sono solo caselle mascherate', () => {
  const s = start();
  assert.ok(s.board.rows.join('').includes('_'));
  assert.equal(JSON.stringify(s).includes('KETCHUP'), false);
  assert.equal(JSON.stringify(s).includes('crimine'), false);
});

test('la prima lettera funziona anche se Firebase omette l’array tried vuoto', () => {
  const s = settle(spin(start(), '1'));
  delete s.tried; // RTDB non conserva gli array vuoti
  const r = guessLetter(s, phrases[0], 'H');
  assert.ok(r); assert.deepEqual(r.tried, ['H']);
});

test('Jolly straordinario: conserva giro, punteggio e fase',()=>{
 let s=settle(spin(start(),'3')); const before=structuredClone(s);
 s=activateJolly(s); assert.equal(s.phase,'jollyChoice'); assert.equal(activateJolly(s),null);
 assert.equal(s.turnId,before.turnId+1); s=chooseJolly(s,'double');
 assert.equal(s.phase,'letter'); assert.equal(s.pendingValue,3); assert.deepEqual(s.stars,before.stars); assert.deepEqual(s.lastSpin,before.lastSpin);
 s=useJolly(s,'double'); const r=guessLetter(s,phrases[0],'T'); assert.equal(r.stars[0],6*r.board.found);
});
test('Jolly straordinario: vincoli e ripresa Mistero',()=>{
 assert.equal(activateJolly(initialState()),null); assert.equal(activateJolly(spin(start(),'3')),null);
 assert.equal(activateJolly({...start(),active:1}),null); assert.equal(activateJolly({...start(),tieTeams:[0,1]}),null);
 let s=settle(spin(start(),'M')); s=chooseJolly(activateJolly(s),'bonus'); assert.equal(s.phase,'mystery');
 assert.equal(chooseJolly(activateJolly(s),'bonus'),null);
 assert.equal(activateJolly({...start(),powers:Object.fromEntries(['immunity','double','retry','vowel','bonus','hint','super'].map(k=>[k,'used']))}),null);
});
