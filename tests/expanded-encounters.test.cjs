const test=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./rpg-harness.cjs');
function ready(floor,turn){
 const h=game(),{g,math}=h;g.startNew(true,floor);const s=g.state;
 s.activeAlly=null; s.allies=[];
 s.gear.weapon={...g.makeGear('sword'),power:32,spCost:1,accuracy:100,element:null};
 const dice=[.2,.9];math.random=()=>dice.shift()??.2;
 g.startBattle('battle'); const b=s.battle,e=b.enemies[0];b.turn=turn;
 // Avoid overkill in controlled comparisons while keeping the real initiative, damage, and commands.
 e.hp=e.maxHp=250;e.attack=g.stats().defense+30;
 assert.equal(b.enemies.length,1);
 return {...h,s,b,e};
}
const labels=nodes=>nodes.map(n=>n.textContent+' '+labels(n.children||[])).join(' ');
test('pangolin rolls into a quiet weapon guard, then opens a clear window to hit',()=>{
 const sample=t=>{
  const {g,e,s,b,elements}=ready(11,t);
  assert.equal(e.species,'quartzPangolin');assert.equal(e.male,true);
  g.drawBattle();
  if(t===2)assert.match(labels(elements.get('combatants').children),/鉱鱗の構え/);
  assert.ok(g.resolveTurn({type:'attack',target:0}));
  assert.equal(b.turn,t+1);
  return {damage:e.maxHp-e.hp,hero:s.hp,log:b.log.join(' ')};
 };
 const guarded=sample(2),open=sample(3),usual=sample(1);
 assert.ok(guarded.damage<usual.damage&&usual.damage<open.damage);
 assert.match(guarded.log,/鉱鱗の構えでダメージを軽減/);
 const h=ready(11,2),hp=h.s.hp;h.g.resolveTurn({type:'guard'});assert.equal(h.s.hp,hp);
 const spell=t=>{const {g,e}=ready(11,t);assert.equal(g.cast('fire1',0),true);return e.maxHp-e.hp;};
 assert.equal(spell(2),spell(1));
});
test('mantis shrimps telegraph a slow punch, weakened by a solid hit before it lands',()=>{
 function run(action){
  const {g,s,b,e,elements}=ready(51,2),hp=s.hp;
  assert.equal(e.species,'reefMantis');assert.equal(e.male,true);e.speed=999;
  g.drawBattle();const shown=labels(elements.get('combatants').children);
  assert.match(shown,/波砕きの一拳/);assert.match(shown,/主人公が先に動く/);
  // A deliberately weak swing does not reach the interrupt threshold.
  if(action==='weak')e.defense=2*(g.stats().attack-1);
  assert.ok(g.resolveTurn(action==='guard'?{type:'guard'}:{type:'attack',target:0}));
  return {damage:hp-s.hp,log:b.log.join(' '),stamp:e.interruptTurn};
 }
 const hit=run('attack'),weak=run('weak'),guard=run('guard');
 assert.equal(hit.stamp,2);assert.match(hit.log,/波砕きの一拳を崩した/);
 assert.notEqual(weak.stamp,2);
 assert.ok(hit.damage<weak.damage);assert.ok(guard.damage<weak.damage);
});
test('new regional encounters render their distinct art and stay out of elite and boss pools',()=>{
 for(const [floor,species,drop] of [[11,'quartzPangolin','earth'],[51,'reefMantis','water']]){
  const {g,elements,math}=game();g.startNew(true,floor);
  math.random=()=>.9;
  const type=g.expandedEnemyType(floor,'rare');assert.equal(type.species,species);
  g.startBattle('rare');g.drawBattle();assert.equal(g.state.battle.enemies[0].species,species);
  assert.match(g.rareScroll(species,g.state),new RegExp('^'+drop));
  assert.ok(elements.get('combatants').children[0].children.some(x=>x.src.endsWith('/'+species+'.webp')));
  assert.ok(g.validSaved(g.state));
  assert.notEqual(g.expandedEnemyType(floor,'strong').species,species);
  assert.notEqual(g.expandedEnemyType(floor,'floorBoss').species,species);
 }
});
