const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/brassGolem-ink.webp';
const old=art.replace('-ink','');
const nodes=n=>[n,...n.children.flatMap(nodes)];
function pair(g,math){
 g.startNew();g.state=g.makeFloor(71,g.state);g.state.allies=[];g.state.activeAlly=null;
 const rolls=[.9,.05,.99];math.random=()=>rolls.shift()??.5;
 g.startBattle('battle');g.state.battle.turn=3;
 const [golem,stag]=g.state.battle.enemies;
 assert.equal(golem.species,'brassGolem');assert.equal(stag.species,'gearStag');
 return golem;
}
function check(h){
 h.g.drawBattle();assert.ok(nodes(h.elements.get('combatants')).find(x=>x.src===art&&x.alt.includes('真鍮ゴーレム')));
 h.g.drawFieldGuide();assert.ok(nodes(h.elements.get('fieldGuideContent')).find(x=>x.src===art&&x.alt.includes('真鍮ゴーレム')));
}
test('brass golem portrait resolves in a two-enemy fight, guide and resumed pre-update save',()=>{
 assert.ok(fs.existsSync(art));assert.ok(fs.existsSync(old));
 const h=game(),e=pair(h.g,h.math);
 assert.equal(e.profile,'bait');assert.equal(e.male,true);assert.equal(e.art,art);check(h);
 e.art=old;h.g.save();
 const restored=game(Object.fromEntries(h.data));
 assert.ok(restored.g.validSaved(restored.g.state));assert.equal(restored.g.state.battle.enemies[0].art,old);
 check(restored);
});
