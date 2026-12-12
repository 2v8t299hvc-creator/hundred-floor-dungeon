const {game}=require('./rpg-harness.cjs'),T=require('node:test'),A=require('node:assert/strict');
function scene(rank=1){
 const h=game(),{g,math}=h;g.startNew(true,61);
 const s=g.state;s.allies=[];s.activeAlly=null;
 s.jobs.sword=['swordsman','spellblade','holyBlade','guardian',...(rank?['dawnHero']:[])].map(id=>({id,rank:id==='dawnHero'?rank:1}));
 s.mp=Math.min(s.mp,g.stats().mp);s.sp=Math.min(s.sp,g.stats().sp);s.potions=4;s.hp=Math.floor(g.stats().hp/3);
 g.startBattle('battle',undefined,[g.expandedEnemies.duskWolf]);
 const b=s.battle,e=b.enemies[0];Object.assign(e,{hp:700,maxHp:700,attack:g.stats().defense+50,speed:1});
 math.random=()=>.4;return {...h,s,b,e};
}
const drink=h=>h.g.resolveTurn({type:'potion'});
T('a timed potion gives exactly the rank shield without changing potion counts or recovery rules',()=>{
 for(const rank of [1,2,3]){
  const h=scene(rank),{g,s,b}=h,prior=s.hp;A(drink(h));
  A.equal(s.potions,3);A.equal(b.jobTactics.dawnPotionTurn,1);
  A.match(b.log.join(' '),new RegExp('黎明の手当て：盾＋'+(12+4*rank)+'。'));
  A(g.validSaved(s));A(s.hp>prior);
  const restored=game(Object.fromEntries(h.data));restored.elements.get('practice').listeners.click();
  const k=restored.g.state;k.hp=Math.floor(restored.g.stats().hp/3);k.shield=0;drink(restored);
  A.equal(k.battle.log.filter(x=>x.includes('黎明の手当て')).length,1);A.equal(k.potions,2);
  A(!g.validSaved({...s,battle:{...b,jobTactics:{dawnPotionTurn:b.turn+1}}}));
 }
});
T('waiting conserves the benefit at high health and when the current shield is already sufficient',()=>{
 const h=scene(),{s,b,g}=h;s.hp=g.stats().hp-1;s.shield=0;
 A(drink(h));A.equal(b.jobTactics?.dawnPotionTurn,undefined);
 s.hp=Math.floor(g.stats().hp/3);s.shield=160;
 A(drink(h));A.equal(b.jobTactics?.dawnPotionTurn,undefined);
 s.hp=Math.floor(g.stats().hp/3);s.shield=0;
 A(drink(h));A.equal(b.jobTactics.dawnPotionTurn,3);
 const n=scene(0);A(drink(n));A.equal(n.b.jobTactics?.dawnPotionTurn,undefined);
 A(!n.g.validSaved({...n.s,battle:{...n.b,jobTactics:{dawnPotionTurn:1}}}));
});
T('a guard saves the potion, and drinking after a faster hit can still qualify',()=>{
 const a=scene(),{g,s,b}=a;A(g.resolveTurn({type:'guard'}));A.equal(s.potions,4);A.equal(b.jobTactics?.dawnPotionTurn,undefined);
 const h=scene();h.s.hp=Math.floor(h.g.stats().hp/3)+1;h.e.speed=1000;
 A(drink(h));A.equal(h.b.jobTactics.dawnPotionTurn,1);
 A(h.b.log.some(x=>x.includes('黎明の手当て')));
});
