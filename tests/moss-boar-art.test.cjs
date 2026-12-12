const {test}=require('node:test'),assert=require('node:assert/strict'),{game}=require('./rpg-harness.cjs'),fs=require('node:fs');
const file='assets/visual/expanded/mossBoar-ink.webp',old=file.replace('-ink',''),nodes=n=>[n,...n.children.flatMap(nodes)];
test('moss boar keeps its species and old saves while using new combat and field-guide art',()=>{
 assert(fs.existsSync(old));const png=fs.readFileSync(file);assert(png.length<130000);assert.equal(png.toString('ascii',8,12),'WEBP');
 const h=game(),{g,elements}=h;
 elements.get('monsterTrialOpen').listeners.click();elements.get('monsterTrialSelect').value='mossBoar';
 elements.get('monsterTrialForm').listeners.submit({preventDefault(){}});
 const e=g.state.battle.enemies[0];assert.equal(g.state.floor,31);assert.equal(e.art,file);assert(e.male);
 assert(nodes(elements.get('combatants')).some(n=>n.src===file&&n.alt.includes('苔背イノシシ')));
 const base=game();base.g.startNew(true,31);base.g.startBattle('battle',undefined,[base.g.expandedEnemies.mossBoar]);base.g.state.battle.enemies[0].art=old;base.g.save();
 const restored=game(Object.fromEntries(base.data));restored.elements.get('practice').listeners.click();assert(restored.g.validSaved(restored.g.state));
 assert.equal(restored.g.state.battle.enemies[0].art,old);restored.g.drawBattle();restored.g.drawFieldGuide();
 assert(nodes(restored.elements.get('combatants')).some(n=>n.src===file));assert(nodes(restored.elements.get('fieldGuideContent')).some(n=>n.src===file));
});
test('dust marks only a charge-ready active boar, not freeze, the opening, or idle rounds',()=>{
 const h=game(),{g,elements}=h;g.startNew(true,31);g.startBattle('battle',undefined,[g.expandedEnemies.mossBoar]);
 const b=g.state.battle,e=b.enemies[0];e.attack=1;
 const has=()=>nodes(elements.get('combatants')).some(n=>n.dataset.mossRush==='true');
 for(const turn of [1,2,3,4]){b.turn=turn;g.drawBattle();assert.equal(has(),turn===3);}
 b.turn=3;g.effect(e.effects,'freeze',1);g.drawBattle();assert(!has());delete e.effects.freeze;
 g.drawBattle();assert(has());g.resolveTurn({type:'guard'});assert(!has());
 assert.equal(b.turn,4);assert.equal(e.mossOpenTurn,4);assert.match(g.expandedIntent(e).tip,/25%/);
});
