const test=require('node:test'),assert=require('node:assert/strict'),{game}=require('./rpg-harness.cjs');
const scan=n=>[n.textContent,...n.children.flatMap(scan)].join(' ');
function setup(){
 const h=game(),{g,math}=h;math.random=()=>.05;g.startNew(true,10,'balanced',0);g.step(6);
 g.state.activeAlly=null;
 return h;
}
test('10F mage telegraphs the same living family member and actual health it will heal',()=>{
 const {g,elements}=setup(),b=g.state.battle,[chief,scout,mage]=b.enemies;
 const cue=()=>scan(elements.get('combatants').children[2]);
 chief.hp-=11;assert.doesNotMatch(cue(),/回復の構え/);
 b.turn=2;g.drawBattle();assert.match(cue(),new RegExp(chief.name+'をHP11回復'));
 scout.hp-=23;g.drawBattle();assert.match(cue(),new RegExp(scout.name+'をHP12回復'));
 const old=scout.hp;g.resolveTurn({type:'guard'});assert.equal(scout.hp,old+12);
 assert.match(b.log.join(' '),new RegExp(scout.name+'のHPを12回復'));
});
test('no fixed target if allies are full; stop, stun, and dead allies cannot produce a misleading forecast',()=>{
 const {g,elements}=setup(),b=g.state.battle,[chief,scout,mage]=b.enemies;
 const cue=()=>scan(elements.get('combatants').children[2]);
 b.turn=2;g.drawBattle();assert.match(cue(),/負傷すればHPを最大12/);
 scout.hp=0;chief.hp-=4;g.drawBattle();assert.match(cue(),new RegExp(chief.name+'をHP4回復'));
 b.stop=1;g.drawBattle();assert.doesNotMatch(cue(),/回復の構え/);
 b.stop=0;g.effect(mage.effects,'stun',1);g.drawBattle();assert.doesNotMatch(cue(),/回復の構え/);
});
