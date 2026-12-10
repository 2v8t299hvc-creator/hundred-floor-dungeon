const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs');
const {game}=require('./rpg-harness.cjs');
const id='cryptKnight',art='assets/visual/expanded/cryptKnight-ink.webp';
const all=n=>[n,...n.children.flatMap(all)];
const known=({elements},root)=>all(elements.get(root)).find(n=>n.src===art);
function encounter(h){const {g}=h;g.startNew();g.state=g.makeFloor(61,g.state);
 const index=g.state.cells.findIndex(c=>c.type==='crossroad');g.step(index);
 h.elements.get('crossroadOptions').children[1].children[0].listeners.click();
 return g.state.battle.enemies[0];
}
test('the original archive knight renders its single updated portrait in combat and the persistent guide',()=>{
 const h=game(),e=encounter(h);
 assert.equal(e.species,id);assert.equal(e.male,true);assert.equal(e.role,'elite');assert.equal(e.profile,'counter');
 assert.ok(fs.existsSync(art));assert.equal(e.art,art);
 h.g.drawBattle();assert.match(known(h,'combatants')?.alt,/墓守の黒騎士/);
 h.elements.get('fieldGuideOpen').listeners.click();assert.match(known(h,'fieldGuideContent')?.alt,/墓守の黒騎士/);
 assert.equal(h.g.fieldGuideBook()[id].low,61);
});
test('a fight stored before the portrait change still loads and renders the new art',()=>{
 const h=game(),e=encounter(h);e.art='assets/visual/expanded/cryptKnight.webp';h.g.save();
 const resumed=game(Object.fromEntries(h.data));
 assert.equal(resumed.g.state.battle.enemies[0].art,e.art);assert.equal(resumed.g.state.battle.archiveReward,true);
 resumed.g.drawBattle();assert.ok(known(resumed,'combatants'));
 resumed.g.drawFieldGuide();assert.ok(known(resumed,'fieldGuideContent'));
});
