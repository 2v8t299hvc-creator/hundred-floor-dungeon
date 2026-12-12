const {test}=require('node:test'),assert=require('node:assert/strict'),{game}=require('./rpg-harness.cjs');
const nodes=n=>[n,...n.children.flatMap(nodes)];
function run(kind,{fast=true,affinity=null,miss=false}={}){
 const h=game(),{g,math,elements}=h;
 g.startNew(true,21);const s=g.state;
 s.allies=[];s.activeAlly=null;s.shield=0;s.gear.weapon={...s.gear.weapon,accuracy:miss?1:100,element:affinity};
 g.startBattle('battle',undefined,[g.expandedEnemies.windHawk]);const b=s.battle,e=b.enemies[0];e.hp=e.maxHp=950;
 b.turn=3;e.attack=Math.ceil(g.stats().defense)+45;e.speed=fast?1:500;math.random=()=>.30;
 g.drawBattle();assert(nodes(elements.get('combatants')).some(n=>n.dataset.hawkReady==='true'));
 const intent=g.expandedIntent(e,b);assert.equal(intent.code,'hawkFlurry');
 assert.match(intent.tip,fast?/先に水属性/:/タカが先手/);
 const before=s.hp, prior=s.scrolls.water2,mp=s.mp,sp=s.sp;
 const action=kind==='guard'?{type:'guard'}:{type:'attack',target:0};
 assert(g.resolveTurn(action));assert(g.validSaved(s));assert.equal(b.turn,4);
 assert(!nodes(elements.get('combatants')).some(n=>n.dataset.hawkReady==='true'));
 return {loss:before-s.hp,water:prior-s.scrolls.water2,spent:mp-s.mp,sp:s.sp-sp,log:b.log.join('／')};
}
test('wind hawk damage only drops when a direct water strike lands while flurry is still pending',()=>{
 const normal=run('attack'),weapon=run('attack',{affinity:'water'}),late=run('attack',{affinity:'water',fast:false}),miss=run('attack',{affinity:'water',miss:true});
 assert(weapon.loss<normal.loss);assert(weapon.sp<0);
 assert.equal(late.loss,normal.loss);assert.equal(miss.loss,normal.loss);
 assert.match(weapon.log,/連撃は一振り/);assert.doesNotMatch(late.log,/連撃は一振り/);assert.doesNotMatch(miss.log,/連撃は一振り/);
 assert.equal(weapon.water,0);assert.equal(weapon.spent,0);
 const guard=run('guard');assert(guard.loss<normal.loss&&guard.sp>=0);
 assert.equal(guard.water,0);assert.equal(guard.spent,0);
});
test('the isolated Wind Hawk trial loans a water weapon and enough speed to use it',()=>{
 const {g,elements:e}=game();e.get('monsterTrialOpen').listeners.click();e.get('monsterTrialSelect').value='windHawk';
 e.get('monsterTrialForm').listeners.submit({preventDefault(){}});
 const s=g.state;assert(g.validSaved(s));assert.equal(s.gear.weapon.element,'water');
 assert(g.stats().speed>s.battle.enemies[0].speed);
});
