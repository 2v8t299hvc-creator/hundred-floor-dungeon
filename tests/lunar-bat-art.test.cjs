const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/lunarBat-ink.webp',old=art.replace('-ink',''),nodes=n=>[n,...n.children.flatMap(nodes)];
test('the male lunar bat retains save compatibility and shows the new artwork in the encounter and guide',()=>{
 assert.equal(fs.readFileSync(art).toString('ascii',8,12),'WEBP');assert(fs.statSync(art).size<130000);assert(fs.existsSync(old));
 const h=game(),x=h.elements;x.get('monsterTrialOpen').listeners.click();x.get('monsterTrialSelect').value='lunarBat';
 x.get('monsterTrialForm').listeners.submit({preventDefault(){}});
 assert.equal(h.g.state.floor,41);assert.equal(h.g.state.battle.enemies[0].art,art);assert.equal(h.g.state.battle.enemies[0].male,true);
 assert(h.g.state.quickSpells.includes('water1'));
 const {g,data}=game();g.startNew(true,41);g.startBattle('battle',undefined,[g.expandedEnemies.lunarBat,g.expandedEnemies.cometHound]);
 g.state.battle.enemies[0].art=old;g.save();
 const q=game(Object.fromEntries(data));q.elements.get('practice').listeners.click();
 assert(q.g.validSaved(q.g.state));assert.equal(q.g.state.battle.enemies[0].art,old);
 q.g.drawBattle();assert(nodes(q.elements.get('combatants')).some(x=>x.src===art&&x.alt.includes('月影コウモリ')));
 q.g.drawFieldGuide();assert(nodes(q.elements.get('fieldGuideContent')).some(x=>x.src===art&&x.alt.includes('月影コウモリ')));
});
test('only a ready lunar attack shows the crescent; a shield prevents existing HP drain',()=>{
 for(const shielded of [false,true]){
  const {g,math,elements}=game();g.startNew(true,41);g.state.allies=[];g.startBattle('battle',undefined,[g.expandedEnemies.lunarBat]);
  const b=g.state.battle,e=b.enemies[0],count=()=>{g.drawBattle();return nodes(elements.get('combatants')).filter(x=>x.dataset.lunarReady==='true').length};
  math.random=()=>.4;
  assert.equal(count(),0);b.turn=3;e.hp=100;e.maxHp=200;e.attack=g.stats().defense+40;e.speed=1;
  assert.equal(g.expandedIntent(e,b).code,'leech');assert.equal(count(),1);
  g.effect(e.effects,'freeze',1);assert.equal(count(),0);delete e.effects.freeze;
  const before=g.state.hp;if(shielded)g.state.shield=100;
  assert(g.resolveTurn({type:'guard'}));assert.equal(count(),0);
  assert.equal(e.hp>100,!shielded);assert.equal(g.state.hp<before,!shielded);
 }
});
