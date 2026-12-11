const test=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./rpg-harness.cjs');
const guard={type:'guard'},smash={type:'smash',target:0},fire={type:'spell',id:'fire1',target:0};
const nodes=n=>[n,...n.children.flatMap(nodes)];
function charge(opts={}){
 const h=game(),{g,elements,math}=h;
 g.startNew(true,10,'balanced',2);g.step(6);
 const s=g.state,b=s.battle,e=b.enemies[0];
 assert.equal(e.species,'lamia');s.allies=[];s.activeAlly=null;s.shield=0;s.sp=20;
 s.gear.weapon={...g.makeGear('sword'),power:1,accuracy:opts.miss?1:100,element:null,bonus:null,skill:'smash'};
 e.speed=99;math.random=()=>.5;
 g.resolveTurn(guard);g.resolveTurn(guard);assert.equal(b.turn,3);
 s.hp=g.stats().hp;s.sp=20;s.levels.fire=1;s.scrolls.fire1=2;g.drawBattle();
 return {...h,s,b,e,cue:()=>nodes(elements.get('combatants')).find(n=>n.className==='enemy-intent')?.textContent};
}
test('the same charge supports two tactics: smash spends SP to take less damage, guard restores SP and opens the boss',()=>{
 const a=charge(),b=charge(),c=charge();
 assert.match(a.cue(),/先にスマッシュ（SP4）/);assert.match(a.cue(),/ガード.*隙/);
 assert.match(nodes(a.elements.get('combatants')).find(n=>n.className==='enemy-timing').textContent,/主人公が先/);
 const hp=a.s.hp;
 a.g.resolveTurn(smash);b.g.resolveTurn(guard);c.g.resolveTurn({type:'attack',target:0});
 assert.equal(a.s.sp,16);assert.ok(b.s.sp>20);assert.ok(a.s.hp>b.s.hp&&b.s.hp>c.s.hp);
 assert.match(a.b.log.join(' '),/スマッシュで魔光を散らした/);
 assert.equal(a.e.effects.exposed,undefined);assert.equal(b.e.effects.exposed?.remaining,1);assert.equal(c.e.effects.exposed?.remaining,1);
 const loss=(x)=>{const before=x.e.hp;x.g.resolveTurn(fire);return before-x.e.hp;};
 assert.ok(loss(b)>loss(a));assert.ok(hp>a.s.hp);
});
test('misses, off-turn smashes, and unavailable smashes never count; inactive charge shows no cue',()=>{
 const a=charge({miss:true});a.g.resolveTurn(smash);
 assert.match(a.b.log.join(' '),/外れた/);assert.equal(a.e.effects.exposed?.remaining,1);
 assert.doesNotMatch(a.b.log.join(' '),/魔光を散らした/);
 const b=charge();b.s.sp=3;b.g.drawBattle();assert.match(b.cue(),/SP不足/);assert.equal(b.g.resolveTurn(smash),false);
 b.e.effects.freeze={remaining:1,max:1};b.g.drawBattle();assert.equal(b.cue(),undefined);
 b.g.resolveTurn(guard);assert.equal(b.e.effects.exposed,undefined);
 b.s.sp=12;b.g.resolveTurn(smash);assert.doesNotMatch(b.b.log.join(' '),/魔光を散らした/);
});
test('the charged version of a saved battle resumes and remains able to use the counter',()=>{
 const a=charge();a.e.speed=14;a.g.save();
 const h=game(Object.fromEntries(a.data));h.elements.get('practice').listeners.click();
 assert.ok(h.g.validSaved(h.g.state));assert.equal(h.g.state.battle.turn,3);
 assert.ok(h.g.resolveTurn(smash));assert.match(h.g.state.battle.log.join(' '),/魔光を散らした/);
});
