const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const core='hundred-floor-dungeon-v03',trial='hundred-floor-dungeon-practice-v03';
const species='crystalBasilisk',name='碧晶牙バジリスク';
const pick=b=>b.enemies[0];
const logs=b=>b.log.join('\n');
function scene(){
 const h=game(),{g}=h;g.startNew(true,20,'balanced',4);g.step(6);
 const s=g.state,b=s.battle,e=pick(b);
 assert.equal(e.species,species);assert.equal(e.boss,true);assert.equal(e.male,true);
 s.allies=[];s.activeAlly=null;
 g.resolveTurn({type:'guard'});
 assert.equal(b.turn,2);return {...h,s,b,e};
}
test('20F rolls each authored slot once; saved slots survive reload without rerolling',()=>{
 const h=game(),{g,data,math}=h;g.startNew(false);
 for(const [roll,enc,id] of [[.01,3,'jadeWarden'],[.55,4,species],[.99,5,'crystalChimeBat']]){
   math.random=()=>roll;g.state=g.makeFloor(20,g.state);
   assert.equal(g.state.cells[6].encounter,enc);
   g.save();
   const reboot=game(Object.fromEntries(data));reboot.math.random=()=>1-roll;
   reboot.g.step(6);assert.equal(pick(reboot.g.state.battle).species,id);
   assert.equal(reboot.g.validSaved(reboot.g.state),true);
   assert.equal(pick(game(Object.fromEntries(reboot.data)).g.state.battle).species,id);
 }
 math.random=()=>.99;
 for(const floor of [10,30,40,90,100]){
   const s=g.state=g.makeFloor(floor,g.state);assert.equal(s.cells[6].encounter,floor===10?2:3);
   s.cells[6].encounter=4;assert.equal(g.validSaved(s),false);s.cells[6].encounter=5;assert.equal(g.validSaved(s),false);
 }
 const s=g.state=g.makeFloor(100,g.state);g.step(6);assert.equal(pick(s.battle).species,'originDragon');
});
test('floor chooser and copied trial select the same opponent without altering the ordinary save',()=>{
 const {g,data,elements}=game();g.startNew();const src=data.get(core);
 elements.get('debugFloorOpen').listeners.click();
 const input=elements.get('debugFloor'),choice=elements.get('debugBoss');
 input.value='20';input.listeners.input();
 assert.equal(elements.get('debugBossRow').hidden,false);
 assert.deepEqual(Array.from(choice.children,x=>[x.value,x.textContent]),[['3','碧晶番ヴェルド'],['4',name],['5','晶洞伯クローヴ']]);
 choice.value='4';elements.get('debugFloorForm').listeners.submit({preventDefault(){}});
 assert.equal(JSON.parse(data.get(trial)).cells[6].encounter,4);g.step(6);
 assert.equal(pick(g.state.battle).species,species);assert.equal(data.get(core),src);
 elements.get('debugFloorOpen').listeners.click();input.value='30';input.listeners.input();
 assert.equal(elements.get('debugBossRow').hidden,true);
 assert.equal(g.startCopiedTrial(20,JSON.parse(src),4),true);g.step(6);
 assert.equal(pick(g.state.battle).species,species);assert.equal(data.get(core),src);
});
test('gaze only retaliates against the chosen weapon attack; guard, potion and ranged scroll avoid it',()=>{
 for(const action of [{type:'attack',target:0},{type:'smash',target:0},{type:'guard'},{type:'potion'},{type:'spell',id:'fire1',target:0}]){
   const {g,s,b,e}=scene(),hp=s.hp;
   if(action.type==='potion')s.potions=1;
   assert.match(g.expandedIntent(e,b).tip,/巻物・回復・ガード/);
   const arm=b.log.length;
   assert.equal(g.resolveTurn(action),true,action.type);
   const events=b.log.slice(arm).join(' ');
   if(['attack','smash'].includes(action.type)){
      assert.ok(s.hp<hp,action.type);assert.match(events,/接近に反応/);
   }else{assert.ok(s.hp>=hp,action.type);assert.match(events,/邪視は来ない/);assert.doesNotMatch(events,/接近に反応/);}
   assert.equal(g.expandedIntent(e,b),null);
 }
});
test('gaze stops when incapacitated or defeated; on the third turn normal attacks resume',()=>{
 for(const mode of ['freeze','stun','stop','slow','killed']){
   const {g,s,b,e}=scene(),hp=s.hp;
   if(mode==='stop')b.stop=1;
   else if(mode==='killed'){e.hp=1;s.gear.weapon.accuracy=100;}
   else g.effect(e.effects,mode,1);
   assert.equal(g.resolveTurn({type:'attack',target:0}),true);
   assert.equal(s.hp,hp,mode);assert.doesNotMatch(logs(b),/接近に反応/,mode);
   if(mode==='killed')assert.equal(b.status,'won');
 }
 const {g,s,b}=scene();g.resolveTurn({type:'guard'});
 const hp=s.hp;g.resolveTurn({type:'guard'});assert.ok(s.hp<hp);assert.equal(b.turn,4);
});
test('alternate preview, victory ledger, rewards, stair and invalid victory names agree',()=>{
 const h=game(),{g,data,elements,math}=h;
 g.startNew();math.random=()=>.55;const s=g.state=g.makeFloor(20,g.state);
 g.step(27);
 const scan=n=>[n.textContent,...n.children.flatMap(scan)];
 const guide=scan(elements.get('actions')).join(' ');
 assert.match(guide,/碧晶牙バジリスク：戦いのヒント.+トサカが赤く光ったら/);
 assert.doesNotMatch(guide,/碧晶の甲殻/);
 g.step(6);const e=pick(s.battle),xp=s.xp,gold=s.gold;e.hp=0;
 g.finishBattle();g.finishBattle();g.save();
 assert.equal(s.defeatedBosses[20],name);assert.equal(s.xp,xp+e.reward);assert.equal(s.gold,gold+e.reward);
 assert.equal(s.cells[6].used,true);assert.equal(g.validSaved(s),true);
 const reboot=game(Object.fromEntries(data));assert.equal(reboot.g.state.defeatedBosses[20],name);
 reboot.g.leaveBattle();reboot.g.step(2);reboot.elements.get('stairsConfirm').listeners.click();
 assert.equal(reboot.g.state.floor,21);
 s.defeatedBosses[40]=name;assert.equal(g.validSaved(s),false);
});
test('loss replay snapshots and reloads the alternate exactly without changing the normal save',()=>{
 const h=game(),{g,data,elements,math}=h;
 g.startNew(false);math.random=()=>.55;const s=g.state=g.makeFloor(20,g.state);s.hp=1;
 g.step(6);g.resolveTurn({type:'guard'});assert.equal(s.battle.status,'lost');
 const before=data.get(core);
 elements.get('battleActions').children.find(n=>n.textContent==='このボスを試験で再現').listeners.click();
 assert.equal(g.state.practicePreset,'replay');assert.equal(g.state.cells[6].encounter,4);assert.equal(pick(g.state.battle).species,species);
 assert.equal(data.get(core),before);assert.equal(g.validSaved(g.state),true);
 const reboot=game(Object.fromEntries(data));reboot.elements.get('bossReplayResume').listeners.click();
 assert.equal(pick(reboot.g.state.battle).species,species);assert.equal(reboot.data.get(core),before);
});
test('weapon-only guards and balanced casting can both beat the new boss without editing combat state',()=>{
 for(const [preset,strategy] of [
   ['blade',(g,b)=>b.turn%4===2?{type:'guard'}:{type:'attack',target:0}],
   ['scroll',(g,b)=>!g.canCast('fire1',0)?{type:'spell',id:'fire1',target:0}:{type:'attack',target:0}]
 ]){
   const {g}=game();g.startNew(true,20,preset,4);g.step(6);const s=g.state,b=s.battle;
   for(let i=0;i<19&&b.status==='active';i++)assert.equal(g.resolveTurn(strategy(g,b)),true,preset);
   assert.equal(b.status,'won',preset);assert.ok(s.hp>0,preset);assert.doesNotMatch(logs(b),/接近に反応/,preset);
 }
});
