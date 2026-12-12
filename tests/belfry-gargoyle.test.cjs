const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const species='belfryGargoyle',name='鐘楼の石工ドルム',key='hundred-floor-dungeon-v03';
const guard={type:'guard'},rest={type:'rest'},hit={type:'attack',target:0},spell=(id,target=null)=>({type:'spell',id,target});
const read=h=>h.g.expandedIntent(h.e,h.b);
const logs=h=>h.b.log.join('\n');
function scene(preset='balanced',ready=true){
 const h=game(),{g}=h;g.startNew(true,70,preset,5);g.step(6);const s=g.state,b=s.battle,e=b.enemies[0];
 assert.equal(e.species,species);assert.equal(e.male,true);
 s.allies=[];s.activeAlly=null;
 if(ready){g.resolveTurn(guard);g.resolveTurn(guard);assert.equal(b.turn,3);assert.equal(read({g,b,e}).code,'belfrySweep');}
 return {...h,s,b,e};
}
test('rest replenishes SP and ducks exactly the marked swing; guard only mitigates it',()=>{
 const a=scene(),b=scene(),c=scene(),d=scene('balanced',false);
 for(const h of [a,b,c,d])h.s.sp=15;
 const hp=a.s.hp,initial=d.s.hp;
 assert.match(read(a).tip,/かがんで休憩/);
 assert.ok(a.g.resolveTurn(rest));assert.ok(b.g.resolveTurn(guard));assert.ok(c.g.resolveTurn(hit));assert.ok(d.g.resolveTurn(rest));
 assert.equal(a.s.hp,hp);assert.ok(a.s.sp>b.s.sp);assert.ok(c.s.hp<b.s.hp&&b.s.hp<hp);assert.ok(d.s.hp<initial);
 assert.match(logs(a),/SP\d+回復。[\s\S]*大鐘の横薙ぎをかわした/);
 assert.doesNotMatch(logs(b)+logs(c)+logs(d),/大鐘の横薙ぎをかわした/);
 assert.equal(read(a),null);
});
test('full SP exposes correct guard fallback; invalid rest cannot advance the turn',()=>{
 const h=scene(),hp=h.s.hp,sp=h.g.stats().sp;
 assert.equal(h.s.sp,sp);assert.match(read(h).tip,/SP満タンで休憩できない/);
 assert.equal(h.g.resolveTurn(rest),false);assert.equal(h.b.turn,3);assert.equal(h.s.hp,hp);
 h.g.resolveTurn(guard);assert.equal(h.b.turn,4);assert.ok(h.s.hp<hp);
});
test('late swing is disabled by stun, freeze, stop, slow skip, or killing it first',()=>{
 for(const kind of ['stun','freeze','stop','slow','killed']){
  const h=scene(),hp=h.s.hp;
  if(kind==='killed')h.e.hp=1;
  if(kind==='stop')h.b.stop=1;
  if(kind==='slow')h.e.slowCount=0;
  if(kind!=='stop'&&kind!=='killed')h.g.effect(h.e.effects,kind,1);
  assert.ok(h.g.resolveTurn(spell('fire1',0)));assert.equal(h.s.hp,hp,kind);
  assert.doesNotMatch(logs(h),/大鐘の横薙ぎ/);
 }
});
test('all three 70F slots appear in ordinary rolls, retain identity on resume and have exact copied trials',()=>{
 const {g,math,data}=game();g.startNew();
 for(const [roll,slot,speciesId] of [[.05,3,'sealAnubis'],[.45,4,'ibisArchivist'],[.99,5,species]]){
   math.random=()=>roll;g.state=g.makeFloor(70,g.state);g.save();const raw=data.get(key);
   assert.equal(g.state.cells[6].encounter,slot);
   const reboot=game(Object.fromEntries(data));reboot.math.random=()=>1-roll;reboot.g.step(6);
   assert.equal(reboot.g.state.battle.enemies[0].species,speciesId);assert.ok(reboot.g.validSaved(reboot.g.state));
   assert.ok(g.startCopiedTrial(70,JSON.parse(raw),slot));g.step(6);
   assert.equal(g.state.battle.enemies[0].species,speciesId);assert.equal(data.get(key),raw);
   g.state=JSON.parse(raw);
 }
});
test('blade and scroll builds win while observing the sweep without changing gear or stats',()=>{
 for(const preset of ['blade','scroll']){
  const h=scene(preset,false),{g,s,b}=h;
  for(let i=0;i<30&&b.status==='active';i++){
   const move=read(h)?.code==='belfrySweep'?(s.sp<g.stats().sp?rest:guard):
     preset==='scroll'&&!g.canCast('fire4',0)?spell('fire4',0):
     s.hp<g.stats().hp*.55&&!g.canCast('light1')?spell('light1'):
     s.sp>=4?{type:'smash',target:0}:guard;
   assert.ok(g.resolveTurn(move));
  }
  assert.equal(b.status,'won',preset);assert.equal(s.defeatedBosses[70],name);
 }
});

test('the quick duck appears only for an actionable sweep and spends the existing rest turn',()=>{
 const h=scene(),{g,s,b,e,elements}=h;
 const button=()=>elements.get('commands').children.find(n=>n.dataset.belfryDuck);
 const sp=g.stats().sp;g.drawBattle();assert.equal(button(),undefined);
 s.sp=sp-3;e.effects.freeze={remaining:1};g.drawBattle();assert.equal(button(),undefined);
 delete e.effects.freeze;g.drawBattle();const visible=button();assert.ok(visible);
 assert.match(visible.children[0].textContent,/回避・SP＋3/);
 const hp=s.hp;visible.listeners.click();
 assert.equal(s.hp,hp);assert.equal(s.sp,sp);assert.equal(b.turn,4);assert.equal(button(),undefined);
 visible.listeners.click();assert.equal(b.turn,4);assert.match(logs(h),/横薙ぎをかわした/);
});
