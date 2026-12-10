const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const id='forgeRhino',name='鋲打ち親方バルク',key='hundred-floor-dungeon-v03';
const guard={type:'guard'},attack={type:'attack',target:0},spell=(id,target=null)=>({type:'spell',id,target});
const rivets=h=>h.e.forgeRivets??2,log=h=>h.b.log.join('\n'),intent=h=>h.g.expandedIntent(h.e,h.b);
function scene(preset='balanced',solo=true){
 const h=game(),{g}=h;g.startNew(true,80,preset,4);g.step(6);
 const s=g.state,b=s.battle,e=b.enemies[0];assert.equal(e.species,id);assert.equal(e.male,true);
 if(solo){s.allies=[];s.activeAlly=null;}
 return {...h,s,b,e};
}
function apply(h,a){const hp=h.e.hp;assert.ok(h.g.resolveTurn(a));return hp-h.e.hp;}
test('only two actual direct hits remove and spend the initial armor, opening stronger damage',()=>{
 const a=scene(),b=scene(),c=scene();
 const p=apply(a,spell('fire1',0));assert.equal(rivets(a),1);
 assert.equal(apply(a,spell('fire1',0)),p);assert.equal(rivets(a),0);
 const exposed=apply(a,spell('fire1',0));assert.equal(p,Math.round(exposed*.60));assert.ok(exposed>p);
 assert.equal(intent(a).code,'rhinoReforge');
 b.s.gear.weapon.accuracy=65;b.math.random=()=>.9999;apply(b,attack);assert.equal(rivets(b),2);assert.match(log(b),/外れた/);
 apply(b,guard);apply(b,spell('light3'));assert.equal(rivets(b),2);
 c.math.random=()=>0;apply(c,attack);assert.equal(rivets(c),1);
 assert.match(log(a),/鋲が一撃を軽減して外れた。残り0本/);
});
test('ally, golem and trap do not remove armor, and judgment remains an actual execution',()=>{
 const a=scene('balanced',false);
 apply(a,spell('earth4'));apply(a,spell('earth3'));apply(a,guard);
 assert.match(log(a),/ゴーレムの攻撃/);assert.match(log(a),/剣士ロルフの援護攻撃/);
 assert.equal(rivets(a),2);
 const trap=scene();apply(trap,spell('earth3'));for(let j=0;j<5;j++)apply(trap,guard);
 assert.match(log(trap),/トラップが発動/);assert.equal(rivets(trap),2);
 const b=scene();b.e.hp=Math.floor(b.e.maxHp*.05);apply(b,spell('light5',0));
 assert.equal(b.b.status,'won');assert.equal(rivets(b),2);
});
test('repair is late, capped at one added rivet, and never attacks; stopping it works',()=>{
 for(const mode of ['normal','freeze','stop','slow','full']){
  const h=scene();
  for(let j=0;j<3;j++)apply(h,mode==='full'?guard:spell('fire1',0));
  const hp=h.s.hp;
  if(mode==='freeze'||mode==='slow')h.g.effect(h.e.effects,mode,1);
  if(mode==='stop')h.b.stop=1;
  apply(h,mode==='normal'?spell('fire4',0):guard);
  assert.equal(h.s.hp,hp,mode);
  assert.equal(rivets(h),mode==='normal'?1:mode==='full'?2:0,mode);
  if(mode==='normal')assert.match(log(h),/フレイムピラーを発動。[\s\S]*鋲を1本打ち直した/);
 }
});
test('resuming and 80F trial selection preserve rivets or identity with no campaign overwrite',()=>{
 const h=scene();apply(h,spell('fire1',0));const reboot=game(Object.fromEntries(h.data));reboot.elements.get('practice').listeners.click();
 const s=reboot.g.state,e=s.battle.enemies[0];assert.equal(e.species,id);assert.equal(e.forgeRivets,1);
 assert.ok(reboot.g.validSaved(s));e.forgeRivets=3;assert.equal(reboot.g.validSaved(s),false);
 const {g,math,data,elements}=game();g.startNew();math.random=()=>.05;g.state=g.makeFloor(80,g.state);g.save();const raw=data.get(key);
 const old=game(Object.fromEntries(data));old.math.random=()=>.99;old.g.step(6);assert.equal(old.g.state.battle.enemies[0].species,'goldenDrake');
 elements.get('debugFloorOpen').listeners.click();elements.get('debugFloor').value='80';elements.get('debugFloor').listeners.input();
 assert.deepEqual(Array.from(elements.get('debugBoss').children,x=>x.textContent),['黄金竜アウレオ',name,'琥珀吹きルカ']);
 assert.ok(g.startCopiedTrial(80,JSON.parse(raw),4));g.step(6);
 assert.equal(g.state.battle.enemies[0].species,id);assert.equal(data.get(key),raw);
});
test('unmodified weapon and spell trials both beat the boss while taking armor into account',()=>{
 for(const preset of ['blade','scroll']){
  const h=scene(preset,false),{g,s,b}=h;
  for(let j=0;j<30&&b.status==='active';j++){
   const a=s.hp<g.stats().hp*.60&&s.potions>0?{type:'potion'}:
    s.hp<g.stats().hp*.57&&!g.canCast('light1')?spell('light1'):
    preset==='scroll'&&!rivets(h)&&!g.canCast('fire4',0)?spell('fire4',0):
    preset==='scroll'&&!g.canCast('fire1',0)?spell('fire1',0):
    s.hp<g.stats().hp*.60&&!g.canCast('light1')?spell('light1'):
    s.sp>=4?(rivets(h)?attack:{type:'smash',target:0}):guard;
   assert.ok(g.resolveTurn(a),preset);
  }
  assert.equal(b.status,'won',preset+': '+b.log.join(' / '));assert.equal(s.defeatedBosses[80],name);
 }
});

test('a direct water hit prevents a telegraphed reforge without changing armor or normal timing',()=>{
 const scroll=scene(),weapon=scene(),normal=scene(),miss=scene();
 for(const h of [scroll,weapon,normal,miss]){
   for(let i=0;i<3;i++)apply(h,i===2?guard:spell('fire1',0));
   assert.equal(intent(h).code,'rhinoReforge');assert.match(intent(h).tip,/水属性/);
   assert.equal(rivets(h),0);
 }
 const oldMP=scroll.s.mp,oldSP=weapon.s.sp;
 apply(scroll,spell('water5'));
 assert(scroll.s.mp<oldMP);assert.equal(rivets(scroll),0);assert.match(log(scroll),/水が鋲を冷やした/);
 weapon.s.gear.weapon.element='water';weapon.math.random=()=>0;
 apply(weapon,attack);assert(weapon.s.sp<oldSP);assert.equal(rivets(weapon),0,log(weapon));
 apply(normal,spell('fire1',0));assert.equal(rivets(normal),1);
 miss.s.gear.weapon.element='water';miss.s.gear.weapon.accuracy=65;miss.math.random=()=>.9999;
 apply(miss,attack);assert.equal(rivets(miss),1);
 const early=scene();apply(early,spell('water5'));assert.equal(rivets(early),1);assert.doesNotMatch(log(early),/水が鋲を冷やした/);
});
