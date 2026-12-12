const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const id='hammerheadTide',name='奔潮鮫ガルド',main='hundred-floor-dungeon-v03';
const guard={type:'guard'},fire={type:'spell',id:'fire1',target:0},shieldSpell={type:'spell',id:'water1'},smash={type:'smash',target:0};
function scene(preset='balanced'){
 const h=game(),{g}=h;g.startNew(true,60,preset,4);g.step(6);
 const s=g.state,b=s.battle,e=b.enemies[0];s.allies=[];s.activeAlly=null;
 assert.equal(e.species,id);assert.equal(e.male,true);g.resolveTurn(guard);
 assert.equal(b.turn,2);assert.equal(g.expandedIntent(e,b).code,'hammerGather');
 return {...h,s,b,e};
}
function ready(action=fire,preset){
 const h=scene(preset);assert.ok(h.g.resolveTurn(action));assert.equal(h.b.turn,3);
 assert.equal(h.g.expandedIntent(h.e,h.b).code,'hammerReverse');return h;
}
const logs=h=>h.b.log.join('\n');
test('on the warned turn only actual unguarded shield absorb heals, capped at sixteen',()=>{
 for(const amount of [0,6,90]){
  const h=ready(),control=ready();h.s.shield=amount;
  const hp=h.s.hp;h.g.resolveTurn(fire);control.g.resolveTurn(fire);
  const absorbed=amount-h.s.shield,expected=Math.min(16,absorbed);
  assert.equal(h.e.hp-control.e.hp,expected);assert.equal(hp-h.s.hp,Math.max(0,hp-control.s.hp-absorbed));assert.ok(absorbed<=amount);
  assert.equal(logs(h).includes('水を巻き取り'),amount>0);
  assert.equal(h.g.expandedIntent(h.e,h.b),null);
 }
});
test('same-turn Water Shield can feed the wave; guarding prevents the heal but not the usual absorption',()=>{
 const a=ready(),b=ready();const hp=a.e.hp;
 assert.match(a.g.expandedIntent(a.e,a.b).tip,/このターンに盾を張ると/);
 assert.ok(a.g.resolveTurn(shieldSpell));assert.equal(a.e.hp,hp+Math.min(16,a.e.maxHp-hp));
 const shield=90;b.s.shield=shield;assert.match(b.g.expandedIntent(b.e,b.b).tip,/ガードで回復を防げる/);
 assert.ok(b.g.resolveTurn(guard));assert.equal(b.e.hp,hp);assert.ok(b.s.shield<shield);assert.match(logs(b),/ガードで逆潮を散らし/);
});
test('an inactive shark, guardian golem, and Devil do not incorrectly consume a shield or heal',()=>{
 for(const mode of ['freeze','stun','slow','stop','golem','devil']){
  const h=ready();h.s.shield=80;
  if(mode==='stop')h.b.stop=1;
  else if(mode==='golem')h.b.golem={mode:'guard',hp:150,maxHp:150,attack:1};
  else if(mode==='devil')h.g.effect(h.s.buffs,'devil',1);
  else h.g.effect(h.e.effects,mode,1);
  assert.ok(h.g.resolveTurn(fire));assert.equal(h.s.shield,80,mode);assert.doesNotMatch(logs(h),/水を巻き取り/,mode);
 }
 const prep=scene();prep.g.effect(prep.e.effects,'freeze',1);
 prep.g.resolveTurn(fire);assert.equal(prep.e.hammerGather,undefined);assert.equal(prep.g.expandedIntent(prep.e,prep.b),null);
});
test('blade and scroll trial builds beat the shark without changing stats or inventory',()=>{
 for(const preset of ['blade','scroll']){
 const {g,s,b,e}=scene(preset);
 for(let i=0;i<26&&b.status==='active';i++){
   const code=g.expandedIntent(e,b)?.code;
   const action=s.hp<g.stats().hp*.40&&s.potions>0?{type:'potion'}:
     code==='hammerReverse'?guard:preset==='scroll'&&!g.canCast('fire1',0)?fire:s.sp>=4?smash:guard;
   assert.ok(g.resolveTurn(action));
 }
 assert.equal(b.status,'won',preset);assert.equal(s.defeatedBosses[60],name);assert.ok(s.hp>0);
 }
});
test('60F retains Naga and chooses the authored shark slot in new saves, trial, and loss replay',()=>{
 const h=game(),{g,data,math,elements}=h;g.startNew();
 for(const [roll,slot,species] of [[.02,3,'mirrorNaga'],[.58,4,id]]){
  math.random=()=>roll;g.state=g.makeFloor(60,g.state);assert.equal(g.state.cells[6].encounter,slot);g.save();
  const r=game(Object.fromEntries(data));r.math.random=()=>1-roll;r.g.step(6);
  assert.equal(r.g.state.battle.enemies[0].species,species);assert.ok(r.g.validSaved(r.g.state));
 }
 const t=ready(),r=game(Object.fromEntries(t.data));r.elements.get('practice').listeners.click();
 const rb=r.g.state.battle,re=rb.enemies[0];assert.equal(re.hammerGather,2);
 assert.equal(r.g.expandedIntent(re,rb).code,'hammerReverse');assert.ok(r.g.validSaved(r.g.state));
 re.hammerGather=3;assert.equal(r.g.validSaved(r.g.state),false);
 g.state.hp=1;g.step(6);g.resolveTurn(guard);assert.equal(g.state.battle.status,'lost');
 const raw=data.get(main);elements.get('battleActions').children.find(n=>n.textContent==='このボスを試験で再現').listeners.click();
 assert.equal(g.state.battle.enemies[0].species,id);assert.equal(data.get(main),raw);
});
test('earth Smash trades health and SP for offense while preventing the reverse-tide heal',()=>{
 const actionCases=[['earth','smash',100,true],['earth','attack',100,false],['fire','smash',100,false],['earth','spell',100,false],['earth','smash',0,false]];
 for(const [element,type,accuracy,blocks] of actionCases){
  const shielded=ready(fire,'blade'),bare=ready(fire,'blade');
  for(const h of [shielded,bare]){
   h.s.gear.weapon={...h.s.gear.weapon,element,accuracy:Math.max(1,accuracy)};
   h.math.random=()=>accuracy?.2:.999;
  }
  shielded.s.shield=12;
  const a=type==='spell'?{type:'spell',id:'earth3',target:0}:{type,target:0};
  if(type==='spell')assert.match(shielded.g.expandedIntent(shielded.e,shielded.b).tip,/土のスマッシュ/);
  else if(element==='fire')assert.doesNotMatch(shielded.g.expandedIntent(shielded.e,shielded.b).tip,/土のスマッシュ/);
  assert.ok(shielded.g.resolveTurn(a));assert.ok(bare.g.resolveTurn(a));
  assert.equal(shielded.e.hp-bare.e.hp,blocks?0:12,element+' '+type+' '+accuracy);
  assert.equal(shielded.s.shield,0);
  assert.equal(logs(shielded).includes('水の巻き戻りを断ち'),blocks);
  assert.doesNotMatch(logs(bare),/水の巻き戻りを断ち/);
 }
 const offensive=ready(fire,'blade'),safe=ready(fire,'blade');
 for(const h of [offensive,safe]){
  h.s.gear.weapon={...h.s.gear.weapon,element:'earth',accuracy:100};
  h.s.shield=12;h.s.sp=8;
 }
 const before=offensive.s.hp;
 assert.match(offensive.g.expandedIntent(offensive.e,offensive.b).tip,/逆潮の威力はそのまま/);
 offensive.s.sp=3;assert.doesNotMatch(offensive.g.expandedIntent(offensive.e,offensive.b).tip,/土のスマッシュ/);offensive.s.sp=8;
 assert.ok(offensive.g.resolveTurn(smash));assert.ok(safe.g.resolveTurn(guard));
 assert.ok(before>offensive.s.hp&&offensive.s.hp<safe.s.hp);
 assert.ok(offensive.e.hp<safe.e.hp);
 assert.equal(offensive.s.sp,4);
 assert.ok(safe.s.sp>8);
});
test('Gald uses the actual infused element, not the weapon label',()=>{
 const h=ready();h.s.shield=12;
 h.s.gear.weapon={...h.s.gear.weapon,element:'earth',accuracy:100};
 assert.doesNotMatch(h.g.expandedIntent(h.e,h.b).tip,/土のスマッシュ/);
 assert.ok(h.g.resolveTurn(smash));
 assert.match(logs(h),/帯魔：炎属性の追撃/);
 assert.match(logs(h),/水を巻き取り/);
 assert.doesNotMatch(logs(h),/水の巻き戻りを断ち/);
});
