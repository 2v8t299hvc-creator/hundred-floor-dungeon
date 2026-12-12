const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/voidLynx-ink.webp',old=art.replace('-ink',''),nodes=n=>[n,...n.children.flatMap(nodes)];
test('the lynx trial readies a fast light weapon without changing the original encounter',()=>{
 assert(fs.existsSync(old));const bytes=fs.readFileSync(art);assert(bytes.length<145000);assert.equal(bytes.toString('ascii',8,12),'WEBP');
 const h=game(),{g,elements}=h;
 elements.get('monsterTrialOpen').listeners.click();elements.get('monsterTrialSelect').value='voidLynx';
 elements.get('monsterTrialForm').listeners.submit({preventDefault(){}});
 const s=g.state,e=s.battle.enemies[0];assert.equal(s.floor,91);assert.equal(e.art,art);assert(e.male);
 assert.equal(s.gear.weapon.element,'light');assert(g.stats().speed>=e.speed);
 assert(nodes(elements.get('combatants')).some(n=>n.src===art&&n.alt.includes('ヤマネコ')));
 const {g:main}=game();main.startNew(true,91);main.startBattle('battle',undefined,[main.expandedEnemies.voidLynx]);
 assert.notEqual(main.state.gear.weapon.element,'light');
});
test('only a live actionable siphon shows the claw arc and a saved older sprite still loads',()=>{
 const h=game(),{g}=h;g.startNew(true,91);g.startBattle('battle',undefined,[g.expandedEnemies.voidLynx]);g.state.battle.enemies[0].art=old;g.save();
 const x=game(Object.fromEntries(h.data)),a=x.g;x.elements.get('practice').listeners.click();assert(a.validSaved(a.state));
 const b=a.state.battle,e=b.enemies[0];assert.equal(e.art,old);
 const marks=()=>nodes(x.elements.get('combatants'));
 for(const turn of [1,2,3,4]){b.turn=turn;a.drawBattle();assert.equal(marks().some(n=>n.dataset.voidClaw==='true'),turn===3);assert(marks().some(n=>n.src===art));}
 b.turn=3;a.effect(e.effects,'freeze',1);a.drawBattle();assert(!marks().some(n=>n.dataset.voidClaw));a.drawFieldGuide();assert(nodes(x.elements.get('fieldGuideContent')).some(n=>n.src===art));
});
