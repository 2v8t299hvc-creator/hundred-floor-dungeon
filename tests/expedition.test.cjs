const test=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./rpg-harness.cjs');
const tracked=(g,floor,practice=true,preset)=>{g.startNew(practice,floor,preset);if(!practice)g.state=g.makeFloor(floor,g.state);return g.state;};
const z=g=>g.state.cells.findIndex(c=>c.type==='crossroad');
const win=g=>{g.state.battle.enemies.forEach(e=>e.hp=0);g.finishBattle();g.save();};
function open(g){
 const i=z(g);assert.ok(i>=0);g.step(i);return i;
}
const flatten=n=>[n,...n.children.flatMap(flatten)];
test('every region entrance has one adjacent optional detour, preserves the stairs, and never creates extras',()=>{
 const {g,math}=game(),initial=g.fresh(true);
 for(let seed=0;seed<7;seed++){
   let r=seed+37;math.random=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296);
   for(let f=1;f<=100;f++){
     g.state=g.makeFloor(f,initial);const s=g.state,tiles=s.cells.filter(c=>c.type==='crossroad');
     const expected=f>=11&&f%10===1?1:0;
     assert.equal(tiles.length,expected);assert.equal(s.cells.filter(c=>c.type==='stairs').length,1);
     if(expected){const i=z(g);assert.equal(s.cells[i].known,true);assert.equal(s.cells[i].open,false);assert.equal(g.adjacent(i),true);}
     assert.equal(g.validSaved(s),true);
   }
 }
});
test('one tap opens the visible detour; leaving it does not claim it, force a fight, or block paths',()=>{
 const {g,elements}=game();
 tracked(g,11);const start=z(g);assert.ok(!elements.get('crossroadDialog').open);
 g.step(start);assert.equal(elements.get('crossroadDialog').open,true);
 assert.equal(elements.get('crossroadTitle').textContent,'晶脈の灯台');
 assert.equal(elements.get('crossroadOptions').children.length,2);
 assert.equal(g.state.battle,null);assert.equal(g.state.crossroads,undefined);
 elements.get('crossroadClose').listeners.click();
 assert.equal(elements.get('crossroadDialog').open,false);
 const pos=g.state.pos, other=g.state.cells.map((_,i)=>i).find(i=>i!==pos&&g.adjacent(i)&&!g.state.cells[i].open);
 assert.ok(other!==undefined,'opened detour should not be a dead end');
 g.step(start);assert.equal(elements.get('crossroadDialog').open,true);
});
test('all eighteen options execute as described without invalid saves',()=>{
 for(let f=11;f<=91;f+=10)for(let choose=0;choose<2;choose++){
   const {g}=game(),s=tracked(g,f);
   s.hp=25;s.mp=0;s.sp=0;s.gold=20;s.ore=Math.max(s.ore,4);s.allies[0].hp=0;s.allies[1].hp=1;
   const prior={ore:s.ore,dust:s.dust,hp:s.hp,mp:s.mp,sp:s.sp,gold:s.gold,ward:s.shield,float:s.float,potions:s.potions,tonics:s.tonics,fire:s.scrolls.fire3,time:s.scrolls.time4,water:s.scrolls.water5,heal:s.scrolls.light4,power:s.gear.weapon.power};
   const i=open(g);assert.equal(g.chooseCrossroad(choose),true,f+'F option '+choose);
   assert.equal(s.crossroads[f],choose);assert.equal(s.cells[i].used,true);assert.equal(g.chooseCrossroad(choose),false);assert.equal(g.validSaved(s),true);
   const result={
    11:[()=>s.cells.find(c=>c.type==='stairs').known&&s.cells.filter(c=>c.known).length>=5,()=>s.ore-prior.ore===4&&s.dust-prior.dust===3],
    21:[()=>s.float-prior.float===3,()=>s.sp>=Math.ceil(g.stats().sp*.5)&&s.cells.find(c=>c.type==='stairs').known],
    31:[()=>s.hp>prior.hp,()=>s.potions-prior.potions===2],
    41:[()=>s.mp>=Math.ceil(g.stats().mp*.5),()=>s.scrolls.time4-prior.time===1],
    51:[()=>s.shield===Math.ceil(g.stats().hp*.35),()=>s.scrolls.fire3-prior.fire===1],
    61:[()=>s.gold===4&&s.scrolls.light4-prior.heal===1,()=>s.battle.archiveReward&&s.battle.kind==='strong'&&s.scrolls.light4===prior.heal],
    71:[()=>s.ore-prior.ore===-3&&s.gear.weapon.power-prior.power===3,()=>s.scrolls.water5-prior.water===1&&s.mp>prior.mp],
    81:[()=>s.allies[0].hp===30&&s.allies[1].hp===60,()=>s.tonics-prior.tonics===2],
    91:[()=>s.phoenix,()=>s.hp>prior.hp&&s.mp>prior.mp&&s.potions-prior.potions===1]
   }[f][choose]();
   assert.ok(result,f+'F option '+choose);
 }
});
test('a detour choice is stored on reload and time travel does not generate another reward',()=>{
 const {g,data}=game();tracked(g,11,false);const i=open(g);
 assert.equal(g.chooseCrossroad(1),true);
 const after=g.state.ore;assert.equal(after,4);
 const resumed=game(Object.fromEntries(data)).g;assert.equal(resumed.state.crossroads[11],1);
 resumed.step(i);assert.equal(resumed.chooseCrossroad(1),false);assert.equal(resumed.state.ore,after);
 resumed.state.levels.time=5;resumed.state.scrolls.time5=1;resumed.state.mp=resumed.stats().mp;
 resumed.state=g.makeFloor(12,resumed.state);
 assert.equal(resumed.cast('time5'),true);assert.ok(resumed.state.floor<11);
 resumed.dismissFloorEvent();
 resumed.state=resumed.makeFloor(11,resumed.state);
 assert.equal(z(resumed),-1);
});
test('61F has a real spend gate; the guardian encounter saves, pays only on a win and cannot pay again',()=>{
 const {g,data}=game();const s=tracked(g,61,false);s.gold=15;
 open(g);assert.equal(g.chooseCrossroad(0),false);assert.equal(s.gold,15);assert.equal(s.crossroads,undefined);
 assert.equal(g.chooseCrossroad(1),true);assert.equal(s.battle.enemies[0].species,'cryptKnight');
 const resumed=game(Object.fromEntries(data)).g,ready=resumed.state;
 assert.equal(ready.battle.archiveReward,true);assert.equal(ready.scrolls.light4,0);
 win(resumed);assert.equal(ready.scrolls.light4,1);assert.equal(ready.scrolls.water4,1);
 resumed.finishBattle();assert.equal(ready.scrolls.light4,1);
 resumed.leaveBattle();resumed.step(z(resumed));assert.equal(resumed.chooseCrossroad(1),false);
});
test('no guardian scrolls when escaping, and a blocked furnace option changes no state',()=>{
 const {g,math}=game();let s=tracked(g,61);s.hp=g.stats().hp;open(g);g.chooseCrossroad(1);const count=s.scrolls.light4;
 math.random=()=>0;assert.equal(g.resolveTurn({type:'flee'}),true);assert.equal(s.battle.status,'escaped');assert.equal(s.scrolls.light4,count);
 s=tracked(g,71);s.ore=2;open(g);const before=JSON.stringify(s);
 assert.equal(g.chooseCrossroad(0),false);assert.equal(JSON.stringify(s),before);
});
test('a normal 100F win leaves a reopening epilogue and a persistent base medal; trial does not',()=>{
 for(const practice of [false,true]){
  const {g,elements,data}=game();const s=tracked(g,100,practice);
  g.step(6);win(g);assert.equal(s.complete,false);
  assert.equal(s.defeatedBosses[100],'原初竜ノヴァ');
  g.leaveBattle();g.step(2);g.descend();assert.equal(s.complete,true);
  assert.equal(elements.get('expeditionDialog').open,true);
  assert.ok(flatten(elements.get('expeditionResult')).some(n=>n.textContent==='100F　撃破：原初竜ノヴァ'));
  elements.get('expeditionClose').listeners.click();
  assert.equal(elements.get('expeditionDialog').open,false);
  elements.get('lastExpedition').listeners.click();
  assert.equal(elements.get('expeditionDialog').open,true);
  assert.equal(data.get('hundred-floor-dungeon-cleared-v1'),practice?undefined:'1');
  if(!practice){
    const reboot=game(Object.fromEntries(data));assert.ok(reboot.g.state.complete);assert.match(reboot.elements.get('record').textContent,/踏破済み/);
  }
 }
});
test('floor selector can build both profiles; real skills work and normal save remains untouched',()=>{
 const {g,elements,data}=game();g.startNew();const key='hundred-floor-dungeon-v03',normal=data.get(key);
 const debug=(floor,preset)=>{
   elements.get('debugFloorOpen').listeners.click();
   elements.get('debugFloor').value=String(floor);elements.get('debugPreset').value=preset;
   elements.get('debugFloorForm').listeners.submit({preventDefault(){}});
 };
 debug(20,'blade');assert.equal(g.state.mainTree,'sword');assert.equal(g.jobRank('samurai'),1);
 g.step(6);g.resolveTurn({type:'guard'});assert.match(elements.get('jobBattleHint').textContent,/返し刃/);
 g.resolveTurn({type:'attack',target:0});assert.ok(g.state.battle.log.some(l=>l.includes('返し刃！')));
 debug(20,'scroll');assert.equal(g.state.mainTree,'mage');assert.equal(g.jobRank('magician'),1);g.step(6);
 g.cast('fire1',0);assert.match(elements.get('jobBattleHint').textContent,/元素連鎖/);
 assert.equal(g.validSaved(g.state),true);assert.equal(data.get(key),normal);
});
test('scroll trial gets to see early boss mechanics instead of one-shotting with the first big spell',()=>{
 for(const f of [20,30,40,50,60]){
   const {g}=game();g.startNew(true,f,'scroll');g.step(6);const b=g.state.battle;
   assert.equal(g.cast('fire4',0),true);
   assert.equal(b.status,'active',f+'F');
   assert.ok(b.enemies[0].hp>0);
 }
});
