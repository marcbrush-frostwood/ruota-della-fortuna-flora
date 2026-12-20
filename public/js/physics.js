// Degrees, seconds. Shared deterministic model; no random draw in manual mode.
export const norm = a => ((a % 360) + 360) % 360;
export const slotAt = a => Math.floor(norm(-a) / 15);
export const wheelAngle = s => s.wheelAngle ?? (s.lastSpin ? norm(360-(s.lastSpin.slot+.5)*15) : 0);
export const MIN_SPEED=280, MAX_SPEED=1250;
export function trajectory(start, drag, speed) {
  if (![start,drag,speed].every(Number.isFinite) || drag<0 || drag>3600 || speed<MIN_SPEED || speed>MAX_SPEED) return null;
  let a=start+drag, v=speed, t=0; const dt=1/120, samples=[a];
  while(v>0 && t<15) {
    const old=a; const next=Math.max(0,v-(65+0.045*v)*dt);
    a+=(v+next)*dt/2; v=next;
    if(Math.floor(a/15)!==Math.floor(old/15)) v=Math.max(0,v-1.6);
    samples.push(a); t+=dt;
  }
  if(a-start-drag<360) return null;
  // Elastic settling away from a peg, without selecting a random sector.
  const rem=norm(a)%15, target=rem<1.2?a-rem-1.2:rem>13.8?a+(15-rem)+1.2:a;
  const end=a; for(let i=1;i<=24;i++) samples.push(end+(target-end)*(1-(1-i/24)**2));
  return {samples, duration:Math.ceil((samples.length-1)*1000/120), angle:norm(target), slot:slotAt(target)};
}
export function manualPlan(state, request) {
  if ((state.config.spinMode||'manual')!=='manual' || request.mode!=='manual') return null;
  return trajectory(wheelAngle(state),request.drag,request.speed);
}
