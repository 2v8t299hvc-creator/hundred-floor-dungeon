const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/runeRaven-ink.webp',old=art.replace('-ink','');
const nodes=n=>[n,...n.children.flatMap(nodes)];
test('rune raven uses the new warm art in battle and the encyclopedia, including a legacy saved encounter',()=>{
 assert.equal(fs.readFileSync(art).toString('ascii',8,12),'WEBP');assert(fs.statSync(art).size<120000);assert(fs.existsSync(old));
 const h=game(),{g}=h;g.startNew(true,61);g.state.allies=[];g.state.activeAlly=null;
 g.startBattle('battle',undefined,[g.expandedEnemies.candleCat,g.expandedEnemies.runeRaven]);const e=g.state.battle.enemies[1];
 assert.equal(e.male,true);assert.equal(e.art,art);
 e.art=old;g.save();
 const loaded=game(Object.fromEntries(h.data));loaded.elements.get('practice').listeners.click();
 assert(loaded.g.validSaved(loaded.g.state));assert.equal(loaded.g.state.battle.enemies[1].art,old);
 loaded.g.drawBattle();assert(nodes(loaded.elements.get('combatants')).some(x=>x.src===art&&x.alt.includes('呪札カラス')));
 loaded.g.drawFieldGuide();assert(nodes(loaded.elements.get('fieldGuideContent')).some(x=>x.src===art&&x.alt.includes('呪札カラス')));
});
