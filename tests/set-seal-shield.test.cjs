const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const nodes=n=>[n,...n.children.flatMap(nodes)];
function ready(){
 const {g,elements}=game();g.startNew(true,70);g.step(6);
 const s=g.state,b=s.battle,e=b.enemies[0];s.allies=[];s.activeAlly=null;
 assert.equal(e.species,'sealAnubis');g.resolveTurn({type:'guard'});
 const cues=()=>nodes(elements.get('combatants')).filter(n=>n.className==='enemy-intent').map(n=>n.textContent).join(' ');
 assert.match(cues(),/次のターンに封印/);
 g.resolveTurn({type:'guard'});assert.equal(b.turn,3);assert.match(cues(),/盾で術を受け切れば/);
 return {g,s,b,e};
}
test('Set: sufficient shield permits a resource-preserving attack, while insufficient shield or no shield does not',()=>{
 let unguarded=0;
 for(const [route,shield] of [['bare',0],['partial',1],['enough',100],['guard',0]]){
  const {g,s,b,e}=ready(),before={hp:s.hp,mp:s.mp,enemy:e.hp};
  s.shield=shield;
  assert.ok(g.resolveTurn(route==='guard'?{type:'guard'}:{type:'attack',target:0}));
  const log=b.log.join(' ');assert.equal(b.turn,4);
  if(route==='bare')unguarded=before.hp-s.hp;
  if(route==='enough'){
   assert.equal(before.hp,s.hp);assert.equal(before.mp,s.mp);assert.equal(shield-s.shield,unguarded);assert.equal(s.debuffs.weak,undefined);assert.match(log,/盾が封印を受け切った/);assert.ok(e.hp<before.enemy);
  }else if(route==='guard'){
   assert.ok(before.hp-s.hp<unguarded);assert.equal(before.mp,s.mp);assert.equal(s.debuffs.weak,undefined);assert.equal(e.hp,before.enemy);
  }else{
   assert.ok(s.hp<before.hp);assert.equal(before.mp-s.mp,8);assert.ok(s.debuffs.weak);assert.doesNotMatch(log,/盾が封印を受け切った/);
  }
 }
});
test('a faster water scroll can still add the shield before the same-turn seal',()=>{
 const {g,s,b}=ready();s.hp=g.stats().hp;
 s.levels.water=1;s.scrolls.water1=1;s.sp=30;
 const mp=s.mp;assert.ok(g.cast('water1',null));assert.equal(b.turn,4);assert.equal(s.scrolls.water1,0);assert.equal(mp-s.mp,4);
 assert.equal(s.debuffs.weak,undefined);assert.equal(s.hp,g.stats().hp);
 assert.ok(b.log.some(l=>l.includes('盾が封印を受け切った')));
});
test('casting water shield on the preceding turn can free the seal turn for offense',()=>{
 const {g}=game();g.startNew(true,70);g.step(6);
 const s=g.state,b=s.battle,e=b.enemies[0];s.allies=[];s.activeAlly=null;
 s.levels.water=1;s.scrolls.water1=1;
 g.resolveTurn({type:'guard'});assert.equal(b.turn,2);
 assert.ok(g.cast('water1',null));assert.equal(b.turn,3);
 const afterSetup={hp:s.hp,mp:s.mp,enemy:e.hp,shield:s.shield};
 assert.ok(g.resolveTurn({type:'attack',target:0}));assert.equal(b.turn,4);
 assert.equal(s.hp,afterSetup.hp);assert.equal(s.mp,afterSetup.mp);assert.ok(s.shield<afterSetup.shield);
 assert.ok(e.hp<afterSetup.enemy);assert.ok(!s.debuffs.weak);
});
