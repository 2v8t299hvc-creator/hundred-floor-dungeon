const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const normalKey='hundred-floor-dungeon-v03',practiceKey='hundred-floor-dungeon-practice-v03',replayKey='hundred-floor-dungeon-arena-replay-v1';
function begin(floor=10,variant=2){
 const h=game(),{g}=h;
 // Seed an ordinary practice slot; the replay must be a third, independent save.
 g.startNew(true,31,'scroll');const practice=h.data.get(practiceKey);
 g.startNew(false);g.state=g.makeFloor(floor,g.state);
 const s=g.state;s.cells[6].encounter=variant;s.hp=80;s.mp=19;s.sp=9;s.potions=1;s.gold=77;s.shield=3;
 g.step(6);
 return {...h,practice};
}
function lose(h){const {g}=h;g.resolveTurn({type:'potion'});for(let i=0;i<25&&!g.state.dead&&g.state.battle.status==='active';i++)g.resolveTurn({type:'guard'});assert.equal(g.state.battle.status,'lost');return h.data.get(normalKey);}
function findReplay(h){return h.elements.get('battleActions').children.find(b=>b.textContent==='このボスを試験で再現');}

test('rehearsal matches the exact failed 10F boss, vitals, shield and pre-fight consumables',()=>{
 for(let i=0;i<3;i++){
   const h=begin(10,i),{g,data}=h,s=g.state;const names=Array.from(s.battle.enemies,e=>e.name);
   const lost=lose(h);assert.equal(g.state.potions,0);assert.ok(findReplay(h));findReplay(h).listeners.click();
   assert.equal(g.state.practice,true);assert.equal(g.state.practicePreset,'replay');assert.equal(g.state.floor,10);assert.equal(g.state.battle.turn,1);assert.equal(g.state.cells[6].encounter,i);
   assert.deepEqual(Array.from(g.state.battle.enemies,e=>e.name),names);assert.equal(g.state.hp,80);assert.equal(g.state.mp,19);assert.equal(g.state.sp,9);assert.equal(g.state.shield,3);assert.equal(g.state.potions,1);
   assert.equal(data.get(normalKey),lost);assert.equal(data.get(practiceKey),h.practice);assert.ok(data.get(replayKey));assert.ok(g.validSaved(g.state));
 }
});
test('reload links the replay to the loss, resumes at saved turn, and the base does not restart the defeated run',()=>{
 const h=begin(50,3),{g,data}=h,lost=lose(h);
 g.leaveBattle();assert.match(h.elements.get('resumeNote').textContent,/50F.*敗北/);
 h.elements.get('bossReplayOpen').listeners.click();
 g.resolveTurn({type:'guard'});assert.equal(g.state.battle.turn,2);
 const reboot=game(Object.fromEntries(data)),{g:f,elements}=reboot;
 assert.equal(f.state.dead,true);assert.equal(elements.get('bossReplayResume').classList.contains('hide'),false);
 elements.get('bossReplayResume').listeners.click();assert.equal(f.state.battle.turn,2);
 elements.get('pause').listeners.click();elements.get('depart').listeners.click();
 assert.equal(f.state.dead,true);assert.equal(f.state.floor,50);assert.equal(reboot.data.get(normalKey),lost);
 elements.get('bossReplayOpen').listeners.click();assert.equal(f.state.battle.turn,1);
 assert.equal(reboot.data.get(practiceKey),h.practice);
});
test('old or malformed checkpoints do not obstruct loading a legitimate normal save',()=>{
 const h=begin(),lost=lose(h),raw=JSON.parse(lost);
 delete raw.battle.lastBoss;let re=game({[normalKey]:JSON.stringify(raw)});
 assert.equal(re.g.state.dead,true);assert.equal(re.elements.get('bossReplayOpen').classList.contains('hide'),true);
 const bad=JSON.parse(lost);bad.battle.lastBoss.before.cells[6].encounter=99;re=game({[normalKey]:JSON.stringify(bad)});
 assert.equal(re.g.state.dead,true);assert.equal(re.elements.get('bossReplayOpen').classList.contains('hide'),true);
});
test('a won replay cannot revive the defeated run or increment ordinary records, and active regular trials are untouched',()=>{
 const h=begin(100,3),{g,data}=h,lost=lose(h),record=data.get('hundred-floor-dungeon-record-v02');
 findReplay(h).listeners.click();
 g.state.battle.enemies.forEach(e=>e.hp=0);g.finishBattle();g.save();g.leaveBattle();
 assert.match(h.elements.get('resumeNote').textContent,/再現試験で勝利/);
 assert.equal(h.elements.get('bossReplayResume').classList.contains('hide'),true);
 assert.equal(data.get(normalKey),lost);assert.equal(data.get(practiceKey),h.practice);
 assert.equal(data.get('hundred-floor-dungeon-record-v02'),record);
 assert.equal(data.get('hundred-floor-dungeon-cleared-v1'),undefined);
 h.elements.get('depart').listeners.click();assert.equal(g.state.dead,true);
 h.elements.get('practice').listeners.click();assert.equal(g.state.practicePreset,'scroll');assert.equal(g.state.floor,31);
});
test('ordinary enemies and first-try victory never expose the failed-boss action',()=>{
 const h=game();h.g.startNew(false);h.g.startBattle('strong');assert.equal(h.g.state.battle.lastBoss,undefined);
 const b=begin();b.g.state.battle.enemies.forEach(e=>e.hp=0);b.g.finishBattle();b.g.save();b.g.drawBattle();
 assert.equal(findReplay(b),undefined);b.g.leaveBattle();
 assert.equal(b.g.state.battle,null);
});
