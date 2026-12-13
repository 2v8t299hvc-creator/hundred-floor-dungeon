const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./rpg-harness.cjs');
function fight(species='windWeasel',shield=0,action='attack'){
 const {g}=game();g.startNew(true,81);const s=g.state;
 s.allies=[];s.activeAlly=null;
 g.startBattle('battle',undefined,[g.expandedEnemies[species]]);
 const b=s.battle,e=b.enemies[0];Object.assign(e,{hp:900,maxHp:900,speed:1,attack:40,defense:1});b.turn=3;
 s.hp=g.stats().hp;s.sp=20;s.shield=shield;
 const sp=s.sp,hp=s.hp,tip=g.expandedIntent(e,b).tip,cost=s.gear.weapon.spCost;
 assert(g.resolveTurn({type:action,target:0}));
 return {delta:s.sp-sp,cost,loss:hp-s.hp,shield:s.shield,tip,log:b.log.join(' '),valid:g.validSaved(s)};
}
test('a shield changes the Weasel snare payoff, but partial absorption still costs SP',()=>{
 const no=fight(),part=fight('windWeasel',1),full=fight('windWeasel',999);
 assert.match(full.tip,/盾で一撃を受け切れば/);
 assert.equal(no.delta,-no.cost-5);assert.equal(part.delta,-part.cost-5);assert(part.loss>0);
 assert.equal(full.delta,-full.cost);assert.equal(full.loss,0);assert(full.shield<999);
 assert.match(full.log,/盾が風を受け切った/);
});
test('guard and earlier Thorns remain unchanged',()=>{
 const g=fight('windWeasel',0,'guard'),other=fight('thornHare',999);
 assert(g.delta>0);assert(g.loss>0);assert.doesNotMatch(g.log,/盾が風を受け切った/);
 assert.equal(other.delta,-other.cost-5);assert.doesNotMatch(other.tip,/盾で一撃を受け切れば/);
});
