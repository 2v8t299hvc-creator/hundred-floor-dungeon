const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const normal='hundred-floor-dungeon-v03',practice='hundred-floor-dungeon-practice-v03';
const ten=[['0','ゴブリンファミリー','goblin'],['1','スライムキング','slimeKing'],['2','ラーミア','lamia']];
function controls(h){
 const $=id=>h.elements.get(id);
 $('debugFloorOpen').listeners.click();
 const floor=$('debugFloor'),row=$('debugBossRow'),boss=$('debugBoss'),preset=$('debugPreset');
 return {row,boss,preset,choose:n=>{floor.value=String(n);floor.listeners.input();},
    start:()=>$('debugFloorForm').listeners.submit({preventDefault(){}})};
}
test('10F’s three choices are shown, not stale when returning from another floor or an invalid value',()=>{
 const h=game(),ui=controls(h);
 const items=()=>Array.from(ui.boss.children,x=>[x.value,x.textContent]);
 for(const floor of [11,99,100,0,101]){ui.choose(floor);assert.equal(ui.row.hidden,true,floor);assert.deepEqual(items(),[]);}
 for(const floor of [20,30,40,50,60,70,80,90]){ui.choose(floor);assert.equal(ui.row.hidden,false,floor);assert.equal(items().length,3,floor);}
 ui.choose(10);assert.equal(ui.row.hidden,false);assert.deepEqual(items(),ten.map(x=>x.slice(0,2)));
});
test('stock and copied trials launch all three real opponents including slot zero, leaving normal save intact',()=>{
 for(const preset of ['balanced','copy'])for(const [slot,,bossId] of ten){
  const h=game(),{g,data,math}=h;g.startNew();const src=data.get(normal);
  g.startNew(true,40,'balanced',4);const prevTrial=data.get(practice);
  const ui=controls(h);ui.choose(10);ui.boss.value=slot;ui.preset.value=preset;
  math.random=()=>.999;ui.start();assert.equal(g.state.floor,10);
  const s=g.state;assert.equal(s.cells[6].encounter,+slot);assert.notEqual(data.get(practice),prevTrial);
  const re=game(Object.fromEntries(data));re.elements.get('practice').listeners.click();assert.equal(re.g.state.cells[6].encounter,+slot);
  g.step(6);assert.equal(s.battle.enemies[0].species,bossId);
  assert.equal(s.battle.enemies.length,slot==='0'?3:1);
  assert.ok(g.validSaved(s));assert.equal(data.get(normal),src);
 }
});
test('ordinary 10F still rolls all three and does not reroll after a saved arena is reopened',()=>{
 const h=game(),{g,math,data}=h;g.startNew();
 for(const [roll,slot,boss] of [[.02,0,'goblin'],[.52,1,'slimeKing'],[.99,2,'lamia']]){
  math.random=()=>roll;g.state=g.makeFloor(10,g.state);assert.equal(g.state.cells[6].encounter,slot);g.save();
  const re=game(Object.fromEntries(data));re.math.random=()=>1-roll;
  re.g.step(6);assert.equal(re.g.state.battle.enemies[0].species,boss);
 }
});
