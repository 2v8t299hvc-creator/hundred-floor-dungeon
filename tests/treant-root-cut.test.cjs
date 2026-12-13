const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const nodes=n=>[n,...n.children.flatMap(nodes)];
function setup(mode){
 const {g,elements,math,data}=game();g.startNew(true,40);g.step(6);
 const s=g.state,b=s.battle,e=b.enemies[0];
 assert.equal(e.species,'briarTreant');
 s.allies=[];s.activeAlly=null;g.resolveTurn({type:'guard'});g.resolveTurn({type:'guard'});
 const intent=()=>nodes(elements.get('combatants')).find(n=>n.className==='enemy-intent')?.textContent;
 assert.match(intent(),/次のターンに再生/);assert.match(intent(),/SPを備える/);
 g.resolveTurn({type:'guard'});assert.equal(b.turn,4);assert.match(intent(),/スマッシュ（SP4）/);
 s.gear.weapon={...g.makeGear('sword'),power:1,spCost:1,element:null,bonus:null,skill:'smash',accuracy:mode==='miss'?50:100};
 if(mode==='miss')math.random=()=>.99;
 s.levels.fire=1;s.scrolls.fire1=1;s.sp=10;e.defense=999;e.hp=e.maxHp-100;
 return {g,s,b,e,math,data};
}
test('weak non-elemental smash spends four SP and interrupts roots but ordinary weak hit and a miss do not',()=>{
 for(const mode of ['smash','plain','miss','fire','guard']){
  const {g,s,b,e}=setup(mode),start=e.hp,sp=s.sp,mp=s.mp;
  const ok=mode==='fire'?g.cast('fire1',0):g.resolveTurn(mode==='guard'?{type:'guard'}:{type:mode==='plain'?'attack':'smash',target:0});
  assert.ok(ok);assert.equal(b.turn,5);const logs=b.log.join(' ');
  if(mode==='smash'){
   assert.equal(s.sp,sp-4);assert.equal(s.mp,mp);assert.equal(s.scrolls.fire1,1);
   assert.equal(start-e.hp,1);assert.match(logs,/スマッシュで根を断った/);
  }else if(mode==='fire'){
   assert.equal(s.scrolls.fire1,0);assert.ok(s.mp<mp);assert.equal(s.sp,sp);assert.ok(e.hp<start);assert.doesNotMatch(logs,/スマッシュで根を断った/);
  }else{
   assert.ok(e.hp>start);assert.match(logs,/古樹王のHPが32回復/);
   if(mode==='miss'){assert.equal(s.sp,sp-4);assert.match(logs,/攻撃は外れた/);}
  }
  assert.equal(e.interruptTurn===4,['smash','fire'].includes(mode));
 }
});
test('no learning a stop on off-turn or by attempting a smash without enough SP',()=>{
 const {g,s,b,e}=setup('smash');s.sp=3;const before=JSON.stringify(s);
 assert.equal(g.resolveTurn({type:'smash',target:0}),false);assert.equal(JSON.stringify(s),before);
 assert.ok(g.resolveTurn({type:'guard'}));assert.equal(b.turn,5);
 s.sp=10;g.resolveTurn({type:'smash',target:0});
 assert.doesNotMatch(b.log.join(' '),/スマッシュで根を断った/);assert.ok(e.interruptTurn!==5);
});
test('root artwork is decorative, confined to the renew turn, and still when motion is reduced',()=>{
 const {g,elements}=game();g.startNew(true,40,'balanced',3);g.step(6);
 g.state.allies=[];g.state.activeAlly=null;
 const layer=()=>nodes(elements.get('combatants')).find(n=>n.className==='boss-root-aura');
 for(let t=1;t<=3;t++){assert.equal(layer(),undefined);g.resolveTurn({type:'guard'});}
 assert.ok(layer());
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
 assert.match(html,/\.boss-root-aura\{[^}]*pointer-events:none/);
 assert.match(html,/\.boss-root-aura::before\{[^}]*briarTreant-lifebough\.svg/);
 assert.match(html,/@media\(prefers-reduced-motion:reduce\)\{\.boss-root-aura::before\{animation:none\}\}/);
 g.resolveTurn({type:'guard'});assert.equal(layer(),undefined);
});
