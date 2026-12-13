const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/obsidianTortoise-ink.webp',old=art.replace('-ink',''),nodes=n=>[n,...n.children.flatMap(nodes)];
test('the male tortoise keeps his identity and shows new WebP in an isolated 91F trial',()=>{
 assert(fs.existsSync(old));const bytes=fs.readFileSync(art);
 assert(bytes.length<145000);assert.equal(bytes.toString('ascii',8,12),'WEBP');
 const h=game(),{g,elements,data}=h;g.startNew(false);g.save();
 elements.get('pause').listeners.click();const baseline=[...data];
 elements.get('monsterTrialOpen').listeners.click();elements.get('monsterTrialSelect').value='obsidianTortoise';
 elements.get('monsterTrialForm').listeners.submit({preventDefault(){}});
 const s=g.state,e=s.battle.enemies[0];
 assert.equal(s.floor,91);assert.equal(s.battle.enemies.length,1);assert.equal(e.art,art);assert(e.male);
 assert(nodes(elements.get('combatants')).some(n=>n.src===art&&n.alt.includes('ガメ')));
 assert.deepEqual([...data],baseline);
});
test('the shell glows on its own brace turn even if frozen, and old saves use new art',()=>{
 const h=game(),{g}=h;g.startNew(true,91);g.startBattle('battle',undefined,[g.expandedEnemies.voidLynx,g.expandedEnemies.obsidianTortoise]);g.state.battle.enemies[1].art=old;g.save();
 const x=game(Object.fromEntries(h.data)),a=x.g;x.elements.get('practice').listeners.click();assert(a.validSaved(a.state));
 const b=a.state.battle,e=b.enemies[1];assert.equal(e.art,old);
 const marks=()=>nodes(x.elements.get('combatants'));
 for(const turn of [1,2,3,4,5]){b.turn=turn;a.drawBattle();assert.equal(marks().some(n=>n.dataset.obsidianShell==='true'),turn===4);assert(marks().some(n=>n.src===art));}
 b.turn=4;a.effect(e.effects,'freeze',1);a.drawBattle();assert(marks().some(n=>n.dataset.obsidianShell==='true'&&nodes(n).some(c=>c.textContent?.includes('行動不能でも鎧は残る'))));
 a.drawFieldGuide();assert(nodes(x.elements.get('fieldGuideContent')).some(n=>n.src===art));
});
test('the paired tortoise does not show its own armor light while covering the lynx',()=>{
 const {g,elements}=game();g.startNew(true,91);
 g.startBattle('battle',undefined,[g.expandedEnemies.voidLynx,g.expandedEnemies.obsidianTortoise]);
 const b=g.state.battle,tortoise=b.enemies[1];
 g.drawBattle();
 assert.equal(g.expandedIntent(tortoise,b).code,'duoCover');
 assert(nodes(elements.get('combatants')).some(n=>n.textContent?.includes('かばいの構え')));
 assert(!nodes(elements.get('combatants')).some(n=>n.dataset.obsidianShell));
 b.turn=4;g.drawBattle();assert.equal(g.expandedIntent(tortoise,b).code,'brace');
 assert(nodes(elements.get('combatants')).some(n=>n.dataset.obsidianShell==='true'));
});
