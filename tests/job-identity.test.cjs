const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const path=(...ids)=>ids.map(id=>({id,rank:1}));
const cmd=(g,type,target=0)=>g.resolveTurn({type,target});
const cast=(g,id,target=null)=>g.resolveTurn({type:'spell',id,target});
const find=(node,word)=>[...node.children].flatMap(c=>c&&typeof c==='object'?[c,...find(c,word)]:[]).filter(n=>n.textContent?.includes(word));
function ready(tree,...ids){const h=game();const {g}=h;g.startNew(true,1);g.state.activeAlly=null;g.state.jobs[tree]=path(...ids);g.startBattle('strong');const e=g.state.battle.enemies[0];Object.assign(e,{hp:10000,maxHp:10000,attack:1,magic:1,defense:1,resist:1,speed:1000});return {...h,e};}
test('Samurai uses guard then a 25% stronger counter; old combat saves and posture survive reload',()=>{
 const {g,e,elements,data}=ready('sword','swordsman','samurai');
 g.state.practice=false;g.state.mp=g.stats().mp;g.save();assert.equal(g.validSaved(game(Object.fromEntries(data)).g.state),true);
 cmd(g,'attack');const bare=10000-e.hp,hp=e.hp;cmd(g,'guard');
 assert.match(elements.get('jobBattleHint').textContent,/返し刃/);assert.equal(g.validSaved(g.state),true);
 const resumed=game(Object.fromEntries(data)).g;assert.equal(resumed.state.battle.jobTactics.guardTurn,2);cmd(resumed,'attack');assert.equal(hp-resumed.state.battle.enemies[0].hp,Math.round(bare*1.25));
 assert.match(resumed.state.battle.log.join(' '),/返し刃！/);
});
test('Spellblade applies and consumes the previous offensive scroll affinity',()=>{
 const {g,elements}=ready('sword','swordsman','spellblade');cast(g,'fire1',0);
 assert.equal(g.jobAffinity(),'fire');assert.match(elements.get('jobBattleHint').textContent,/帯魔/);cmd(g,'attack');
 assert.match(g.state.battle.log.join(' '),/帯魔：炎属性/);assert.equal(g.jobAffinity(),null);
});
test('Magician discounts a sequence of distinct offensive elements but not repeats or interruptions',()=>{
 const {g}=ready('mage','apprentice','magician');const base=g.spellCost('water5');assert.equal(g.jobWeave('water5'),0);cast(g,'fire1',0);
 assert.ok(g.spellCost('water5')<base);assert.equal(g.jobWeave('fire1'),0);cast(g,'water5');
 assert.match(g.state.battle.log.join(' '),/元素連鎖！/);assert.ok(g.jobWeave('wind3')>0);cmd(g,'guard');assert.equal(g.jobWeave('wind3'),0);
});
test('prayer and guardian create shields via different triggers',()=>{
 const a=ready('mage','apprentice','prayer').g;cast(a,'light1');assert.equal(a.state.shield,8);assert.match(a.state.battle.log.join(' '),/癒やしの護り/);
 const b=ready('sword','swordsman','spellblade','holyBlade','guardian').g;cmd(b,'guard');assert.equal(b.state.shield,8);assert.match(b.state.battle.log.join(' '),/守護の構え/);
});
test('both legal Spirit King paths allow one utility turn between offensive casts',()=>{
 const a=ready('mage','apprentice','magician','elementalist','spiritGuide','spiritKing').g;cast(a,'fire1',0);cmd(a,'guard');assert.equal(a.jobWeave('water5'),.25);
 const b=ready('mage','apprentice','prayer','priest','spiritGuide','spiritKing').g;cast(b,'fire1',0);cmd(b,'guard');assert.equal(b.jobWeave('water5'),.20);
});
test('tree previews show route skills; scouting and selling execute from the game UI',()=>{
 const {g,elements}=game();g.startNew(true,1);assert.equal(find(elements.get('treeNodes'),'目利き').length,0);g.state.xp=100;g.buyJob('adventurer');assert.ok(find(elements.get('treeNodes'),'目利き').length);
 g.state.jobs.adventure=path('adventurer','seeker');g.state.cells=Array.from({length:30},(_,i)=>({type:'empty',open:i===0,used:i===0}));g.state.pos=0;
 g.step(1);assert.equal(g.state.cells[2].known,true);assert.equal(g.state.cells[2].open,false);assert.match(g.state.msg,/先読み/);g.step(2);assert.equal(g.state.cells[3].known,true);g.step(3);assert.notEqual(g.state.cells[4].known,true);
 g.state.jobs.adventure=path('adventurer','peddler','merchant','magnate','tradeKing');g.chooseGear({index:0});
 const controls=[...elements.values()].flatMap(node=>find(node,'売却 5G'));assert.ok(controls.length);const gold=g.state.gold;controls[0].listeners.click();assert.equal(g.state.gold,gold+5);assert.equal(g.jobSalePrice(),5);
});
test('Learning Magician grants a pair of shields once, on the normal 1F route',()=>{
 const {g}=game();g.startNew(false);g.state.mainTree='mage';g.state.xp=60;
 g.buyJob('apprentice');const stock=g.state.scrolls.water1;
 g.buyJob('magician');
 assert.equal(g.state.scrolls.water1,stock+2);
 assert.match(g.state.msg,/ウォーターシールドの巻物を2枚/);
 g.buyJob('magician');assert.equal(g.state.scrolls.water1,stock+2);
});
test('Water Shield makes an affordable Fire I chain, with exact savings on the shortcut',()=>{
 const {g,e,elements}=ready('mage','apprentice','magician');
 g.state.jobs.sword=path('swordsman','spellblade');
 const normal=g.spellCost('fire1');
 g.state.mp=4+normal-1;
 g.state.scrolls.wind3=0;
 assert.equal(g.canCast('water1'),'');cast(g,'water1');
 assert.equal(g.jobAffinity(),null);
 assert.equal(g.spellCost('fire1'),normal-1);
 assert.equal(g.canCast('fire1',0),'');
 const hint=elements.get('jobBattleHint').textContent;
 assert.match(hint,/ファイア（MP−1）/);assert.doesNotMatch(hint,/ライトニング/);
 const quick=elements.get('quickCasts').children[0];assert.equal(quick.disabled,false);
 assert.ok(find(quick,'連鎖−1').length);
 const hp=e.hp;quick.listeners.click();
 assert.equal(g.state.mp,0);assert.ok(e.hp<hp);assert.equal(g.jobAffinity(),'fire');
 assert.match(g.state.battle.log.join(' '),/元素連鎖！ MP消費を1軽減/);
 assert.equal(g.jobWeave('fire1'),0);
});
test('New and legacy mid-battle saves separate shielding from Spellblade affinity',()=>{
 const {g,data}=ready('mage','apprentice','magician');
 g.state.practice=false;g.state.hp=g.stats().hp;g.state.mp=g.stats().mp;g.state.sp=g.stats().sp;
 g.state.jobs.sword=path('swordsman','spellblade');
 g.state.jobs.sword[1].rank=3;
 cast(g,'fire1',0);
 const b=g.state.battle;
 delete b.jobTactics.weaveTurn;delete b.jobTactics.weaveElement; // pre-update save
 assert.equal(g.validSaved(g.state),true);g.save();
 let reload=game(Object.fromEntries(data));let resumed=reload.g;
 assert.equal(resumed.jobAffinity(),'fire');assert.ok(resumed.jobWeave('water1')>0);
 cast(resumed,'water1');
 assert.equal(resumed.jobAffinity(),'fire','shield must not replace offensive affinity, even if the older one is still valid');
 assert.equal(resumed.state.battle.jobTactics.weaveElement,'water');assert.equal(resumed.validSaved(resumed.state),true);
 resumed=game(Object.fromEntries(reload.data)).g;
 assert.ok(resumed.jobWeave('fire1')>0);cmd(resumed,'attack');
 assert.match(resumed.state.battle.log.join(' '),/帯魔：炎属性/);assert.doesNotMatch(resumed.state.battle.log.join(' '),/帯魔：水属性/);
});
test('Scroll rehearsal pairs guard and flame shortcuts without changing the normal adventure',()=>{
 const {g,data}=game();g.startNew(false);const key='hundred-floor-dungeon-v03',normal=data.get(key);assert.ok(normal);
 g.startNew(true,1,'scroll');assert.equal(g.state.practice,true);assert.deepEqual(Array.from(g.state.quickSpells),['water1','fire1']);
 assert.equal(data.get(key),normal);
});

test('Rune Knight from either legal route refunds only after an infused weapon hit and survives reloading',()=>{
 for(const route of [['swordsman','samurai','swordSaint','runeKnight'],['swordsman','spellblade','holyBlade','runeKnight']]){
  const h=ready('sword',...route),{g,elements,data}=h;
  g.state.mp=Math.min(g.stats().mp,40);g.state.gear.weapon={...g.makeGear("sword"),accuracy:100};const initial=g.state.mp;
  assert.ok(cast(g,'fire1',0));const paid=initial-g.state.mp;
  assert.equal(g.jobAffinity(),'fire');assert.ok(paid>=3);
  assert.match(elements.get('jobBattleHint').textContent,/ダメージを与えるとMP＋2/);
  assert.ok(g.validSaved(g.state));g.save();
  const reload=game(Object.fromEntries(data));reload.elements.get("practice").listeners.click();const a=reload.g;
  assert.equal(a.state.battle.jobTactics.castPaid,paid);
  const mp=a.state.mp,hp=a.state.battle.enemies[0].hp;
  assert.ok(cmd(a,'attack'));assert.ok(a.state.battle.enemies[0].hp<hp);
  assert.equal(a.state.mp,mp+2);assert.equal(a.jobAffinity(),null);
  assert.ok(cmd(a,'attack'));assert.equal(a.state.mp,mp+2);
  assert.match(a.state.battle.log.join(' '),/魔力還流：MP2回復/);
 }
});
test('Rune Knight cannot profit from MP discounts, misses, plain attacks, or old saves without an observed payment',()=>{
 const make=()=>ready('sword','swordsman','samurai','swordSaint','runeKnight');
 let h=make(),{g}=h;g.state.jobs.sword[3].rank=3;
 g.state.jobs.mage=path('apprentice','magician','elementalist','spiritGuide','spiritKing');
 g.state.jobs.mage[0].rank=3;g.state.jobs.mage[4].rank=3;
 g.state.gear.weapon={...g.makeGear("sword"),accuracy:100};g.state.mp=40;assert.ok(cast(g,'water1'));
 const before=g.state.mp;assert.ok(cast(g,'fire1',0));
 const paid=before-g.state.mp,after=g.state.mp;assert.ok(paid<4);
 assert.ok(cmd(g,'attack'));assert.equal(g.state.mp,after+Math.max(0,paid-1));
 for(const missed of [true,false]){
  h=make();g=h.g;g.state.mp=40;g.state.gear.weapon={...g.makeGear("sword"),accuracy:missed?60:100};h.math.random=()=>.999;
  assert.ok(cast(g,'fire1',0));
  if(!missed)delete g.state.battle.jobTactics.castPaid;
  const after=g.state.mp;assert.ok(g.validSaved(g.state));assert.ok(cmd(g,'attack'));assert.equal(g.state.mp,after);
  assert.equal(g.jobAffinity(),null);assert.doesNotMatch(g.state.battle.log.join(' '),/魔力還流/);
 }
});
test('Priest removes poison with the first poisoned Cure only, preserves other status and saves spent use',()=>{
 const h=ready('mage','apprentice','prayer','priest'),{g,data,elements}=h;
 cast(g,'light1');assert.equal(g.state.battle.priestCureUsed,undefined);
 g.state.debuffs.poison={remaining:3,max:3};g.state.debuffs.weak={remaining:3,max:3};g.drawBattle();
 assert.match(elements.get('jobBattleHint').textContent,/キュアで毒も治す/);
 cast(g,'light1');assert.equal(g.state.debuffs.poison,undefined);assert.ok(g.state.debuffs.weak);
 assert.equal(g.state.shield,8);assert.equal(g.state.battle.priestCureUsed,true);
 assert.ok(g.validSaved(g.state));g.save();const re=game(Object.fromEntries(data));re.elements.get("practice").listeners.click();const a=re.g;
 assert.equal(a.state.battle.priestCureUsed,true);
 a.state.debuffs.poison={remaining:3,max:3};cast(a,'light1');assert.ok(a.state.debuffs.poison);
 assert.match(re.elements.get('jobBattleHint').textContent,/浄めのキュア：使用済み/);
 cast(a,'water4');assert.equal(a.state.debuffs.poison,undefined);
 const other=ready('mage','apprentice','prayer').g;other.state.debuffs.poison={remaining:3,max:3};cast(other,'light1');assert.ok(other.state.debuffs.poison);assert.equal(other.state.battle.priestCureUsed,undefined);
});

test('Thief smoke trades SP and rewards for one initiative-free opening escape per floor',()=>{
 const {g,data}=game();g.startNew(false);
 const stats=()=>[g.state.hp,g.state.sp,g.state.mp,g.state.xp,g.state.gold,g.state.ore];
 g.startBattle('battle');assert.equal(cmd(g,'smoke'),false);
 g.state.jobs.adventure=path('adventurer','seeker','thief');g.state.sp=6;assert.equal(cmd(g,'smoke'),false);
 g.state.sp=7;for(const e of g.state.battle.enemies)Object.assign(e,{speed:1000,attack:10000});
 const before=stats(),snapshot=g.state.battle.enemies.map(e=>e.hp);
 assert.equal(cmd(g,'smoke'),true);
 assert.deepEqual(stats(),before.map((x,i)=>i===1?0:x));assert.deepEqual(g.state.battle.enemies.map(e=>e.hp),snapshot);
 assert.equal(g.state.battle.status,'escaped');assert.equal(g.state.battle.turn,1);assert.equal(g.state.loot,null);assert.match(g.state.battle.log.join(' '),/敵が動く前/);
 g.save();const resumed=game(Object.fromEntries(data)).g;assert.equal(resumed.state.smokedFloors[0],1);
 assert.equal(resumed.validSaved(resumed.state),true);assert.equal(resumed.validSaved({...resumed.state,smokedFloors:[1,1]}),false);
 assert.equal(resumed.validSaved({...resumed.state,smokedFloors:[10]}),false);
 resumed.leaveBattle();resumed.state.sp=20;resumed.startBattle('battle');assert.equal(cmd(resumed,'smoke'),false);assert.equal(resumed.state.sp,20);
 for(const kind of ['strong','rare']){
  resumed.state.floor=2;resumed.state.battle=null;resumed.startBattle(kind);assert.equal(cmd(resumed,'smoke'),false);
 }
 resumed.state.battle=null;resumed.state.floor=2;resumed.startBattle('battle');resumed.state.battle.turn=2;assert.equal(cmd(resumed,'smoke'),false);
 resumed.state.battle.turn=1;resumed.state.jobs.adventure.at(-1).rank=3;
 assert.equal(cmd(resumed,'smoke'),true);assert.equal(resumed.state.sp,15);
});

test('Archaeologist can survey a chosen reachable tile without opening it, spending once per floor',()=>{
 const {g,elements,data}=game();g.startNew(false);
 const control=()=>elements.get('mapWayfinding');
 const drawState=()=>{
  g.state.jobs.adventure=path('adventurer','seeker','explorer','archaeologist');
  g.state.cells=Array.from({length:30},(_,i)=>({type:i===1?'strong':i===5?'hp':'empty',open:i===0,used:i===0}));
  g.state.pos=0;g.state.sp=9;g.drawMap();
 };
 drawState();const before={hp:g.state.hp,pos:g.state.pos,items:g.state.ore};
 assert.equal(find(control(),'1行2列').length,1);
 assert.equal(find(control(),'2行1列').length,1);
 assert.equal(find(control(),'4行1列').length,0);
 const stale=find(control(),'2行1列')[0];find(control(),'1行2列')[0].listeners.click();
 assert.equal(g.state.sp,4);assert.equal(g.state.battle,null);assert.equal(g.state.pos,before.pos);
 assert.equal(g.state.hp,before.hp);assert.equal(g.state.ore,before.items);
 assert.deepEqual({...g.state.cells[1]},{type:'strong',open:false,used:false,known:true,surveyedByJob:true});
 stale.listeners.click();assert.equal(g.state.sp,4);assert.equal(g.state.cells[5].known,undefined);
 assert.equal(g.validSaved(g.state),true);
 const resumed=game(Object.fromEntries(data));
 assert.equal(resumed.g.state.cells[1].surveyedByJob,true);
 resumed.g.drawMap();assert.ok(find(resumed.elements.get('mapWayfinding'),'この階では測量済み').length);
 const malformed=JSON.parse(JSON.stringify(g.state));malformed.cells[5].surveyedByJob=true;malformed.cells[5].known=true;
 assert.equal(g.validSaved(malformed),false);
 drawState();const noSp=find(control(),'2行1列')[0];g.state.sp=4;noSp.listeners.click();
 assert.equal(g.state.sp,4);assert.equal(g.state.cells[5].known,undefined);
 g.state.jobs.adventure[3].rank=3;g.drawMap();find(control(),'2行1列')[0].listeners.click();
 assert.equal(g.state.sp,1);assert.equal(g.state.cells[5].known,true);assert.equal(g.state.cells[5].open,false);
 g.startNew(true,10);g.state.jobs.adventure=path('adventurer','seeker','explorer','archaeologist');g.drawMap();
 assert.equal(find(control(),'石版の測量').length,0);
});

const chronoJobs=['apprentice','magician','elementalist','chrono'];
function chronoFight(rank=1,offset=5){
 const h=ready('mage',...chronoJobs),{g,e}=h,s=g.state;
 s.jobs.mage=rank?path(...chronoJobs):path(...chronoJobs.slice(0,3));
 if(rank)s.jobs.mage.at(-1).rank=rank;
 s.levels.time=5;s.hp=g.stats().hp;s.mp=g.stats().mp;s.sp=g.stats().sp;
 Object.assign(e,{speed:g.stats().speed+offset,attack:34,magic:34});h.math.random=()=>.4;
 return {...h,s,b:s.battle};
}
test('Chrono can slow an eligible faster foe before its action once, at the same cost',()=>{
 const control=chronoFight(0),trial=chronoFight();
 const results=[];
 for(const {g,s,e,b} of [control,trial]){
  const hp=s.hp,mp=s.mp,scrolls=s.scrolls.time1,cost=g.spellCost('time1');
  assert(cast(g,'time1',0));
  assert.equal(scrolls-s.scrolls.time1,1);assert.equal(mp-s.mp,cost);
  results.push(hp-s.hp);
 }
 assert(results[0]>0);assert.equal(results[1],0);
 assert.equal(trial.b.jobTactics.chronoTurn,1);assert.match(trial.b.log.join(' '),/時差の先読み.*スロウで行動できない/);
 trial.s.practice=false;trial.s.mp=Math.min(trial.s.mp,trial.g.stats().mp);assert(trial.g.validSaved(trial.s));trial.g.save();
 const {g}=game(Object.fromEntries(trial.data)),st=g.state,eb=st.battle.enemies[0];
 assert.equal(st.battle.jobTactics.chronoTurn,1);
 eb.effects={};const hp=st.hp;
 assert(cast(g,'time1',0));assert(st.hp<hp);assert.equal(st.battle.log.filter(l=>l.includes('時差の先読み')).length,1);
});
test('Chrono preserves the charge for ordinary actions, faster or already stopped enemies, and insufficient reach',()=>{
 for(const [rank,offset,stun,shouldUse] of [[1,0,false,false],[1,9,false,false],[2,9,false,true],[1,5,true,false]]){
  const {g,b,e}=chronoFight(rank,offset);if(stun)g.effect(e.effects,'stun',1);
  assert(cast(g,'time1',0));assert.equal(Boolean(b.jobTactics?.chronoTurn),shouldUse);
 }
 const {g,b,s}=chronoFight();s.scrolls.time1=0;
 assert.equal(cast(g,'time1',0),false);assert(!b.jobTactics?.chronoTurn);
 assert(cmd(g,'guard'));assert(!b.jobTactics?.chronoTurn);
});
test('even Chrono rank three cannot jump ahead of the Ibex priority turn',()=>{
 const {g}=game();g.startNew(true,30,'scroll',5);g.state.jobs.mage=path(...chronoJobs);g.state.jobs.mage.at(-1).rank=3;
 g.step(6);const s=g.state,b=s.battle,e=b.enemies[0];s.allies=[];s.activeAlly=null;b.turn=3;
 e.speed=g.stats().speed+1;
 assert.equal(g.expandedIntent(e,b).code,'ibexFirst');
 assert(cast(g,'time1',0));
 const lines=b.log.join(' ');assert.match(lines,/先駆の角！.*スロウを発動/);assert(!b.jobTactics?.chronoTurn);
});
