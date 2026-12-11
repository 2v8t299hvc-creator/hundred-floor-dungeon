const test=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./rpg-harness.cjs');
function stage({rank=1,shield=12,fast=false,element=null,affinity=false,miss=false,damage=35,freeze=false,holy=true}={}){
 const {g,math,elements,data}=game();g.startNew(true,91);const s=g.state;s.allies=[];s.activeAlly=null;
 s.jobs.sword=['swordsman','spellblade',...(holy?['holyBlade']:[])].map(id=>({id,rank:id==='holyBlade'?rank:1}));
 g.startBattle('battle',undefined,[g.expandedEnemies.voidLynx]);const b=s.battle,e=b.enemies[0];b.turn=3;
 Object.assign(e,{hp:450,maxHp:700,defense:1,resist:1,attack:g.stats().defense+damage,speed:fast?900:1});
 s.gear.weapon={...s.gear.weapon,skill:'smash',element,accuracy:miss?1:100};s.shield=shield;
 s.hp=g.stats().hp;s.mp=g.stats().mp;s.sp=g.stats().sp;math.random=()=>.5;
 if(affinity)b.jobTactics={castTurn:2,element:'fire'};
 if(freeze)e.effects.stun={remaining:1,max:1};
 return {g,s,b,e,elements,data};
}
function action(f,type='smash'){
 const sp=f.s.sp;assert(f.g.resolveTurn({type,target:0}));if(type==='smash')assert.equal(f.s.sp,sp-4);
 return f.b.log.join(' ');
}
test('Holy Knight spends shield on an early light smash to prevent the Lynx heal while losing protection',()=>{
 const hit=stage({shield:12}),normal=stage({shield:12,holy:false}),guard=stage({shield:12});
 const before=hit.s.hp,normalHP=normal.s.hp;
 const log=action(hit),plain=action(normal),guardLog=action(guard,'guard');
 assert.match(log,/盾6を光に変えた/);assert.match(log,/爪に光が残り/);assert.doesNotMatch(log,/ヤマネコのHPが\d+回復/);
 assert.match(plain,/ヤマネコのHPが\d+回復/);assert.match(guardLog,/ヤマネコのHPが\d+回復/);
 assert.equal((before-hit.s.hp)-(normalHP-normal.s.hp),6);
 assert.ok(guard.s.hp>hit.s.hp);assert.equal(hit.g.validSaved(hit.s),true);
});
test('normal attack, miss, innate weapon element, and prior enchantment never spend shield',()=>{
 for(const [cfg,type] of [[{},'attack'],[{miss:true},'smash'],[{element:'fire'},'smash'],[{affinity:true},'smash']]){
  const f=stage({...cfg,freeze:true}),log=action(f,type);
  assert.doesNotMatch(log,/聖盾の一撃/);assert.equal(f.s.shield,12);
 }
});
test('evaluate the barrier on actual action order and respect the star-dependent cost',()=>{
 for(const [rank,cost] of [[1,6],[2,5],[3,4]]){
  const f=stage({rank,shield:cost,freeze:true});assert.match(action(f),new RegExp('盾'+cost+'を光に'));assert.equal(f.s.shield,0);
  const g=stage({rank,shield:cost-1,freeze:true});assert.doesNotMatch(action(g),/聖盾の一撃/);assert.equal(g.s.shield,cost-1);
 }
 const slow=stage({fast:true});assert.doesNotMatch(action(slow),/聖盾の一撃/);assert.equal(slow.s.shield,0);
});
