const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/thornHare-ink.webp',old=art.replace('-ink','');
const nodes=n=>[n,...n.children.flatMap(nodes)];
test('warm thorn hare art appears in battle and guide, even for a battle saved with the original',()=>{
 assert.equal(fs.readFileSync(art).toString('ascii',8,12),'WEBP');assert(fs.statSync(art).size<130000);assert(fs.existsSync(old));
 const {g,data}=game();g.startNew(true,31);g.state.allies=[];g.state.activeAlly=null;
 g.startBattle('battle',undefined,[g.expandedEnemies.thornHare,g.expandedEnemies.sporeNewt]);const e=g.state.battle.enemies[0];
 assert.equal(e.art,art);assert.equal(e.male,true);assert.equal(e.profile,'snare');
 e.art=old;g.save();
 const h=game(Object.fromEntries(data));h.elements.get('practice').listeners.click();
 assert(h.g.validSaved(h.g.state));assert.equal(h.g.state.battle.enemies[0].art,old);
 h.g.drawBattle();assert(nodes(h.elements.get('combatants')).some(x=>x.src===art&&x.alt.includes('茨耳ウサギ')));
 h.g.drawFieldGuide();assert(nodes(h.elements.get('fieldGuideContent')).some(x=>x.src===art&&x.alt.includes('茨耳ウサギ')));
});
test('only an active thorn hare snare lights the art and guard still blocks the SP loss',()=>{
 const {g,elements}=game();g.startNew(true,31);g.state.allies=[];g.state.activeAlly=null;
 g.startBattle('battle',undefined,[g.expandedEnemies.thornHare,g.expandedEnemies.sporeNewt]);
 const s=g.state,b=s.battle,[hare]=b.enemies;s.sp=10;hare.hp=hare.maxHp=1000;
 const light=()=>{g.drawBattle();return nodes(elements.get('combatants')).filter(x=>x.dataset?.thornReady==='true').length;};
 assert.equal(light(),0);b.turn=3;assert.equal(g.expandedIntent(hare,b).code,'snare');assert.equal(light(),1);
 g.effect(hare.effects,'freeze',1);assert.equal(light(),0);delete hare.effects.freeze;
 g.resolveTurn({type:'guard'});assert.equal(light(),0);assert.ok(s.sp>10);
 assert.doesNotMatch(b.log.join(' '),/SPが5減った/);
});
