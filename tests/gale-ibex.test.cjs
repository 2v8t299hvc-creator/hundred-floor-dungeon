const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const core='hundred-floor-dungeon-v03',id='galeIbex',name='風越角イーヴォ';
const fire={type:'spell',id:'fire1',target:0},freeze={type:'spell',id:'water3',target:0},guard={type:'guard'};
const logs=b=>b.log.join('\n');
function fight(preset='balanced'){
 const h=game(),{g}=h;g.startNew(true,30,preset,5);g.step(6);
 const s=g.state,b=s.battle,e=b.enemies[0];s.allies=[];s.activeAlly=null;
 assert.equal(e.species,id);assert.equal(e.male,true);assert.equal(e.boss,true);assert.equal(b.turn,1);
 return {...h,s,b,e};
}
test('preparing dust warns one turn ahead and the true charge outruns even a much faster build',()=>{
 const {g,s,b,e,elements}=fight();e.speed=1;
 assert.ok(g.stats().speed>e.speed);
 g.resolveTurn(guard);assert.equal(b.turn,2);assert.match(g.expandedIntent(e,b).tip,/今のうちに「凍結」/);
 g.resolveTurn(guard);assert.equal(b.turn,3);assert.equal(g.expandedIntent(e,b).code,'ibexFirst');
 const words=n=>[n.textContent,...n.children.flatMap(words)].join(' ');
 assert.match(words(elements.get('combatants')),/敵が先に動く/);
 const hp=s.hp;g.resolveTurn(fire);assert.ok(s.hp<hp);assert.equal(b.turn,4);
 const sequence=logs(b);
 assert.ok(sequence.includes('先駆の角！'));assert.ok(sequence.lastIndexOf('先駆の角！')<sequence.lastIndexOf('ファイアを発動'));
 assert.equal(g.expandedIntent(e,b),null);
});
test('an early freeze prevents the rush over reload, a late freeze only stops later moves',()=>{
 const h=fight('scroll'),{g,b,data}=h;
 g.resolveTurn(guard);assert.equal(g.resolveTurn(freeze),true);assert.equal(b.turn,3);
 const reboot=game(Object.fromEntries(data));reboot.elements.get('practice').listeners.click();
 const f=reboot.g,s2=f.state,b2=s2.battle;
 assert.ok(b2.enemies[0].effects.freeze);const hp=s2.hp;
 assert.equal(f.resolveTurn(fire),true);assert.equal(s2.hp,hp);
 assert.doesNotMatch(logs(b2),/先駆の角！/);
 const late=fight('scroll');late.g.resolveTurn(guard);late.g.resolveTurn(guard);
 const before=late.s.hp;assert.equal(late.g.resolveTurn(freeze),true);assert.ok(late.s.hp<before);
 assert.ok(logs(late.b).lastIndexOf('先駆の角！')<logs(late.b).lastIndexOf('凍結を発動'));
});
test('committed guard halves the rush even when slower; stopped and slowed cannot charge',()=>{
 const a=fight(),b=fight();
 for(const h of [a,b]){h.g.resolveTurn(guard);h.g.resolveTurn(guard);}
 const x=a.s.hp,y=b.s.hp;a.g.resolveTurn(guard);b.g.resolveTurn(fire);
 assert.equal(x-a.s.hp,Math.floor((y-b.s.hp)/2));
 for(const effect of ['freeze','stun','slow','stop']){
   const h=fight();h.g.resolveTurn(guard);h.g.resolveTurn(guard);
   if(effect==='stop')h.b.stop=1;else h.g.effect(h.e.effects,effect,1);
   const hp=h.s.hp;h.g.resolveTurn(fire);
   assert.equal(h.s.hp,hp,effect);assert.doesNotMatch(logs(h.b),/先駆の角！/);
 }
});
test('both a guard-and-blade build and a freeze-and-scroll build can win via real actions',()=>{
 for(const preset of ['blade','scroll']){
   const {g,s,b}=fight(preset);
   for(let i=0;i<22&&b.status==='active';i++){
     const frozen=b.enemies[0].effects.freeze;
     const action=b.turn%5===3&&!frozen?guard:preset==='scroll'&&b.turn%5===2&&!g.canCast('water3',0)?freeze:
       preset==='scroll'&&!g.canCast('fire1',0)?fire:s.sp>=4?{type:'smash',target:0}:guard;
     assert.equal(g.resolveTurn(action),true);
   }
   assert.equal(b.status,'won',preset);assert.equal(s.defeatedBosses[30],name);assert.ok(s.hp>0);
 }
});
test('third roll is stable and a loss replay preserves the normal save and exact opponent',()=>{
 const {g,math,elements,data}=game();g.startNew();math.random=()=>.99;
 const s=g.state=g.makeFloor(30,g.state);assert.equal(s.cells[6].encounter,5);
 g.save();assert.equal(game(Object.fromEntries(data)).g.state.cells[6].encounter,5);
 s.hp=1;g.step(6);g.resolveTurn(guard);assert.equal(s.battle.status,'lost');
 const lost=data.get(core);
 elements.get('battleActions').children.find(n=>n.textContent==='このボスを試験で再現').listeners.click();
 assert.equal(g.state.battle.enemies[0].species,id);assert.equal(g.state.cells[6].encounter,5);
 assert.ok(g.validSaved(g.state));assert.equal(data.get(core),lost);
});
