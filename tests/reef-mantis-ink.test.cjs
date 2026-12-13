const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/reefMantis-ink.webp',old=art.replace('-ink',''),all=n=>[n,...n.children.flatMap(all)];
test('reef mantis illustration and wave remain compatible with old battle saves',()=>{
 const h=game(),{g}=h;
 assert(fs.existsSync(old));const bytes=fs.readFileSync(art);assert(bytes.length<145000);assert.equal(bytes.toString('ascii',8,12),'WEBP');
 g.startNew(true,51);g.startBattle('battle',undefined,[g.expandedEnemies.reefMantis]);
 const b=g.state.battle;assert(b.enemies[0].male);b.enemies[0].art=old;g.save();
 const x=game(Object.fromEntries(h.data)),a=x.g;x.elements.get('practice').listeners.click();assert(a.validSaved(a.state));
 const state=a.state,battle=state.battle,enemy=battle.enemies[0],tree=()=>all(x.elements.get('combatants'));
 assert.equal(enemy.art,old);
 for(const turn of [1,2,3,4]){battle.turn=turn;a.drawBattle();assert.equal(tree().some(n=>n.dataset.reefPunch==='ready'),turn===2);assert(tree().some(n=>n.src===art));}
 battle.turn=2;enemy.interruptTurn=2;a.drawBattle();assert(!tree().some(n=>n.dataset.reefPunch));delete enemy.interruptTurn;
 a.effect(enemy.effects,'freeze',1);a.drawBattle();assert(!tree().some(n=>n.dataset.reefPunch));
 a.drawFieldGuide();assert(all(x.elements.get('fieldGuideContent')).some(n=>n.src===art));
});
