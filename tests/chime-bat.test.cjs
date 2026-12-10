const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const id='crystalChimeBat',name='晶洞伯クローヴ',normal='hundred-floor-dungeon-v03',practice='hundred-floor-dungeon-practice-v03';
const attack={type:'attack',target:0},fire={type:'spell',id:'fire1',target:0},guard={type:'guard'};
const logs=b=>b.log.join('\n');
function scene(){
 const h=game(),{g}=h;g.startNew(true,20,'blade',5);g.step(6);
 const s=g.state,b=s.battle,e=b.enemies[0];s.allies=[];s.activeAlly=null;
 assert.equal(e.species,id);assert.equal(e.male,true);assert.equal(b.turn,1);
 g.resolveTurn(guard);
 assert.equal(g.expandedIntent(e,b).code,'chimeLead');
 return {...h,b,e,s};
}
test('two separate beats count a real weapon plus spell, across a saved and resumed T3',()=>{
 const {g,s,b,e,data}=scene(),hp=s.hp;
 assert.equal(g.resolveTurn(attack),true);
 assert.equal(e.chimeBeat,2);assert.equal(b.turn,3);assert.equal(s.hp,hp);
 const re=game(Object.fromEntries(data)),f=re.g;
 re.elements.get('practice').listeners.click();
 const s2=f.state,b2=s2.battle,e2=b2.enemies[0];
 assert.equal(e2.chimeBeat,2);assert.equal(b2.turn,3);assert.match(f.expandedIntent(e2,b2).tip,/一拍目は命中/);
 const savedHp=s2.hp;
 assert.equal(f.resolveTurn(fire),true);
 assert.equal(b2.turn,4);assert.equal(e2.chimeBeat,3);assert.equal(s2.hp,savedHp);
 assert.match(logs(b2),/晶鐘の響きを止めた/);
 assert.doesNotMatch(logs(b2),/二拍の晶鐘！/);
 const persisted=JSON.parse(re.data.get(practice));assert.equal(f.validSaved(persisted),true);
 const changed=structuredClone(persisted);changed.battle.enemies[0].chimeBeat=5;assert.equal(f.validSaved(changed),false);
 changed.battle.enemies[0].chimeBeat=1;assert.equal(f.validSaved(changed),false);
 for(let i=0;i<3;i++)f.resolveTurn(guard);
 assert.equal(b2.turn,7);assert.equal(f.expandedIntent(e2,b2).code,'chimeLead');
 f.resolveTurn(guard);assert.match(f.expandedIntent(e2,b2).tip,/一拍目は未命中/);
});
test('guard, miss, ally damage or two packets on the same beat cannot fake the missing beat',()=>{
 for(const mode of ['guard','miss','ally','same turn']){
  const {g,s,b,e,math}=scene();
  if(mode==='ally'){
    s.allies=[{id:0,name:'剣士ロルフ',hp:20,maxHp:20,cooldown:0}];s.activeAlly=0;
    b.golem={hp:200,maxHp:200,attack:25,mode:'attack'};
    const hp=e.hp;g.resolveTurn(guard);assert.ok(e.hp<hp);b.golem=null;s.allies=[];s.activeAlly=null;
  }else if(mode==='miss'){
    s.gear.weapon.accuracy=1;math.random=()=>.95;g.resolveTurn(attack);assert.match(logs(b),/外れた/);math.random=()=>.2;
  }else g.resolveTurn(guard);
  const before=s.hp;
  assert.equal(e.chimeBeat,undefined,mode);
  assert.match(g.expandedIntent(e,b).tip,/未命中/);
  // On turn 3 even multiple hero hits cannot substitute for the previous turn.
  if(mode==='same turn'){
    g.effect(s.buffs,'barrier',1);assert.equal(g.resolveTurn(fire),true);assert.match(logs(b),/火炎の障壁で反射/);
  }else g.resolveTurn(fire);
  assert.equal(e.chimeBeat,undefined,mode);assert.ok(s.hp<before,mode);
  assert.match(logs(b),/二拍の晶鐘！/);assert.doesNotMatch(logs(b),/響きを止めた/);
 }
});
test('defensive fallback, incapacitation and a decisive blow behave consistently',()=>{
 let h=scene();h.g.resolveTurn(guard);let before=h.s.hp;h.g.resolveTurn(guard);
 const guarded=before-h.s.hp;assert.ok(guarded>0);
 h=scene();h.g.resolveTurn(guard);before=h.s.hp;h.g.resolveTurn(fire);assert.ok(before-h.s.hp>guarded);
 for(const mode of ['freeze','stun','slow','stop','defeat']){
   h=scene();h.g.resolveTurn(guard);before=h.s.hp;
   if(mode==='stop')h.b.stop=1;
   else if(mode==='defeat')h.e.hp=1;
   else h.g.effect(h.e.effects,mode,1);
   h.g.resolveTurn(fire);
   assert.equal(h.s.hp,before,mode);assert.doesNotMatch(logs(h.b),/二拍の晶鐘！/,mode);
   if(mode==='defeat')assert.equal(h.b.status,'won');
 }
});
test('third boss is selected by trial, stays in loss replay, and has its own ledger label and reward',()=>{
 const h=game(),{g,data,elements,math}=h;g.startNew();math.random=()=>.99;g.state=g.makeFloor(20,g.state);
 g.step(27);
 const words=n=>[n.textContent,...n.children.flatMap(words)].join(' ');
 assert.match(words(elements.get('actions')),/晶洞伯クローヴ：戦いのヒント/);
 const normalSnapshot=data.get(normal);
 elements.get('debugFloorOpen').listeners.click();const input=elements.get('debugFloor');
 input.value='20';input.listeners.input();
 elements.get('debugBoss').value='5';
 elements.get('debugFloorForm').listeners.submit({preventDefault(){}});
 assert.equal(g.state.cells[6].encounter,5);assert.equal(data.get(normal),normalSnapshot);
 g.step(6);const s=g.state,b=s.battle,e=b.enemies[0],xp=s.xp;
 e.hp=1;g.resolveTurn(fire);
 assert.equal(b.status,'won');assert.equal(s.defeatedBosses[20],name);assert.equal(s.xp,xp+e.reward);
 g.finishBattle();assert.equal(s.xp,xp+e.reward);assert.equal(g.validSaved(s),true);assert.equal(s.cells[6].used,true);
 g.leaveBattle();g.step(2);elements.get('stairsConfirm').listeners.click();assert.equal(g.state.floor,21);
 assert.equal(data.get(normal),normalSnapshot);
 elements.get('depart').listeners.click();g.state.hp=1;g.step(6);g.resolveTurn(guard);
 assert.equal(g.state.battle.status,'lost');const lost=data.get(normal);
 elements.get('battleActions').children.find(n=>n.textContent==='このボスを試験で再現').listeners.click();
 assert.equal(g.state.battle.enemies[0].species,id);assert.equal(g.state.cells[6].encounter,5);
 assert.equal(data.get(normal),lost);assert.equal(g.validSaved(g.state),true);
});
