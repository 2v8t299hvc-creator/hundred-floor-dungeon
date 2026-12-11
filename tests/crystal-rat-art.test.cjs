const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/crystalRat-ink.webp',old=art.replace('-ink','');
const nodes=n=>[n,...n.children.flatMap(nodes)];
function pair(){
 const h=game(),g=h.g;
 g.startNew();g.state=g.makeFloor(11,g.state);g.state.allies=[];g.state.activeAlly=null;
 g.startBattle('battle',undefined,[g.expandedEnemies.crystalRat,g.expandedEnemies.jadeKobold]);
 const b=g.state.battle; b.turn=3;b.enemies.forEach(e=>{e.hp=e.maxHp=400;e.attack=15;e.magic=16;e.speed=1;});g.state.mp=12;
 return h;
}
function check(h){
 h.g.drawBattle();assert.ok(nodes(h.elements.get('combatants')).find(x=>x.src===art&&x.alt.includes('水晶ネズミ')));
 h.g.drawFieldGuide();assert.ok(nodes(h.elements.get('fieldGuideContent')).find(x=>x.src===art&&x.alt.includes('水晶ネズミ')));
}
test('rat uses the replacement sprite in paired combat and encyclopedia, including a legacy battle save',()=>{
 const asset=fs.readFileSync(art);assert.equal(asset.toString('ascii',8,12),'WEBP');assert(asset.length<120000);assert(fs.existsSync(old));
 const h=pair(),s=h.g.state,e=s.battle.enemies[0];assert.equal(e.male,true);assert.equal(e.profile,'sap');assert.equal(e.art,art);
 e.art=old;h.g.save();const loaded=game(Object.fromEntries(h.data));assert(loaded.g.validSaved(loaded.g.state));
 assert.equal(loaded.g.state.battle.enemies[0].art,old);check(loaded);
});
test('mouth attack telegraphs the same mana loss and guarding prevents it',()=>{
 for(const action of ['attack','guard']){
  const h=pair(),s=h.g.state,mp=s.mp;h.g.drawBattle();
  assert(nodes(h.elements.get('combatants')).some(n=>n.textContent.includes('ガードでMP減少を防ぐ')));
  assert(h.g.resolveTurn({type:action,target:0}));assert.equal(s.mp,mp-(action==='attack'?4:0));
 }
});
