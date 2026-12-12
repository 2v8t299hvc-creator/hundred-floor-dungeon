const {game}=require('./rpg-harness.cjs');
const assert=require('node:assert/strict'),test=require('node:test');
const get=(h,i)=>h.elements.get('map').children.find(n=>n.dataset.tileIndex===String(i));
test('open forge tile opens its equipment panel without another tap or any expense',()=>{
 const h=game(),g=h.g;g.startNew(false);g.state=g.makeFloor(20,g.state);
 g.step(24);g.step(27);
 const stock=JSON.stringify([g.state.ore,g.state.dust,g.state.refinedSteel,g.state.gear]);
 const tile=get(h,24);assert.ok(tile&&g.state.cells[24].open);tile.listeners.click();
 assert.equal(g.state.pos,24);
 const box=h.elements.get('crafting');
 assert.ok(box.children.some(n=>n.className==='overlay-heading'));
 assert.equal(JSON.stringify([g.state.ore,g.state.dust,g.state.refinedSteel,g.state.gear]),stock);
 get(h,24).listeners.click();
 assert.ok(box.children.some(n=>n.className==='overlay-heading'));
});
