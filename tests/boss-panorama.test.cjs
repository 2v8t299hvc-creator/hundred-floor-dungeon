const assert=require('node:assert/strict'),fs=require('node:fs'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
test('50F boss uses the wide game image and the image itself can be tapped for a targeted spell',()=>{
 const h=game(),{g}=h;g.startNew(true,50);g.step(6);
 const combat=h.elements.get('combatants'),card=combat.children[0];
 assert.equal(combat.dataset.enemyCount,'1');assert.ok(card.classList.contains('boss-panorama'));
 const frame=card.children.find(x=>x.className==='boss-art-frame');
 const img=frame.children.find(x=>x.className==='enemy-art');
 assert.equal(img.src,'assets/visual/expanded/eclipseUnicorn-wide.webp');
 const data=fs.readFileSync(img.src);assert.equal(data.toString('ascii',0,4),'RIFF');assert.equal(data.toString('ascii',8,12),'WEBP');assert.ok(data.length<180000);
 h.elements.get('commands').children.find(x=>x.textContent==='スキル').listeners.click();
 const all=n=>[n,...n.children.flatMap(all)];
 const fire=all(h.elements.get('skillMenu')).find(x=>x.className==='spell-row'&&all(x).some(y=>y.textContent.startsWith('1 ファイア')));
 all(fire).find(x=>x.textContent==='使う').listeners.click();
 const clicked=combat.children[0].children.find(x=>x.className==='boss-art-frame').children.find(x=>x.className==='enemy-target');
 assert.ok(clicked&&!clicked.disabled);clicked.listeners.click();
 assert.equal(g.state.battle.turn,2);
});
test('the 10F goblin group keeps its old portrait cards',()=>{
 const h=game(),{g}=h;g.startNew(true,10);g.state.cells[6].encounter=0;g.step(6);
 const cards=h.elements.get('combatants').children;
 assert.equal(cards.length,3);
 assert.ok(cards.every(x=>!x.classList.contains('boss-panorama')));
});
