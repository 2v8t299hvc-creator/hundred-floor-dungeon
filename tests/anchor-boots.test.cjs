const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const nodes=n=>[n,...n.children.flatMap(nodes)];
const KEY='hundred-floor-dungeon-v03',PKEY='hundred-floor-dungeon-practice-v03';
const id='anchorBoots',title='踏ん張りの長靴';
function forge(h){
 const {g,elements}=h;g.step(24);
 elements.get('actions').children.find(n=>n.textContent==='設備を使う').listeners.click();
 const all=()=>nodes(elements.get('crafting')),get=(k,v)=>all().find(n=>n.dataset[k]===v);
 return {all,get,run(recipe){const pick=get('refinePick',recipe);assert.equal(pick?.disabled,false);pick.listeners.click();const c=get('refineConfirm',recipe);c.listeners.click();return c;}};
}
function start(floor=30,steel=5){
 const h=game(),{g}=h;g.startNew();h.math.random=()=>.50;
 const s=g.state=g.makeFloor(floor,g.state);s.refinedSteel=steel;return {...h,s};
}
test('the recipe uses existing steel and comparison, exact receipt and capped refinement',()=>{
 const early=start(20);assert.equal(forge(early).get('refinePick','boots').disabled,true);
 const noSteel=start(30,1);assert.equal(forge(noSteel).get('refinePick','boots').disabled,true);
 const full=start();full.s.equipmentBag=Array.from({length:100},()=>full.g.makeGear('boots'));assert.equal(forge(full).get('refinePick','boots').disabled,true);
 const h=start(),{g,s,data,elements}=h;
 const f=forge(h),previous=data.get(KEY);
 f.get('refinePick','boots').listeners.click();
 assert.ok(f.all().some(n=>n.textContent==='持ち替えた場合：最大SP +4'));assert.equal(data.get(KEY),previous);
 const obsolete=f.get('refineConfirm','boots');f.all().find(x=>x.textContent==='やめる').listeners.click();
 obsolete.listeners.click();assert.equal(s.refinedSteel,5);
 const confirm=f.run('boots');confirm.listeners.click();assert.equal(s.refinedSteel,3);
 assert.equal(s.equipmentBag.filter(x=>x.id===id).length,1);assert.equal(s.gear.feet,null);
 const item=s.equipmentBag.at(-1),sp=g.stats().sp;
 f.get('forgeReceipt','boots').listeners.click();
 assert.equal(s.gear.feet,null);assert.ok(nodes(elements.get('equipment')).some(x=>x.textContent===title));
 nodes(elements.get('equipment')).find(x=>x.textContent==='装備する').listeners.click();
 assert.equal(s.gear.feet,item);assert.equal(g.stats().sp,sp+4);
 const t=forge(h);
 for(let i=0;i<3;i++)t.run('temperBoots');
 assert.equal(s.gear.feet.power,7);assert.equal(s.gear.feet.refinedRank,3);assert.equal(s.refinedSteel,0);
 assert.equal(t.get('refinePick','temperBoots').disabled,true);assert.ok(g.validSaved(s));
 assert.equal(game(Object.fromEntries(data)).g.state.gear.feet.power,7);
});
function fight(){
 const h=start(30,2),{s,g}=h;forge(h).run('boots');g.equipGear(s.equipmentBag.findIndex(x=>x.id===id));
 g.step(6);const b=s.battle;assert.equal(b.enemies[0].species,'steleLion');
 b.enemies[0].attack=22;s.shield=0;
 assert.ok(g.resolveTurn({type:'guard'}));assert.ok(g.resolveTurn({type:'guard'}));assert.equal(b.turn,3);
 return {...h,b};
}
test('SP payment and HP damage still occur; actual hostile SP loss is stopped once even across a reload',()=>{
 const h=fight(),{g,s,b,data,elements}=h;
 assert.match(elements.get('jobBattleHint').textContent,/残り1回/);
 const sp=s.sp,hp=s.hp,cost=g.weaponInfo().spCost;
 assert.ok(g.resolveTurn({type:'attack',target:0}));
 assert.equal(s.sp,sp-cost);assert.ok(s.hp<hp);assert.equal(b.anchorBootsUsed,true);
 assert.match(b.log.join(' '),/長靴でSP 6の減少を防いだ/);
 const again=game(Object.fromEntries(data)),t=again.g.state;
 assert.equal(t.battle.anchorBootsUsed,true);assert.ok(again.g.validSaved(t));
 again.g.drawBattle();assert.match(again.elements.get('jobBattleHint').textContent,/使用済み/);
 for(let i=0;i<4;i++)assert.ok(again.g.resolveTurn({type:'guard'}));
 assert.equal(t.battle.turn,8);t.shield=0;
 const before=t.sp;
 assert.ok(again.g.resolveTurn({type:'attack',target:0}));assert.equal(t.sp,before-cost-6);
 const invalid=JSON.parse(JSON.stringify(t));invalid.battle.anchorBootsUsed='yes';assert.equal(again.g.validSaved(invalid),false);
 b.enemies[0].hp=0;g.finishBattle();g.leaveBattle();g.startBattle('battle');
 assert.equal(s.battle.anchorBootsUsed,undefined);
});
test('guard, a complete shield, zero SP and stopped moves never waste the gear charge',()=>{
 for(const [action,prepare] of [
  [{type:'guard'},()=>{}],
  [{type:'spell',id:'fire1',target:0},h=>{h.s.shield=999;}],
  [{type:'spell',id:'fire1',target:0},h=>{h.s.sp=0;}],
  [{type:'spell',id:'fire1',target:0},h=>{h.b.stop=1;}]
 ]){
  const h=fight();prepare(h);assert.ok(h.g.resolveTurn(action));assert.equal(h.b.anchorBootsUsed,undefined);
 }
});
test('crafting in a copied trial keeps the normal inventory and payment untouched',()=>{
 const h=start(),{g,data}=h;g.save();const normal=data.get(KEY);assert.ok(g.startCopiedTrial(30,JSON.parse(normal),4));
 forge(h).run('boots');
 assert.equal(data.get(KEY),normal);assert.equal(g.state.refinedSteel,3);
 assert.equal(JSON.parse(data.get(PKEY)).equipmentBag.at(-1).id,id);
});

test('last-SP charm offers a crafted alternative, consumes once, and leaves old/practice saves intact',()=>{
 const early=start(40);assert.equal(forge(early).get('refinePick','sparkCharm').disabled,true);
 const {g,s,data,elements,math}=start(50,5),h={g,s,data,elements,math};
 const f=forge(h);f.run('sparkCharm');assert.equal(s.refinedSteel,3);
 const index=s.equipmentBag.findIndex(x=>x.id==='lastSparkCharm');
 const base=g.stats().defense;g.equipGear(index);assert.equal(g.stats().defense,base+4);
 const t=forge(h);t.run('temperSparkCharm');assert.equal(s.gear.neck.power,5);assert.equal(s.refinedSteel,2);
 s.gear.weapon.spCost=4;s.gear.weapon.accuracy=100;
 g.startBattle('battle');const b=s.battle,foe=b.enemies[0];b.enemies.splice(1);Object.assign(foe,{hp:999,maxHp:999,speed:1,attack:1,defense:1});
 math.random=()=>.5;
 s.sp=5;const a={type:'attack',target:0};
 assert.ok(g.resolveTurn(a));assert.equal(s.sp,1);assert.equal(b.lastSparkUsed,undefined);
 s.sp=4;s.gear.weapon.accuracy=1;assert.ok(g.resolveTurn(a));assert.equal(s.sp,0);assert.equal(b.lastSparkUsed,undefined);
 s.sp=4;s.gear.weapon.accuracy=100;assert.ok(g.resolveTurn(a));assert.equal(s.sp,3,b.log.join(" "));assert.equal(b.lastSparkUsed,true);
 assert.match(b.log.join(' '),/底力の護符：SP3回復/);
 const reload=game(Object.fromEntries(data)),saved=reload.g.state;assert.ok(reload.g.validSaved(saved));
 assert.equal(saved.battle.lastSparkUsed,true);
 saved.sp=4;assert.ok(reload.g.resolveTurn(a));assert.equal(saved.sp,0);
 const invalid=JSON.parse(JSON.stringify(saved));invalid.gear.neck=null;assert.equal(reload.g.validSaved(invalid),false);
 assert.ok(!data.has(PKEY));
});
