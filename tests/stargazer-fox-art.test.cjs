const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/stargazerFox-ink.webp',old=art.replace('-ink','');
const nodes=n=>[n,...n.children.flatMap(nodes)];
test('warm star fox art appears in battle and guide, even for a battle saved with the original',()=>{
 assert.equal(fs.readFileSync(art).toString('ascii',8,12),'WEBP');assert(fs.statSync(art).size<130000);assert(fs.existsSync(old));
 const {g,data}=game();g.startNew(true,41);g.state.allies=[];g.state.activeAlly=null;
 g.startBattle('battle',undefined,[g.expandedEnemies.stargazerFox,g.expandedEnemies.lunarBat]);const e=g.state.battle.enemies[0];
 assert.equal(e.art,art);assert.equal(e.male,true);assert.equal(e.profile,'hex');
 e.art=old;g.save();
 const h=game(Object.fromEntries(data));h.elements.get('practice').listeners.click();
 assert(h.g.validSaved(h.g.state));assert.equal(h.g.state.battle.enemies[0].art,old);
 h.g.drawBattle();assert(nodes(h.elements.get('combatants')).some(x=>x.src===art&&x.alt.includes('星読みキツネ')));
 h.g.drawFieldGuide();assert(nodes(h.elements.get('fieldGuideContent')).some(x=>x.src===art&&x.alt.includes('星読みキツネ')));
});
