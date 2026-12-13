const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/windWeasel-ink.webp',old=art.replace('-ink',''),nodes=n=>[n,...n.children.flatMap(nodes)];
test('weasel uses the new art, and wind marks only the live snare turn',()=>{
 const h=game(),{g,elements}=h;
 assert(fs.existsSync(old));const bytes=fs.readFileSync(art);assert(bytes.length<145000);assert.equal(bytes.toString('ascii',8,12),'WEBP');
 g.startNew(true,81);g.startBattle('battle',undefined,[g.expandedEnemies.windWeasel]);
 const b=g.state.battle,e=b.enemies[0];e.art=old;g.save();
 const x=game(Object.fromEntries(h.data)),a=x.g;x.elements.get('practice').listeners.click();assert(a.validSaved(a.state));
 const resumed=a.state.battle,enemy=resumed.enemies[0];assert.equal(enemy.art,old);
 const tree=()=>nodes(x.elements.get('combatants'));
 for(const turn of [1,2,3,4]){resumed.turn=turn;a.drawBattle();assert.equal(tree().some(n=>n.dataset.weaselSnare==='ready'),turn===3);assert(tree().some(n=>n.src===art));}
 resumed.turn=3;a.effect(enemy.effects,'freeze',1);a.drawBattle();assert(!tree().some(n=>n.dataset.weaselSnare));
 a.drawFieldGuide();assert(nodes(x.elements.get('fieldGuideContent')).some(n=>n.src===art));
});
test('the actual practice picker opens the male wind weasel and places the shield in quick casts',()=>{
 const h=game();h.elements.get('monsterTrialOpen').listeners.click();h.elements.get('monsterTrialSelect').value='windWeasel';
 h.elements.get('monsterTrialForm').listeners.submit({preventDefault(){}});
 const s=h.g.state;assert.equal(s.floor,81);
 assert.equal(s.battle.enemies[0].art,art);assert.equal(s.battle.enemies[0].male,true);
 assert.equal(s.quickSpells[0],'water1');assert.equal(s.battle.turn,1);
});
