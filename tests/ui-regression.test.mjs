import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as engine from '../public/js/engine.js';
import {visiblePhase} from '../public/js/ui.js';
const p=JSON.parse(fs.readFileSync(new URL('../seed/phrases.json',import.meta.url)))[0];
function harness(file){
 const nodes=new Map();
 function node(){const classes=new Set();return {children:[],dataset:{},hidden:false,disabled:false,classList:{add:(...a)=>a.forEach(x=>classes.add(x)),remove:(...a)=>a.forEach(x=>classes.delete(x)),contains:x=>classes.has(x),toggle:(x,v)=>v?classes.add(x):classes.delete(x)},set className(v){v.split(' ').forEach(x=>classes.add(x))},set textContent(v){this.text=v;this.children=[]},get textContent(){return this.text||''},appendChild(e){this.children.push(e)},append(...e){this.children.push(...e)},get lastChild(){return this.children.at(-1)},setAttribute(){},addEventListener(){}};}
 const $=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)};
 const ctx=vm.createContext({...engine,$,visiblePhase,configured:false,document:{createElement:node},showScores:(el,s)=>{el.textContent=s.stars.join(',')},clearTimeout(){},requestAnimationFrame(){}});
 const source=fs.readFileSync(new URL('../public/js/'+file,import.meta.url),'utf8').replace(/^import .*;\n/gm,'').replace(/^boot\(\);$/m,'');
 vm.runInContext(source,ctx);return {$,run:(code,s)=>{ctx.input=s;vm.runInContext(code,ctx)}};
}
const start=()=>engine.startRound(engine.initialState({rounds:1}),p,0);
test('TV: finale, reset e nuova partita senza ricaricare; contatore spareggio',()=>{const h=harness('tabellone.js');let s=start();h.run('paint(input)',s);assert.match(h.$('num').innerHTML,/1<\/b> \/ 1/);s=engine.finishGame(engine.correctSolution(s,p));h.run('paint(input)',s);assert.equal(h.$('end-screen').hidden,false);h.run('paint(input)',engine.initialState());assert.equal(h.$('end-screen').hidden,true);assert.equal(h.$('final-message').textContent,'');assert.equal(h.$('final-scores').textContent,'');assert.equal(h.$('intro').hidden,false);h.run('paint(input)',start());assert.equal(h.$('intro').hidden,true);s=engine.startTie(engine.finishGame(engine.revealSolution(start(),p)),p);h.run('paint(input)',s);assert.equal(h.$('num').innerHTML,'Spareggio');});
test('consolle: contatore, squadre escluse, punti congelati e Mistero',()=>{const h=harness('conduttore.js');const draw=s=>h.run('verified=true; online=true; state=input; draw()',s);draw(start());assert.equal(h.$('round').textContent,'Manche 1 di 1');let s=engine.startTie(engine.finishGame(engine.revealSolution({...start(),stars:[5,5,0]},p)),p);draw(s);assert.equal(h.$('round').textContent,'Spareggio');assert.equal(h.$('teams').children[2].lastChild.disabled,true);assert.equal(h.$('teams').children[0].lastChild.disabled,false);assert.ok(h.$('teams').children.every(t=>t.children[3].children.every(b=>b.disabled)));draw({...start(),phase:'mystery'});assert.ok(h.$('teams').children.every(t=>t.lastChild.disabled));draw({...start(),phase:'hint'});assert.equal(h.$('cancel-hint').hidden,false);});
