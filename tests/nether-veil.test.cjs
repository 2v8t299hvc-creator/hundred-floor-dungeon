const {game}=require('./rpg-harness.cjs'),test=require('node:test'),assert=require('node:assert/strict');
function scene({rank=2,shield=0,last=false}={}){
 const h=game(),{g,math}=h;g.startNew(true,81);const s=g.state;
 s.jobs.mage=['apprentice','prayer','warlock','necromancer',...(rank?['netherKing']:[])].map((id,i)=>({id,rank:i===4?rank:1}));
 s.allies=[];s.activeAlly=null;s.shield=shield;s.mp=Math.min(s.mp,g.stats().mp);
 g.startBattle('battle',undefined,last?[g.expandedEnemies.cloudGoat]:[g.expandedEnemies.cloudGoat,g.expandedEnemies.thunderEagle,g.expandedEnemies.kiteLeopard]);
 const b=s.battle;for(const [i,e] of b.enemies.entries())Object.assign(e,{hp:i===0?1:i===1?200:800,maxHp:800,attack:1,magic:1,speed:1,resist:1,defense:1});
 math.random=()=>.4;return {...h,s,b};
}
test('two different dark scrolls shield once when a kill leaves enemies, and save correctly',()=>{
 for(const id of ['dark1','dark3']){
  const {g,s,b,data}=scene();const mp=s.mp,stock=s.scrolls[id],cost=g.spellCost(id);
  assert(g.cast(id,id==='dark3'?0:null));assert.equal(mp-s.mp,cost);assert.equal(s.scrolls[id],stock-1);
  assert.equal(b.jobTactics.netherVeilTurn,1);assert.match(b.log.join(' '),/冥火の護り：盾＋18/);
  assert(g.validSaved(s));g.save();const o=game(Object.fromEntries(data));o.elements.get('practice').listeners.click();
  const rb=o.g.state.battle;assert.equal(rb.jobTactics.netherVeilTurn,1);
  o.g.state.shield=0;rb.enemies[1].hp=1;
  assert(o.g.cast('dark3',1));assert.equal(o.g.state.shield,0);assert.equal(rb.jobTactics.netherVeilTurn,1);
 }
});
test('no shield on light/weapon, no kill, sufficient shield, no skill, or last enemy',()=>{
 for(const [setup,cast,buff] of [[{},'fire1'],[{},'attack'],[{shield:25},'dark3'],[{rank:0},'dark1'],[{last:true},'dark3'],[{},'dark3',true]]){
  const {g,b}=scene(setup);if(buff)b.enemies[0].hp=790;
  assert(cast==='attack'?g.resolveTurn({type:'attack',target:0}):g.cast(cast,cast==='dark1'?null:0));
  assert.equal(b.jobTactics?.netherVeilTurn,undefined);
  assert.doesNotMatch(b.log.join(' '),/冥火の護り/);
 }
});
