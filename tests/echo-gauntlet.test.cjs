const {game}=require('./rpg-harness.cjs'),test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const nodes=n=>[n,...n.children.flatMap(nodes)];
function forge(floor){
 const h=game(),{g,elements,math}=h;g.startNew();math.random=()=>.4;
 const s=g.state=g.makeFloor(floor,g.state);s.refinedSteel=5;s.allies=[];
 const show=()=>{g.step(24);elements.get('actions').children.find(n=>n.textContent==='設備を使う').listeners.click();};show();
 const find=(k,id)=>nodes(elements.get('crafting')).find(n=>n.dataset[k]===id);
 const cut=id=>{const option=find('refinePick',id);assert(option&&!option.disabled);option.listeners.click();const confirm=find('refineConfirm',id);confirm.listeners.click();return confirm;};
 return {...h,s,show,find,cut};
}
test('80F forge cost, exact magic bonus, 3 temper levels and saved result',()=>{
 assert(fs.existsSync('assets/equipment/echoGauntlet.svg'));assert(forge(70).find('refinePick','echoGauntlet').disabled);
 const {g,s,find,cut,show,data}=forge(80),magic=g.stats().magic;
 const c=cut('echoGauntlet');c.listeners.click();assert.equal(s.refinedSteel,3);
 assert.equal(s.equipmentBag.filter(x=>x.id==='echoGauntlet').length,1);
 g.equipGear(s.equipmentBag.findIndex(x=>x.id==='echoGauntlet'));assert.equal(g.stats().magic,magic+4);
 show();for(let i=0;i<3;i++)cut('temperEchoGauntlet');
 assert.equal(s.refinedSteel,0);assert.equal(g.stats().magic,magic+7);assert(find('refinePick','temperEchoGauntlet').disabled);
 assert.equal(game(Object.fromEntries(data)).g.state.gear.hands.refinedRank,3);
});
function scene(equip=true){
 const h=forge(80),{g,s,cut}=h;cut('echoGauntlet');if(equip)g.equipGear(s.equipmentBag.findIndex(x=>x.id==='echoGauntlet'));
 g.startBattle('battle',undefined,[g.expandedEnemies.thunderEagle]);
 const b=s.battle,e=b.enemies[0];b.turn=3;s.hp=g.stats().hp;s.shield=0;s.sp=g.stats().sp;
 s.gear.weapon={...s.gear.weapon,accuracy:100,skill:'smash'};
 Object.assign(e,{hp:900,maxHp:900,magic:g.stats().resist+60,speed:1});return {...h,b,e};
}
test('actual magic guard, saved residual, then normal hit can buffer the next attack',()=>{
 const x=scene(),y=scene(false);
 for(const {g,s,b,e} of [x,y]){const hp=s.hp;assert(g.resolveTurn({type:'guard'}));assert(s.hp<hp);assert.equal(b.turn,4);g.effect(e.effects,'freeze',1);}
 assert.equal(x.b.echoGuardTurn,3);assert(!y.b.echoGuardTurn);
 x.g.save();const z=game(Object.fromEntries(x.data)).g;assert.equal(z.state.battle.echoGuardTurn,3);
 assert(z.resolveTurn({type:'attack',target:0}));assert.equal(z.state.shield,16);assert.match(z.state.battle.log.join(' '),/残響を盾に変えた/);
 assert(y.g.resolveTurn({type:'attack',target:0}));assert.equal(y.s.shield,0);
 const bad=JSON.parse(x.data.get('hundred-floor-dungeon-v03'));bad.gear.hands=null;assert(!x.g.validSaved(bad));
});
test('not triggered by absorbed or unguarded magic; not convertible with smash, a miss, or later attack',()=>{
 let h=scene();h.s.shield=300;h.g.resolveTurn({type:'guard'});assert(!h.b.echoGuardTurn);
 h=scene();h.g.resolveTurn({type:'attack',target:0});assert(!h.b.echoGuardTurn);
 for(const mode of ['smash','miss','late']){
  const {g,s,b,e,math}=scene();g.resolveTurn({type:'guard'});g.effect(e.effects,'freeze',6);
  if(mode==='miss'){s.gear.weapon.accuracy=1;math.random=()=>.9;}
  if(mode==='late')g.resolveTurn({type:'guard'});
  g.resolveTurn({type:mode==='smash'?'smash':'attack',target:0});
  assert.doesNotMatch(b.log.join(' '),/残響を盾に変えた/);
 }
});
