const assert=require('node:assert/strict'), test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const keys={normal:'hundred-floor-dungeon-v03',practice:'hundred-floor-dungeon-practice-v03',replay:'hundred-floor-dungeon-arena-replay-v1'};
function open(h,id){
 const node=s=>h.elements.get(s);
 node('monsterTrialOpen').listeners.click();
 const options=node('monsterTrialSelect');
 if(id!==undefined)options.value=id;
 node('monsterTrialForm').listeners.submit({preventDefault(){}});
 return h.g.state;
}
test('base picker starts each new monster on its native floor, including the beetle duo',()=>{
 for(const [id,floor,enemies] of [['quartzPangolin',11,1],['echoMole',21,1],['damBeaver',31,1],['lanternMoth',41,1],['reefMantis',51,1],['tombHyena',61,2],['gearStag',71,2],['windGlider',81,1],['starGlassSlug',91,2]]){
  const h=game(),s=open(h,id);
  assert.equal(s.practice,true);
  assert.equal(s.floor,floor);assert.equal(s.battle.turn,1);
  assert.equal(s.battle.enemies[0].species,id);assert.equal(s.battle.enemies.length,enemies);
  assert.match(h.elements.get('monsterTrialSelect').children.find(o=>o.value===id).textContent,new RegExp(floor+'F'));
  assert.match(h.elements.get('floorBadge').textContent,/試し戦闘/);
  assert.match(h.elements.get('saveStatus').textContent,/保存されません/);
  assert.equal(h.data.size,0);
  if(id==='gearStag'){
   assert.equal(s.battle.enemies[1].species,'brassGolem');
   h.g.resolveTurn({type:'guard'});assert.equal(h.g.expandedIntent(s.battle.enemies[0]).code,'gearDrive');
  }
  h.elements.get('pause').listeners.click();
  assert.equal(h.g.state,null);assert.equal(h.data.size,0);
 }
});
test('winning, losing or stopping the trial leaves all saved slots and guide records byte-identical',()=>{
 for(const outcome of ['won','lost','abandoned']){
  const h=game(),{g,data}=h;
  g.startNew(true,31,'scroll');g.startNew(false);
  g.startBattle('battle');g.resolveTurn({type:'guard'});
  h.elements.get('pause').listeners.click();
  data.set(keys.replay,'other rehearsal data');
  const before=Object.fromEntries(data), prior=g.state;
  open(h,'windGlider');
  assert.equal(g.state.quickSpells[0],'earth1');
  g.resolveTurn({type:'spell',id:'earth1'});g.resolveTurn({type:'guard'});
  assert.match(g.state.battle.log.join(' '),/鉄壁」を守った/);
  if(outcome==='won'){
    g.state.battle.enemies.forEach(e=>e.hp=0);g.finishBattle();g.save();g.drawBattle();
  }else if(outcome==='lost'){
    g.state.hp=1;g.state.battle.enemies[0].attack=500;g.resolveTurn({type:'guard'});
    assert.equal(g.state.dead,true);
  }
  assert.deepEqual(Object.fromEntries(data),before);
  if(outcome==='abandoned')h.elements.get('pause').listeners.click();
  else {
   const back=h.elements.get('battleActions').children.find(n=>n.textContent==='基地へ戻る');
   assert.ok(back);back.listeners.click();
  }
  assert.equal(g.state,prior);assert.deepEqual(Object.fromEntries(data),before);
  h.elements.get('depart').listeners.click();
  assert.equal(g.state,prior);
 }
});
test('invalid selections and closing the dialog never replace an existing save',()=>{
 const h=game(),{g,data,elements}=h;g.startNew(false);
 elements.get('pause').listeners.click();const s=g.state, before=data.get(keys.normal);
 open(h,'originDragon');
 assert.equal(g.state,s);assert.equal(elements.get('monsterTrialDialog').open,true);
 elements.get('monsterTrialCancel').listeners.click();assert.equal(elements.get('monsterTrialDialog').open,false);
 assert.equal(data.get(keys.normal),before);
});
