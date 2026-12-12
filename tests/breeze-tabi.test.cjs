const {game}=require('./rpg-harness.cjs'),test=require('node:test'),assert=require('node:assert/strict');
const nodes=n=>[n,...n.children.flatMap(nodes)];
function forgeAt(floor=50){
 const h=game(),{g,elements,math}=h;g.startNew();math.random=()=>.5;
 const s=g.state=g.makeFloor(floor,g.state);s.refinedSteel=5;s.allies=[];s.activeAlly=null;
 function forge(){g.step(24);elements.get('actions').children.find(n=>n.textContent==='設備を使う').listeners.click();}
 forge();
 const get=(k,id)=>nodes(elements.get('crafting')).find(n=>n.dataset[k]===id);
 const craft=id=>{const pick=get('refinePick',id);assert.ok(pick&&!pick.disabled);pick.listeners.click();const confirm=get('refineConfirm',id);assert.ok(confirm);confirm.listeners.click();return confirm};
 return {...h,forge,s,get,craft};
}
function scene(){
 const h=forgeAt(60),{g,s,craft}=h;craft('breezeTabi');g.equipGear(s.equipmentBag.findIndex(x=>x.id==='breezeTabi'));
 g.startBattle('battle',undefined,[g.expandedEnemies.voidLynx]);const b=s.battle,e=b.enemies[0];
 Object.assign(e,{hp:800,maxHp:800,speed:g.stats().speed+5,attack:g.stats().defense+7,defense:1});
 s.hp=g.stats().hp;s.sp=5;s.mp=25;s.shield=0;s.scrolls.fire1=8;s.levels.fire=1;return {...h,b,e};
}
const order=h=>nodes(h.elements.get('combatants')).find(n=>n.className==='enemy-timing')?.textContent;
test('60F forge receipt, temper limit and exact cost',()=>{
 const early=forgeAt(50);assert(early.get('refinePick','breezeTabi').disabled);
 const {g,s,craft,forge,data,get}=forgeAt(60);const before=g.stats().resist;
 const confirm=craft('breezeTabi');confirm.listeners.click();assert.equal(s.refinedSteel,3);
 g.equipGear(s.equipmentBag.findIndex(x=>x.id==='breezeTabi'));assert.equal(g.stats().resist,before+6);
 forge();for(let i=0;i<3;i++)craft('temperTabi');
 assert.equal(s.refinedSteel,0);assert.equal(g.stats().resist,before+9);assert(get('refinePick','temperTabi').disabled);
 const re=game(Object.fromEntries(data)).g;assert.equal(re.state.gear.feet.refinedRank,3);
});
test('rest is a next-turn initiative change that survives reload and expires after one turn',()=>{
 const h=scene(),g=h.g; g.drawBattle();assert.match(order(h),/敵が先/);
 assert(g.resolveTurn({type:'rest'}));assert.match(order(h),/主人公が先/);
 assert.equal(h.b.breezeRestTurn,1);assert.equal(h.b.turn,2);
 const reload=game(Object.fromEntries(h.data));const r=reload.g;r.drawBattle();
 assert.equal(r.state.battle.breezeRestTurn,1);assert.match(order(reload),/主人公が先/);
 const before=r.state.battle.log.length;assert(r.cast('fire1',0));
 const text=r.state.battle.log.slice(before).join(' ');
 assert.ok(text.indexOf('ファイアを発動')<text.indexOf('虚ろ目ヤマネコ'),text);
 assert.match(order(reload),/敵が先/);
 r.state.sp=2;assert(r.resolveTurn({type:'rest'}));assert.equal(r.state.battle.breezeRestTurn,1);
 assert.match(order(reload),/敵が先/);
 const invalid=JSON.parse(JSON.stringify(r.state));invalid.battle.breezeRestTurn=40;assert(!r.validSaved(invalid));
 const unequip=JSON.parse(JSON.stringify(r.state));unequip.gear.feet=null;assert(!r.validSaved(unequip));
});
test('guard and full SP do not spend the ability; guaranteed boss initiative remains guaranteed',()=>{
 const h=scene(),g=h.g;assert(g.resolveTurn({type:'guard'}));assert.equal(h.b.breezeRestTurn,undefined);
 h.s.sp=g.stats().sp;assert.equal(g.resolveTurn({type:'rest'}),false);assert.equal(h.b.breezeRestTurn,undefined);
 const shoes=h.s.gear.feet;g.startNew(true,30,'blade',5);g.state.gear.feet=shoes;g.state.allies=[];g.state.activeAlly=null;g.step(6);
 const b=g.state.battle;assert.equal(b.enemies[0].species,'galeIbex');
 g.state.sp=5;assert(g.resolveTurn({type:'guard'}));g.state.sp=5;assert(g.resolveTurn({type:'rest'}));
 assert.equal(b.turn,3);assert.equal(b.breezeRestTurn,2);assert.match(order(h),/敵が先/);
});
