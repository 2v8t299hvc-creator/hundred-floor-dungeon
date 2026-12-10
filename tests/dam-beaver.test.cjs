const test=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./rpg-harness.cjs');
function fight(pair=false){
 const h=game(),{g,math}=h;g.startNew(true,31);g.state.allies=[];g.state.activeAlly=null;
 const rolls=pair?[.99,.01,.99]:[.01,.99];math.random=()=>rolls.shift()??.2;
 g.startBattle('battle');
 const s=g.state,b=s.battle,e=b.enemies.at(-1);
 assert.equal(e.species,'damBeaver');assert.equal(e.male,true);
 e.hp=e.maxHp=230;e.speed=999;
 return {...h,s,b,e};
}
test('a wind weapon redirects the telegraphed water, preempting it even on a slow build',()=>{
 const h=fight(),{g,s,b,e}=h;
 assert.ok(g.resolveTurn({type:'guard'}));assert.equal(b.turn,2);
 assert.equal(g.expandedIntent(e).code,'damRelease');assert.match(g.expandedIntent(e).tip,/風の攻撃/);
 s.gear.weapon={...s.gear.weapon,accuracy:100,element:'wind'};
 const hp=s.hp;
 assert.ok(g.resolveTurn({type:'attack',target:0}));
 assert.equal(s.shield,10);assert.equal(s.hp,hp);assert.equal(e.interruptTurn,2);
 assert.doesNotMatch(b.log.join(' '),/丸太堰の放水！/);assert.match(b.log.join(' '),/放水を風でそらした/);
 assert.ok(g.validSaved(s));assert.equal(g.expandedIntent(e),null);
});
test('the water lands without wind, guard reduces it, and wind never replaces a better shield',()=>{
 function damage(guard){
  const {g,s,b,e}=fight();b.turn=2;e.magic=g.stats().resist+45;
  const hp=s.hp;
  assert.ok(guard?g.resolveTurn({type:'guard'}):g.cast('fire1',0));
  assert.match(b.log.join(' '),/丸太堰の放水！/);
  return hp-s.hp;
 }
 const guard=damage(true),hit=damage(false);
 assert.ok(guard>0&&guard<hit);
 const {g,s,b,e}=fight();b.turn=2;s.shield=25;
 assert.ok(g.cast('wind3',0));assert.equal(s.shield,25);assert.match(b.log.join(' '),/盾はすでに10以上/);
 assert.doesNotMatch(b.log.join(' '),/丸太堰の放水！/);
 assert.ok(e.hp>0);
});
test('the paired beaver waits its own slot and cannot give a shield if unable to open the gate',()=>{
 const {g,s,b,e}=fight(true);
 assert.equal(e.slot,1);
 b.turn=2;assert.equal(g.expandedIntent(e),null);
 assert.ok(g.resolveTurn({type:'guard'}));assert.equal(b.turn,3);
 assert.equal(g.expandedIntent(e).code,'damRelease');
 e.effects.freeze={remaining:2};g.drawBattle();
 assert.ok(g.cast('wind3',1));
 assert.equal(s.shield,0);assert.doesNotMatch(b.log.join(' '),/放水を風でそらした/);
});
test('the beaver uses the refreshed picture in battle and the field guide without changing his encounter',()=>{
 const {g,e,elements}=fight();
 const art='assets/visual/expanded/damBeaver-ink.webp';
 assert.equal(g.expandedEnemies.damBeaver.art,art);
 g.drawBattle();
 assert.equal(e.male,true);
 assert.ok(elements.get('combatants').children.flatMap(n=>n.children).some(n=>n.src===art));
 g.drawFieldGuide();
 const descend=n=>[n,...n.children.flatMap(descend)];
 assert.ok(descend(elements.get('fieldGuideContent')).some(n=>n.src===art));
});

test('the refreshed adult Coral Otter remains a normal pair enemy, with an unchanged guard counter',()=>{
 function compare(action){
  const h=game(),{g,math,elements}=h;g.startNew(true,51);g.state.allies=[];g.state.activeAlly=null;
  const {coralOtter,shellCrab}=g.expandedEnemies;
  g.startBattle('battle',undefined,[coralOtter,shellCrab]);
  const b=g.state.battle,e=b.enemies[0];b.turn=2;e.attack=16;e.speed=999;b.enemies[1].attack=6;
  g.state.sp=15;math.random=()=>.2;
  assert.equal(e.species,'coralOtter');assert.equal(e.male,true);assert.equal(g.expandedIntent(e).code,'snare');
  const a='assets/visual/expanded/coralOtter-ink.webp';assert.equal(coralOtter.art,a);
  g.drawBattle();
  const descend=n=>[n,...n.children.flatMap(descend)];
  assert.ok(descend(elements.get('combatants')).some(n=>n.src===a));
  g.drawFieldGuide();assert.ok(descend(elements.get('fieldGuideContent')).some(n=>n.src===a));
  assert.equal(g.resolveTurn(action),true);
  return b.log.join(' ');
 }
 assert.match(compare({type:'attack',target:1}),/珊瑚縄.*SP.*5/);
 assert.doesNotMatch(compare({type:'guard'}),/SP.*5.*減/);
});
