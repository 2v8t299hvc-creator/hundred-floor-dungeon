const fs=require('node:fs'),assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/kilnPanda-ink-wide.webp',old=art.replace('-ink','');
const walk=n=>[n,...n.children.flatMap(walk)];
test('Luca keeps the old image available while the battle panorama and guide use the new one',()=>{
 assert(fs.existsSync(old));assert.equal(fs.readFileSync(art).toString('ascii',8,12),'WEBP');
 assert(fs.statSync(art).size<180000);
 const {g,elements}=game();g.startNew(true,80,'balanced',5);g.step(6);
 const b=g.state.battle,e=b.enemies[0];
 assert.equal(e.species,'kilnPanda');assert.equal(e.male,true);
 e.art=old; // Same species in a pre-redraw battle.
 g.drawBattle();assert(walk(elements.get('combatants')).some(n=>n.src===art));
 g.resolveTurn({type:'guard'});g.resolveTurn({type:'guard'});
 assert(walk(elements.get('combatants')).some(n=>n.dataset.pandaPhase==='burst'));
 g.drawFieldGuide();
 assert(walk(elements.get('fieldGuideContent')).some(n=>n.src===art&&n.alt.includes('琥珀吹きルカ')));
});
