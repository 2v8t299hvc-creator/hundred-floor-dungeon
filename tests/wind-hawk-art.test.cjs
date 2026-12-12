const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/windHawk-ink.webp',old=art.replace('-ink',''),nodes=n=>[n,...n.children.flatMap(nodes)];
test('the male wind hawk retains save compatibility and shows the new artwork in the encounter and guide',()=>{
 assert.equal(fs.readFileSync(art).toString('ascii',8,12),'WEBP');assert(fs.statSync(art).size<130000);assert(fs.existsSync(old));
 const h=game(),x=h.elements;x.get('monsterTrialOpen').listeners.click();x.get('monsterTrialSelect').value='windHawk';
 x.get('monsterTrialForm').listeners.submit({preventDefault(){}});
 assert.equal(h.g.state.floor,21);assert.equal(h.g.state.battle.enemies[0].art,art);assert.equal(h.g.state.battle.enemies[0].male,true);
 const {g,data}=game();g.startNew(true,21);g.startBattle('battle',undefined,[g.expandedEnemies.windHawk,g.expandedEnemies.sandJackal]);
 g.state.battle.enemies[0].art=old;g.save();
 const q=game(Object.fromEntries(data));q.elements.get('practice').listeners.click();
 assert(q.g.validSaved(q.g.state));assert.equal(q.g.state.battle.enemies[0].art,old);
 q.g.drawBattle();assert(nodes(q.elements.get('combatants')).some(x=>x.src===art&&x.alt.includes('風切りタカ')));
 q.g.drawFieldGuide();assert(nodes(q.elements.get('fieldGuideContent')).some(x=>x.src===art&&x.alt.includes('風切りタカ')));
});
