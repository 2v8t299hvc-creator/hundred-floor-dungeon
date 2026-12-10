const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const core='hundred-floor-dungeon-v03',practice='hundred-floor-dungeon-practice-v03';
const name='碑風獅子ブラム',id='steleLion';
const fire={type:'spell',id:'fire1',target:0},guard={type:'guard'},water={type:'spell',id:'water1'};
const logs=b=>b.log.join('\n');
function scene(){
 const h=game(),{g}=h;g.startNew(true,30,'balanced',4);g.step(6);
 const s=g.state,b=s.battle,e=b.enemies[0];s.allies=[];s.activeAlly=null;
 assert.equal(e.species,id);assert.equal(e.male,true);assert.equal(b.turn,1);
 g.resolveTurn(guard);
 assert.equal(g.expandedIntent(e,b).code,'steleBrace');
 return {...h,s,b,e};
}
test('a harmless setup lets water shield catch the delayed gust and preserve SP',()=>{
 const h=scene(),{g,s,b,e,data}=h;
 const hp=s.hp,sp=s.sp;
 assert.equal(g.resolveTurn(water),true);const shield=s.shield;
 assert.ok(shield>0);assert.equal(s.hp,hp);assert.equal(s.sp,sp);
 assert.match(g.expandedIntent(e,b).tip,/盾が全て吸収/);assert.equal(b.turn,3);
 const re=game(Object.fromEntries(data));re.elements.get('practice').listeners.click();
 const f=re.g,ss=f.state,bb=ss.battle,before=bb.enemies[0].hp;
 assert.equal(ss.shield,shield);assert.equal(f.resolveTurn(fire),true);
 assert.ok(bb.enemies[0].hp<before);assert.equal(ss.hp,hp);assert.equal(ss.sp,sp);assert.ok(ss.shield<shield);
 assert.match(logs(bb),/盾が風を受け切った/);
 assert.ok(logs(bb).lastIndexOf('ファイアを発動')<logs(bb).lastIndexOf('碑風衝！'));
 assert.equal(bb.turn,4);assert.equal(f.expandedIntent(bb.enemies[0],bb),null);
 assert.equal(f.validSaved(JSON.parse(re.data.get(practice))),true);
});
test('an unguarded or partially shielded hit takes 6 SP, guard prevents it, SP never goes negative',()=>{
 for(const [mode,shield,sp] of [['plain',0,14],['partial',1,14],['guard',0,14],['low SP',0,2]]){
   const {g,s,b}=scene();g.resolveTurn(guard);s.shield=shield;s.sp=sp;const hp=s.hp;
   g.resolveTurn(mode==='guard'?guard:fire);
   assert.ok(s.hp<hp,mode);assert.equal(s.shield,0,mode);
   if(mode==='guard'){assert.ok(s.sp>=sp);assert.doesNotMatch(logs(b),/SPが.+減少/);}
   else {assert.equal(s.sp,Math.max(0,sp-6),mode);assert.match(logs(b),/SPが(6|2)減少/);}
 }
});
test('stopped, frozen, stunned, sleeping slow, defeated and protected do not lose SP to the gust',()=>{
 for(const mode of ['stop','freeze','stun','slow','defeat','golem','phoenix','dead','devil']){
   const {g,s,b,e,math}=scene();g.resolveTurn(guard);
   if(mode==='stop')b.stop=1;
   else if(mode==='defeat')e.hp=1;
   else if(mode==='golem'){b.golem={mode:'guard',hp:100,maxHp:100,attack:1};math.random=()=>.2;}
   else if(['dead','phoenix'].includes(mode)){s.hp=1;s.phoenix=mode==='phoenix';}
   else if(mode==='devil')g.effect(s.buffs,'devil',1);
   else g.effect(e.effects,mode,1);
   const sp=s.sp;g.resolveTurn(fire);
   assert.equal(s.sp,sp,mode);assert.doesNotMatch(logs(b),/SPが.+減少/);
   if(mode==='defeat')assert.equal(b.status,'won');
   else if(mode==='dead')assert.equal(b.status,'lost');
   else if(mode==='phoenix')assert.match(logs(b),/蘇生した/);
 }
});
test('30F retains the first two slots, 20F retains three and 100F is still Nova alone',()=>{
 const h=game(),{g,data,math,elements}=h;g.startNew(false);
 for(const [roll,slot,species] of [[.01,3,'stormHarpy'],[.55,4,id]]){
   math.random=()=>roll;g.state=g.makeFloor(30,g.state);g.save();
   assert.equal(g.state.cells[6].encounter,slot);
   const r=game(Object.fromEntries(data));r.math.random=()=>1-roll;
   r.g.step(6);assert.equal(r.g.state.battle.enemies[0].species,species);
   assert.ok(r.g.validSaved(r.g.state));
 }
 g.state.cells[6].encounter=6;assert.equal(g.validSaved(g.state),false);g.state.cells[6].encounter=4;
 const orig=data.get(core);
 elements.get('debugFloorOpen').listeners.click();const f=elements.get('debugFloor');f.value='30';f.listeners.input();const select=elements.get('debugBoss');
 assert.deepEqual(Array.from(select.children,o=>[o.value,o.textContent]),[['3','天風のハルピュイア'],['4',name],['5','風越角イーヴォ']]);
 select.value='4';elements.get('debugFloorForm').listeners.submit({preventDefault(){}});
 g.step(6);assert.equal(g.state.battle.enemies[0].species,id);assert.equal(data.get(core),orig);
 g.state.battle.enemies[0].hp=1;g.resolveTurn(fire);g.leaveBattle();g.step(2);elements.get('stairsConfirm').listeners.click();
 assert.equal(g.state.floor,31);assert.equal(data.get(core),orig);
 math.random=()=>.99;assert.equal(g.makeFloor(20,g.state).cells[6].encounter,5);
 const f100=game().g;f100.startNew(true,100);const nova=f100.state;f100.step(6);
 assert.equal(nova.cells[6].encounter,3);assert.deepEqual(Array.from(nova.battle.enemies,x=>x.species),['originDragon']);
});
test('real loss replay retains the Lion and a trial win records XP and ledger once',()=>{
 const {g,elements,math,data}=game();g.startNew();math.random=()=>.55;
 const s=g.state=g.makeFloor(30,g.state);s.hp=1;g.step(6);g.resolveTurn(guard);
 assert.equal(s.battle.status,'lost');const normal=data.get(core);
 elements.get('battleActions').children.find(n=>n.textContent==='このボスを試験で再現').listeners.click();
 const p=g.state,b=p.battle,e=b.enemies[0],xp=p.xp;
 assert.equal(e.species,id);assert.equal(p.cells[6].encounter,4);
 e.hp=0;g.finishBattle();g.finishBattle();g.save();
 assert.equal(b.status,'won');assert.equal(p.defeatedBosses[30],name);assert.equal(p.xp,xp+e.reward);assert.ok(g.validSaved(p));
 g.leaveBattle();assert.match(elements.get('resumeNote').textContent,/再現試験で勝利/);
 assert.equal(data.get(core),normal);
});
