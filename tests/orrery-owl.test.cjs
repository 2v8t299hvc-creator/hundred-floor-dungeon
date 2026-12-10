const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const guard={type:'guard'},weapon={type:'attack',target:0},smash={type:'smash',target:0};
const fire={type:'spell',id:'fire1',target:0},cure={type:'spell',id:'light1'};
const name='星盤梟セレス',species='orreryOwl',main='hundred-floor-dungeon-v03';
function encounter(preset='balanced'){
 const h=game(),{g}=h;g.startNew(true,50,preset,4);g.step(6);
 const s=g.state,b=s.battle,e=b.enemies[0];s.allies=[];s.activeAlly=null;
 assert.equal(e.species,species);assert.equal(e.male,true);g.resolveTurn(guard);
 assert.equal(b.turn,2);assert.equal(g.expandedIntent(e,b).code,'orreryScan');
 return {...h,s,b,e};
}
function after(action,preset){
 const h=encounter(preset);assert.ok(h.g.resolveTurn(action));assert.equal(h.b.turn,3);return h;
}
function hit(h,action){
 const hp=h.e.hp;assert.ok(h.g.resolveTurn(action));return hp-h.e.hp;
}
test('the orrery guards just the direct damaging attack read last turn and boosts its opposite',()=>{
 for(const [read,same,opposite,kind,word] of [[smash,weapon,fire,'weapon','武器'],[fire,fire,weapon,'scroll','攻撃巻物']]){
  const shielded=after(read),open=after(read),control1=after(guard),control2=after(guard);
  assert.equal(shielded.e.owlSeal.turn,2);assert.equal(shielded.e.owlSeal.kind,kind);
  assert.match(shielded.g.expandedIntent(shielded.e,shielded.b).tip,new RegExp(word+'を軽減'));
  const blocked=hit(shielded,same),normal=hit(control1,same);
  assert.ok(blocked<normal*.55,blocked+' / '+normal);
  const pierced=hit(open,opposite),usual=hit(control2,opposite);
  assert.ok(pierced>usual*1.20,pierced+' / '+usual);
  assert.equal(open.g.expandedIntent(open.e,open.b),null);
  assert.match(open.b.log.join('\n'),/星盤のすき間を突いた/);
 }
});
test('missing, recovery, guarding, ally and trap damage are not read',()=>{
 for(const mode of ['miss','heal','guard','ally','trap']){
  const h=encounter(),{g,e,b,s,math}=h;
  let action=guard;
  if(mode==='miss'){action=weapon;s.gear.weapon.accuracy=50;math.random=()=>.999;}
  if(mode==='heal')action=cure;
  if(mode==='ally'){s.allies=[{id:0,name:'テスト仲間',hp:100,maxHp:100,cooldown:0}];s.activeAlly=0;s.jobs.adventure=['adventurer','peddler','performer'].map(id=>({id,rank:1}));action={type:'rally'};}
  if(mode==='trap'){b.traps=[{left:1,power:40}];}
  const hp=e.hp;assert.ok(g.resolveTurn(action),mode);
  if(mode==='ally'||mode==='trap')assert.ok(e.hp<hp);
  assert.equal(e.owlSeal,undefined,mode);
  assert.equal(g.expandedIntent(e,b),null,mode);
 }
});
test('saved classification resumes; interrupted reads and inactive barriers do not affect the hero',()=>{
 const a=after(weapon),r=game(Object.fromEntries(a.data));r.elements.get('practice').listeners.click();
 const s=r.g.state,b=s.battle,e=b.enemies[0];assert.equal(e.owlSeal.kind,'weapon');assert.ok(r.g.validSaved(s));
 e.owlSeal.turn=3;assert.equal(r.g.validSaved(s),false);
 for(const mode of ['freeze','stun','slow','stop']){
  const h=encounter();
  if(mode==='stop')h.b.stop=1;else h.g.effect(h.e.effects,mode,1);
  h.g.resolveTurn(weapon);assert.equal(h.e.owlSeal,undefined,mode);
  const marked=after(weapon),control=after(guard);
  for(const q of [marked,control])if(mode==='stop')q.b.stop=1;else q.g.effect(q.e.effects,mode,1);
  assert.equal(hit(marked,weapon),hit(control,weapon),mode);
 }
});
test('both single-style trials can win by using the reading turn to recover',()=>{
 for(const preset of ['blade','scroll']){
  const {g,s,b}=encounter(preset);
  for(let i=0;i<26&&b.status==='active';i++){
   const action=b.turn%5===2?(s.hp<g.stats().hp*.55&&s.potions>0?{type:'potion'}:guard):
      preset==='scroll'&&!g.canCast('fire1',0)?fire:s.sp>=4?smash:guard;
   assert.ok(g.resolveTurn(action));
  }
  assert.equal(b.status,'won',preset);assert.equal(s.defeatedBosses[50],name);assert.ok(s.hp>0);
 }
});
test('50F retains authored earlier slots; generation, old save, and selected boss loss replay are stable',()=>{
 const {g,math,elements,data}=game();g.startNew();
 for(const [roll,slot,id] of [[.02,3,'eclipseUnicorn'],[.57,4,species]]){
  math.random=()=>roll;const s=g.state=g.makeFloor(50,g.state);assert.equal(s.cells[6].encounter,slot);
  g.save();const saved=game(Object.fromEntries(data));saved.math.random=()=>1-roll;
  saved.g.step(6);assert.equal(saved.g.state.battle.enemies[0].species,id);
  assert.ok(saved.g.validSaved(saved.g.state));
 }
 g.state.hp=1;g.step(6);g.resolveTurn(guard);assert.equal(g.state.battle.status,'lost');
 const prior=data.get(main);
 elements.get('battleActions').children.find(n=>n.textContent==='このボスを試験で再現').listeners.click();
 assert.equal(g.state.battle.enemies[0].species,species);assert.equal(data.get(main),prior);assert.ok(g.validSaved(g.state));
});
