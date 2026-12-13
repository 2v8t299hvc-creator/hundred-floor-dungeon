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

function forgeUI(h,id){
 const n=()=>nodes(h.elements.get('crafting'));
 const action=(prop,key)=>n().find(x=>x.dataset[prop]===key);
 const pick=()=>action('refinePick',id),confirm=()=>action('refineConfirm',id);
 return {n,pick,confirm,run(){assert.ok(pick()&&!pick().disabled,id);pick().listeners.click();const b=confirm();assert.ok(b,id);b.listeners.click();return b;}};
}
function openForge(h){h.g.step(24);h.elements.get('actions').children.find(n=>n.textContent==='設備を使う').listeners.click();}
test('smelting is a confirmed exact exchange; stale buttons and cancelled previews cannot spend again',()=>{
 const h=game(),s=stage(h.g,20);s.ore=6;s.dust=4;openForge(h);
 const f=forgeUI(h,'refine');assert.ok(f.n().some(n=>n.textContent.includes('薄明鋼 0')));
 assert.ok(f.pick()&&!f.pick().disabled);f.pick().listeners.click();assert.equal(s.ore,6);
 const confirm=f.confirm();f.n().find(n=>n.textContent==='やめる').listeners.click();confirm.listeners.click();
 assert.equal(s.ore,6);assert.equal(s.dust,4);
 const used=f.run();assert.equal(s.ore,3);assert.equal(s.dust,2);assert.equal(s.refinedSteel,1);
 used.listeners.click();assert.equal(s.refinedSteel,1);
 f.run();assert.equal(s.refinedSteel,2);assert.ok(f.pick().disabled);
 const reload=game(Object.fromEntries(h.data));assert.equal(reload.g.state.refinedSteel,2);
});
test('crafted mantle has fixed stats, a unique icon, and three bounded temper levels',()=>{
 const h=game(),s=stage(h.g,20);s.refinedSteel=5;openForge(h);
 const f=forgeUI(h,'mantle'),before=h.g.stats();
 const done=f.run();done.listeners.click();assert.equal(s.refinedSteel,3);
 const i=s.equipmentBag.findIndex(x=>x.id==='twilightMantle'),item=s.equipmentBag[i];assert.ok(i>=0);
 assert.equal(s.equipmentBag.filter(x=>x.id==='twilightMantle').length,1);
 assert.equal(item.power,7);assert.equal(item.extra.hp,12);
 assert.equal(forgeUI(h,'temper').pick().disabled,true);
 h.g.equipGear(i);assert.equal(h.g.stats().resist,before.resist+7);assert.equal(h.g.stats().hp,before.hp+12);
 assert.ok(nodes(h.elements.get('equipment')).some(x=>x.src==='assets/equipment/twilightMantle.svg'));
 for(let i=0;i<3;i++){
  const t=forgeUI(h,'temper');assert.ok(t.n().some(n=>n.textContent.includes('魔防 '+(7+2*i)+' → '+(9+2*i))));
  t.run();assert.equal(s.gear.body.power,9+2*i);assert.equal(s.gear.body.refinedRank,i+1);
 }
 assert.equal(s.refinedSteel,0);assert.equal(forgeUI(h,'temper').pick().disabled,true);
 assert.ok(forgeUI(h,'temper').n().some(x=>x.textContent==='精錬上限＋3'));
 assert.equal(h.g.stats().resist,before.resist+13);
 const reload=game(Object.fromEntries(h.data));assert.equal(reload.g.state.gear.body.refinedRank,3);
 const bad=JSON.parse(h.data.get(KEY));bad.gear.body.refinedRank=4;assert.equal(h.g.validSaved(bad),false);
});
test('old saves need no migration or steel balance, and trial spending stays separate',()=>{
 const h=game(),s=stage(h.g,20);assert.equal(s.refinedSteel,undefined);assert.ok(h.g.validSaved(s));
 s.refinedSteel=99;s.ore=9;s.dust=6;openForge(h);
 assert.ok(forgeUI(h,'refine').pick().disabled);
 s.equipmentBag=Array.from({length:100},()=>h.g.makeGear('sword'));openForge(h);
 assert.ok(forgeUI(h,'mantle').pick().disabled);
 s.equipmentBag=[];s.refinedSteel=2;h.g.save();const saved=h.data.get(KEY);
 assert.ok(h.g.startCopiedTrial(20));openForge(h);forgeUI(h,'mantle').run();
 assert.equal(h.g.state.refinedSteel,0);assert.equal(h.data.get(KEY),saved);assert.ok(h.data.get(PKEY));
});

test('the 30F foil trades power for guaranteed low-SP hits and acts before a near-speed enemy',()=>{
 const h=game(),{g,math}=h;
 const early=stage(g,20);early.refinedSteel=5;openForge(h);
 const unavailable=forgeUI(h,'foil');assert.ok(unavailable.pick().disabled);assert.ok(unavailable.n().some(x=>x.textContent==='地下30Fから作れます'));
 const s=stage(g,30);s.refinedSteel=5;openForge(h);
 const oldSpeed=g.stats().speed,recipe=forgeUI(h,'foil');
 recipe.run();assert.equal(s.refinedSteel,3);
 g.equipGear(s.equipmentBag.findIndex(i=>i.id==='galeFoil'));
 assert.equal(s.gear.weapon.extra.speed,6);assert.equal(g.stats().speed,oldSpeed+6);
 assert.equal(g.weaponInfo().spCost,1);assert.equal(g.weaponInfo().accuracy,100);assert.equal(g.weaponInfo().skill,null);
 for(let i=0;i<3;i++){
  const t=forgeUI(h,'temperFoil');assert.ok(t.n().some(x=>x.textContent.includes('攻撃 '+(5+i)+' → '+(6+i))));
  t.run();assert.equal(s.gear.weapon.power,6+i);
 }
 assert.equal(s.gear.weapon.refinedRank,3);assert.ok(forgeUI(h,'temperFoil').pick().disabled);
 s.ore=5;s.dust=5;
 const basic=recipe.n().find(x=>x.dataset.basicForgePick==='weapon');
 assert.ok(basic.disabled);basic.listeners.click();assert.equal(s.gear.weapon.power,8);assert.equal(s.ore,5);
 assert.ok(g.attuneWeapon('fire'));assert.equal(g.weaponInfo().element,'fire');
 g.startBattle('battle');const e=s.battle.enemies[0];e.speed=oldSpeed+3;
 const sp=s.sp,enemyHp=e.hp;math.random=()=>.9998;
 assert.ok(g.resolveTurn({type:'attack',target:0}));
 assert.equal(s.sp,sp-1);assert.ok(e.hp<enemyHp);
 assert.match(s.battle.log.join(' '),/炎属性の追撃.*が攻撃を仕掛けた/);
 const saved=game(Object.fromEntries(h.data)).g.state;
 assert.equal(saved.gear.weapon.refinedRank,3);assert.equal(saved.gear.weapon.element,'fire');
});
test('refined foil cannot bypass its temper cap through the 71F side path',()=>{
 const h=game(),{g}=h,s=stage(g,30);s.refinedSteel=2;openForge(h);forgeUI(h,'foil').run();
 g.equipGear(s.equipmentBag.findIndex(i=>i.id==='galeFoil'));
 const next=g.state=g.makeFloor(71,s);next.ore=10;
 const i=next.cells.findIndex(c=>c.type==='crossroad');assert.ok(i>=0);g.step(i);
 const option=nodes(h.elements.get('crossroadOptions')).find(n=>n.textContent==='武器を打ち直す');
 assert.ok(option?.disabled);const power=next.gear.weapon.power;option.listeners.click();
 assert.equal(next.ore,10);assert.equal(next.gear.weapon.power,power);assert.ok(g.validSaved(next));
});

function reclaimUI(h){
 const all=()=>nodes(h.elements.get('crafting'));
 const by=(key)=>all().find(n=>n.dataset[key]==='true');
 return {all,by,pick(i){
   const s=by('reclaimSelect');assert.ok(s,'reclaim select');
   all().find(n=>n.className==='attune-panel gear-reclaim').open=true;
   s.value=String(i);s.listeners.change();
   return by('reclaimConfirm');
 }};
}
test('forge reclaims exactly one specified bag item and feeds refining without spending equipped gear',()=>{
 const h=game(),{g,math,data}=h,s=stage(g,20);math.random=()=>.9;
 s.ore=2;s.dust=1;const sword=g.makeGear('sword'),second={...sword,power:sword.power+1};
 const helm=g.makeGear('circlet');s.equipmentBag=[sword,second,helm];const worn=s.gear.weapon;
 openForge(h);const f=reclaimUI(h);
 const stale=f.pick(1);assert.ok(stale);assert.ok(f.all().some(n=>n.textContent.includes('鉱石 2 → 3')));
 assert.equal(s.equipmentBag.length,3);f.by('reclaimCancel').listeners.click();stale.listeners.click();assert.deepEqual(Array.from(s.equipmentBag),[sword,second,helm]);
 const ok=f.pick(1);ok.listeners.click();ok.listeners.click();
 assert.deepEqual(Array.from(s.equipmentBag),[sword,helm]);assert.equal(s.ore,3);assert.equal(s.gear.weapon,worn);
 f.pick(1).listeners.click();assert.equal(s.dust,2);assert.equal(s.equipmentBag.length,1);
 forgeUI(h,'refine').run();assert.equal(s.refinedSteel,1);assert.equal(s.ore,0);assert.equal(s.dust,0);
 const restored=game(Object.fromEntries(data)).g.state;
 assert.equal(restored.equipmentBag.length,1);assert.equal(restored.equipmentBag[0].power,sword.power);
 assert.equal(restored.refinedSteel,1);
});
test('reclaim excludes special rolls and checks item identity, active recipe, facility, and material limit',()=>{
 const h=game(),{g,math}=h,s=stage(g,30);math.random=()=>.9;
 const plain=g.makeGear('sword'),replacement={...plain},last={...plain};
 s.equipmentBag=[plain,{...plain,element:'fire'},{...plain,bonus:{attack:1}},{...plain,skill:'smash'},g.makeGear('travelerDagger'),g.makeGear('trophy_tideCroc'),last];
 openForge(h);const f=reclaimUI(h),choices=()=>Array.from(f.by('reclaimSelect').children,n=>n.value);
 assert.deepEqual(choices(),['','0','6']);
 const stale=f.pick(0);s.equipmentBag[0]=replacement;stale.listeners.click();assert.equal(s.equipmentBag[0],replacement);
 let confirm=f.pick(6);assert.ok(confirm);
 g.step(27);confirm.listeners.click();assert.equal(s.equipmentBag[6],last);
 openForge(h);s.ore=1e9;confirm=f.pick(0);assert.ok(confirm.disabled);confirm.listeners.click();assert.equal(s.ore,1e9);assert.equal(s.equipmentBag[0],replacement);
 s.ore=3;s.dust=2;confirm=f.pick(0);
 forgeUI(h,'refine').pick().listeners.click();
 confirm.listeners.click();assert.equal(s.equipmentBag[0],replacement);
});
test('reclaim in a copied trial does not alter normal equipment or materials',()=>{
 const h=game(),{g,data,math}=h,s=stage(g,20);math.random=()=>.9;
 s.equipmentBag=[g.makeGear('circlet')];s.dust=0;g.save();
 const original=data.get(KEY);
 assert.ok(g.startCopiedTrial(20));openForge(h);reclaimUI(h).pick(0).listeners.click();
 assert.equal(g.state.dust,1);assert.equal(g.state.equipmentBag.length,0);assert.equal(data.get(KEY),original);
 assert.equal(JSON.parse(data.get(PKEY)).dust,1);
});

test('guard bracelet is a 40F craft with fixed magic defense and three temper ranks',()=>{
 const h=game(),{g}=h;
 const early=stage(g,39);early.refinedSteel=3;early.cells[24].facility='forge';early.cells[24].open=true;openForge(h);
 assert.ok(forgeUI(h,'bracelet').pick().disabled);
 const s=stage(g,40);s.refinedSteel=5;openForge(h);
 const resist=g.stats().resist,craft=forgeUI(h,'bracelet').run();
 craft.listeners.click();assert.equal(s.refinedSteel,3);
 const i=s.equipmentBag.findIndex(it=>it.id==='emberBracelet');assert.ok(i>=0);
 assert.equal(s.equipmentBag[i].power,4);g.equipGear(i);assert.equal(g.stats().resist,resist+4);
 for(let j=0;j<3;j++)forgeUI(h,'temperBracelet').run();
 assert.equal(s.gear.hands.power,7);assert.equal(s.gear.hands.refinedRank,3);assert.equal(s.refinedSteel,0);
 assert.ok(forgeUI(h,'temperBracelet').pick().disabled);
 assert.ok(g.validSaved(s));
});
test('guard bracelet stores its once-per-battle use, can wait at full MP and refreshes for a new fight',()=>{
 const h=game(),{g,math,data}=h,s=stage(g,40);s.refinedSteel=2;openForge(h);forgeUI(h,'bracelet').run();
 g.equipGear(s.equipmentBag.findIndex(it=>it.id==='emberBracelet'));
 math.random=()=>.05;g.startBattle('battle');let b=s.battle;
 b.enemies.forEach(e=>{e.hp=e.maxHp=300;e.attack=e.magic=1;});
 s.mp=g.stats().mp;
 assert.ok(g.resolveTurn({type:'guard'}));assert.equal(b.emberGuardUsed,undefined);
 assert.ok(g.resolveTurn({type:'spell',id:'fire1',target:0}));assert.equal(b.emberGuardUsed,undefined);
 s.mp=g.stats().mp-2;g.drawBattle();assert.match(h.elements.get('jobBattleHint').textContent,/残り1回/);
 assert.ok(g.resolveTurn({type:'guard'}));assert.equal(b.emberGuardUsed,true);assert.equal(s.mp,g.stats().mp);
 assert.match(b.log.join(' '),/MPが2回復/);
 const reboot=game(Object.fromEntries(data)),t=reboot.g.state;
 assert.equal(t.battle.emberGuardUsed,true);
 t.mp-=8;const before=t.mp;assert.ok(reboot.g.resolveTurn({type:'guard'}));assert.equal(t.mp,before);
 assert.match(reboot.elements.get('jobBattleHint').textContent,/使用済み/);
 const invalid=JSON.parse(JSON.stringify(t));invalid.gear.hands=null;
 assert.equal(reboot.g.validSaved(invalid),false);
 b.enemies.forEach(e=>{e.hp=0;});g.finishBattle();g.leaveBattle();
 g.startBattle('battle');b=s.battle;assert.equal(b.emberGuardUsed,undefined);s.mp=0;
 assert.ok(g.resolveTurn({type:'guard'}));assert.equal(s.mp,5);assert.equal(b.emberGuardUsed,true);
});

test('a fixed batch preview consumes only the shown amounts after confirmation, in one saved operation',()=>{
 const h=game(),s=stage(h.g,20);s.ore=17;s.dust=7;s.refinedSteel=5;openForge(h);
 const f=forgeUI(h,'refine'),control=key=>f.n().find(n=>n.dataset.refineQty===key);
 const count=()=>f.n().find(n=>n.dataset.refineCount).textContent;
 const shown=()=>f.n().find(n=>n.className?.includes('forge-batch-preview')).textContent;
 assert.equal(count(),'1個');
 control('more').listeners.click();assert.equal(count(),'2個');
 control('max').listeners.click();assert.equal(count(),'3個');
 control('less').listeners.click();assert.equal(count(),'2個');
 assert.match(shown(),/鉱石 17 → 11.*魔素 7 → 3.*薄明鋼 5 → 7／99/);
 f.pick().listeners.click();
 assert.deepEqual([s.ore,s.dust,s.refinedSteel],[17,7,5]);
 control('max').listeners.click();assert.equal(count(),'2個');
 const stale=f.confirm();f.n().find(n=>n.textContent==='やめる').listeners.click();stale.listeners.click();
 assert.deepEqual([s.ore,s.dust,s.refinedSteel],[17,7,5]);
 assert.equal(count(),'2個');
 const done=f.run();done.listeners.click();
 assert.deepEqual([s.ore,s.dust,s.refinedSteel],[11,3,7]);assert.equal(count(),'1個');
 const reload=game(Object.fromEntries(h.data));
 assert.deepEqual([reload.g.state.ore,reload.g.state.dust,reload.g.state.refinedSteel],[11,3,7]);
});

test('capacity trims the maximum and any inventory drift invalidates a pending batch',()=>{
 const h=game(),s=stage(h.g,20);s.ore=99;s.dust=99;s.refinedSteel=97;openForge(h);
 const f=forgeUI(h,'refine'),max=()=>f.n().find(n=>n.dataset.refineQty==='max');
 max().listeners.click();assert.equal(f.n().find(n=>n.dataset.refineCount).textContent,'2個');
 f.pick().listeners.click();const stale=f.confirm();s.ore=98;
 stale.listeners.click();assert.deepEqual([s.ore,s.dust,s.refinedSteel],[98,99,97]);assert.ok(!f.confirm());
 f.run();assert.deepEqual([s.ore,s.dust,s.refinedSteel],[92,95,99]);assert.ok(f.pick().disabled);
 assert.ok(f.n().some(n=>n.textContent==='薄明鋼は99個まで'));
});

test('craft confirmation uses the real equipment comparison and does not spend or equip',()=>{
 for(const [recipe,gear,slot] of [['mantle','twilightMantle','body'],['foil','galeFoil','weapon'],['bracelet','emberBracelet','hands']]){
   const h=game(),{g,data}=h,s=stage(g,40);s.refinedSteel=4;
   if(slot==='weapon')Object.assign(s.gear.weapon,{spCost:3,element:'fire',skill:'smash',power:12});
   openForge(h);const f=forgeUI(h,recipe),before=data.get(KEY),current=s.gear[slot],inv=s.equipmentBag.length;
   f.pick().listeners.click();
   assert.equal(s.refinedSteel,4);assert.equal(s.equipmentBag.length,inv);assert.equal(s.gear[slot],current);assert.equal(data.get(KEY),before);
   const preview=f.n().map(x=>x.textContent).find(str=>str.startsWith('持ち替えた場合：'));
   assert.ok(preview);
   assert.ok(f.n().some(x=>x.textContent.startsWith('現在：'+(current?.name||'装備なし'))));
   if(slot==='weapon')assert.ok(f.n().some(x=>x.textContent==='SP 3・炎属性・付与スキルあり → SP 1・無属性・付与スキルなし'));
   const old=f.confirm();f.n().find(x=>x.textContent==='やめる').listeners.click();old.listeners.click();
   assert.equal(s.refinedSteel,4);assert.equal(s.equipmentBag.length,inv);
   f.run();const created=s.equipmentBag.at(-1);assert.equal(created.id,gear);
   assert.equal(preview,'持ち替えた場合：'+g.gearComparison(created));assert.equal(s.refinedSteel,2);
   assert.equal(s.gear[slot],current);assert.equal(g.validSaved(s),true);
 }
});
test('receipt reviews the exact just-crafted item after a bag reorder, without paying or equipping again',()=>{
 const h=game(),{g,elements,data}=h,s=stage(g,30);s.refinedSteel=4;
 openForge(h);const f=forgeUI(h,'foil');f.run();const earlier=s.equipmentBag.at(-1),first=f.n().find(x=>x.dataset.forgeReceipt==='foil');
 f.run();const newest=s.equipmentBag.at(-1),fresh=f.n().find(x=>x.dataset.forgeReceipt==='foil');
 assert.notEqual(newest,earlier);assert.deepEqual(newest,earlier);assert.notEqual(first,fresh);
 s.equipmentBag.reverse();
 first.listeners.click();assert.equal(elements.get('bagPanel').classList.contains('hide'),true);
 const old=s.gear.weapon,before=data.get(KEY);fresh.listeners.click();
 assert.equal(elements.get('bagPanel').classList.contains('hide'),false);assert.equal(s.gear.weapon,old);assert.equal(s.refinedSteel,0);
 assert.equal(data.get(KEY),before);
 fresh.listeners.click();
 assert.equal(elements.get('bagPanel').classList.contains('hide'),false);
 const equip=nodes(elements.get('equipment')).find(x=>x.textContent==='装備する');assert.ok(equip);
 equip.listeners.click();assert.equal(s.gear.weapon,newest);assert.ok(s.equipmentBag.includes(earlier));
});
test('leaving the forge or missing exact identity invalidates a receipt',()=>{
 const h=game(),{g,elements}=h,s=stage(g,30);s.refinedSteel=4;openForge(h);
 const f=forgeUI(h,'foil');f.run();
 const b=f.n().find(x=>x.dataset.forgeReceipt==='foil'),i=s.equipmentBag.length-1;
 s.equipmentBag[i]={...s.equipmentBag[i]};b.listeners.click();assert.equal(elements.get('bagPanel').classList.contains('hide'),true);
 f.run();const next=f.n().find(x=>x.dataset.forgeReceipt==='foil');
 g.step(27);next.listeners.click();assert.equal(elements.get('bagPanel').classList.contains('hide'),true);
 openForge(h);assert.equal(f.n().some(x=>x.dataset.forgeReceipt),false);
});

function shortageForge({floor=30,steel=0,ore=9,dust=6,fill=false}={}){
 const h=game(),s=stage(h.g,floor);
 Object.assign(s,{refinedSteel:steel,ore,dust});
 if(fill)s.equipmentBag=Array.from({length:100},()=>h.g.makeGear('boots'));
 h.g.step(24);
 const open=()=>h.elements.get('actions').children.find(n=>n.textContent==='設備を使う').listeners.click();
 open();
 const all=()=>nodes(h.elements.get('crafting'));
 const by=(key,value)=>all().find(n=>n.dataset[key]===value);
 const balance=()=>[s.ore,s.dust,s.refinedSteel];
 return {...h,s,open,all,by,balance};
}
test('a missing-steel shortcut presets exactly the shortage, then returns without automatically crafting or spending twice',()=>{
 const h=shortageForge({steel:1}),{s,by,balance,all,data}=h;
 const before=data.get(KEY),opening=by('refineShortcut','boots');
 assert.equal(opening.textContent,'不足の1個を精製…');
 opening.listeners.click();assert.deepEqual(balance(),[9,6,1]);assert.equal(data.get(KEY),before);
 const abandoned=by('refineConfirm','refine');
 all().find(n=>n.textContent==='やめる').listeners.click();abandoned.listeners.click();
 assert.deepEqual(balance(),[9,6,1]);assert.equal(data.get(KEY),before);
 opening.listeners.click();assert.equal(by('refineConfirm','refine'),undefined);
 by('refineShortcut','boots').listeners.click();
 const refine=by('refineConfirm','refine');assert.equal(refine.textContent,'1個を精製する');
 refine.listeners.click();refine.listeners.click();assert.deepEqual(balance(),[6,4,2]);
 assert.equal(s.equipmentBag.length,0);
 by('refinePick','boots').listeners.click();by('refineConfirm','boots').listeners.click();
 assert.deepEqual(balance(),[6,4,0]);assert.equal(s.equipmentBag.at(-1).id,'anchorBoots');
 assert.equal(game(Object.fromEntries(data)).g.state.equipmentBag.at(-1).id,'anchorBoots');
});
test('shortfall hints require exact materials and never circumvent floor, bag, or equipment limits',()=>{
 let h=shortageForge({ore:4,dust:3});
 assert.ok(h.all().some(n=>n.textContent==='不足分の精製には鉱石があと2個、魔素があと1個必要。'));
 assert.equal(h.by('refineShortcut','boots'),undefined);
 for(const opt of [{floor:20},{fill:true}]){
  h=shortageForge(opt);assert.equal(h.by('refineShortcut','boots'),undefined);
 }
 h=shortageForge();assert.equal(h.by('refineShortcut','temperBoots'),undefined);
});
test('a worn item needs one steel, and rechecking inventory rejects a stale shortcut and outdated confirmation',()=>{
 const h=shortageForge({steel:2}),{s,g,by,balance}=h;
 by('refinePick','boots').listeners.click();by('refineConfirm','boots').listeners.click();
 g.equipGear(s.equipmentBag.length-1);assert.equal(s.gear.feet?.id,'anchorBoots');
 const stale=by('refineShortcut','temperBoots');assert.equal(stale.textContent,'不足の1個を精製…');
 s.gear.feet.refinedRank=3;stale.listeners.click();assert.equal(by('refineConfirm','refine'),undefined);
 s.gear.feet.refinedRank=0;stale.listeners.click();
 const confirm=by('refineConfirm','refine');
 s.ore=8;confirm.listeners.click();assert.deepEqual(balance(),[8,6,0]);
 by('refineShortcut','temperBoots').listeners.click();by('refineConfirm','refine').listeners.click();
 by('refinePick','temperBoots').listeners.click();by('refineConfirm','temperBoots').listeners.click();
 assert.deepEqual(balance(),[5,4,0]);assert.equal(s.gear.feet.refinedRank,1);
});
test('60F earth hammer is a costly heavier alternative, crafts exactly once, and reloads with temper',()=>{
 const early=game(),es=stage(early.g,50);es.refinedSteel=5;openForge(early);
 assert.ok(forgeUI(early,'hammer').pick().disabled);assert.equal(es.refinedSteel,5);
 const h=game(),s=stage(h.g,60);s.refinedSteel=6;
 s.gear.weapon={...h.g.makeGear('sword'),spCost:1,accuracy:100,element:null,skill:null};
 openForge(h);const f=forgeUI(h,'hammer'),old=s.gear.weapon;
 f.pick().listeners.click();assert.ok(f.n().some(n=>n.textContent.includes('無属性・付与スキルなし → SP 3・土属性・付与スキルあり')));
 const confirm=f.confirm();confirm.listeners.click();confirm.listeners.click();assert.equal(s.refinedSteel,4);
 const i=s.equipmentBag.findIndex(g=>g.id==='seismicHammer');
 assert.equal(s.equipmentBag.filter(g=>g.id==='seismicHammer').length,1);
 assert.equal(s.gear.weapon,old);assert.ok(forgeUI(h,'temperHammer').pick().disabled);
 h.g.equipGear(i);const item=s.gear.weapon;
 assert.deepEqual([item.power,item.spCost,item.accuracy,item.element,item.skill],[12,3,96,'earth','smash']);
 assert.ok(h.g.stats().attack>12);
 for(let j=0;j<3;j++)forgeUI(h,'temperHammer').run();
 assert.equal(item.power,15);assert.equal(item.refinedRank,3);assert.equal(s.refinedSteel,1);
 assert.ok(forgeUI(h,'temperHammer').pick().disabled);
 const after=game(Object.fromEntries(h.data)).g.state.gear.weapon;
 assert.deepEqual([after.power,after.refinedRank,after.element,after.skill],[15,3,'earth','smash']);
 h.g.startBattle('strong');s.battle.enemies[0].hp=s.battle.enemies[0].maxHp=1000;h.math.random=()=>.08;
 const sp=s.sp;assert.ok(h.g.resolveTurn({type:'smash',target:0}));
 assert.equal(s.sp,sp-4);assert.match(s.battle.log.join(' '),/土属性の追撃/);
});

test('normal forge previews exact primary stats and prevents cancelling or stale buttons from spending',()=>{
 const h=game(),s=stage(h.g,20);s.ore=4;s.gear.body=h.g.makeGear('cloak');
 s.gear.weapon.power=15;s.gear.body.power=8;openForge(h);
 const n=()=>nodes(h.elements.get('crafting')),btn=(key,slot)=>n().find(x=>x.dataset[key]===slot);
 assert.ok(n().some(x=>x.textContent==='攻撃 15 → 17 ／ 鉱石2'));
 assert.ok(n().some(x=>x.textContent==='防御 8 → 10 ／ 鉱石2'));
 btn('basicForgePick','weapon').listeners.click();
 const stale=btn('basicForgeConfirm','weapon');
 assert.equal(s.ore,4);assert.equal(s.gear.weapon.power,15);
 n().find(x=>x.textContent==='やめる').listeners.click();stale.listeners.click();assert.equal(s.ore,4);
 btn('basicForgePick','weapon').listeners.click();
 const executed=btn('basicForgeConfirm','weapon');executed.listeners.click();executed.listeners.click();
 assert.equal(s.gear.weapon.power,17);assert.equal(s.ore,2);assert.equal(s.gear.body.power,8);
 assert.ok(n().some(x=>x.textContent==='攻撃 17 → 19 ／ 鉱石2'));
 btn('basicForgePick','body').listeners.click();btn('basicForgeConfirm','body').listeners.click();
 assert.equal(s.gear.body.power,10);assert.equal(s.ore,0);
 assert.equal(btn('basicForgePick','weapon').disabled,true);
 assert.ok(n().some(x=>x.textContent==='鉱石があと2個必要です'));
 const saved=game(Object.fromEntries(h.data)).g.state;
 assert.deepEqual([saved.ore,saved.gear.weapon.power,saved.gear.body.power],[0,17,10]);
});
test('normal forge blocks unequipped, capped and refined gear, and confirmation cannot transfer to a replacement item',()=>{
 const h=game(),s=stage(h.g,20);s.ore=4;s.gear.body=null;s.gear.weapon.power=998;openForge(h);
 const n=()=>nodes(h.elements.get('crafting')),btn=(key,slot)=>n().find(x=>x.dataset[key]===slot);
 assert.ok(btn('basicForgePick','weapon').disabled&&btn('basicForgePick','body').disabled);
 assert.ok(n().some(x=>x.textContent==='これ以上は強化できません'));
 assert.ok(n().some(x=>x.textContent==='装備してから強化できます'));
 s.gear.weapon=h.g.makeGear('sword');openForge(h);btn('basicForgePick','weapon').listeners.click();
 const stale=btn('basicForgeConfirm','weapon');s.gear.weapon=h.g.makeGear('sword');
 stale.listeners.click();assert.equal(s.ore,4);
 s.gear.body=h.g.makeGear('twilightMantle');openForge(h);
 assert.ok(btn('basicForgePick','body').disabled);
 assert.ok(n().some(x=>x.textContent.includes('この装備は「精製と精錬」')));
});
test('forge filter includes immediately actionable and affordably smelted gear, retaining receipts',()=>{
 const h=game(),s=stage(h.g,40);s.ore=3;s.dust=2;s.refinedSteel=1;
 openForge(h);const list=()=>nodes(h.elements.get('crafting'));
 const btn=(name,key)=>list().find(n=>key===undefined?n.dataset[name]:n.dataset[name]===key);
 const toggle=()=>btn('forgeReadyFilter').listeners.click();
 assert(btn('refinePick','hearth'));toggle();
 assert(!btn('refinePick','hearth'));assert(btn('refineShortcut','scrollRing'));assert(!btn('refinePick','temperScrollRing'));
 const material=[s.ore,s.dust,s.refinedSteel];
 toggle();assert(btn('refinePick','hearth'));assert.deepEqual([s.ore,s.dust,s.refinedSteel],material);
 toggle();btn('refineShortcut','scrollRing').listeners.click();btn('refineConfirm','refine').listeners.click();
 assert.deepEqual([s.ore,s.dust,s.refinedSteel],[0,0,2]);
 btn('refinePick','scrollRing').listeners.click();btn('refineConfirm','scrollRing').listeners.click();
 assert.equal(s.refinedSteel,0);assert(btn('forgeReceipt','scrollRing'));
 assert(!btn('refinePick','hearth'));assert(s.equipmentBag.some(x=>x.id==='scrollRing'));
});

test('direct from materials previews the net cost and delivers only one item without changing equipment',()=>{
 for(const steel of [0,1]){
  const h=shortageForge({steel}),{s,by,balance,data,all}=h,input=balance(),raw=data.get(KEY),gear=s.gear.feet;
  by('forgeReadyFilter','true').listeners.click();
  const begin=by('forgeMaterials','boots');begin.listeners.click();
  assert.deepEqual(balance(),input);assert.equal(data.get(KEY),raw);
  const confirmation=by('forgeMaterialsConfirm','boots');
  assert.ok(all().some(x=>x.textContent==='鉱石 9 → '+(9-3*(2-steel))+' ／ 魔素 6 → '+(6-2*(2-steel))+' ／ 薄明鋼 '+steel+' → 0'));
  all().find(x=>x.textContent==='やめる').listeners.click();confirmation.listeners.click();
  assert.deepEqual(balance(),input);assert.equal(data.get(KEY),raw);
  by('forgeMaterials','boots').listeners.click();const commit=by('forgeMaterialsConfirm','boots');commit.listeners.click();commit.listeners.click();
  assert.deepEqual(balance(),[9-3*(2-steel),6-2*(2-steel),0]);assert.equal(s.gear.feet,gear);
  assert.equal(s.equipmentBag.length,1);assert.equal(s.equipmentBag[0].id,'anchorBoots');
  assert.equal(game(Object.fromEntries(data)).g.state.equipmentBag[0].id,'anchorBoots');
  assert.ok(by('forgeReceipt','boots'));assert.equal(by('forgeMaterials','temperBoots'),undefined);
 }
});
test('direct forge never uses stale balances, a full bag, or a locked recipe',()=>{
 for(const options of [{floor:20},{fill:true},{ore:5,dust:3},{steel:2}]){
  const h=shortageForge(options);assert.equal(h.by('forgeMaterials','boots'),undefined);
 }
 for(const change of [({s})=>s.ore++,({s,g})=>s.equipmentBag=Array.from({length:100},()=>g.makeGear('boots'))]){
  const h=shortageForge({steel:1});h.by('forgeMaterials','boots').listeners.click();
  change(h);const expected=h.balance(),length=h.s.equipmentBag.length,before=h.data.get(KEY);
  h.by('forgeMaterialsConfirm','boots').listeners.click();
  assert.deepEqual(h.balance(),expected);assert.equal(h.s.equipmentBag.length,length);assert.equal(h.data.get(KEY),before);
  assert.equal(h.by('forgeMaterialsConfirm','boots'),undefined);
 }
});

test('tempering with raw materials uses two actions, one steel equivalent and one rank, even with a full bag',()=>{
 const h=shortageForge({steel:2}),{g,s,by,balance,data,all}=h;
 forgeUI(h,'boots').run();g.equipGear(s.equipmentBag.findIndex(x=>x.id==='anchorBoots'));
 const item=s.gear.feet,power=item.power;const bag=s.equipmentBag.length;
 by('forgeReadyFilter','true').listeners.click();
 const start=by('forgeMaterials','temperBoots');assert.ok(start&&!start.disabled);start.listeners.click();
 const prior=by('forgeMaterialsConfirm','temperBoots');
 assert.ok(all().some(n=>n.textContent.includes('精錬 ＋0 → ＋1')));
 assert.deepEqual(balance(),[9,6,0]);assert.equal(item.refinedRank,undefined);
 all().find(n=>n.textContent==='やめる').listeners.click();prior.listeners.click();
 assert.deepEqual(balance(),[9,6,0]);
 by('forgeMaterials','temperBoots').listeners.click();const finish=by('forgeMaterialsConfirm','temperBoots');
 s.equipmentBag=Array.from({length:100},()=>g.makeGear('sword'));
 finish.listeners.click();finish.listeners.click();
 assert.deepEqual(balance(),[6,4,0]);assert.equal(s.gear.feet,item);
 assert.equal(item.refinedRank,1);assert(item.power>power);assert.equal(s.equipmentBag.length,100);
 const saved=game(Object.fromEntries(data)).g.state;assert.equal(saved.gear.feet.refinedRank,1);assert.equal(saved.gear.feet.power,item.power);
 for(let i=1;i<3;i++){
  by('forgeMaterials','temperBoots').listeners.click();by('forgeMaterialsConfirm','temperBoots').listeners.click();
 }
 assert.equal(item.refinedRank,3);assert.deepEqual(balance(),[0,0,0]);
 assert.equal(by('forgeMaterials','temperBoots'),undefined);assert.equal(bag,0);
});
test('combined temper stops if stock, exact equipment or previewed power changes',()=>{
 for(const change of [s=>s.ore--,s=>s.gear.feet={...s.gear.feet},s=>s.gear.feet.power++,s=>s.gear.feet.refinedRank=1]){
  const h=shortageForge({steel:2}),{g,s,by,balance,data}=h;forgeUI(h,'boots').run();
  g.equipGear(s.equipmentBag.findIndex(x=>x.id==='anchorBoots'));
  by('forgeMaterials','temperBoots').listeners.click();change(s);
  const b=balance(),p=s.gear.feet.power,raw=data.get(KEY),r=s.gear.feet.refinedRank;
  by('forgeMaterialsConfirm','temperBoots').listeners.click();
  assert.deepEqual(balance(),b);assert.equal(data.get(KEY),raw);assert.equal(s.gear.feet.power,p);assert.equal(s.gear.feet.refinedRank,r);
 }
});

test('newly forged gear can be compared then optionally worn at the forge, retaining previous gear',()=>{
 for(const steel of [0,2]){
  const h=shortageForge({steel}),{s,by,data,all,balance}=h;
  const old=h.g.makeGear('boots');s.gear.feet=old;
  by('forgeReadyFilter','true').listeners.click();
  if(steel){by('refinePick','boots').listeners.click();by('refineConfirm','boots').listeners.click();}
  else{by('forgeMaterials','boots').listeners.click();by('forgeMaterialsConfirm','boots').listeners.click();}
  const crafted=s.equipmentBag[0],stock=balance(),wear=by('forgeEquip','boots');
  assert.equal(s.gear.feet,old);
  assert.ok(all().some(n=>n.textContent.startsWith('持ち替え：'+old.name+' → '+crafted.name)));
  wear.listeners.click();wear.listeners.click();
  assert.equal(s.gear.feet,crafted);assert.deepEqual(balance(),stock);
  assert.equal(s.equipmentBag.length,1);assert.deepEqual(s.equipmentBag[0],old);
  assert.ok(by('forgeWorn','boots'));assert.ok(by('forgeMaterials','temperBoots'));
  assert.equal(game(Object.fromEntries(data)).g.state.gear.feet.id,'anchorBoots');
 }
});
test('forge wear does not change a replacement item, a removed recipe output or an item at another location',()=>{
 for(const action of [
  (h)=>{h.s.gear.feet=h.g.makeGear('boots');},
  (h)=>{h.s.equipmentBag[0]=h.g.makeGear('boots');},
  (h)=>{h.g.step(27);}
 ]){
  const h=shortageForge({steel:2});forgeUI(h,'boots').run();const wear=h.by('forgeEquip','boots');
  action(h);const before=JSON.stringify(h.s);wear.listeners.click();assert.equal(JSON.stringify(h.s),before);
 }
});

test('the same weapon comparison shows attack, SP budget, affinity, and skill before equipping',()=>{
 const {g}=game(),s=stage(g,40);
 s.gear.weapon={...g.makeGear('sword'),power:4,spCost:2,accuracy:95,bonus:null,element:'fire',skill:'smash'};
 const axe={...g.makeGear('sword'),power:10,spCost:4,accuracy:90,bonus:null,element:'water',skill:null};
 s.sp=11;const original=JSON.stringify(s),summary=g.gearComparison(axe);
 assert.match(summary,/攻撃 \+6/);assert.match(summary,/命中率 (-5|−5)%/);
 assert.match(summary,/通常攻撃SP 2→4（今のSPで 5→2回）/);assert.match(summary,/武器属性 炎→水/);assert.match(summary,/スマッシュ あり→なし/);
 assert.equal(JSON.stringify(s),original);assert.equal(g.gearComparison(s.gear.weapon),'能力値の変化なし');
 assert.doesNotMatch(g.gearComparison(g.makeGear('lid')),/通常攻撃SP|武器属性|スマッシュ/);
 s.equipmentBag.push(axe);g.equipGear(s.equipmentBag.length-1);
 assert.equal(g.weaponInfo().spCost,4);assert.equal(g.weaponInfo().element,'water');assert.equal(g.weaponInfo().skill,null);
});

test('forge opens with only making visible, and browsing tabs cannot spend a pending recipe',()=>{
 const h=game(),s=stage(h.g,40);s.ore=8;s.dust=6;s.refinedSteel=1;
 openForge(h);
 const all=()=>nodes(h.elements.get('crafting')),pick=(k,id)=>all().find(n=>n.dataset[k]===id);
 const active=()=>all().filter(n=>n.dataset.forgeView&&!n.hidden).map(n=>n.dataset.forgeView);
 assert.deepEqual(active(),['make']);
 pick('refineShortcut','scrollRing').listeners.click();
 assert.deepEqual(active(),['materials']);
 const stale=pick('refineConfirm','refine');
 assert.deepEqual([s.ore,s.dust,s.refinedSteel],[8,6,1]);
 pick('forgeTab','attune').listeners.click();
 assert.deepEqual(active(),['attune']);stale.listeners.click();
 assert.deepEqual([s.ore,s.dust,s.refinedSteel],[8,6,1]);
 pick('forgeTab','make').listeners.click();
 pick('refineShortcut','scrollRing').listeners.click();
 pick('refineConfirm','refine').listeners.click();
 assert.deepEqual(active(),['make']);
 assert.deepEqual([s.ore,s.dust,s.refinedSteel],[5,4,2]);
 assert.ok(h.g.validSaved(s));
});

test('batch temper spends exactly the held steel for each step and survives a reload',()=>{
 for(const [steel,rank,end] of [[2,0,2],[3,0,3],[4,1,3]]){
  const h=shortageForge({steel:5}),{g,s,by,balance,data}=h;
  forgeUI(h,'boots').run();g.equipGear(s.equipmentBag.findIndex(x=>x.id==='anchorBoots'));
  if(rank)forgeUI(h,"temperBoots").run();
  s.refinedSteel=steel;const w=s.gear.feet;
  const p=w.power;g.save();const materials=balance(),raw=data.get(KEY);
  by('refinePick','temperBoots').listeners.click();const all=by('temperBatch','temperBoots');
  assert.ok(all);assert.equal(all.textContent,'＋'+end+'まで精錬（薄明鋼'+(end-rank)+'）');
  assert.deepEqual(balance(),materials);assert.equal(data.get(KEY),raw);
  all.listeners.click();all.listeners.click();
  assert.equal(w.refinedRank,end);assert.equal(w.power,p+end-rank);
  assert.deepEqual(balance(),[materials[0],materials[1],steel-(end-rank)]);
  assert.ok(g.validSaved(s));assert.equal(game(Object.fromEntries(data)).g.state.gear.feet.refinedRank,end);
  if(end===3){assert.equal(by('temperBatch','temperBoots'),undefined);assert.equal(by('refinePick','temperBoots').disabled,true);}
 }
});
test('a stale back step, equipped item, material count or panel cannot spend the batch',()=>{
 for(const update of [
  h=>h.by('forgeTab','materials').listeners.click(),
  h=>h.s.refinedSteel--,h=>h.s.gear.feet={...h.s.gear.feet},h=>h.s.gear.feet.power++, h=>h.g.step(27)
 ]){
  const h=shortageForge({steel:5}),{s,g,by,data}=h;
  forgeUI(h,'boots').run();g.equipGear(s.equipmentBag.findIndex(x=>x.id==='anchorBoots'));
  by('refinePick','temperBoots').listeners.click();
  const all=by('temperBatch','temperBoots');assert.ok(all);
  update(h);const compare=({msg,log,...rest})=>JSON.stringify(rest),before=compare(s),raw=data.get(KEY);
  all.listeners.click();
  assert.equal(compare(s),before);assert.equal(data.get(KEY),raw);
 }
});
