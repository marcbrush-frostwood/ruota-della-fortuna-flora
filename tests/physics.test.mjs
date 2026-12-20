import {test} from 'node:test';
import assert from 'node:assert/strict';
import {trajectory,slotAt,manualPlan,wheelAngle} from '../public/js/physics.js';
import {initialState,applySpin,finishSpin} from '../public/js/engine.js';
test('manuale deterministico, spicchio coerente con angolo finale',()=>{for(let v=280;v<=1250;v+=17){const p=trajectory(23,47,v);assert.deepEqual(p,trajectory(23,47,v));assert.equal(p.slot,slotAt(p.angle));assert.ok(p.samples.at(-1)-70>=360);}});
test('durata e distanza crescono con la spinta',()=>{let prev=0,dist=0;for(const v of [280,350,500,700,900,1250]){const p=trajectory(0,0,v);assert.ok(p.duration>prev);assert.ok(p.samples.at(-1)>dist);prev=p.duration;dist=p.samples.at(-1);}});
test('lanci invalidi respinti',()=>{for(const v of [0,-400,279,1251,NaN,Infinity])assert.equal(trajectory(0,0,v),null);assert.equal(trajectory(0,-1,500),null);});
test('modalità e persistenza angolo, durata dinamica e doppio giro',()=>{const s={...initialState(),phase:'ready'};const req={mode:'manual',drag:40,speed:500};const p=manualPlan(s,req);assert.ok(p);assert.equal(manualPlan({...s,config:{spinMode:'auto'}},req),null);const motion={angle:p.angle,duration:p.duration};const next=applySpin(s,p.slot,100,motion);assert.equal(wheelAngle(next),p.angle);assert.equal(next.animationUntil,100+p.duration);assert.equal(applySpin(next,p.slot,100),null);assert.equal(finishSpin(next,100),null);assert.ok(finishSpin(next,100+p.duration));});
