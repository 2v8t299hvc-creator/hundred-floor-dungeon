const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/duskWolf-ink.webp',old=art.replace('-ink',''),nodes=n=>[n,...n.children.flatMap(nodes)];
test('the wolf retains prior identity and has an isolated base trial',()=>{
 assert(fs.existsSync(old));const bytes=fs.readFileSync(art);
 assert(bytes.length<145000);assert.equal(bytes.toString('ascii',8,12),'WEBP');
 const h=game(),{g,elements,data}=h;g.startNew(false);g.save();
 elements.get('pause').listeners.click();const baseline=[...data];
 elements.get('monsterTrialOpen').listeners.click();elements.get('monsterTrialSelect').value='duskWolf';
 elements.get('monsterTrialForm').listeners.submit({preventDefault(){}});
 const s=g.state,e=s.battle.enemies[0];
 assert.equal(s.floor,61);assert.equal(s.battle.enemies.length,1);assert.equal(e.art,art);assert(e.male);
 assert(nodes(elements.get('combatants')).some(n=>n.src===art&&n.alt.includes('オオカミ')));
 assert.deepEqual([...data],baseline);
});
test('previous saves show new wolf art, with dust on the actionable rush only, including slot two',()=>{
 const h=game(),{g}=h;g.startNew(true,61);g.startBattle('battle',undefined,[g.expandedEnemies.tombHyena,g.expandedEnemies.duskWolf]);g.state.battle.enemies[1].art=old;g.save();
 const x=game(Object.fromEntries(h.data)),a=x.g;x.elements.get('practice').listeners.click();assert(a.validSaved(a.state));
 const b=a.state.battle,e=b.enemies[1];assert.equal(e.art,old);
 const marks=()=>nodes(x.elements.get('combatants'));
 for(const turn of [1,2,3,4,5]){b.turn=turn;a.drawBattle();assert.equal(marks().some(n=>n.dataset.duskRush==='true'),turn===4);assert(marks().some(n=>n.src===art));}
 b.turn=4;a.effect(e.effects,'freeze',1);a.drawBattle();assert(!marks().some(n=>n.dataset.duskRush));
 a.drawFieldGuide();assert(nodes(x.elements.get('fieldGuideContent')).some(n=>n.src===art));
});
