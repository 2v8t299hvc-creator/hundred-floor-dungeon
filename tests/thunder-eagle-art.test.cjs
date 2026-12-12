const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/thunderEagle-ink.webp',old=art.replace('-ink','');
const nodes=n=>[n,...n.children.flatMap(nodes)];
test('the new adult male thunder eagle appears in trials, retained saves, and guide',()=>{
 assert.equal(fs.readFileSync(art).toString('ascii',8,12),'WEBP');assert(fs.statSync(art).size<130000);assert(fs.existsSync(old));
 const trial=game(),x=trial.elements;x.get('monsterTrialOpen').listeners.click();x.get('monsterTrialSelect').value='thunderEagle';
 x.get('monsterTrialForm').listeners.submit({preventDefault(){}});
 assert.equal(trial.g.state.floor,81);assert.equal(trial.g.state.battle.enemies[0].species,'thunderEagle');
 assert.equal(trial.g.state.battle.enemies[0].art,art);assert.equal(trial.g.state.battle.enemies[0].male,true);
 const {g,data}=game();g.startNew(true,81);g.startBattle('battle',undefined,[g.expandedEnemies.thunderEagle,g.expandedEnemies.cloudGoat]);
 const e=g.state.battle.enemies[0];e.art=old;g.save();
 const h=game(Object.fromEntries(data));h.elements.get('practice').listeners.click();
 assert(h.g.validSaved(h.g.state));assert.equal(h.g.state.battle.enemies[0].art,old);
 h.g.drawBattle();assert(nodes(h.elements.get('combatants')).some(x=>x.src===art&&x.alt.includes('雷翼ワシ')));
 h.g.drawFieldGuide();assert(nodes(h.elements.get('fieldGuideContent')).some(x=>x.src===art&&x.alt.includes('雷翼ワシ')));
});
test('wing lightning belongs only to the actual unfrozen hex windup and doesn’t change the attack',()=>{
 const {g,elements}=game();g.startNew(true,81);
 g.startBattle('battle',undefined,[g.expandedEnemies.thunderEagle,g.expandedEnemies.cloudGoat]);
 const b=g.state.battle,[e]=b.enemies,count=()=>{g.drawBattle();return nodes(elements.get('combatants')).filter(x=>x.dataset.thunderReady==='true').length;};
 assert.equal(count(),0);b.turn=3;assert.equal(g.expandedIntent(e,b).code,'hex');assert.equal(count(),1);
 g.effect(e.effects,'freeze',1);assert.equal(count(),0);delete e.effects.freeze;
 assert(g.resolveTurn({type:'guard'}));assert.match(b.log.join(' '),/雷羽/);assert.equal(count(),0);
});
