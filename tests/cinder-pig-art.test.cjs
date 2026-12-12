const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/cinderPig-ink.webp',old=art.replace('-ink','');
const nodes=n=>[n,...n.children.flatMap(nodes)];
test('the boar artwork is updated in the guide and battle without altering a saved encounter',()=>{
 assert.equal(fs.readFileSync(art).toString('ascii',8,12),'WEBP');assert(fs.statSync(art).size<130000);assert(fs.existsSync(old));
 const {g,data}=game();g.startNew(true,71);g.state.allies=[];g.state.activeAlly=null;
 g.startBattle('battle',undefined,[g.expandedEnemies.cinderPig,g.expandedEnemies.brassGolem]);
 const pig=g.state.battle.enemies[0];assert.equal(pig.art,art);assert.equal(pig.male,true);
 pig.art=old;g.save();
 const h=game(Object.fromEntries(data));h.elements.get('practice').listeners.click();
 assert(h.g.validSaved(h.g.state));assert.equal(h.g.state.battle.enemies[0].art,old);
 h.g.drawBattle();assert(nodes(h.elements.get('combatants')).some(x=>x.src===art&&x.alt.includes('火粉イノシシ')));
 h.g.drawFieldGuide();assert(nodes(h.elements.get('fieldGuideContent')).some(x=>x.src===art&&x.alt.includes('火粉イノシシ')));
});
test('the new sparks are only an active cinder scatter cue, not an action or a persistent glowing card',()=>{
 const {g,elements}=game();g.startNew(true,71);g.state.allies=[];
 g.startBattle('battle',undefined,[g.expandedEnemies.cinderPig,g.expandedEnemies.brassGolem]);
 const b=g.state.battle,[pig]=b.enemies;
 const count=()=>{g.drawBattle();return nodes(elements.get('combatants')).filter(e=>e.dataset.cinderReady==='true').length;};
 assert.equal(count(),0);b.turn=3;assert.equal(g.expandedIntent(pig,b).code,'cinderScatter');assert.equal(count(),1);
 g.effect(pig.effects,'freeze',1);assert.equal(count(),0);delete pig.effects.freeze;
 g.resolveTurn({type:'guard'});assert.equal(count(),0);
});
