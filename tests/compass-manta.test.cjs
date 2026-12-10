const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const name='風針提督マーレ',id='compassManta',normal='hundred-floor-dungeon-v03';
const guard={type:'guard'},attack={type:'attack',target:0},fire={type:'spell',id:'fire1',target:0};
const cue=h=>h.g.expandedIntent(h.e,h.b);
function scene(preset='balanced',solo=true){
 const h=game(),{g}=h;g.startNew(true,90,preset,5);g.step(6);
 const s=g.state,b=s.battle,e=b.enemies[0];
 if(solo){s.allies=[];s.activeAlly=null;}
 assert.equal(e.species,id);assert.equal(e.male,true);
 assert.ok(g.resolveTurn(guard));assert.equal(b.turn,2);assert.equal(cue({g,b,e}).code,'mantaDial');
 return {...h,s,b,e};
}
test('landed hero attacks steer real physical or magical damage; calm is not an attack',()=>{
 for(const [action,kind,code,field] of [[attack,'weapon','mantaGale','magic'],[fire,'scroll','mantaBolt','attack'],[guard,'calm','mantaCalm',null]]){
  const h=scene();const {g,s,b,e}=h;h.math.random=()=>.42;
  const hp=s.hp;e.hp=e.maxHp-90;
  assert.ok(g.resolveTurn(action));assert.equal(s.hp,hp);assert.equal(b.turn,3);
  assert.equal(e.mantaNeedle.kind,kind);assert.equal(cue(h).code,code);
  if(field)e[field]=9000; // The unused attack stat must not contribute.
  const enemy=e.hp;assert.ok(g.resolveTurn(guard));
  if(field){assert.ok(hp-s.hp>0&&hp-s.hp<60);assert.equal(e.hp,enemy);}
  else{assert.equal(s.hp,hp);assert.equal(e.hp-enemy,32);}
  assert.equal(cue(h),null);
 }
});
test('misses and support lead to calm; healing caps at missing HP and can be stopped',()=>{
 for(const move of [attack,{type:'spell',id:'light1',target:null}]){
  const h=scene();h.math.random=()=>.9999;h.s.gear.weapon=null;h.e.hp=h.e.maxHp-4;
  assert.ok(h.g.resolveTurn(move));assert.equal(cue(h).code,'mantaCalm');
  assert.ok(h.g.resolveTurn(guard));assert.equal(h.e.hp,h.e.maxHp);
 }
 const a=scene();a.b.stop=1;assert.ok(a.g.resolveTurn(guard));assert.equal(cue(a),null);assert.equal(a.e.mantaNeedle,undefined);
 const b=scene();b.e.hp-=80;assert.ok(b.g.resolveTurn(guard));assert.equal(cue(b).code,'mantaCalm');
 const hp=b.e.hp;b.b.stop=1;assert.ok(b.g.resolveTurn(guard));assert.equal(b.e.hp,hp);
});
test('compass survives reload; existing two bosses and the normal save are not rerolled',()=>{
 const h=scene();assert.ok(h.g.resolveTurn(fire));const again=game(Object.fromEntries(h.data));again.elements.get('practice').listeners.click();
 const s=again.g.state,e=s.battle.enemies[0];assert.equal(e.mantaNeedle.kind,'scroll');assert.ok(again.g.validSaved(s));
 e.mantaNeedle.kind='other';assert.equal(again.g.validSaved(s),false);
 const {g,math,data,elements}=game();g.startNew();math.random=()=>.5;g.state=g.makeFloor(90,g.state);g.save();const raw=data.get(normal);
 const old=game(Object.fromEntries(data));old.math.random=()=>.99;old.g.step(6);assert.equal(old.g.state.battle.enemies[0].species,'kiteLeopard');
 elements.get('debugFloorOpen').listeners.click();elements.get('debugFloor').value='90';elements.get('debugFloor').listeners.input();
 assert.deepEqual(Array.from(elements.get('debugBoss').children,x=>x.textContent),['天嵐竜ヴァーユ','風帆のジン',name]);
 assert.ok(g.startCopiedTrial(90,JSON.parse(raw),5));g.step(6);assert.equal(g.state.battle.enemies[0].species,id);assert.equal(data.get(normal),raw);
 elements.get("debugFloor").value="100";elements.get("debugFloor").listeners.input();assert.equal(elements.get("debugBossRow").hidden,true);
});
test('both blade and scroll trials can win, record the correct boss and open the stairs',()=>{
 for(const preset of ['blade','scroll']){
  const h=scene(preset,false),{g,s,b}=h;
  for(let i=0;i<42&&b.status==='active';i++){
   const a=s.hp<g.stats().hp*.60&&s.potions>0?{type:'potion'}:
    s.hp<g.stats().hp*.55&&!g.canCast('light1')?{type:'spell',id:'light1',target:null}:
    ['mantaGale','mantaBolt'].includes(cue(h)?.code)?guard:
    preset==='scroll'&&!g.canCast('fire4',0)?{type:'spell',id:'fire4',target:0}:
    s.sp>=4?{type:'smash',target:0}:guard;
   assert.ok(g.resolveTurn(a));
  }
  assert.equal(b.status,'won',preset);assert.equal(s.defeatedBosses[90],name);
 }
});
