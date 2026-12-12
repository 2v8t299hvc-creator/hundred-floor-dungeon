const {game}=require('./rpg-harness.cjs'),test=require('node:test'),assert=require('node:assert/strict');
function stage(id='ruinMimic'){
 const h=game(),{g,math}=h;g.startNew(true,21);
 const s=g.state;s.allies=[];s.activeAlly=null;g.startBattle('battle',undefined,[g.expandedEnemies[id]]);
 const b=s.battle,e=b.enemies[0];b.turn=3;e.hp=800;e.maxHp=800;e.attack=g.stats().defense+24;e.speed=1;
 Object.assign(s.gear.weapon,{skill:'smash',accuracy:100,spCost:1,element:null});
 math.random=()=>.4;return {...h,s,b,e};
}
test('smashing the mimic latch uses four SP, no scroll, and removes only its extra reaction',()=>{
 const outcomes={};
 for(const action of ['attack','smash','spell']){
  const {g,s,b,e}=stage(),hp=s.hp,sp=s.sp,mp=s.mp,stock=s.scrolls.fire1;
  assert.equal(g.expandedIntent(e,b).code,'bait');assert.match(g.expandedIntent(e,b).hint??g.expandedIntent(e,b).tip??Object.values(g.expandedIntent(e,b)).join(' '),/蝶番/);
  assert(g.resolveTurn({type:action,target:0,id:'fire1'}));
  const log=b.log.join(' ');assert.equal(/宝箱の罠！/.test(log),action==='attack');
  assert.equal(/蝶番をスマッシュで押さえた/.test(log),action==='smash');
  assert.equal(stock-s.scrolls.fire1,+(action==='spell'));assert.equal(sp-s.sp,action==='attack'?1:action==='smash'?4:0);
  assert.equal(mp-s.mp,action==='spell'?g.spellCost('fire1'):0);assert(hp>s.hp);
  outcomes[action]={hpLoss:hp-s.hp,hit:800-e.hp};
 }
 assert(outcomes.attack.hpLoss>outcomes.smash.hpLoss);
 assert.equal(outcomes.spell.hpLoss,outcomes.smash.hpLoss);
 assert(outcomes.smash.hit>outcomes.attack.hit);
});
test('misses, inactive traps, or other bait monsters do not get the mimic treatment',()=>{
 const m=stage();m.s.gear.weapon.accuracy=1;
 assert(m.g.resolveTurn({type:'smash',target:0}));assert.doesNotMatch(m.b.log.join(' '),/蝶番|宝箱の罠！/);
 const f=stage();f.g.effect(f.e.effects,'freeze',1);
 assert(f.g.resolveTurn({type:'smash',target:0}));assert.doesNotMatch(f.b.log.join(' '),/蝶番|宝箱の罠！/);
 const x=stage('brassGolem');assert(x.g.resolveTurn({type:'smash',target:0}));
 assert.match(x.b.log.join(' '),/歯車の罠！/);assert.doesNotMatch(x.b.log.join(' '),/蝶番/);
});
test('mimic practice starts at 21F with legal gear and two usable scroll shortcuts',()=>{
 const h=game();h.elements.get('monsterTrialOpen').listeners.click();
 h.elements.get('monsterTrialSelect').value='ruinMimic';h.elements.get('monsterTrialForm').listeners.submit({preventDefault(){}});
 const s=h.g.state;
 assert.equal(s.floor,21);assert.equal(s.gear.weapon.skill,'smash');assert.equal(s.quickSpells.length,2);
 assert(h.g.validSaved(s));
});
