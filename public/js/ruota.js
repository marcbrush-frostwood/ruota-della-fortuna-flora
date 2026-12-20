import { trajectory, wheelAngle, norm, MAX_SPEED } from './physics.js';
import { anonymous, auth, configured, connectionWatch, requestSpin, requestMystery, requestJolly, subscribe } from './cloud.js';
import { ORDER, SPIN_MS, JOLLIES } from './engine.js';
import { $, showConnection, visiblePhase } from './ui.js';

const STYLE = { '1': ['#b6cbe6', '#0d1a3a'], '2': ['#2d6fd6', '#fff'], '3': ['#15804a', '#fff'], '4': ['#1e9bd8', '#fff'], '5': ['#7b3fe4', '#fff'], '10': ['#ff8a1f', '#1d1400'], P: ['#0b2250', '#eaf0fb'], B: ['#e5484d', '#fff'], J: ['#f3b82b', '#1d1400'], M: ['#ffffff', '#0d1a3a'] };
const LABEL = { P: 'PASSA', B: 'BANCAROTTA', J: 'JOLLY FLORA', M: 'MISTERO' };
const rot = $('rot'), ptr = $('ptr');
let live = null, online = false, inFlight = false, animating = false, theta = 0;
let pendingTurn = null;
let seenSpin = null, seenMystery = null, ac = null, toastTimer = 0;
const pt = (a, r) => { const t = a * Math.PI / 180; return (r * Math.sin(t)).toFixed(2) + ' ' + (-r * Math.cos(t)).toFixed(2); };
(function buildWheel() {
  let h = '';
  ORDER.forEach((code, i) => {
    const a0 = i * 15, a1 = a0 + 15, mid = a0 + 7.5;
    const [bg, fg] = STYLE[code], num = /^\d+$/.test(code);
    h += `<path class="w" d="M0 0L${pt(a0, 100)}A100 100 0 0 1 ${pt(a1, 100)}Z" fill="${bg}" stroke="#07112b" stroke-width=".8"/>`;
    h += `<text transform="rotate(${mid - 90})" x="91" y="${num ? 4.6 : 3.6}" text-anchor="end" font-size="${num ? 13 : 10}" fill="${fg}">${num ? code + '★' : LABEL[code]}</text>`;
  });
  for (let i = 0; i < 24; i++) {
    const p = pt(i * 15, 101).split(' ');
    h += `<circle cx="${p[0]}" cy="${p[1]}" r="1.9" fill="#f3b82b"/>`;
  }
  rot.innerHTML = h;
})();
for (let i = 0; i < 3; i++) {
  const el = document.createElement('div'); el.className = 'team';
  el.innerHTML = `<span class="tname">Squadra ${i + 1}</span><div class="pot"><b>0</b><span>★</span></div><span class="jolly">Jolly Flora</span>`;
  $('teams').appendChild(el);
}
function toast(big, small, tone = '') {
  clearTimeout(toastTimer);
  $('toast').textContent = '';
  const a = document.createElement('small'); a.textContent = small;
  const b = document.createElement('b'); b.textContent = big;
  $('toast').append(a, b); $('toast').dataset.tone = tone; $('toast').hidden = false;
  $('toast').style.animation = 'none'; void $('toast').offsetWidth; $('toast').style.animation = '';
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3200);
}
let tickTimer;
function tick() {
  clearTimeout(tickTimer);
  try { navigator.vibrate?.(5); } catch (_) {}
  ptr.setAttribute('transform', 'rotate(-16 0 -107)');
  tickTimer = setTimeout(() => ptr.setAttribute('transform', 'rotate(0 0 -107)'), 60);
  if (!ac) return;
  try {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = 'triangle'; o.frequency.value = 880 + Math.random() * 90;
    g.gain.setValueAtTime(.07, t); g.gain.exponentialRampToValueAtTime(.0001, t + .04);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .05);
  } catch (_) { /* audio facoltativo */ }
}
function alignTo(slot) {
  theta = (360 - (slot + .5) * 15) % 360;
  rot.setAttribute('transform', `rotate(${theta})`);
}
function spinTo(slot, motion, until) {
  if (animating) return;
  animating = true;
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {} }
  if (ac?.state === 'suspended') ac.resume().catch(() => {});
  $('toast').hidden = true;
  const plan = motion && trajectory(motion.start,motion.drag,motion.speed);
  const start = theta, desired = (360 - (slot + .5) * 15) % 360;
  const extra = (desired - ((start % 360) + 360) % 360 + 360) % 360;
  const total = 5 * 360 + extra;
  let t0 = null, lastIndex = -1, lastTick = 0;
  function frame(t) {
    if (t0 === null) t0 = t;
    const duration = plan?.duration || SPIN_MS;
    const p = Math.min(1, Math.max(0, (Date.now() - (until - duration)) / duration));
    if(plan) { const i=p*(plan.samples.length-1), j=Math.floor(i); theta=plan.samples[j]+((plan.samples[j+1]??plan.samples[j])-plan.samples[j])*(i-j); }
    else theta = start + total * (1 - (1 - p) ** 3.6);
    rot.setAttribute('transform', `rotate(${theta.toFixed(2)})`);
    const idx = Math.floor((((-theta) % 360) + 360) % 360 / 15);
    if (idx !== lastIndex && t - lastTick > 32) { lastIndex = idx; lastTick = t; tick(); }
    if (p < 1) requestAnimationFrame(frame);
    else {
      theta=motion?.angle ?? norm(theta); rot.setAttribute('transform',`rotate(${theta})`);
      animating = false; inFlight = false;
      if (live?.lastSpin?.slot === slot) {
        const ev = live.lastEvent;
        toast(LABEL[ORDER[slot]] || ORDER[slot] + ' ★', ev?.message || `Squadra ${live.lastSpin.team + 1}`, ev?.tone);
      }
      draw();
    }
  }
  requestAnimationFrame(frame);
}
function showMystery(state) {
  const isCard = state.phase === 'mystery' || state.phase === 'mysteryReveal';
  // Durante la rotazione il risultato Mistero non è ancora visibile.
  $('modal').hidden = !isCard || animating;
  if (!isCard || animating) return;
  const revealed = state.phase === 'mysteryReveal';
  if (!revealMode || revealMode !== state.spinSeq) {
    $('panel').innerHTML = `<h2>Mistero</h2><p>Squadra ${state.lastSpin?.team + 1}: che cosa si nasconde?</p><div class="card" id="card"><div class="in"><div class="f f1">?</div><div class="f f2" id="cardback"></div></div></div><div class="row" id="mrow"><button class="btn primary" id="discover" type="button">Scopri</button></div>`;
    revealMode = state.spinSeq;
    $('discover').addEventListener('click', askMystery);
  }
  if (revealed) {
    $('cardback').textContent = state.lastEvent?.result || '?';
    $('cardback').style.fontSize = state.lastEvent?.result === '10 ★' ? '6cqw' : '2.1cqw';
    $('card').classList.add('flip');
    $('mrow').textContent = state.lastEvent?.message || '';
  } else {
    $('card').classList.remove('flip');
    const button = $('discover'); if (button) button.disabled = !online || inFlight;
  }
}
let revealMode = null;
function draw() {
  const s = live;
  if (!s) return;
  for (let i = 0; i < 3; i++) {
    const team = $('teams').children[i];
    team.classList.toggle('sel', s.active === i);
    team.querySelector('.pot b').textContent = s.stars[i];
    team.querySelector('.jolly').classList.toggle('on', !!s.jolly[i]);
  }
  $('instruction').textContent = online ? visiblePhase(s) : 'Connessione assente · gioco sospeso';
  const canSpin = online && s.phase === 'ready' && !inFlight && !animating;
  const manual=(s.config.spinMode||'manual')==='manual';
  if(canSpin && manual) $('instruction').textContent=`Squadra ${s.active+1} · Trascina e lancia in senso orario`;
  $('wheel').classList.toggle('manual-ready',canSpin && manual); 
  $('hub').classList.toggle('locked', !canSpin || manual);
  $('hub').setAttribute('aria-disabled', String(!canSpin || manual));
  $('hubt').textContent = canSpin ? (manual?'LANCIA':'GIRA') : '…';
  showMystery(s);
  const box=$('jolly-controls'); box.replaceChildren();
  if(s.active===s.config.flora && !s.tieTeams && !animating && ['ready','letter','penalty','jollyChoice'].includes(s.phase)) {
    const keys=s.phase==='jollyChoice'?Object.keys(JOLLIES).filter(k=>!s.powers?.[k]):s.phase==='penalty'?[s.penalty==='letter'?'retry':'immunity','super','decline'].filter(k=>k==='decline'||s.powers?.[k]==='owned'):Object.keys(JOLLIES).filter(k=>s.powers?.[k]==='owned'&&(s.phase==='letter'?k==='double':['vowel','bonus','hint'].includes(k)));
    for(const k of keys) { const b=document.createElement('button'); b.className='btn primary'; b.textContent=k==='decline'?'Accetta penalità':JOLLIES[k]; b.disabled=!online; b.onclick=async()=>{b.disabled=true;try{await requestJolly(s.turnId,k,auth.currentUser.uid);}catch(e){b.disabled=false;toast('Attenzione',e.message,'miss');}};box.append(b); }
  }
  const inventory=Object.entries(s.powers||{}).map(([k,v])=>JOLLIES[k]+(v==='used'?' (usato)':' (acquisito)')).join(' · '); $('inventory').textContent=inventory;

}
function update(state) {
  const initial = live === null;
  // Un reset della partita azzera gli ID: altrimenti il giro 1 non verrebbe animato.
  if (state?.phase === 'setup' && live?.phase !== 'setup') {
    seenSpin = null; seenMystery = null; revealMode = null; inFlight = false;
    theta = 0; rot.setAttribute('transform', 'rotate(0)');
  }
  if(gesture && (!state || state.turnId!==gesture.turn || state.phase!=='ready')) cancelGesture();
  if(inFlight && pendingTurn !== null && state?.turnId !== pendingTurn) { inFlight=false; pendingTurn=null; if(state){theta=wheelAngle(state);rot.setAttribute('transform',`rotate(${theta})`);} }
  if (state?.lastEvent?.type === 'hintUnavailable' && (live?.lastEvent?.id !== state.lastEvent.id)) toast('Aiutino', state.lastEvent.message, 'miss');
  live = state;
  if (!state) { $('instruction').textContent = 'Partita non inizializzata'; return; }
  const spin = state.lastSpin;
  if (spin && spin.id !== seenSpin) {
    seenSpin = spin.id;
    revealMode = null;
    if (state.phase === 'spinning') spinTo(spin.slot,spin.motion,state.animationUntil);
    else { theta=wheelAngle(state); rot.setAttribute('transform',`rotate(${theta})`); }
    inFlight = false;
  }
  if (state.phase !== 'ready' && state.phase !== 'mystery') inFlight = false;
  // Evita la carta rivelata una seconda volta dopo un refresh.
  if (state.lastEvent?.type === 'mystery' && state.lastEvent?.id !== seenMystery) {
    seenMystery = state.lastEvent.id;
    if (!initial) toast(state.lastEvent.result, state.lastEvent.message, state.lastEvent.tone);
  }
  if(!spin && !animating && !gesture) {theta=wheelAngle(state);rot.setAttribute('transform',`rotate(${theta})`);}
  draw();
}
async function askSpin(launch = {mode:'auto'}) {
  if (!online || inFlight || animating || live?.phase !== 'ready' || (live.config.spinMode||'manual')!==launch.mode) return;
  inFlight = true; pendingTurn=live.turnId; draw();
  try {
    await requestSpin(live.turnId, auth.currentUser.uid, launch);
    setTimeout(() => { if (inFlight && live?.phase === 'ready') toast('Richiesta inviata', 'In attesa che il conduttore convalidi il giro…'); }, 3800);
  }
  catch (e) { inFlight = false; theta=wheelAngle(live);rot.setAttribute('transform',`rotate(${theta})`); toast('Attenzione', 'Giro non accettato: sincronizzazione da verificare', 'miss'); draw(); }
}
async function askMystery() {
  if (!online || inFlight || live?.phase !== 'mystery') return;
  inFlight = true; draw();
  try { await requestMystery(live.spinSeq, auth.currentUser.uid); }
  catch (e) { inFlight = false; toast('Attenzione', 'Carta non accettata: riprova', 'miss'); draw(); }
}
$('hub').addEventListener('click', () => askSpin());
$('hub').addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); askSpin(); }
});
document.addEventListener('keydown', e => {
  if (e.code === 'Space' && $('modal').hidden && e.target.tagName !== 'BUTTON') { e.preventDefault(); askSpin(); }
});
let gesture=null;
const wheel=$('wheel');
function polar(e) { const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(wheel.getScreenCTM().inverse()); return {angle:Math.atan2(p.y,p.x)*180/Math.PI,r:Math.hypot(p.x,p.y)}; }
function cancelGesture() { if(!gesture)return; const g=gesture; gesture=null; theta=g.start; rot.setAttribute('transform',`rotate(${theta})`); if(wheel.hasPointerCapture(g.id)) wheel.releasePointerCapture(g.id); }
wheel.addEventListener('pointerdown',e=>{
  if(gesture || !online || inFlight || animating || live?.phase!=='ready' || (live.config.spinMode||'manual')!=='manual' || !e.isPrimary || e.button!==0) return;
  const p=polar(e); if(p.r<25 || p.r>103)return;
  e.preventDefault(); if(!ac)try{ac=new (window.AudioContext||window.webkitAudioContext)();}catch(_){}; ac?.resume().catch(()=>{});
  gesture={id:e.pointerId,turn:live.turnId,start:wheelAngle(live),last:p.angle,drag:0,samples:[[e.timeStamp,0]]}; wheel.setPointerCapture(e.pointerId);
});
function move(e) { const g=gesture;if(!g||g.id!==e.pointerId)return; const p=polar(e); if(p.r<15){cancelGesture();return;} const delta=norm(p.angle-g.last+180)-180;g.last=p.angle;if(delta < -3){cancelGesture();return;} const old=g.drag;g.drag=Math.min(3600,Math.max(0,g.drag+delta));theta=g.start+g.drag;rot.setAttribute('transform',`rotate(${theta})`);if(Math.floor((g.start+old)/15)!==Math.floor(theta/15))tick();g.samples.push([e.timeStamp,g.drag]);while(g.samples.length>2 && g.samples[1][0]<e.timeStamp-110)g.samples.shift(); }
wheel.addEventListener('pointermove',e=>{if(gesture){e.preventDefault();const events=e.getCoalescedEvents?.();for(const x of (events?.length?events:[e]))move(x);}});
wheel.addEventListener('pointerup',e=>{if(!gesture||gesture.id!==e.pointerId)return;move(e);const g=gesture;if(!g)return;const first=g.samples[0], elapsed=e.timeStamp-first[0];const speed=Math.min(MAX_SPEED,elapsed>0?(g.drag-first[1])*1000/elapsed:0);const plan=trajectory(g.start,g.drag,speed);gesture=null;if(wheel.hasPointerCapture(e.pointerId))wheel.releasePointerCapture(e.pointerId);if(!plan){theta=g.start;rot.setAttribute('transform',`rotate(${theta})`);toast('Riprova','Spinta oraria più energica: almeno un giro libero');return;}askSpin({mode:'manual',drag:g.drag,speed});});
wheel.addEventListener('pointercancel',cancelGesture);wheel.addEventListener('lostpointercapture',cancelGesture);
async function boot() {
  if (!configured) { $('instruction').textContent = 'Firebase non configurato: vedere README'; return; }
  try {
    await anonymous();
    connectionWatch(ok => { online = ok; if(!ok) cancelGesture(); showConnection($('conn'), ok); draw(); });
    subscribe(update, err => { $('instruction').textContent = `Accesso negato: ${err.message}`; });
  } catch (e) { $('instruction').textContent = e.message; }
}
boot();
