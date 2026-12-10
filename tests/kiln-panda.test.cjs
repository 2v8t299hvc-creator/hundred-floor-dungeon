const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const id='kilnPanda',name='琥珀吹きルカ',main='hundred-floor-dungeon-v03';
const guard={type:'guard'},smash={type:'smash',target:0},attack={type:'attack',target:0},spell=(id,target=null)=>({type:'spell',id,target});
const cue=h=>h.g.expandedIntent(h.e,h.b),logs=h=>h.b.log.join('\n');
function scene(preset='balanced',solo=true){
 const h=game(),{g}=h;g.startNew(true,80,preset,5);g.step(6);
 const s=g.state,b=s.battle,e=b.enemies[0];
 if(solo){s.allies=[];s.activeAlly=null;}
 assert.equal(e.species,id);assert.equal(e.male,true);
 g.resolveTurn(guard);g.resolveTurn(guard);
 assert.equal(b.turn,3);assert.equal(cue({g,b,e}).code,'pandaGlassBurst');
 return {...h,s,b,e};
}
test('an actual weapon or spell hit weakens only the late burst and refunds the actual cost up to its cap',()=>{
 const sword=scene(),heavy=scene(),strong=scene(),cheap=scene(),plain=scene();
 const hp=sword.s.hp,sp=sword.s.sp,mp=strong.s.mp;
 for(const [h,a] of [[sword,attack],[heavy,smash],[strong,spell('fire4',0)],[cheap,spell('fire1',0)],[plain,spell('earth3')]]){
  assert.ok(h.g.resolveTurn(a),JSON.stringify(a));
 }
 assert.equal(sword.s.sp,sp);assert.equal(heavy.s.sp,sp-1);
 assert.equal(strong.s.mp,mp-8);assert.equal(cheap.s.mp,mp);
 assert.equal(strong.s.hp,cheap.s.hp);assert.equal(sword.s.hp,cheap.s.hp);
 assert.ok(plain.s.hp<cheap.s.hp&&cheap.s.hp<hp);
 assert.match(logs(strong),/フレイムピラーを発動。[\s\S]*MP6を取り戻した/);
 assert.match(logs(heavy),/SP3を取り戻した/);
 assert.doesNotMatch(logs(plain),/琥珀にヒビ/);
 assert.equal(cue(cheap),null);
});
test('misses, aid and invalid actions do not crack glass; guard remains available',()=>{
 const miss=scene(),ally=scene('balanced',false),block=scene();
 miss.s.gear.weapon.accuracy=65;miss.math.random=()=>.9999;
 assert.equal(miss.g.resolveTurn(attack),true);assert.match(logs(miss),/外れた/);
 assert.doesNotMatch(logs(miss),/琥珀にヒビ/);
 assert.ok(ally.g.resolveTurn(spell('light1')));assert.match(logs(ally),/剣士ロルフの援護攻撃/);assert.doesNotMatch(logs(ally),/琥珀にヒビ/);
 block.s.scrolls.fire4=0;assert.equal(block.g.resolveTurn(spell('fire4',0)),false);assert.equal(block.b.turn,3);
 assert.ok(block.g.resolveTurn(guard));assert.ok(block.s.hp>miss.s.hp);assert.doesNotMatch(logs(block),/琥珀にヒビ/);
});
test('sleeping glass cannot burst or refund and an action on other turns never refunds',()=>{
 for(const a of [spell('water3',0),spell('time4'),spell('wind3',0)]){
  const h=scene(),hp=h.s.hp,mp=h.s.mp;assert.ok(h.g.resolveTurn(a));assert.equal(h.s.hp,hp);
  assert.ok(h.s.mp<mp);assert.doesNotMatch(logs(h),/琥珀の破裂|取り戻した/);
 }
 const h=scene();h.g.resolveTurn(guard);const mp=h.s.mp;h.g.resolveTurn(spell('fire1',0));
 assert.equal(h.s.mp,mp-4);assert.doesNotMatch(logs(h),/取り戻した/);
});
test('all three stored 80F slots and copied trials survive without changing any ordinary save',()=>{
 const {g,math,data}=game();g.startNew();
 for(const [roll,slot,x] of [[.05,3,'goldenDrake'],[.5,4,'forgeRhino'],[.99,5,id]]){
  math.random=()=>roll;g.state=g.makeFloor(80,g.state);g.save();const raw=data.get(main);
  assert.equal(g.state.cells[6].encounter,slot);
  const again=game(Object.fromEntries(data));again.math.random=()=>1-roll;again.g.step(6);
  assert.equal(again.g.state.battle.enemies[0].species,x);
  assert.ok(g.startCopiedTrial(80,JSON.parse(raw),slot));g.step(6);
  assert.equal(g.state.battle.enemies[0].species,x);assert.equal(data.get(main),raw);
  g.state=JSON.parse(raw);
 }
});
test('blade and scroll trial builds can both defeat Luka using cracks and guard',()=>{
 for(const preset of ['blade','scroll']){
  const h=scene(preset,false),{g,s,b}=h;
  for(let j=0;j<29&&b.status==='active';j++){
   const a=s.hp<g.stats().hp*.60&&s.potions>0?{type:'potion'}:
    s.hp<g.stats().hp*.54&&!g.canCast('light1')?spell('light1'):
    preset==='scroll'&&!g.canCast('fire4',0)?spell('fire4',0):
    s.sp>=4?smash:guard;
   assert.ok(g.resolveTurn(a));
  }
  assert.equal(b.status,'won',preset);assert.equal(s.defeatedBosses[80],name);assert.match(logs(h),/琥珀にヒビ/);
 }
});
