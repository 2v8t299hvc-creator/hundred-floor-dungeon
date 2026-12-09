const {game}=require('./rpg-harness.cjs');
const assert=require('node:assert/strict'),test=require('node:test');
const nodes=n=>[n,...n.children.flatMap(nodes)];
const KEY='hundred-floor-dungeon-v03',PKEY='hundred-floor-dungeon-practice-v03';
const stage=(g,f)=>{g.startNew(false);return g.state=g.makeFloor(f,g.state);};
test('from 20F the boss arena has an optional forge and the usual boss, rest and stairs remain intact',()=>{
 const {g,elements}=game();
 for(let f=10;f<=100;f+=10){
  const s=stage(g,f);assert.equal(s.cells[24].facility,f===10?undefined:'forge');
  assert.equal(s.cells.filter(c=>c.type==='bossArena').length,9);
  assert.equal(s.cells[2].type,'stairs');assert.equal(s.cells[27].type,'return');assert.equal(g.validSaved(s),true);
  if(f>=20){
   g.step(24);
   const tool=elements.get('actions').children.find(n=>n.textContent==='設備を使う');assert.ok(tool);
   tool.listeners.click();
   assert.ok(nodes(elements.get('crafting')).some(n=>n.textContent==='武器に属性を刻む'));
  }
 }
});
test('forge spends the displayed lowest usable scroll and only changes affinity; fresh saves reload it',()=>{
 const {g,elements,data}=game(),s=stage(g,40);s.levels.water=3;s.ore=6;s.dust=4;s.scrolls.water2=1;s.scrolls.water3=2;
 g.step(24);elements.get('actions').children.find(n=>n.textContent==='設備を使う').listeners.click();
 const original=JSON.parse(JSON.stringify(s.gear.weapon));
 assert.equal(g.attuneScroll('water'),'water2');
 const pick=nodes(elements.get('crafting')).find(n=>n.textContent==='水を刻む（アイシクルアロー×1）');
 assert.ok(pick&&!pick.disabled);pick.listeners.click();
 assert.equal(s.scrolls.water2,0);assert.equal(s.scrolls.water3,2);assert.equal(s.dust,2);assert.equal(s.ore,3);
 assert.equal(g.weaponInfo().element,'water');assert.deepEqual(JSON.parse(JSON.stringify(s.gear.weapon)),{...original,element:'water'});
 const again=game(Object.fromEntries(data)).g;assert.equal(again.weaponInfo().element,'water');
 const before=JSON.stringify(s);assert.equal(g.attuneWeapon('water'),false);assert.equal(JSON.stringify(s),before);
 assert.equal(g.attuneWeapon('fire'),true);assert.equal(s.ore,0);assert.equal(g.weaponInfo().element,'fire');
});
test('there is no forge spending when combat is active, no weapon is equipped, or the scroll is locked',()=>{
 const {g}=game(),s=stage(g,20);s.ore=10;s.dust=10;s.scrolls.water4=2;
 assert.equal(g.attuneWeapon('fire'),false);
 g.step(24);assert.equal(g.attuneWeapon('water'),false);s.levels.water=2;assert.equal(g.attuneWeapon('water'),false);
 const w=s.gear.weapon;s.gear.weapon=null;assert.equal(g.attuneWeapon('fire'),false);s.gear.weapon=w;
 g.startBattle('strong');assert.equal(g.attuneWeapon('fire'),false);assert.equal(s.dust,10);assert.equal(s.ore,10);assert.equal(s.scrolls.water4,2);
});
test('a forged flame weapon can actually shut down 40F regeneration during ordinary weapon attacks',()=>{
 const {g,math}=game(),s=stage(g,40);s.ore=3;s.dust=2;s.levels.fire=1;g.step(24);s.gear.weapon.element=null;s.gear.weapon.accuracy=100;
 assert.equal(g.attuneWeapon('fire'),true);g.step(6);
 const b=g.state.battle,e=b.enemies[0];b.turn=4;e.hp=145;math.random=()=>.1;
 g.resolveTurn({type:'attack',target:0});
 assert.ok(b.log.some(line=>line.includes('根の再生を崩した')));
 assert.ok(!b.log.slice(-7).some(line=>line.includes('のHPが')));
});
test('existing normal inventory copies into a trial with normal maxima and is isolated across use, defeat and return',()=>{
 const {g,data,elements}=game(),s=stage(g,31);s.scrolls.fire1=2;s.scrolls.light1=1;s.growth.mp=4;s.growth.hp=3;s.gear.weapon.element='water';s.mp=1;s.hp=10;
 s.gold=14;s.ore=8;s.crossroads={11:0};g.assignQuickSpell(0,'dark1');g.save();
 const src=JSON.stringify(s),a=g.stats(),normalRaw=data.get(KEY);
 assert.equal(g.startCopiedTrial(60),true);const copied=g.state;
 assert.equal(copied.practice,true);assert.equal(copied.practicePreset,'copy');assert.equal(copied.floor,60);
 assert.equal(copied.mp,a.mp);assert.equal(copied.hp,a.hp);assert.equal(copied.scrolls.fire1,2);
 assert.equal(copied.scrolls.light1,1);assert.equal(g.weaponInfo().element,'water');assert.equal(g.quickSpells()[0],'dark1');
 assert.equal(copied.crossroads,undefined);assert.equal(JSON.stringify(s),src);
 g.step(6);g.cast('fire1',0);assert.equal(copied.scrolls.fire1,1);assert.equal(data.get(KEY),normalRaw);assert.ok(data.get(PKEY));
 elements.get('pause').listeners.click();elements.get('depart').listeners.click();
 assert.equal(g.state.practice,false);assert.equal(g.state.floor,31);assert.equal(g.state.scrolls.fire1,2);assert.equal(g.state.mp,1);
});
test('copy option is disabled without a normal save, and the actual floor selector copies a normal adventure',()=>{
 const {g,data,elements}=game(),open=()=>elements.get('debugFloorOpen').listeners.click();
 open();assert.equal(elements.get('debugCopy').disabled,true);assert.equal(g.startCopiedTrial(20),false);
 elements.get('debugFloorCancel').listeners.click();g.startNew();
 g.state.scrolls.fire1=3;g.save();const saved=data.get(KEY);
 open();assert.equal(elements.get('debugCopy').disabled,false);elements.get('debugFloor').value='80';elements.get('debugPreset').value='copy';
 elements.get('debugFloorForm').listeners.submit({preventDefault(){}});
 assert.equal(g.state.floor,80);assert.equal(g.state.scrolls.fire1,3);assert.equal(data.get(KEY),saved);assert.equal(g.validSaved(g.state),true);
});
