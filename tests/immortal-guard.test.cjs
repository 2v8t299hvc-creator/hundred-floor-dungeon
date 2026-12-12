const {game}=require('./rpg-harness.cjs'),test=require('node:test'),assert=require('node:assert/strict');
function scene({job=true,hp=7,shield=0,phoenix=false,count=1,attack=70,frozen=false}={}){
 const h=game(),{g,math}=h;g.startNew(true,61);const s=g.state;
 s.jobs.sword=['swordsman','samurai','oni','juggernaut',...(job?['immortal']:[])].map(id=>({id,rank:1}));
 s.allies=[];s.activeAlly=null;s.hp=hp;s.shield=shield;s.phoenix=phoenix;s.mp=Math.min(s.mp,g.stats().mp);s.sp=Math.min(s.sp,g.stats().sp);
 g.startBattle('battle',undefined,Array.from({length:count},()=>g.expandedEnemies.voidLynx));const b=s.battle;
 for(const e of b.enemies){Object.assign(e,{hp:800,maxHp:800,attack:g.stats().defense+attack,magic:1,speed:1});if(frozen)g.effect(e.effects,'freeze',1);}
 math.random=()=>.4;return {...h,s,b};
}
const guard=h=>h.g.resolveTurn({type:'guard'});
test('guard survives one lethal direct strike at 1 HP; a reload does not renew it',()=>{
 const h=scene();assert(guard(h));assert.equal(h.s.hp,1);assert(!h.s.dead);assert.equal(h.b.immortalGuardUsed,true);assert(h.g.validSaved(h.s));
 assert.match(h.b.log.join(' '),/踏みとどまった/);
 const r=game(Object.fromEntries(h.data));r.elements.get('practice').listeners.click();
 assert.equal(r.g.state.hp,1);assert.equal(r.g.state.battle.immortalGuardUsed,true);
 assert(guard(r));assert(r.g.state.dead);assert.equal(r.g.state.battle.log.filter(x=>x.includes('踏みとどまった')).length,1);
});
test('no use for a safe guard, a normal attack, or a job that is not learned',()=>{
 const shielded=scene({shield:180});assert(guard(shielded));assert.equal(shielded.s.hp,7);assert.equal(shielded.b.immortalGuardUsed,undefined);
 const normal=scene();assert(normal.g.resolveTurn({type:'attack',target:0}));assert(normal.s.dead);assert.equal(normal.b.immortalGuardUsed,undefined);
 const unlearned=scene({job:false});assert(guard(unlearned));assert(unlearned.s.dead);
 assert.equal(unlearned.g.validSaved({...unlearned.s,battle:{...unlearned.b,immortalGuardUsed:true}}),false);
});
test('a second enemy or end-of-turn poison can still kill, and Phoenix is distinct',()=>{
 const two=scene({count:2});assert(guard(two));assert.equal(two.b.immortalGuardUsed,true);assert(two.s.dead);
 const poison=scene({hp:3,frozen:true});poison.g.effect(poison.s.debuffs,'poison',1);
 assert(guard(poison));assert(poison.s.dead);assert.equal(poison.b.immortalGuardUsed,undefined);
 const scroll=scene({phoenix:true});assert(guard(scroll));assert.equal(scroll.s.hp,1);assert.equal(scroll.s.phoenix,true);
 assert(guard(scroll));assert(scroll.s.hp>1);assert.equal(scroll.s.phoenix,false);
});
test('the protection is a choice: guard leaves one action to finish, while a rally does not trigger it',()=>{
 const h=scene();h.b.enemies[0].hp=1;
 assert(guard(h));assert.equal(h.s.hp,1);
 h.s.gear.weapon={...h.s.gear.weapon,accuracy:100};
 assert(h.g.resolveTurn({type:'attack',target:0}));
 assert.equal(h.b.status,'won');assert.equal(h.s.hp,1);
 const r=scene();r.g.recruit();r.s.activeAlly=0;
 r.s.jobs.adventure=['adventurer','peddler','performer'].map(id=>({id,rank:1}));
 r.s.mp=Math.min(r.s.mp,r.g.stats().mp);r.s.sp=r.g.stats().sp;
 assert(r.g.resolveTurn({type:'rally'}));assert(r.s.dead);assert.equal(r.b.immortalGuardUsed,undefined);
});
