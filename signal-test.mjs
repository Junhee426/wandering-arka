import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,finish,interpretation,rate,restore,broadcast,successor} from './language.js';

function advance(state, rounds) {
  for(let i=0;i<rounds;i++) finish(state);
  return state;
}

// Count successful deliveries directly rather than averaging rounded HUD percentages.
function benchmark(observe) {
  let wins=0, trials=0;
  for(let seed=1000;seed<=1099;seed++) {
    const state=fresh(seed);
    state.observe=observe;
    advance(state,24);
    for(const town of state.towns) {
      assert.equal(town.recent.length,12);
      const count=town.recent.filter(Boolean).length;
      assert.equal(rate(town),Math.round(100*count/12));
      wins+=count;
      trials+=town.recent.length;
    }
    for(const b of state.robots) assert.equal(b.seen,observe?24:16);
  }
  return {wins,trials};
}

test('matched seeds 1000–1099, rounds 13–24, both villages',t=>{
  const social=benchmark(true), independent=benchmark(false);
  for(const [mode,{wins,trials}] of Object.entries({social,independent})){
    assert.equal(trials,2400);
    t.diagnostic(`${mode}: ${wins}/${trials} = ${(100*wins/trials).toFixed(3)}%`);
  }
  assert.ok(social.wins>independent.wins);
});

test('a colour is read by column and an uncertain meaning stays unknown',()=>{
  const b=fresh(1).robots[0];
  assert.deepEqual([0,1,2].map(c=>interpretation(b,c)),[-1,-1,-1]);
  b.weights=[0,0,1, 1,0,.85, 0,1,0];
  assert.deepEqual([0,1,2].map(c=>interpretation(b,c)),[1,2,-1]);
  b.weights[5]=.2;
  assert.equal(interpretation(b,2),0);
});

test('saving mid-turn preserves the pending broadcast and future RNG sequence',()=>{
  const s=advance(fresh(15),13);
  s.linked=true;
  finish(s);
  successor(s,1);
  broadcast(s,0,2);
  const copy=restore(JSON.stringify(s));
  assert.deepEqual(copy,s);
  assert.deepEqual(advance(copy,17),advance(s,17));
  const bad=structuredClone(s);
  bad.robots[0].weights[2]=null;
  assert.equal(restore(JSON.stringify(bad)).round,0);
  assert.equal(restore('broken').round,0);
});

test('links apply on the next turn, crossing two rounds in three until disconnected',()=>{
  const s=fresh(40);
  const check=cross=>s.turns.forEach((q,village)=>{
    assert.equal(q.cross,cross);
    assert.equal(Math.floor(q.speaker/3),cross?1-village:village);
    assert.equal(Math.floor(q.receiver/3),village);
    assert.equal(Math.floor(q.observer/3),village);
    assert.notEqual(q.receiver,q.observer);
  });
  s.linked=true;
  check(false);
  for(const cross of [true,false,true,true,false,true]){finish(s);check(cross)}
  s.linked=false;
  check(true);
  for(let i=0;i<4;i++){finish(s);check(false)}
});

test('manual broadcast is single-use and does not train the displaced speaker',()=>{
  const s=fresh(70), q=s.turns[0], chosen=(q.light+1)%3;
  const before=structuredClone(s);
  broadcast(s,0,3);
  assert.deepEqual(s,before);
  broadcast(s,0,chosen);
  assert.equal(q.light,chosen);
  assert.equal(q.manual,true);
  assert.deepEqual(s.turns[1],before.turns[1]);
  const sent=structuredClone(s);
  broadcast(s,0,(chosen+1)%3);
  assert.deepEqual(s,sent);
  finish(s);
  assert.deepEqual(s.robots[q.speaker],before.robots[q.speaker]);
  assert.equal(s.robots[q.receiver].attempts,1);
  assert.equal(s.towns[0].last.light,chosen);
});

test('a fresh successor starts without vocabulary and learns on its first delivery',()=>{
  const s=advance(fresh(101),24), before=structuredClone(s);
  const id=successor(s,1), b=s.robots[id];
  assert.equal(id,before.turns[1].receiver);
  assert.equal(b.gen,before.robots[id].gen+1);
  assert.deepEqual([b.seen,b.attempts,b.wins],[0,0,0]);
  assert.deepEqual(b.weights,Array(9).fill(0));
  assert.equal(s.towns[1].replacements,1);
  s.robots.forEach((r,i)=>{if(i!==id)assert.deepEqual(r,before.robots[i])});
  finish(s);
  assert.equal(b.seen,1);
  assert.ok(b.weights.some(w=>w!==0));
});

test('only successful manual calls count toward the player upgrade',()=>{
  const s=fresh(560);
  for(let i=0;i<4;i++){
    const q=s.turns[0];
    broadcast(s,0,i%3);
    q.guess=(q.target+(i===2?1:0))%3;
    finish(s);
  }
  assert.equal(s.guided,3);
  assert.equal(restore(JSON.stringify(s)).guided,3);
  advance(s,20);
  assert.equal(s.guided,3);
});

test('the deployed page loads its panel stylesheet and mobile positioning rules',async()=>{
  const {readFile}=await import('node:fs/promises');
  const read=name=>readFile(new URL(name,import.meta.url),'utf8');
  const page=await read('index.html');
  const hrefs=Array.from(page.matchAll(/<link rel="stylesheet" href="([^"]+)"/g),m=>m[1]);
  assert.deepEqual(hrefs.map(path=>path.split('?')[0]),['./design.css','./living.css','./exchange.css','./voyage.css']);
  const styles=await Promise.all(hrefs.map(read));
  for(const css of styles) {
    assert.doesNotMatch(css,/<!doctype|<html|<script/i);
    assert.equal(css.split('{').length,css.split('}').length);
  }
  assert.match(styles[1],/#lab\s*\{[^}]*position:\s*fixed/);
  assert.match(styles[1],/orientation:\s*portrait/);
  assert.match(styles[2],/#portList/);
  assert.match(styles[2],/orientation:\s*portrait/);
  assert.match(styles[1],/body\.studying #ui\s*\{display:none/);
});
