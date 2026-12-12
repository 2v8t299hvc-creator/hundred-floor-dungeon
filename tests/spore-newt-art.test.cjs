const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/sporeNewt-ink.webp',old=art.replace('-ink',''),nodes=n=>[n,...n.children.flatMap(nodes)];
test('the newt art works in the real trial, guide, and an old stored battle',()=>{
 assert.equal(fs.readFileSync(art).toString('ascii',8,12),'WEBP');assert(fs.statSync(art).size<130000);assert(fs.existsSync(old));
 const h=game(),x=h.elements;x.get('monsterTrialOpen').listeners.click();x.get('monsterTrialSelect').value='sporeNewt';
 x.get('monsterTrialForm').listeners.submit({preventDefault(){}});
 assert.equal(h.g.state.floor,31);assert.equal(h.g.state.battle.enemies[0].species,'sporeNewt');
 assert.equal(h.g.state.battle.enemies[0].art,art);assert.equal(h.g.state.battle.enemies[0].male,true);
 const {g,data}=game();g.startNew(true,31);g.startBattle('battle',undefined,[g.expandedEnemies.sporeNewt,g.expandedEnemies.thornHare]);
 g.state.battle.enemies[0].art=old;g.save();
 const q=game(Object.fromEntries(data));q.elements.get('practice').listeners.click();
 assert(q.g.validSaved(q.g.state));assert.equal(q.g.state.battle.enemies[0].art,old);
 q.g.drawBattle();assert(nodes(q.elements.get('combatants')).some(x=>x.src===art&&x.alt.includes('胞子イモリ')));
 q.g.drawFieldGuide();assert(nodes(q.elements.get('fieldGuideContent')).some(x=>x.src===art&&x.alt.includes('胞子イモリ')));
});
test('only actionable poison turn shows spores; guarding still blocks the poison',()=>{
 const {g,elements,math}=game();g.startNew(true,31);g.startBattle('battle',undefined,[g.expandedEnemies.sporeNewt]);
 const b=g.state.battle,e=b.enemies[0],count=()=>{g.drawBattle();return nodes(elements.get('combatants')).filter(x=>x.dataset.sporeReady==='true').length;};
 math.random=()=>.4;g.state.allies=[];
 assert.equal(count(),0);b.turn=3;assert.equal(g.expandedIntent(e,b).code,'poison');assert.equal(count(),1);
 g.effect(e.effects,'freeze',1);assert.equal(count(),0);delete e.effects.freeze;
 assert(g.resolveTurn({type:'guard'}));assert(!g.state.debuffs.poison);assert.match(b.log.join(' '),/毒胞子/);assert.equal(count(),0);
 b.turn=3;e.hp=900;e.maxHp=900;g.state.gear.weapon.accuracy=100;
 assert(g.resolveTurn({type:'attack',target:0}));assert(g.state.debuffs.poison);
});
