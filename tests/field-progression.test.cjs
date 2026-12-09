const assert=require('node:assert/strict'), test=require('node:test');
const {game}=require('./rpg-harness.cjs');
function arrive(g,from,practice=false){
 if(!g.state)g.startNew(practice);
 if(g.state.transition)g.dismissFloorEvent();
 const prior=g.state;g.state=g.makeFloor(from,prior);
 for(const c of g.state.cells)if(c.type==='bossArena')c.used=true;
 const i=g.state.cells.findIndex(c=>c.type==='stairs');
 g.state.cells[i].open=true;g.state.pos=i;g.state.hp=25;g.state.sp=0;g.state.mp=0;g.descend();
 return g.state;
}
test('4F/7F add aid; 11F refills all three resources and supplies only on first crossing',()=>{
 const {g,data}=game();assert.equal(g.fresh().potions,1);
 const a=arrive(g,3);assert.deepEqual(Array.from(a.supplied),[4]);assert.equal(a.potions,2);
 const b=arrive(g,6);assert.deepEqual(Array.from(b.supplied),[4,7]);
 const c=arrive(g,10);assert.equal(c.floor,11);assert.equal(c.potions,4);assert.equal(c.tonics,1);
 assert.equal(c.transition.hp,Math.ceil(g.stats().hp*.5));assert.equal(c.transition.mp,Math.ceil(g.stats().mp*.3));
 assert.equal(c.transition.sp,Math.ceil(g.stats().sp*.5));assert.equal(c.transition.supply,true);
 const restored=game(Object.fromEntries(data)).g;assert.ok(restored.state);
 restored.dismissFloorEvent();
 const repeat=arrive(restored,10);assert.equal(repeat.potions,4);assert.equal(repeat.transition.supply,false);
 const t=arrive(game().g,10,true);assert.equal(t.transition.supply,false);
});
function win(g){g.state.battle.enemies.forEach(e=>e.hp=0);g.finishBattle();g.save();}
test('encounters and actual used moves enter the guide; a normal restart keeps it and trial is isolated',()=>{
 const {g,math,data,elements}=game();g.startNew(false);g.state=g.makeFloor(11,g.state);
 g.startBattle('strong');const e=g.state.battle.enemies[0];assert.equal(e.species,'prismRam');assert.ok(g.fieldGuideBook().prismRam);assert.equal(g.fieldGuideBook().prismRam.moves.length,0);
 g.resolveTurn({type:'guard'});assert.ok(Array.from(g.fieldGuideBook().prismRam.moves).includes('晶角の構え'));win(g);
 assert.equal(g.fieldGuideBook().prismRam.won,true);
 const restored=game(Object.fromEntries(data)).g;assert.ok(restored.state);restored.startNew(false);
 assert.ok(restored.fieldGuideBook().prismRam.won);
 restored.drawFieldGuide();g.drawFieldGuide();assert.ok(elements.get('fieldGuideContent').children.length>=2);
 restored.startNew(true,31);assert.equal(restored.fieldGuideBook().prismRam,undefined);
});
test('elite trophies are unique to a run, equip, survive reload, and are never sold or randomly rolled',()=>{
 const {g,data}=game();g.startNew(false);g.state=g.makeFloor(51,g.state);
 g.startBattle('strong');win(g);const e=g.state.battle.enemies[0];const item=g.state.equipmentBag[0];
 assert.equal(item.id,g.eliteGearKeys[e.species]);assert.equal(item.stars,3);assert.equal(item.element,'water');
 g.leaveBattle();g.equipGear(0);assert.equal(g.state.gear.weapon.id,item.id);
 assert.equal(g.validSaved(g.state),true);assert.equal(game(Object.fromEntries(data)).g.state.gear.weapon.id,item.id);
 g.startBattle('strong');win(g);assert.equal(g.state.equipmentBag.filter(it=>it.id===item.id).length,0);
 for(let i=0;i<50;i++)assert.ok(g.rollTreasureGear().stars<3);
});
test('rare enemies drop a matching scroll and full inventory does not permanently forfeit elite gear',()=>{
 const {g,math}=game();g.startNew(true,51);
 math.random=()=>.60;g.startBattle('rare');const e=g.state.battle.enemies[0], id=g.rareScroll(e.species,g.state),old=g.state.scrolls[id];
 assert.equal(e.species,'mirrorKoi');assert.match(id,/^water/);win(g);assert.ok(g.state.scrolls[id]>old);assert.ok(g.fieldGuideBook().mirrorKoi.rare);
 g.leaveBattle();g.state.equipmentBag=Array.from({length:100},()=>g.makeGear('sword'));g.startBattle('strong');win(g);
 assert.equal(g.state.trophies,undefined);g.leaveBattle();g.state.equipmentBag.pop();g.startBattle('strong');win(g);assert.ok(g.state.trophies.includes('tideCroc'));
});
