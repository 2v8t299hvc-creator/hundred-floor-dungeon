const test=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./rpg-harness.cjs');
const start=(element,accuracy=100,sacrifice=1000)=>{
 const {g,math,data,elements}=game();
 g.startNew(true,51);const s=g.state;
 g.startBattle('battle',undefined,[g.expandedEnemies.reefMantis]);
 const b=s.battle,e=b.enemies[0];
 s.gear.weapon={...s.gear.weapon,element,accuracy};
 if(element==null)delete s.gear.weapon.element;
 g.resolveTurn({type:'guard'});assert.equal(b.turn,2);assert.equal(g.expandedIntent(e,b).code,'punchcoil');
 assert.match(g.expandedIntent(e,b).tip,/土属性の武器/);
 e.hp=e.maxHp=sacrifice;e.attack=55;s.hp=g.stats().hp;s.shield=0;math.random=()=>.99;
 return {g,s,b,e,math,data,elements};
};
const run=(x,action={type:'attack',target:0})=>{
 const {g,s,b,e}=x,before=s.hp,ehp=e.hp,sp=s.sp;assert.equal(g.resolveTurn(action),true);
 return {lost:before-s.hp,damage:ehp-e.hp,sp:s.sp-sp,stumble:e.interruptTurn===2,log:b.log.join('\n')};
};
test('same small hit weakens the heavy punch only when the weapon lands with earth',()=>{
 const earth=run(start('earth')), wind=run(start('wind')), plain=run(start(null));
 assert.ok(earth.damage>0&&earth.damage<80);assert.ok(wind.damage>0&&wind.damage<80);
 assert.equal(earth.stumble,true);assert.equal(plain.stumble,false);assert.equal(wind.stumble,false);
 assert.match(earth.log,/土属性の一撃で踏み込みを崩した/);
 assert.ok(earth.lost>0&&earth.lost<wind.lost);
 const miss=run(start('earth',1));assert.equal(miss.damage,0);assert.equal(miss.stumble,false);
 assert.equal(miss.lost,plain.lost);
});
test('guard preserves resources; strong non-earth hit and missed cue keep original behavior',()=>{
 const guard=run(start('earth'),{type:'guard'}),strong=run(start('wind',100,225));
 assert.equal(guard.stumble,false);assert.equal(guard.damage,0);assert.ok(guard.sp>=0);
 assert.equal(strong.stumble,true);assert.doesNotMatch(strong.log,/土属性の一撃/);
 const third=start('earth');run(third);assert.equal(third.b.turn,3);
 const prior=third.e.interruptTurn;run(third);assert.equal(third.e.interruptTurn,prior);
});
test('earth readies up to six barrier points, including where an ordinary hit already disrupts',()=>{
 const a=run(start('earth',100,225)),b=run(start('wind',100,225));
 assert.equal(a.stumble,true);assert.equal(b.stumble,true);
 assert.match(a.log,/踏み込みを崩した隙に盾を6追加/);assert.doesNotMatch(b.log,/盾を6追加/);
 assert.equal(b.lost-a.lost,6);
 const ready=start('earth',100,225);ready.s.shield=9;
 assert.doesNotMatch(run(ready).log,/踏み込みを崩した隙に盾を/);
});
