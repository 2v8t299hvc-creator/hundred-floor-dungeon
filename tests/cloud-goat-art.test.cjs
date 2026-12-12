const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/cloudGoat-ink.webp',old=art.replace('-ink',''),nodes=n=>[n,...n.children.flatMap(nodes)];
test('the cloud goat redraw works in a real practice fight, guide and a retained save',()=>{
 assert.equal(fs.readFileSync(art).toString('ascii',8,12),'WEBP');assert(fs.statSync(art).size<130000);assert(fs.existsSync(old));
 const h=game(),x=h.elements;x.get('monsterTrialOpen').listeners.click();x.get('monsterTrialSelect').value='cloudGoat';
 x.get('monsterTrialForm').listeners.submit({preventDefault(){}});
 assert.equal(h.g.state.floor,81);assert.equal(h.g.state.battle.enemies[0].species,'cloudGoat');
 assert.equal(h.g.state.battle.enemies[0].art,art);assert.equal(h.g.state.battle.enemies[0].male,true);
 const {g,data}=game();g.startNew(true,81);g.startBattle('battle',undefined,[g.expandedEnemies.cloudGoat,g.expandedEnemies.thunderEagle]);
 g.state.battle.enemies[0].art=old;g.save();
 const q=game(Object.fromEntries(data));q.elements.get('practice').listeners.click();
 assert(q.g.validSaved(q.g.state));assert.equal(q.g.state.battle.enemies[0].art,old);
 q.g.drawBattle();assert(nodes(q.elements.get('combatants')).some(x=>x.src===art&&x.alt.includes('雲跳びヤギ')));
 q.g.drawFieldGuide();assert(nodes(q.elements.get('fieldGuideContent')).some(x=>x.src===art&&x.alt.includes('雲跳びヤギ')));
});
test('mist shows on exactly an active healing turn when HP is missing',()=>{
 const {g,elements,math}=game();g.startNew(true,81);g.startBattle('battle',undefined,[g.expandedEnemies.cloudGoat]);
 const b=g.state.battle,e=b.enemies[0],count=()=>{g.drawBattle();return nodes(elements.get('combatants')).filter(x=>x.dataset.cloudRest==='true').length;};
 math.random=()=>.4;g.state.allies=[];
 assert.equal(count(),0);b.turn=3;assert.equal(g.expandedIntent(e,b).code,'recover');assert.equal(count(),0);
 e.hp-=30;assert.equal(count(),1);g.effect(e.effects,'freeze',1);assert.equal(count(),0);delete e.effects.freeze;
 const hp=e.hp;assert(g.resolveTurn({type:'guard'}));assert.equal(e.hp-hp,Math.ceil(e.maxHp*.13));assert.match(b.log.join(' '),/雲綿のひと息/);assert.equal(count(),0);
});
