const test=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./rpg-harness.cjs');
function setup(){
 const {g,math}=game();g.startNew(true,31);const s=g.state;s.allies=[];s.activeAlly=null;
 g.startBattle('battle',undefined,[g.expandedEnemies.mossBoar]);
 const b=s.battle,e=b.enemies[0];Object.assign(e,{hp:900,maxHp:900,speed:1,attack:g.stats().defense+36,defense:1,resist:1});
 b.turn=3;s.gear.weapon={...s.gear.weapon,accuracy:100,element:null};s.hp=g.stats().hp;s.sp=20;s.shield=0;math.random=()=>.4;
 return {g,s,b,e};
}
test('guard gives a timed weapon opening while an early stunner avoids damage without opening',()=>{
 const held=setup(),stun=setup(),plain=setup();const {g,s,b,e}=held,hp=s.hp;
 assert.match(g.expandedIntent(e).tip,/次のターン/);
 assert(g.resolveTurn({type:'guard'}));const guarded=hp-s.hp;
 assert(guarded>0);assert.equal(b.turn,4);assert.equal(e.mossOpenTurn,4);assert(g.validSaved(s));
 assert.match(g.expandedIntent(e).tip,/25%/);
 const p=stun.s.hp;assert(stun.g.cast('wind3',0));assert.equal(stun.s.hp,p);assert.equal(stun.e.mossOpenTurn,undefined);
 plain.b.turn=4;const a=e.hp,c=plain.e.hp;
 assert(g.resolveTurn({type:'attack',target:0}));assert(plain.g.resolveTurn({type:'attack',target:0}));
 assert.equal(a-e.hp,Math.round((c-plain.e.hp)*1.25));assert.match(b.log.join(' '),/前脚が浮いた隙/);
 assert.equal(g.expandedIntent(e),null);
});
test('scroll damage is unchanged and attacking rather than guarding never creates the opening',()=>{
 const a=setup(),b=setup();assert(a.g.resolveTurn({type:'guard'}));assert(b.g.resolveTurn({type:'attack',target:0}));
 assert.equal(b.e.mossOpenTurn,undefined);
 const ha=a.e.hp,hb=b.e.hp;assert(a.g.cast('fire1',0));assert(b.g.cast('fire1',0));
 assert.equal(ha-a.e.hp,hb-b.e.hp);assert.doesNotMatch(a.b.log.join(' '),/前脚が浮いた隙/);
});
