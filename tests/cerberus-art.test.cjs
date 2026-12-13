const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/abyssCerberus-ink.webp',old=art.replace('-ink','');
const nodes=e=>[e,...e.children.flatMap(nodes)];
test('male Abyss Cerberus sprite replaces even saved old art while protecting the ordinary save',()=>{
 assert(fs.existsSync(old));const file=fs.readFileSync(art);assert.equal(file.toString('ascii',8,12),'WEBP');assert(file.length<145000);
 const {g,elements,data}=game();g.startNew(false);g.save();
 elements.get('pause').listeners.click();const previous=[...data];
 elements.get('monsterTrialOpen').listeners.click();elements.get('monsterTrialSelect').value='abyssCerberus';
 elements.get('monsterTrialForm').listeners.submit({preventDefault(){}});
 const e=g.state.battle.enemies[0];assert(e.male);assert.equal(e.art,art);assert.equal(g.state.floor,91);
 e.art=old;g.drawBattle();
 assert(nodes(elements.get('combatants')).some(n=>n.src===art&&n.alt.includes('ケルベロス')));
 assert.deepEqual([...data],previous);
});
test('three rings from active howl or triple, one after breaking it, and none when inactive',()=>{
 const {g,elements}=game();g.startNew(true,91);g.startBattle('strong',undefined,[g.expandedEnemies.abyssCerberus]);
 const b=g.state.battle,e=b.enemies[0];
 const count=()=>{g.drawBattle();return nodes(elements.get('combatants')).find(n=>n.className==='cerberus-howls')?.children.length||0;};
 assert.equal(count(),3);b.turn=2;assert.equal(count(),3);e.interruptTurn=1;assert.equal(count(),1);
 b.turn=3;assert.equal(count(),3);b.turn=4;assert.equal(count(),0);b.turn=5;e.effects.freeze=1;assert.equal(count(),0);
});
