const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
function start(legacy=false){
 const h=game(),{g}=h;g.startNew(false);
 g.state.jobs.adventure=[{id:'adventurer',rank:1},{id:'seeker',rank:1}];
 g.state.cells=Array.from({length:30},(_,i)=>({type:i===29?'stairs':i===1?'hp':i===6?'hp':'empty',open:i===0,used:i===0,known:[2,5,6].includes(i)}));
 if(legacy)Object.assign(g.state.cells[1],{open:true,scoutedByJob:true});
 g.state.pos=0;g.drawMap();return h;
}
function note(elements){return elements.get('mapWayfinding').children.find(x=>x.className?.includes('scout-probe-note'))?.textContent;}
test('a safe detour with no unknown neighbour preserves a later reveal, without giving an extra charge',()=>{
 const {g,elements}=start();
 assert.match(note(elements),/あと2回/);
 g.step(1);
 assert.equal(g.state.cells[1].open,true);
 assert.equal(g.state.cells[1].scoutedByJob,undefined);
 assert.match(note(elements),/あと2回/);
 g.step(5);
 assert.equal(g.state.cells[10].known,true);
 assert.equal(g.state.cells[10].open,false);
 assert.match(note(elements),/あと1回/);
 g.step(10);
 assert.ok(g.state.cells[11].known);
 assert.match(note(elements),/使用済み/);
 g.step(11);
 assert.notEqual(g.state.cells[12].known,true);
});
test('legacy spent flags remain charged across a save roundtrip; no recovery or encounter is triggered by revealing',()=>{
 const {g,data}=start(true);
 g.step(5);g.save();
 const r=game(Object.fromEntries(data)).g;
 assert.equal(r.state.cells.filter(c=>c.scoutedByJob).length,2);
 r.step(10);
 assert.notEqual(r.state.cells[11].known,true);
 assert.equal(r.state.battle,null);
});
