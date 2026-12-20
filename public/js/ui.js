export const $ = id => document.getElementById(id);
export function showConnection(el, ok) {
  el.textContent = ok ? '● Online' : '● Offline · comandi sospesi';
  el.classList.toggle('offline', !ok);
}
export function showScores(container, state) {
  container.textContent = '';
  for (let i = 0; i < 3; i++) {
    const e = document.createElement('div');
    e.className = 'scorebox' + (state.active === i ? ' active' : '');
    const name = document.createElement('strong'); name.textContent = `Squadra ${i + 1}`;
    const value = document.createElement('b'); value.textContent = `${state.stars[i]} ★`;
    const token = document.createElement('em'); token.textContent = state.jolly[i] ? ' · JOLLY FLORA' : '';
    e.append(name, value, token); container.appendChild(e);
  }
}
export function visiblePhase(state) {
  if (!state) return 'Caricamento…';
  const team = `Squadra ${state.active + 1}`;
  return ({ setup: 'In attesa del conduttore', ready: `${team} · GIRA!`,
    spinning: 'La ruota sta girando…', letter: `${team} · In attesa di una lettera`,
    mystery: `${team} · Scopri il Mistero!`, mysteryReveal: 'Rivelazione Mistero…',
    jollyChoice:'Flora sceglie un Jolly', penalty:'Flora decide se usare un Jolly', hint:'Il conduttore sceglie una consonante', tiePending:'Spareggio in attesa', roundEnded: 'Manche terminata', gameEnded: 'Partita terminata' })[state.phase] || 'In attesa…';
}
