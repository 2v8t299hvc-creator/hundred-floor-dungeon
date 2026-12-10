const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const core='hundred-floor-dungeon-v03',id='bellHound',name='雨鈴の番犬バロウ';
const fire={type:'spell',id:'fire1',target:0},guard={type:'guard'},heal={type:'potion'};
const logs=b=>b.log.join('\n');
function fight(preset='balanced'){
 const h=game(),{g}=h;g.startNew(true,40,preset,4);g.step(6);
 const s=g.state,b=s.battle,e=b.enemies[0];s.allies=[];s.activeAlly=null;
 assert.equal(e.species,id);assert.equal(e.male,true);assert.equal(b.turn,1);
 g.resolveTurn(guard);assert.match(g.expandedIntent(e,b).tip,/半分以上/);g.resolveTurn(guard);
 assert.equal(b.turn,3);assert.equal(g.expandedIntent(e,b).code,'houndLate');
 return {...h,s,b,e};
}
test('exactly half HP is safe, one below makes the warning and damage stronger',()=>{
 const a=fight(),b=fight();const half=Math.ceil(a.g.stats().hp/2);
 a.s.hp=half;b.s.hp=half-1;
 assert.match(a.g.expandedIntent(a.e,a.b).tip,new RegExp('HP '+half+'以上なので'));
 assert.match(b.g.expandedIntent(b.e,b.b).tip,/今のHPでは強い一撃/);
 a.g.resolveTurn(fire);b.g.resolveTurn(fire);
 assert.ok(half-1-b.s.hp>2*(half-a.s.hp));
 assert.match(logs(a.b),/深追いしない/);assert.match(logs(b.b),/手負いを嗅ぎつけ/);
});
test('potion or Cure on warned turn is applied before hunting; insufficient healing does not fake the threshold',()=>{
 for(const [move,start,success] of [[heal,.44,true],[{type:'spell',id:'light1'},.44,true],[heal,.15,false]]){
   const h=fight(),{g,s,b,e}=h;s.hp=Math.ceil(g.stats().hp*start);
   assert.match(g.expandedIntent(e,b).tip,/今のHPでは強い一撃/);assert.ok(g.resolveTurn(move));
   const seq=logs(b);
   assert.equal(seq.includes('深追いしない'),success);
   assert.equal(seq.includes('手負いを嗅ぎつけ'),!success);
   assert.ok(seq.lastIndexOf(move===heal?'ポーションで':'キュアを発動')<seq.lastIndexOf('手負い狩り！'));
 }
});
test('guard mitigates the real hunt; stopped, frozen or decisive hero hit prevents it',()=>{
 const h=fight(),j=fight();h.s.hp=j.s.hp=100;
 h.g.resolveTurn(guard);j.g.resolveTurn(fire);
 assert.equal(100-h.s.hp,Math.floor((100-j.s.hp)/2));
 for(const mode of ['freeze','stun','slow','time stop','defeat']){
   const {g,s,b,e}=fight();s.hp=95;
   if(mode==='time stop')b.stop=1;else if(mode==='defeat')e.hp=1;else g.effect(e.effects,mode,1);
   g.resolveTurn(fire);assert.equal(s.hp,95,mode);assert.doesNotMatch(logs(b),/手負い狩り！/);
 }
});
test('40F new and old rolls survive reload; trial chooses either and resumes in isolation',()=>{
 const {g,math,elements,data}=game();g.startNew();
 for(const [roll,slot,species] of [[.01,3,'briarTreant'],[.55,4,id]]){
   math.random=()=>roll;g.state=g.makeFloor(40,g.state);g.save();assert.equal(g.state.cells[6].encounter,slot);
   const h=game(Object.fromEntries(data));h.math.random=()=>1-roll;h.g.step(6);
   assert.equal(h.g.state.battle.enemies[0].species,species);assert.ok(h.g.validSaved(h.g.state));
 }
 const saved=data.get(core);elements.get('debugFloorOpen').listeners.click();
 const f=elements.get('debugFloor');f.value='40';f.listeners.input();
 const select=elements.get('debugBoss');assert.deepEqual(Array.from(select.children,o=>[o.value,o.textContent]),[['3','茨冠の古樹王'],['4',name],['5','月茸導師オルム']]);
 select.value='4';elements.get('debugFloorForm').listeners.submit({preventDefault(){}});
 g.step(6);const s=g.state,b=s.battle;easilyWin(g,b);
 assert.equal(s.defeatedBosses[40],name);assert.ok(g.validSaved(s));g.leaveBattle();g.step(2);elements.get('stairsConfirm').listeners.click();
 assert.equal(g.state.floor,41);assert.equal(data.get(core),saved);
 function easilyWin(g,b){const e=b.enemies[0];assert.equal(e.species,id);e.hp=1;const xp=g.state.xp;g.resolveTurn(fire);g.finishBattle();assert.equal(g.state.xp,xp+e.reward);}
});
test('real loss replay retains the exact new 40F boss',()=>{
 const {g,math,elements,data}=game();g.startNew();math.random=()=>.55;const s=g.state=g.makeFloor(40,g.state);s.hp=1;
 g.step(6);g.resolveTurn(guard);assert.equal(s.battle.status,'lost');const saved=data.get(core);
 elements.get('battleActions').children.find(n=>n.textContent==='このボスを試験で再現').listeners.click();
 assert.equal(g.state.battle.enemies[0].species,id);assert.equal(g.state.cells[6].encounter,4);assert.ok(g.validSaved(g.state));assert.equal(data.get(core),saved);
});
