const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
class Node{constructor(){this.children=[];this.listeners={};this.style={};this.dataset={};this.textContent='';this.classList={values:new Set(),add:x=>this.classList.values.add(x),remove:x=>this.classList.values.delete(x),contains:x=>this.classList.values.has(x),toggle:(x,force)=>{const on=force??!this.classList.values.has(x);on?this.classList.values.add(x):this.classList.values.delete(x);return on;}};}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;}setAttribute(){}addEventListener(k,fn){this.listeners[k]=fn;}showModal(){this.open=true;}close(){this.open=false;}remove(){}querySelector(){return null;}}
const html=fs.readFileSync('index.html','utf8');const source=html.split('<script>')[1].split('</script>')[0];const ids=new Set([...html.split('<script>')[0].matchAll(/id="([^"]+)"/g)].map(x=>x[1]));
function game(saved={},quota=false){const elements=new Map(),data=new Map(Object.entries(saved)),math=Object.create(Math);math.random=()=>.2;const ctx={document:{body:new Node(),addEventListener(){},getElementById:id=>{if(!ids.has(id))throw Error('Missing HTML id: '+id);if(!elements.has(id))elements.set(id,new Node());return elements.get(id);},createElementNS:()=>new Node(),createElement:()=>new Node()},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(quota)throw Error('quota');data.set(k,v);}},Math:math};vm.createContext(ctx);vm.runInContext(source.replace(/\}\)\(\);\s*$/,`globalThis.test={expandedEnemies,expandedRealms,expandedEnemyType,expandedIntent,bossLabel,gearComparison,shopPrice,buyShopOffer,openShop,closeShop,useTonic,rollTreasureGear,visibleGear,lootGearIndex,openLootEquipment,jobs,jobRows,jobTrees,jobBonus,jobCost,jobAvailable,buyJob,drawTree,spellPower,spellCost,spells,weaponInfo,descend,dismissFloorEvent,queueFloorEvent,drawBattle,chooseGear,drawEquipment,gearDefs,gearSlots,makeGear,equipGear,removeGear,upgradeGearSave,treasure,dismissLoot,drawLoot,fresh,makeFloor,stats,validSaved,migrate,startNew,step,cast,canCast,startBattle,resolveTurn,buyLevel,buyGrowth,buyBoost,specialize,craft,travelDepth,save,heal,effect,advanceEnemy,recruit,finishBattle,get state(){return state},set state(s){state=s},set selectedFacility(s){selectedFacility=s},get saveFailed(){return saveFailed}};})();`),ctx);return {g:ctx.test,data,elements,math};}
const {g,data,elements,math}=game();function setup(floor=31){g.state=g.makeFloor(floor,g.fresh(true));return g.state;}function battle(){const s=setup(1);g.startBattle('strong');const e=s.battle.enemies[0];e.hp=e.maxHp=10000;e.speed=1;e.attack=e.magic=2;return e;}let checks=0;function test(name,fn){try{fn();checks++;console.log('PASS '+name);}catch(e){console.error('FAIL '+name);throw e;}}
test('all three job graphs have five stages, two choices and reachable merged professions',()=>{for(const [tree,stages] of Object.entries(g.jobRows)){assert.equal(stages.length,5);let reachable=new Set([stages[0][0][0]]);for(let i=0;i<5;i++){assert.equal(JSON.stringify([...reachable].sort()),JSON.stringify(stages[i].map(r=>r[0]).sort()));const next=new Set();for(const id of reachable){const j=g.jobs[id];assert.equal(j.next.length,i===4?0:2);for(const n of j.next){assert.equal(g.jobs[n].stage,i+2);assert.equal(g.jobs[n].tree,tree);next.add(n);}}reachable=next;}}});
test('main-tree ranks cost half, branch choices lock siblings, other trees remain available',()=>{setup(1);g.state.xp=10000;assert.equal(g.jobCost('adventurer'),6);assert.equal(g.jobCost('swordsman'),12);let before=g.state.xp;g.buyJob('peddler');assert.equal(g.state.xp,before);for(let i=0;i<3;i++)g.buyJob('adventurer');assert.equal(before-g.state.xp,27);g.buyJob('peddler');assert.equal(g.jobAvailable('seeker'),false);before=g.state.xp;g.buyJob('seeker');assert.equal(g.state.xp,before);g.buyJob('swordsman');g.buyJob('apprentice');assert.equal(g.state.jobs.sword[0].rank,1);assert.equal(g.state.jobs.mage[0].rank,1);assert.equal(g.validSaved(g.state),true);});
test('every complete route can be purchased and all ranks persist with their inherited bonuses',()=>{function walk(ids){const j=g.jobs[ids.at(-1)];if(j.next.length){j.next.forEach(id=>walk([...ids,id]));return;}setup(1);g.state.xp=100000;for(const id of ids)for(let rank=1;rank<=3;rank++){g.buyJob(id);assert.equal(g.state.jobs[j.tree].at(-1).rank,rank);assert.equal(g.validSaved(g.state),true);}assert.equal(g.state.jobs[j.tree].length,5);const original=JSON.stringify(g.state.jobs),a=g.stats();const upgraded=g.upgradeGearSave(JSON.parse(JSON.stringify(g.state)));g.state=upgraded;assert.equal(JSON.stringify(g.state.jobs),original);assert.deepEqual(g.stats(),a);}for(const stages of Object.values(g.jobRows))walk([stages[0][0][0]]);});
test('old growth and magic survive migration; invalid or forged job routes are rejected',()=>{setup(1);g.state.growth.attack=4;g.state.levels.fire=3;const a=g.stats();delete g.state.jobs;delete g.state.mainTree;g.state=g.upgradeGearSave(g.state);assert.equal(g.stats().attack,a.attack);assert.equal(g.state.levels.fire,3);assert.equal(g.validSaved(g.state),true);g.state.jobs.adventure=[{id:'adventurer',rank:0},{id:'peddler',rank:1}];assert.equal(g.validSaved(g.state),false);g.state.jobs.adventure=[{id:'adventurer',rank:3},{id:'samurai',rank:1}];assert.equal(g.validSaved(g.state),false);});
test('job purchases are atomic with insufficient XP and during combat',()=>{setup(1);const before=JSON.stringify(g.state);g.state.xp=0;g.buyJob('adventurer');assert.equal(JSON.stringify(g.state),before.replace('"xp":2000','"xp":0'));g.state.xp=2000;g.startBattle('battle');const combat=JSON.stringify(g.state);g.buyJob('adventurer');assert.equal(JSON.stringify(g.state),combat);});
test('magic jobs unlock attributes, award scrolls once and lower MP costs',()=>{setup(1);g.state.xp=5000;const stock=g.state.scrolls.fire1,cost=g.spellCost('fire1');for(let i=0;i<3;i++)g.buyJob('apprentice');assert.equal(g.state.scrolls.fire1,stock+4);assert.ok(g.state.levels.time>=2);const xp=g.state.xp;g.buyJob('apprentice');assert.equal(g.state.xp,xp);assert.equal(g.state.scrolls.fire1,stock+4);assert.ok(g.spellCost('time4')<20);assert.ok(g.stats().magic>10);});
test('fighter jobs grant actual HP, critical hits and execution while bosses take a limited follow-up',()=>{const e=battle();g.state.jobs.sword=[{id:'swordsman',rank:3},{id:'samurai',rank:3},{id:'swordSaint',rank:3}];assert.equal(g.validSaved(g.state),true);e.maxHp=1000;e.hp=70;e.defense=999;e.speed=1;math.random=()=>0;g.resolveTurn({type:'attack',target:0});assert.equal(e.hp,0);assert.ok(g.state.battle.log.some(x=>x.includes('とどめ')));const boss=battle();g.state.jobs.sword=[{id:'swordsman',rank:3},{id:'samurai',rank:3},{id:'swordSaint',rank:3}];boss.boss=true;boss.maxHp=10000;boss.hp=800;boss.defense=999;g.resolveTurn({type:'attack',target:0});assert.ok(boss.hp>0);math.random=()=>.2;});
test('three goblins spawn in low-floor normal fights with distinct stats and art',()=>{for(const [roll,species,art,speed] of [[.4,'goblin','goblin-flat',7],[.6,'goblinScout','goblin-scout-flat',13],[.75,'goblinMage','goblin-mage-flat',8]]){setup(1);math.random=()=>roll;g.startBattle('battle');const e=g.state.battle.enemies[0];assert.equal(e.species,species);assert.equal(e.speed,speed);g.drawBattle();assert.ok(elements.get('combatants').children[0].children.some(n=>n.src==='assets/visual/'+art+'.webp'));assert.equal(g.validSaved(g.state),true);g.resolveTurn({type:'guard'});assert.ok(g.state.battle.log.some(x=>x.includes(species==='goblin'?'棍棒':species==='goblinScout'?'短剣':'小さな炎')));g.state.practice=false;g.state.mp=40;g.save();const resumed=game(Object.fromEntries(data)).g;assert.equal(resumed.state.battle.enemies[0].species,species);}math.random=()=>.2;});
test('goblin fighters remain physical, mages use magic, and the 11F pool changes',()=>{for(const [roll,expected] of [[.4,1],[.6,1],[.75,96]]){setup(1);math.random=()=>roll;g.startBattle('battle');const e=g.state.battle.enemies[0];e.attack=2;e.magic=100;g.state.battle.turn=3;g.state.hp=100;g.resolveTurn({type:'rest'});assert.equal(g.state.hp,100);g.state.sp=0;g.resolveTurn({type:'rest'});assert.equal(g.state.hp,100-expected);}setup(11);math.random=()=>.6;g.startBattle('battle');assert.ok(g.state.battle.enemies.every(e=>['quartzBadger','jadeKobold','crystalRat'].includes(e.species)));setup(10);g.startBattle('strong');assert.equal(g.state.battle.enemies[0].species,'guardian');math.random=()=>.2;});
test('scroll magic uses MP and a scroll even when stamina is zero',()=>{battle();g.state.sp=0;const mp=g.state.mp,stock=g.state.scrolls.fire1;assert.equal(g.cast('fire1',0),true);assert.equal(g.state.sp,0);assert.equal(g.state.mp,mp-4);assert.equal(g.state.scrolls.fire1,stock-1);});
test('weapon attack costs and misses consume SP once; unavailable actions are atomic',()=>{const e=battle();g.state.gear.weapon={...g.makeGear('sword'),spCost:3,accuracy:100,bonus:null,element:null,skill:null};g.state.sp=2;let before=JSON.stringify(g.state);assert.equal(g.resolveTurn({type:'attack',target:0}),false);assert.equal(JSON.stringify(g.state),before);g.state.sp=10;assert.equal(g.resolveTurn({type:'attack',target:9}),false);assert.equal(g.state.sp,10);g.resolveTurn({type:'attack',target:0});assert.equal(g.state.sp,7);g.state.gear.weapon.accuracy=1;math.random=()=>.99;const hp=e.hp;g.resolveTurn({type:'attack',target:0});assert.equal(e.hp,hp);assert.equal(g.state.sp,4);assert.ok(g.state.battle.log.some(x=>x.includes('外れた')));assert.equal(g.resolveTurn({type:'smash',target:0}),false);math.random=()=>.2;});
test('guard recovers ten percent with mitigation; rest recovers thirty percent without it',()=>{battle();g.state.sp=0;const e=g.state.battle.enemies[0];e.attack=e.magic=20;let hp=g.state.hp;g.resolveTurn({type:'guard'});const guardDamage=hp-g.state.hp;assert.equal(g.state.sp,3);hp=g.state.hp;g.resolveTurn({type:'rest'});assert.equal(g.state.sp,12);assert.ok(hp-g.state.hp>guardDamage);g.state.sp=29;g.resolveTurn({type:'rest'});assert.equal(g.state.sp,30);const before=JSON.stringify(g.state);assert.equal(g.resolveTurn({type:'rest'}),false);assert.equal(JSON.stringify(g.state),before);});
test('weapon rolls, optional effects and old saves preserve equipment identity',()=>{math.random=()=>.99;const plain=g.makeGear('sword');assert.equal(plain.bonus,null);assert.equal(plain.element,null);assert.equal(plain.skill,null);assert.equal(plain.spCost,3);assert.equal(plain.accuracy,100);math.random=()=>0;const rare=g.makeGear('sword');assert.ok(rare.bonus);assert.equal(rare.element,'fire');assert.equal(rare.skill,'smash');setup();g.state.gear.weapon=rare;assert.ok(g.stats().attack>12+rare.power);const s=JSON.parse(JSON.stringify(g.state));delete s.gear.weapon.spCost;delete s.gear.weapon.accuracy;delete s.gear.weapon.bonus;delete s.gear.weapon.element;delete s.gear.weapon.skill;const power=s.gear.weapon.power;g.upgradeGearSave(s);assert.equal(s.gear.weapon.power,power);assert.equal(s.gear.weapon.spCost,1);assert.equal(s.gear.weapon.accuracy,95);assert.equal(g.validSaved(s),true);s.gear.weapon.accuracy=101;assert.equal(g.validSaved(s),false);math.random=()=>.2;});
test('weapon bonuses affect maxima, unequipping clamps resources, and elemental hits add damage',()=>{setup();g.state.gear.weapon={...g.makeGear('sword'),bonus:{sp:10,mp:10},element:'fire',skill:'smash',accuracy:100};assert.equal(g.stats().sp,40);assert.equal(g.stats().mp,310);g.state.sp=40;g.state.mp=310;g.removeGear('weapon');assert.equal(g.state.sp,30);assert.equal(g.state.mp,300);const e=battle();g.state.gear.weapon={...g.makeGear('sword'),bonus:null,element:null,skill:null,accuracy:100};let before=e.hp;g.resolveTurn({type:'attack',target:0});const physical=before-e.hp;g.state.gear.weapon.element='fire';before=e.hp;g.resolveTurn({type:'attack',target:0});assert.ok(before-e.hp>physical);});
test('stairs ask before descending, heal once, and persist the landing event',()=>{
  g.startNew();
  g.state.hp=50;g.state.sp=2;g.state.mp=7;
  const start=g.state.pos;
  const i=start%5<4 ? start+1 : start-1;
  g.state.cells[i]={type:'stairs',open:false,used:false};
  g.step(i);
  const dialog=elements.get('stairsDialog');
  assert.ok(!dialog.open);
  assert.equal(g.state.cells[i].open,true);
  g.step(i);
  assert.equal(dialog.open,true);
  assert.equal(elements.get('stairsDepth').textContent,'地下1F → 地下2F');
  const beforeCancel=JSON.stringify(g.state);
  elements.get('stairsCancel').listeners.click();
  assert.equal(dialog.open,false);
  assert.equal(JSON.stringify(g.state),beforeCancel);
  g.step(i);
  elements.get('stairsConfirm').listeners.click();
  assert.equal(dialog.open,false);
  assert.equal(g.state.floor,2);
  assert.equal(g.state.hp,70);
  assert.equal(g.state.sp,8);
  assert.equal(g.state.mp,11);
  assert.equal(g.state.transition.id,'landingRest');
  assert.equal(g.state.transition.hp,20);
  const before=JSON.stringify(g.state);
  elements.get('stairsConfirm').listeners.click();
  assert.equal(JSON.stringify(g.state),before);
  const resumed=game(Object.fromEntries(data)).g;
  assert.ok(resumed.state);
  assert.equal(resumed.state.hp,70);
  assert.equal(resumed.state.transition.floor,2);
  g.dismissFloorEvent();
  assert.equal(g.state.transition,null);
  assert.equal(g.state.hp,70);
  assert.equal(g.state.floor,2);
});
test('attack impacts use actual target damage and never replay on menu redraw',()=>{g.startNew();g.startBattle('battle');const e=g.state.battle.enemies[0],before=e.hp;g.resolveTurn({type:'attack',target:0});function nodes(n){return [n,...n.children.flatMap(nodes)];}let all=nodes(elements.get('combatants'));assert.ok(all.some(n=>n.className==='attack-fx fx-attack'));assert.ok(all.some(n=>n.className==='damage-number'&&n.textContent===String(before-e.hp)));assert.equal(all.filter(n=>n.className==='attack-slash').length,1);g.drawBattle();assert.equal(nodes(elements.get('combatants')).filter(n=>n.className?.startsWith('attack-fx')).length,0);setup();g.startBattle('strong');g.state.gear.weapon??={...g.makeGear('sword'),bonus:null,element:null};g.state.gear.weapon.skill='smash';g.state.gear.weapon.accuracy=100;g.resolveTurn({type:'smash',target:0});all=nodes(elements.get('combatants'));assert.ok(all.some(n=>n.className==='attack-fx fx-smash'));assert.equal(all.filter(n=>n.className?.startsWith('attack-slash')).length,2);});
test('magic impacts follow the attribute while guard produces no enemy slash',()=>{battle();g.cast('fire1',0);function nodes(n){return [n,...n.children.flatMap(nodes)];}assert.ok(nodes(elements.get('combatants')).some(n=>n.className==='attack-fx fx-spell-fire'));g.resolveTurn({type:'guard'});assert.equal(nodes(elements.get('combatants')).filter(n=>n.className==='attack-fx fx-attack').length,0);assert.ok(elements.get('heroEffects').classList.values.has('hero-hit'));});
test('normal journeys start with one random sword and pot-lid shield equipped',()=>{math.random=()=>0;let s=g.fresh();assert.equal(s.gear.weapon.id,'sword');assert.equal(s.gear.other.id,'lid');assert.equal(Object.values(s.gear).filter(Boolean).length,2);assert.equal(s.equipmentBag.length,0);const atk=s.gear.weapon.power,def=s.gear.other.power;math.random=()=>.99;s=g.fresh();assert.equal(s.gear.weapon.power,atk+1);assert.equal(s.gear.other.power,def+1);assert.equal(g.fresh(true).equipmentBag.length,7);math.random=()=>.2;});
test('chests award scroll bundles, equipment or both and reopen safely after saving',()=>{for(const [roll,scroll,gear] of [[0,true,false],[.3,false,true],[.8,true,true]]){setup(1);math.random=()=>roll;g.treasure();const loot=g.state.loot;assert.equal(!!loot.scroll,scroll);assert.equal(!!loot.gear,gear);if(scroll){assert.ok(loot.scroll.count>=2);assert.ok(g.state.scrolls[loot.scroll.id]>=8+loot.scroll.count);}g.save();const before=JSON.stringify(g.state);g.treasure();assert.equal(JSON.stringify(g.state),before);g.drawLoot();assert.ok(elements.get('lootItems').children.length);g.state.practice=false;g.state.mp=40;g.save();const resumed=game(Object.fromEntries(data)).g;assert.equal(JSON.stringify(resumed.state.loot),JSON.stringify(loot));assert.equal(resumed.state.gold,loot.gold);assert.equal(g.validSaved(g.state),true);g.dismissLoot();assert.equal(g.state.loot,null);assert.equal(g.state.gold,loot.gold);}math.random=()=>.2;});
test('full equipment bags convert rewards once and used chests cannot pay again',()=>{setup(1);g.state.equipmentBag=Array.from({length:100},()=>g.makeGear('sword'));math.random=()=>.3;g.treasure();assert.equal(g.state.equipmentBag.length,100);assert.equal(g.state.loot.converted,true);assert.equal(g.state.gold,6);assert.equal(g.validSaved(g.state),true);g.state.loot.scroll={id:'oops',count:2};assert.equal(g.validSaved(g.state),false);math.random=()=>.2;g.startNew();const i=g.state.pos;g.state.cells[i]={type:'chest',open:true,used:false};g.step(i);const before=JSON.stringify(g.state.scrolls),gold=g.state.gold;assert.equal(g.state.cells[i].used,true);g.dismissLoot();g.step(i);assert.equal(JSON.stringify(g.state.scrolls),before);assert.equal(g.state.gold,gold);});
test('illustrated equipment board selects icons and equips from item detail',()=>{setup();g.drawEquipment();const root=elements.get('equipment');function nodes(n){return [n,...n.children.flatMap(nodes)];}assert.equal(nodes(root).filter(n=>n.className?.includes('gear-slot ')).length,7);assert.equal(nodes(root).filter(n=>n.className?.startsWith('gear-item')).length,7);assert.ok(nodes(root).some(n=>n.src==='assets/equipment/adventurer.webp'));g.chooseGear({index:6});let all=nodes(root);assert.ok(all.some(n=>n.textContent==='なべのふた'));const equip=all.find(n=>n.textContent==='装備する');assert.ok(equip&&!equip.disabled);equip.listeners.click();assert.equal(g.state.gear.other.id,'lid');assert.equal(g.state.equipmentBag.length,6);assert.ok(nodes(root).some(n=>n.textContent==='外す'));});
test('seven star-one pieces equip, swap, remove, persist and reject battle changes',()=>{setup();assert.equal(Object.keys(g.gearSlots).length,7);assert.equal(g.state.equipmentBag.length,7);const base=g.stats();for(let n=0;n<7;n++)g.equipGear(0);assert.equal(g.state.equipmentBag.length,0);assert.ok(Object.values(g.state.gear).every(x=>x&&x.stars===1));assert.ok(g.stats().attack>base.attack);assert.ok(g.stats().defense>base.defense);assert.ok(g.stats().magic>base.magic);assert.ok(g.stats().resist>base.resist);assert.ok(g.stats().speed>base.speed);assert.equal(g.validSaved(g.state),true);g.removeGear('other');assert.equal(g.state.gear.other,null);assert.equal(g.state.equipmentBag[0].name,'なべのふた');g.equipGear(0);math.random=()=>.8;g.treasure();g.dismissLoot();math.random=()=>.2;assert.equal(g.state.equipmentBag.length,1);g.equipGear(0);assert.equal(g.state.equipmentBag.length,1);g.startBattle('battle');const before=JSON.stringify(g.state.gear);g.removeGear('weapon');g.equipGear(0);assert.equal(JSON.stringify(g.state.gear),before);});
test('legacy equipment migrates without losing armor or progress; item ranges vary',()=>{setup();const old=JSON.parse(JSON.stringify(g.state));delete old.equipmentBag;old.gear={weapon:{name:'鉄の剣',power:8},armor:{name:'鉄の鎧',power:7}};const s=g.upgradeGearSave(old);assert.equal(s.gear.body.power,7);assert.equal(s.gear.weapon.power,8);assert.equal(s.equipmentBag.length,7);assert.equal(g.validSaved(s),true);math.random=()=>0;const low=g.makeGear('sword');math.random=()=>.99;const high=g.makeGear('sword');assert.equal(high.power,low.power+1);math.random=()=>.2;s.equipmentBag[0].slot='oops';assert.equal(g.validSaved(s),false);});
test('35 magic definitions, exact names and initial affinities',()=>{assert.equal(Object.keys(g.spells).length,35);g.startNew();assert.equal(g.state.levels.fire,1);assert.equal(g.state.levels.light,1);assert.equal(g.state.levels.time,0);assert.equal(g.state.mp,40);assert.equal(g.validSaved(g.state),true);});
test('all 35 spell illustrations remain in owned-scroll inventory without changing stock',()=>{g.startNew(true,1);function images(n){return [...(n.src?.startsWith('assets/scrolls/emblems/')?[n.src]:[]),...n.children.flatMap(images)];}const expected=Object.keys(g.spells).map(id=>'assets/scrolls/emblems/'+id+'.webp').sort();assert.deepEqual(images(elements.get('bagScrolls')).sort(),expected);assert.ok(Object.values(g.state.scrolls).every(n=>n===8));g.startNew();});
test('same-rank ornament geometry is identical across all seven elements',()=>{const layout=JSON.parse(fs.readFileSync('assets/scrolls/layout.json','utf8'));const normalized=[];for(let rank=1;rank<=5;rank++){const frames=Object.entries(layout.elementColors).map(([el,color])=>fs.readFileSync('assets/scrolls/frames/'+el+rank+'.svg','utf8').split(color).join('ELEMENT_COLOR'));assert.ok(frames.every(s=>s===frames[0]),'ornaments differ at rank '+rank);normalized.push(frames[0]);}assert.equal(new Set(normalized).size,5);assert.deepEqual(layout.sealCenter,[128,214]);});
test('reveal combat rolls forced fight once; declined encounters remain tappable',()=>{g.startNew();const pos=g.state.pos,i=pos%5<4?pos+1:pos-1;g.state.cells[i]={type:'battle',open:false,used:false};math.random=()=>.8;g.step(i);assert.equal(g.state.battle,null);assert.equal(g.state.pos,pos);assert.equal(g.state.cells[i].used,false);g.step(i);assert.equal(g.state.battle.status,'active');math.random=()=>.2;g.startNew();g.state.cells[i]={type:'strong',open:false,used:false};g.step(i);assert.equal(g.state.battle.status,'active');assert.equal(g.state.battle.enemies[0].species,'undine');});
test('blank frontiers expand freely; rewards wait for a second tap and never repeat',()=>{g.startNew();g.state.cells=Array.from({length:30},()=>({type:'empty',open:false,used:false}));g.state.pos=0;g.state.cells[0]={type:'empty',open:true,used:true};g.step(1);g.step(2);assert.equal(g.state.cells[2].open,true);assert.equal(g.state.pos,0);g.step(5);assert.equal(g.state.cells[5].open,true);g.state.cells[3]={type:'chest',open:false,used:false};g.step(3);assert.equal(g.state.gold,0);g.step(3);assert.equal(g.state.gold,5);g.dismissLoot();g.step(3);assert.equal(g.state.gold,5);g.step(4);assert.equal(g.state.cells[4].open,true);g.step(29);assert.equal(g.state.cells[29].open,false);assert.equal(g.validSaved(g.state),true);});
test('floating suppresses forced encounters on reveal but permits manual combat',()=>{g.startNew();const pos=g.state.pos,i=pos%5<4?pos+1:pos-1;g.state.cells[i]={type:'battle',open:false,used:false};g.state.float=2;g.step(i);assert.equal(g.state.float,1);assert.equal(g.state.battle,null);g.step(i);assert.equal(g.state.battle.status,'active');});
test('undine is a strong water caster with art; bosses retain their own identity',()=>{setup(1);g.startBattle('strong');assert.equal(g.state.battle.enemies[0].species,'undine');g.resolveTurn({type:'guard'});assert.ok(g.state.battle.log.some(x=>x.includes('水流の魔法')));assert.ok(elements.get('combatants').children[0].children.some(x=>x.src==='assets/visual/undine-flat.webp'));setup(10);g.startBattle('strong');assert.equal(g.state.battle.enemies[0].boss,true);assert.equal(g.state.battle.enemies[0].species,'guardian');});
test('strong pool includes fire caster and regenerating dryad; bosses stay guardians',()=>{for(const [roll,species] of [[.45,'salamander'],[.8,'dryad']]){setup(1);math.random=()=>roll;g.startBattle('strong');const e=g.state.battle.enemies[0];assert.equal(e.species,species);e.hp-=20;g.state.battle.turn=3;g.resolveTurn({type:'guard'});assert.ok(elements.get('combatants').children[0].children.some(x=>x.src==='assets/visual/'+species+'-flat.webp'));if(species==='salamander')assert.ok(g.state.battle.log.some(x=>x.includes('灼熱')));else{assert.equal(e.hp,e.maxHp-20+Math.ceil(e.maxHp*.08));assert.ok(g.state.battle.log.some(x=>x.includes('芽吹き')));}assert.equal(g.validSaved(g.state),true);setup(10);g.startBattle('strong');assert.equal(g.state.battle.enemies[0].species,'guardian');}math.random=()=>.2;});
test('male pixies spawn with distinct caster stats, render their sprite and survive saves',()=>{g.startNew();math.random=()=>.8;g.startBattle('battle');const e=g.state.battle.enemies[0];assert.equal(e.species,'pixie');assert.equal(e.maxHp,24);assert.equal(e.magic,15);assert.equal(e.speed,11);g.resolveTurn({type:'guard'});assert.ok(g.state.battle.log.some(x=>x.includes('妖精の光')));assert.equal(g.validSaved(g.state),true);assert.ok(elements.get('combatants').children[0].children.some(x=>x.src==='assets/visual/pixie-flat.webp'));math.random=()=>.2;});
test('attack, guard and smash resolve with single reward',()=>{g.startNew();g.startBattle('battle');g.resolveTurn({type:'guard'});assert.equal(g.state.hp,96);g.state.gear.weapon??={...g.makeGear('sword'),bonus:null,element:null};g.state.gear.weapon.skill='smash';g.state.gear.weapon.accuracy=100;g.resolveTurn({type:'smash',target:0});g.state.gear.weapon??={...g.makeGear('sword'),bonus:null,element:null};g.state.gear.weapon.skill='smash';g.state.gear.weapon.accuracy=100;g.resolveTurn({type:'smash',target:0});assert.equal(g.state.battle.status,'won');assert.equal(g.state.xp,5);assert.equal(g.state.sp,22);g.resolveTurn({type:'attack',target:0});assert.equal(g.state.xp,5);});
test('scene, level, MP, scroll count guard all invalid casts atomically',()=>{g.startNew();const prev=JSON.stringify(g.state.scrolls),mp=g.state.mp;assert.equal(g.cast('time5'),false);assert.equal(g.cast('fire1',0),false);assert.equal(JSON.stringify(g.state.scrolls),prev);assert.equal(g.state.mp,mp);g.state.mp=0;assert.equal(g.cast('light1'),false);assert.equal(g.state.scrolls.light1,3);});
test('all 35 spells execute through their public cast entry',()=>{for(const id of Object.keys(g.spells)){setup();const sp=g.spells[id];let target=null;if(sp.scene==='battle'){g.startBattle('strong');const en=g.state.battle.enemies[0];en.hp=en.maxHp=10000;en.speed=1;en.attack=en.magic=2;if(id==='light5')en.hp=100;if(sp.target==='enemy')target=0;if(id==='time3')g.effect(g.state.buffs,'iron',3);}else{if(sp.target==='tile')target=(g.state.pos+1)%30;if(id==='water2')g.state.cells[target].open=false;if(id==='light2'){target=g.state.pos;g.state.cells[target]={type:'empty',open:true,used:true};g.selectedFacility='arcane';}if(id==='dark4'){g.recruit();g.state.allies[0].hp=0;target=0;}}const before=g.state.scrolls[id];assert.equal(g.cast(id,target),true,id);assert.equal(g.state.scrolls[id],before-1,id);assert.equal(g.validSaved(g.state),true,id+' valid after cast');}});
test('torch reveals without opening or triggering; ice queues damage once',()=>{setup();const i=12;for(const n of [7,12,17])g.state.cells[n]={type:'battle',open:false,used:false};g.cast('fire2',i);for(const n of [7,12,17]){assert.equal(g.state.cells[n].known,true);assert.equal(g.state.cells[n].open,false);}g.cast('water2',i);assert.equal(g.state.cells[i].open,true);assert.ok(g.state.cells[i].preDamage>0);g.startBattle('battle',g.state.cells[i]);assert.ok(g.state.battle.enemies[0].hp<g.state.battle.enemies[0].maxHp);assert.equal(g.state.cells[i].preDamage,undefined);});
test('earth opens exactly one column; quake queues stun only on newly opened battles',()=>{setup();g.state.cells=Array.from({length:30},()=>({type:'battle',open:false,used:false}));g.state.pos=0;g.state.cells[0]={type:'empty',open:true,used:true};g.cast('earth2',2);assert.equal(g.state.cells.filter(c=>c.open).length,7);g.cast('earth5');assert.equal(g.state.cells.filter(c=>c.open).length,30);assert.equal(g.state.cells[2].preStun,undefined);assert.equal(g.state.cells[3].preStun,1);});
test('water shield is 25% and replenishes without stacking',()=>{setup();g.cast('water1');assert.equal(g.state.shield,25);g.state.shield=7;g.cast('water1');assert.equal(g.state.shield,25);});
test('freeze lasts three enemy opportunities, then five-turn immunity',()=>{battle();g.cast('water3',0);assert.equal(g.state.battle.enemies[0].effects.freeze.remaining,2);g.resolveTurn({type:'guard'});g.resolveTurn({type:'guard'});const en=g.state.battle.enemies[0];assert.equal(en.effects.freeze,undefined);assert.equal(en.effects.freezeResist.remaining,5);assert.ok(g.canCast('water3',0));for(let n=0;n<5;n++)g.resolveTurn({type:'guard'});assert.equal(en.effects.freezeResist,undefined);});
test('lightning stuns once then grants two-turn immunity',()=>{const en=battle();g.cast('wind3',0);assert.equal(en.effects.stun,undefined);assert.equal(en.effects.stunResist.remaining,2);assert.ok(g.canCast('wind3',0));g.resolveTurn({type:'guard'});g.resolveTurn({type:'guard'});assert.equal(en.effects.stunResist,undefined);});
test('slow allows only every second action, haste advances enemy effects by 3',()=>{const en=battle();const hp=g.state.hp;g.cast('time1',0);assert.equal(g.state.hp,hp);g.resolveTurn({type:'guard'});assert.equal(en.slowCount,2);g.effect(en.effects,'freeze',5);g.cast('time2',0);assert.equal(en.effects.freeze.remaining,1);});
test('stop freezes both effect timers for two turns but itself expires',()=>{const en=battle();g.effect(g.state.buffs,'power',5);g.effect(en.effects,'slow',3);g.cast('time4');assert.equal(g.state.battle.stop,1);assert.equal(g.state.buffs.power.remaining,5);assert.equal(en.effects.slow.remaining,3);g.resolveTurn({type:'guard'});assert.equal(g.state.battle.stop,0);assert.equal(g.state.buffs.power.remaining,5);g.resolveTurn({type:'guard'});assert.equal(g.state.buffs.power.remaining,4);});
test('recall refreshes all self buffs, not enemy debuffs',()=>{const en=battle();g.effect(g.state.buffs,'iron',3);g.state.buffs.iron.remaining=1;g.effect(g.state.buffs,'power',5);g.state.buffs.power.remaining=1;g.effect(en.effects,'slow',3);g.cast('time3');assert.equal(g.state.buffs.iron.remaining,2);assert.equal(g.state.buffs.power.remaining,4);assert.equal(en.effects.slow.remaining,2);});
test('trap fires on fourth turn AFTER placement',()=>{const en=battle();g.cast('earth3');assert.equal(g.state.battle.traps[0].left,4);for(let n=0;n<3;n++)g.resolveTurn({type:'guard'});assert.equal(en.hp,10000);g.resolveTurn({type:'guard'});assert.ok(en.hp<10000);assert.equal(g.state.battle.traps.length,0);});
test('golem attacks, intercepts damage, and specialization changes its stats',()=>{const en=battle();g.cast('earth4');assert.ok(g.state.battle.golem);assert.ok(en.hp<10000);const hp=g.state.hp;math.random=()=>0;g.resolveTurn({type:'guard'});assert.equal(g.state.hp,hp);setup();g.specialize('attack');assert.equal(g.state.variants.earth4,'attack');assert.equal(g.state.xp,1960);g.startBattle('strong');g.cast('earth4');assert.equal(g.state.battle.golem.mode,'attack');math.random=()=>.2;});
test('demon invincibility, barrier reflection and lifesteal',()=>{let en=battle();g.cast('dark5');const hp=g.state.hp;g.resolveTurn({type:'attack',target:0});assert.equal(g.state.hp,hp);en=battle();en.defense=1;g.state.hp=50;g.cast('dark2');g.state.hp=50;en.attack=2;g.resolveTurn({type:'attack',target:0});assert.ok(g.state.hp>50);en=battle();en.attack=20;const before=en.hp;g.cast('fire3');assert.ok(en.hp<before);assert.equal(g.state.buffs.barrier,undefined);});
test('phoenix revives once at half max HP; next lethal hit ends run',()=>{battle();g.cast('fire5');g.state.hp=1;const en=g.state.battle.enemies[0];en.attack=en.magic=1000;g.resolveTurn({type:'guard'});assert.equal(g.state.hp,50);assert.equal(g.state.phoenix,false);g.resolveTurn({type:'guard'});assert.equal(g.state.dead,true);assert.equal(g.validSaved(g.state),true);});
test('judgment threshold and boss percentage damage are enforced',()=>{let en=battle();en.hp=501;const count=g.state.scrolls.light5;assert.equal(g.cast('light5',0),false);assert.equal(g.state.scrolls.light5,count);en.hp=500;assert.equal(g.cast('light5',0),true);assert.equal(en.hp,0);en=battle();en.boss=true;g.cast('dark3',0);assert.equal(en.hp,9500);});
test('gust gives no XP; full wash clears own ailments; MP recovery is net positive',()=>{battle();g.cast('wind4',0);assert.equal(g.state.xp,2000);assert.equal(g.state.battle.status,'escaped');setup();g.effect(g.state.debuffs,'poison',3);g.state.hp=10;g.cast('water4');assert.equal(Object.keys(g.state.debuffs).length,0);assert.ok(g.state.hp>10);g.state.mp=20;g.cast('wind5');assert.equal(g.state.mp,77);});
test('support recruitment, death, resurrection and living-only selection',()=>{setup();g.recruit();g.recruit();g.state.allies[0].hp=0;g.cast('dark4',0);assert.equal(g.state.allies[0].hp,30);assert.equal(g.canCast('dark4'), '死亡した仲間がいません');});
test('chosen facilities support crafting, breakdown, potion and equipment upgrades',()=>{setup();const i=g.state.pos;g.selectedFacility='arcane';g.cast('light2',i);assert.equal(g.state.cells[i].facility,'arcane');const count=g.state.scrolls.time5,mp=g.state.dust;g.craft('scroll','time5');assert.equal(g.state.scrolls.time5,count+1);assert.equal(g.state.dust,mp-10);g.craft('break','time5');assert.equal(g.state.dust,mp-5);g.state.cells[i].facility='forge';g.craft('weapon');g.equipGear(g.state.equipmentBag.length-1);const power=g.state.gear.weapon.power;g.craft('weaponUp');assert.equal(g.state.gear.weapon.power,power+2);g.state.cells[i].facility='brew';g.craft('potion');assert.equal(g.state.potions,1);});
test('time travel regenerates maps and rewards while retaining all growth/resources/allies',()=>{setup(40);g.state.xp=321;g.recruit();g.state.gear.weapon={name:'鉄の剣',power:8};g.state.cells.forEach(c=>{c.open=true;c.used=true;});g.state.growth.magic=20;const before=JSON.parse(JSON.stringify(g.state)),oldCells=g.state.cells;assert.equal(g.travelDepth(),30);g.cast('time5');assert.equal(g.state.floor,10);assert.notEqual(g.state.cells,oldCells);assert.equal(g.state.cells.filter(c=>c.open&&c.type==='empty').length,1);assert.equal(g.state.xp,321);assert.equal(g.state.growth.magic,20);assert.equal(g.state.gear.weapon.power,8);assert.equal(g.state.allies.length,1);assert.equal(g.state.scrolls.time5,before.scrolls.time5-1);assert.equal(g.state.mp,before.mp-20);assert.equal(g.state.generation,before.generation+1);g.dismissFloorEvent();g.state.floor=2;g.cast('time5');assert.equal(g.state.floor,1);assert.equal(g.cast('time5'),false);});
test('all 100 floors generate valid maps, fresh stairs and return points',()=>{for(let floor=1;floor<=100;floor++){const s=g.makeFloor(floor,g.fresh());assert.equal(g.validSaved(s),true);assert.equal(s.cells.filter(c=>c.type==='stairs').length,1);assert.equal(s.cells.filter(c=>c.type==='return').length,floor%10===0?1:0);}});
test('save/load retains in-combat timers, charges and scroll counts',()=>{battle();g.cast('time4');g.cast('earth3');const expected=JSON.stringify(g.state);const restored=game(Object.fromEntries(data)).g;assert.equal(restored.state.practice,false); // practice does not auto-replace the normal adventure
const current=JSON.parse(data.get('hundred-floor-dungeon-practice-v03'));assert.equal(g.validSaved(current),true);assert.equal(JSON.stringify(current),expected);g.state.practice=false;g.state.mp=40;g.save();const resumed=game(Object.fromEntries(data)).g;assert.equal(JSON.stringify(resumed.state),JSON.stringify(g.state));});
test('practice and normal saves are isolated',()=>{g.startNew();g.state.xp=123;g.save();const normal=data.get('hundred-floor-dungeon-v03');g.startNew(true,1);assert.equal(data.get('hundred-floor-dungeon-v03'),normal);const restored=game(Object.fromEntries(data)).g;assert.equal(restored.state.xp,123);assert.equal(restored.state.practice,false);});
test('legacy migration preserves growth and refunds replaced nodes',()=>{const old={version:2,floor:1,pos:0,cells:Array.from({length:30},()=>({type:'empty',open:true,used:true})),tree:{valor:3,arcane:3,grace:3},hp:100,sp:30,xp:5,gold:7,dead:false,complete:false};const s=g.migrate(old);assert.ok(s);assert.equal(s.xp,105);assert.equal(s.growth.attack,1);assert.equal(s.growth.hp,1);assert.equal(s.growth.magic,1);assert.equal(s.growth.mp,1);});
test('corrupt storage rejected; quota failure reported',()=>{assert.equal(game({'hundred-floor-dungeon-v03':'bad json'}).g.state,null);const blocked=game({},true);blocked.g.startNew();assert.equal(blocked.g.saveFailed,true);});
test('slot selection filters and sorts equipment without changing original bag indexes',()=>{g.startNew(true,1);const strong=g.makeGear('cloak'),weak=g.makeGear('cloak');strong.power=40;weak.power=2;g.state.equipmentBag.push(strong,weak);g.chooseGear({slot:'body'});const rows=g.visibleGear();assert.equal(rows.length,3);assert.equal(rows[0].index,7);assert.ok(rows.every(x=>x.item.slot==='body'));assert.equal(rows.at(-1).index,8);g.chooseGear({index:7});function nodes(n){return [n,...n.children.flatMap(nodes)];}const equip=nodes(elements.get('equipment')).find(n=>n.textContent==='装備する');equip.listeners.click();assert.equal(g.state.gear.body.power,40);assert.equal(g.state.gear.body.id,'cloak');g.chooseGear({slot:'head'});assert.equal(g.visibleGear().length,1);assert.equal(g.visibleGear()[0].item.slot,'head');});
test('saved chest gear opens its exact bag entry, equips on request, and cannot repay loot',()=>{g.startNew(true,1);math.random=()=>.3;g.treasure();const index=g.state.equipmentBag.length-1,item=JSON.stringify(g.state.loot.gear),gold=g.state.gold;assert.equal(g.lootGearIndex(),index);g.state.practice=false;g.state.mp=40;g.save();const resumed=game(Object.fromEntries(data));resumed.g.drawLoot();assert.equal(resumed.g.lootGearIndex(),index);resumed.g.openLootEquipment();assert.equal(resumed.g.state.loot,null);assert.equal(resumed.g.state.gold,gold);assert.equal(resumed.elements.get('bagPanel').classList.contains('hide'),false);assert.equal(resumed.g.visibleGear()[0].item.slot,JSON.parse(item).slot);function nodes(n){return [n,...n.children.flatMap(nodes)];}const equip=nodes(resumed.elements.get('equipment')).find(n=>n.textContent==='装備する');assert.ok(equip);equip.listeners.click();assert.equal(JSON.stringify(resumed.g.state.gear[JSON.parse(item).slot]),item);const after=JSON.stringify(resumed.g.state);resumed.g.openLootEquipment();assert.equal(JSON.stringify(resumed.g.state),after);math.random=()=>.2;});
test('one-star jobs unlock successors, retain branch locks, and allow earlier ranks after advancing',()=>{g.startNew(true,1);g.state.xp=10000;for(const id of ['adventurer','peddler','merchant','magnate','tradeKing']){assert.equal(g.jobAvailable(id),true);g.buyJob(id);assert.equal(g.validSaved(g.state),true);}assert.equal(g.jobAvailable('seeker'),false);const before=g.state.xp;g.buyJob('seeker');assert.equal(g.state.xp,before);assert.equal(g.jobAvailable('adventurer'),true);g.buyJob('adventurer');g.buyJob('adventurer');assert.equal(g.state.jobs.adventure[0].rank,3);assert.equal(g.jobAvailable('adventurer'),false);g.state.practice=false;g.state.mp=Math.min(40,g.stats().mp);g.save();const resumed=game(Object.fromEntries(data)).g;assert.equal(resumed.state.jobs.adventure.length,5);assert.equal(resumed.state.jobs.adventure[1].rank,1);assert.equal(resumed.validSaved(resumed.state),true);assert.equal(resumed.jobAvailable('peddler'),true);});
test('two star-two sets cover seven slots, roll distinct stats, and reject corrupt stars and modifiers',()=>{g.startNew(true,1);const ids=Object.keys(g.gearDefs).filter(id=>g.gearDefs[id].stars===2&&!g.gearDefs[id].exclusive);assert.equal(ids.length,14);for(const set of ['traveler','mage'])assert.equal(new Set(ids.filter(id=>g.gearDefs[id].set===set).map(id=>g.gearDefs[id].slot)).size,7);for(const id of ids){math.random=()=>0;const low=g.makeGear(id);math.random=()=>.99;const high=g.makeGear(id);assert.equal(low.stars,2);assert.ok(high.power>low.power);g.state.equipmentBag=[low,high];assert.equal(g.validSaved(g.state),true);low.stars=1;assert.equal(g.validSaved(g.state),false);low.stars=2;low.extra={hp:-1};assert.equal(g.validSaved(g.state),false);}math.random=()=>.2;});
test('star-two modifiers affect actual maxima, aim and comparisons; mixed sets equip and persist',()=>{g.startNew(true,1);const before=g.stats();g.state.equipmentBag=['travelerHat','travelerGloves','mageRobe','mageGrimoire','travelerBoots','magePendant','mageStaff'].map(g.makeGear);while(g.state.equipmentBag.length)g.equipGear(0);const after=g.stats();assert.ok(after.hp>before.hp);assert.ok(after.sp>before.sp);assert.ok(after.mp>before.mp);assert.ok(after.magic>before.magic);assert.ok(after.resist>before.resist);assert.ok(g.weaponInfo().accuracy>=g.state.gear.weapon.accuracy);assert.equal(g.validSaved(g.state),true);g.state.practice=false;g.state.mp=Math.min(g.state.mp,g.stats().mp);g.save();const resumed=game(Object.fromEntries(data)).g;assert.equal(resumed.state.gear.weapon.id,'mageStaff');assert.equal(resumed.state.gear.body.stars,2);assert.equal(resumed.stats().magic,after.magic);assert.ok(g.gearComparison(g.makeGear('mageHat')).includes('最大MP'));});
test('chest equipment includes both star-two families from low floors with star-one fallback',()=>{g.startNew(true,1);g.state.floor=1;for(const [roll,stars] of [[.1,2],[.9,1]]){math.random=()=>roll;assert.equal(g.rollTreasureGear().stars,stars);}const seen=new Set();for(let n=0;n<14;n++){let first=true;math.random=()=>{if(first){first=false;return 0;}return (n+.1)/14;};seen.add(g.rollTreasureGear().id);}assert.equal(seen.size,14);math.random=()=>.2;});
test('merchant tiles open a six-item shop, with visible rolls and persistent sold stock',()=>{
  g.startNew();
  const oldGold=g.state.gold=130;
  const start=g.state.pos;
  const i=start%5<4 ? start+1 : start-1;
  g.state.cells[i]={type:'merchant',open:false,used:false};
  g.step(i);
  assert.equal(g.state.cells[i].open,true);
  assert.equal(elements.get('shopDialog').open,undefined);
  g.step(i);
  assert.equal(elements.get('shopDialog').open,true);
  const {stock}=g.state.cells[i];
  assert.deepEqual(Array.from(stock,offer=>offer.kind),['scroll','scroll','gear','gear','tool','tool']);
  assert.notEqual(stock[0].id,stock[1].id);
  assert.ok(g.state.levels[g.spells[stock[0].id].element]>=g.spells[stock[0].id].rank);
  const originalScrolls=g.state.scrolls[stock[0].id];
  assert.equal(g.buyShopOffer(0),true);
  assert.equal(g.state.scrolls[stock[0].id],originalScrolls+2);
  assert.equal(g.buyShopOffer(0),false);
  const showpiece=JSON.stringify(stock[2].item);
  assert.equal(g.buyShopOffer(2),true);
  assert.equal(JSON.stringify(g.state.equipmentBag.at(-1)),showpiece);
  assert.equal(g.buyShopOffer(4),true);
  assert.equal(g.state.potions,2);
  assert.equal(g.buyShopOffer(5),true);
  assert.equal(g.state.tonics,1);
  assert.equal(g.state.gold,oldGold-[0,2,4,5].reduce((sum,j)=>sum+g.shopPrice(stock[j]),0));
  assert.equal(g.validSaved(g.state),true);
  const restored=game(Object.fromEntries(data));
  restored.g.openShop();
  assert.equal(JSON.stringify(restored.g.state.cells[i].stock),JSON.stringify(stock));
  assert.equal(restored.g.buyShopOffer(2),false);
  g.closeShop();
  g.state.mp-=3;
  g.state.sp-=14;
  g.useTonic();
  assert.equal(g.state.mp,g.stats().mp);
  assert.equal(g.state.sp,g.stats().sp-4);
  assert.equal(g.state.tonics,0);
});
test('merchant guards funds, inventory space and scene, and applies job discount',()=>{
  g.startNew(true,1);
  const cell=g.state.cells[g.state.pos];
  cell.type='merchant';
  g.openShop();
  assert.equal(g.buyShopOffer(0),false);
  assert.equal(cell.stock[0].sold,false);
  g.state.gold=100;
  const initialPrice=g.shopPrice(cell.stock[3]);
  g.state.jobs.adventure=[{id:'adventurer',rank:1},{id:'peddler',rank:3}];
  assert.ok(g.shopPrice(cell.stock[3])<initialPrice);
  while(g.state.equipmentBag.length<100) g.state.equipmentBag.push(g.makeGear('sword'));
  const before=JSON.stringify(g.state);
  assert.equal(g.buyShopOffer(3),false);
  assert.equal(JSON.stringify(g.state),before);
  g.closeShop();
  assert.equal(g.buyShopOffer(1),false);
  const old=JSON.parse(JSON.stringify(g.state));
  delete old.tonics;
  delete old.cells[old.pos].stock;
  assert.equal(g.validSaved(old),true);
  cell.stock[0].id=cell.stock[1].id;
  assert.equal(g.validSaved(g.state),false);
});
test('chest goblin offers the saved contents and charges only for a successful purchase',()=>{
  g.startNew();
  const i=g.state.pos;
  g.state.cells[i]={type:'mystery',open:true,used:false};
  math.random=()=>.99;
  g.step(i);
  assert.equal(g.state.cells[i].goblinChest,2);
  assert.equal(elements.get('chestGoblinBuy').disabled,true);
  elements.get('chestGoblinBuy').listeners.click();
  assert.equal(g.state.loot,null);
  assert.equal(g.state.cells[i].used,false);

  g.state.gold=8;
  g.save();
  const resumed=game(Object.fromEntries(data));
  resumed.elements.get('depart').listeners.click();
  assert.match(resumed.elements.get('chestGoblinQuote').textContent,/巻物と装備/);
  resumed.elements.get('chestGoblinBuy').listeners.click();
  assert.equal(resumed.g.state.gold,5);
  assert.equal(resumed.g.state.cells[i].used,true);
  assert.ok(resumed.g.state.loot.scroll&&resumed.g.state.loot.gear);
  const after=JSON.stringify(resumed.g.state);
  resumed.elements.get('chestGoblinBuy').listeners.click();
  assert.equal(JSON.stringify(resumed.g.state),after);
  math.random=()=>.2;
});
test('chest goblin grants the advertised loot after victory, and nothing after escape or ignoring',()=>{
  for(const outcome of ['win','escape','ignore']){
    g.startNew();
    const i=g.state.pos;
    g.state.cells[i]={type:'mystery',open:true,used:false,goblinChest:1};
    g.step(i);
    elements.get(outcome==='ignore'?'chestGoblinIgnore':'chestGoblinFight').listeners.click();
    assert.equal(g.state.cells[i].used,true);
    assert.equal(g.state.gold,0);
    if(outcome==='ignore'){
      assert.equal(g.state.battle,null);
      g.step(i);
      assert.equal(elements.get('chestGoblinDialog').open,false);
      continue;
    }
    assert.equal(g.state.battle.enemies.length,1);
    assert.equal(g.state.battle.enemies[0].species,'goblin');
    assert.equal(g.validSaved(g.state),true);
    if(outcome==='win'){
      g.state.battle.enemies[0].hp=0;
      g.finishBattle();
    }else{
      assert.equal(g.resolveTurn({type:'flee'}),true);
    }
    g.save();
    const resumed=game(Object.fromEntries(data));
    resumed.elements.get('depart').listeners.click();
    resumed.elements.get('battleActions').children[0].listeners.click();
    assert.equal(resumed.g.state.battle,null);
    if(outcome==='win'){
      assert.ok(resumed.g.state.loot.gear);
      assert.equal(resumed.g.state.loot.scroll,null);
    }else{
      assert.equal(resumed.g.state.loot,null);
      assert.equal(resumed.g.state.gold,0);
    }
    assert.equal(resumed.g.validSaved(resumed.g.state),true);
  }
});
test('tenth floors have one nine-cell arena and stairs require boss victory',()=>{
  for(let floor=10;floor<=100;floor+=10){
    const s=setup(floor);
    assert.equal(s.cells.filter(c=>c.type==='bossArena').length,9);
    assert.equal(g.validSaved(s),true);
  }
  for(const [roll,count,species] of [[0,3,'goblin'],[.5,1,'slimeKing'],[.99,1,'lamia']]){
    math.random=()=>roll;
    const s=setup(10);
    g.step(2);
    assert.ok(!elements.get('stairsDialog').open);
    g.descend();
    assert.equal(g.state.floor,10);
    g.step(6);
    assert.equal(s.battle.kind,'floorBoss');
    assert.equal(s.battle.enemies.length,count);
    assert.equal(s.battle.enemies[0].species,species);
    assert.equal(g.validSaved(s),true);
    for(const enemy of s.battle.enemies) enemy.hp=0;
    g.finishBattle();
    g.drawBattle();
    elements.get('battleActions').children[0].listeners.click();
    assert.equal(s.cells.filter(c=>c.type==='bossArena'&&c.used).length,9);
    g.step(2);
    assert.equal(elements.get('stairsDialog').open,true);
    elements.get('stairsConfirm').listeners.click();
    assert.equal(g.state.floor,11);
  }
  math.random=()=>.2;
});
test('Fire preserves the level gate and uses the enemy illustration with a fire effect',()=>{
  battle();
  g.state.levels.fire=0;
  assert.match(g.canCast('fire1',0),/属性Lv/);
  g.state.levels.fire=1;
  const list=()=>elements.get('skillMenu');
  g.drawBattle();
  elements.get('commands').children.find(n=>n.textContent==='スキル').listeners.click();
  const rows=list().children.find(n=>n.className.includes('explore-spell-list')).children;
  assert.ok(rows.some(n=>n.children.some(c=>c.children?.some(x=>x.textContent==='効果'))));
  assert.ok(!rows.some(n=>n.children.some(c=>c.dataset?.battleSpell==='fire2')),'exploration scroll hidden in battle');
  const findFire=()=>rows.find(n=>n.className.includes('spell-row')&&n.children.some(child=>child.textContent.startsWith('1 ファイア')));
  findFire().children.find(n=>n.textContent==='使う').listeners.click();
  const enemy=elements.get('combatants').children[0];
  const hp=g.state.battle.enemies[0].hp;
  assert.equal(g.state.battle.turn,1);
  enemy.children.find(n=>n.className==='enemy-target').listeners.click();
  assert.ok(g.state.battle.enemies[0].hp<hp);
  assert.ok(elements.get('combatants').children[0].children.some(n=>n.className.startsWith('cast-fx fx-spell-fire')));
});
test('field theme follows all ten floor ranges and persists at a realm crossing',()=>{
  const titles=new Set();
  for(let index=0;index<10;index++){
    const entry=1+10*index;
    for(const floor of [entry,entry+9]){
      const s=setup(floor);
      s.practice=false; s.mp=40;
      elements.get('depart').listeners.click();
      titles.add(elements.get('realmName').textContent);
      assert.equal(elements.get('realmRange').textContent,'地下'+entry+'–'+(entry+9)+'F');
      assert.equal(g.state,s);
    }
  }
  assert.equal(titles.size,10);
  const s=setup(10);
  s.practice=false;
  s.mp=40;
  for(const tile of s.cells)if(tile.type==='bossArena')tile.used=true;
  g.step(s.cells.findIndex(c=>c.type==='stairs'));
  elements.get('stairsConfirm').listeners.click();
  assert.equal(g.state.floor,11);
  assert.equal(g.state.transition.newRealm,true);
  assert.equal(elements.get('floorEventTitle').textContent,'碧晶の祠');
  assert.equal(elements.get('floorEventRealm').classList.contains('hide'),false);
  const resumed=game(Object.fromEntries(data));
  resumed.elements.get('depart').listeners.click();
  assert.equal(resumed.elements.get('floorEventTitle').textContent,'碧晶の祠');
});
test('debug floor form starts a separate trial at any valid floor',()=>{
  g.startNew();
  const normal=data.get('hundred-floor-dungeon-v03');
  const record=data.get('hundred-floor-dungeon-record-v02');
  const submit=elements.get('debugFloorForm').listeners.submit;
  for(const floor of [0,1.5,101,1,10,51,100]){
    elements.get("debugFloorOpen").listeners.click();
    elements.get('debugFloor').value=String(floor);
    const before=g.state;
    submit({preventDefault(){}});
    if(!Number.isInteger(floor)||floor<1||floor>100){assert.equal(g.state,before);continue;}
    assert.equal(g.state.floor,floor);
    assert.equal(g.state.practice,true);
    assert.equal(g.state.scrolls.fire1,8);
    assert.equal(g.validSaved(g.state),true);
    assert.equal(data.get('hundred-floor-dungeon-v03'),normal);
    assert.equal(data.get('hundred-floor-dungeon-record-v02'),record);
  }
});
test('10F boss traits change damage and enemy turns through the real combat commands',()=>{
  const encounter=id=>{
    const s=setup(10);
    s.cells[6].encounter=id;
    g.step(6);
    return s.battle.enemies;
  };
  const hitKing=element=>{
    const [king]=encounter(1);
    king.defense=1;
    g.state.gear.weapon={...g.makeGear('sword'),bonus:null,element,accuracy:100};
    g.resolveTurn({type:'attack',target:0});
    return king.maxHp-king.hp;
  };
  assert.ok(hitKing('fire')>hitKing(null)*1.8);
  const [king]=encounter(1);
  assert.equal(g.cast('fire1',0),true);
  assert.equal(king.maxHp-king.hp,13);
  const hitChief=covered=>{
    const [chief,scout]=encounter(0);
    if(!covered)scout.hp=0;
    assert.equal(g.cast('fire1',0),true);
    return chief.maxHp-chief.hp;
  };
  assert.ok(hitChief(true)<hitChief(false));

  const family=encounter(0);
  const familyArt=elements.get('combatants').children.map(card=>card.children.find(node=>node.className==='enemy-art').src);
  assert.deepEqual(familyArt,['chief-ink','scout','mage'].map(role=>'assets/visual/family-'+role+'.webp'));
  family[0].hp-=26;
  g.state.battle.turn=2;
  g.resolveTurn({type:'guard'});
  assert.equal(family[0].hp,family[0].maxHp-14);

  const [lamia]=encounter(2);
  g.state.battle.turn=3;
  g.resolveTurn({type:'guard'});
  assert.equal(lamia.effects.exposed.remaining,1);
  assert.equal(g.validSaved(g.state),true);
  g.cast('fire1',0);
  assert.equal(lamia.maxHp-lamia.hp,15);
  assert.equal(lamia.effects.exposed,undefined);
});
test('1–100F encounters use the intended bands, unique major bosses, and male expanded roster',()=>{
  const expected=[
    ['quartzBadger','jadeKobold','crystalRat','prismRam','jadeWarden'],
    ['windHawk','sandJackal','ruinMimic','galeGriffin','stormHarpy'],
    ['mossBoar','sporeNewt','thornHare','stagDruid','briarTreant'],
    ['lunarBat','stargazerFox','cometHound','astralOwl','eclipseUnicorn'],
    ['coralOtter','shellCrab','mirrorKoi','tideCroc','mirrorNaga'],
    ['duskWolf','runeRaven','candleCat','cryptKnight','sealAnubis'],
    ['brassGolem','cinderPig','forgeLizard','furnaceMinotaur','goldenDrake'],
    ['cloudGoat','thunderEagle','windWeasel','kirinKnight','skyDragon'],
    ['voidLynx','obsidianTortoise','shadowJackal','abyssCerberus','originDragon']
  ];
  assert.equal(g.expandedRealms.length,9);
  assert.equal(Object.keys(g.expandedEnemies).length,70);
  for(const ids of expected)for(const id of ids){
    const enemy=g.expandedEnemies[id];
    assert.ok(enemy,id);
    assert.equal(enemy.male,true,id);
    assert.match(enemy.art,new RegExp('^assets/visual/expanded/'+id+(id==='mirrorNaga'?'-ink-wide':'(?:-ink)?')+'[.]webp$'),id);
  }
  for(let floor=1;floor<=100;floor++){
    if(floor%10===0){
      const s=setup(floor);g.step(6);assert.equal(s.battle.kind,'floorBoss',floor);
      if(floor>10){
        const boss=expected[floor/10-2][4];
        assert.equal(s.battle.enemies[0].species,boss,floor);
        assert.equal(s.battle.enemies[0].boss,true,floor);
        assert.equal(g.validSaved(s),true,floor);
      }
      continue;
    }
    if(floor<=10){
      const s=setup(floor);g.startBattle('battle');assert.ok(['slime','pixie','goblin','goblinScout','goblinMage'].includes(s.battle.enemies[0].species));
      continue;
    }
    const roster=expected[Math.floor((floor-1)/10)-1];
    for(const kind of ['battle','strong','rare']){
      const s=setup(floor);
      g.startBattle(kind);
      assert.ok(s.battle.enemies.length>=1&&s.battle.enemies.length<=3);
      for(const e of s.battle.enemies){
        const extra={11:'quartzPangolin',21:'echoMole',31:'damBeaver',41:'lanternMoth',51:'reefMantis',61:'tombHyena',71:'gearStag',81:'windGlider',91:'starGlassSlug'}[1+10*Math.floor((floor-1)/10)];
        const allowed=kind==='strong'?[roster[3]]:[...roster.slice(0,3),...(extra?[extra]:[])];
        assert.ok(allowed.includes(e.species),floor+' '+kind+' '+e.species);
        assert.equal(e.boss,false);
        assert.ok(Number.isFinite(e.maxHp)&&e.maxHp>0);
      }
      assert.equal(g.validSaved(s),true,floor+' '+kind);
    }
  }
  math.random=()=>.2;
});

test('expanded enemy art is rendered by the actual combatant cards',()=>{
  const checked=new Set();
  for(let floor=11;floor<=100;floor++){
    for(const kind of floor%10===0?['floorBoss']:['battle','strong','rare']){
      for(const roll of [0,.4,.68,.90]){
        math.random=()=>roll;
        const s=setup(floor);
        if(kind==='floorBoss')g.step(6);else g.startBattle(kind);
        g.drawBattle();
        for(const [i,e] of s.battle.enemies.entries()){
          const art=g.expandedEnemies[e.species]?.art;
          assert.ok(art,e.species);
          const card=elements.get('combatants').children[i];
          const frame=card.children.find(n=>n.className==='boss-art-frame');
          if(s.battle.enemies.length===1&&((e.boss&&['jadeWarden','crystalBasilisk','crystalChimeBat','steleLion','galeIbex','stormHarpy','briarTreant','bellHound','mooncapSage','orreryOwl','eclipseAtlas','eclipseUnicorn','mirrorNaga','hammerheadTide','octopusCartographer','ibisArchivist','belfryGargoyle','forgeRhino','kilnPanda','kiteLeopard','compassManta','sealAnubis','goldenDrake','skyDragon','originDragon'].includes(e.species))||(e.species==='tideCroc'&&e.role==='elite'))){
            assert.ok(frame?.children.some(n=>n.src==='assets/visual/expanded/'+(['originDragon','skyDragon','bellHound','kilnPanda','mirrorNaga','ibisArchivist'].includes(e.species)?e.species+'-ink':e.species)+'-wide.webp'),e.species);
          }else{
            const holder=e.species==='abyssCerberus'?card.children.find(n=>n.className==='cerberus-art-frame'):card;
            assert.ok(holder?.children.some(n=>n.src===art),e.species);
          }
          checked.add(e.species);
        }
      }
    }
  }
  assert.equal(checked.size,70);
  if(process.env.RPG_ART_PENDING!=='1'){
    for(const id of checked){
      const source=g.expandedEnemies[id].art;
      const file=fs.readFileSync(source);
      assert.equal(file.subarray(0,4).toString(),'RIFF',id);
      assert.equal(file.subarray(8,12).toString(),'WEBP',id);
      assert.ok(file.length>=2000&&file.length<=175000,id+' art size');
    }
  }
  math.random=()=>.2;
});

test('the real 100F stair remains closed until the final dragon is defeated',()=>{
  const s=setup(100);
  g.step(2);
  assert.equal(s.complete,false);
  assert.ok(!elements.get('stairsDialog').open);
  g.descend();
  assert.equal(s.complete,false);
  g.step(6);
  assert.equal(s.battle.enemies[0].species,'originDragon');
  for(const e of s.battle.enemies)e.hp=0;
  g.finishBattle();g.drawBattle();
  assert.equal(s.cells.filter(x=>x.type==='bossArena'&&x.used).length,9);
  elements.get('battleActions').children[0].listeners.click();
  g.step(2);
  assert.equal(elements.get('stairsConfirm').textContent,'100層踏破');
  elements.get('stairsConfirm').listeners.click();
  assert.equal(s.complete,true);
  assert.equal(g.validSaved(s),true);
});
test('every new major boss presents its own named, readable counterplay cue',()=>{
  const expected=[[20,1,'carapace'],[30,3,'dive'],[40,4,'roots'],[50,3,'solarShield'],
    [60,2,'mirror'],[70,3,'seal'],[80,3,'forge'],[90,3,'storm'],[100,5,'renew']];
  const moves=new Set();
  const find=(n)=>n.className==='enemy-intent'?n:n.children.map(find).find(Boolean);
  for(const [floor,turn,code] of expected){
    const s=setup(floor);g.step(6);s.battle.turn=turn;
    const e=s.battle.enemies[0],intent=g.expandedIntent(e,s.battle);
    assert.equal(intent?.code,code,floor);
    assert.ok(intent.label&&intent.tip,floor);
    moves.add(intent.label);
    g.drawBattle();
    const preview=find(elements.get('combatants').children[0]);
    assert.ok(preview?.textContent.includes(intent.label),floor);
    assert.ok(preview?.textContent.includes(intent.tip),floor);
  }
  assert.equal(moves.size,9);
});

test('the 40F fire interrupt works even on a slow character; the 80F water interrupt lowers damage',()=>{
  function boss(floor,turn){
    const s=setup(floor);s.growth.hp=12;s.hp=g.stats().hp;g.step(6);
    s.battle.turn=turn; s.battle.enemies[0].speed=300;
    return s;
  }
  const treant=boss(40,4);
  const e=treant.battle.enemies[0];
  e.hp=Math.floor(e.maxHp*.55);
  const before=e.hp;
  assert.equal(g.cast('fire1',0),true);
  assert.ok(e.hp<before);
  assert.ok(treant.battle.log.some(l=>l.includes('崩した')));
  assert.ok(!treant.battle.log.some(l=>l.includes('のHPが')&&l.includes('回復')));

  const hot=boss(80,3),initial=hot.hp;
  hot.sp=0;
  g.resolveTurn({type:'rest'});
  const fullDamage=initial-hot.hp;
  const cool=boss(80,3),initialCool=cool.hp;
  assert.equal(g.cast('water5'),true);
  assert.ok(initialCool-cool.hp<fullDamage);
  assert.ok(cool.battle.log.some(l=>l.includes('崩した')));
});

test('reflection and seal have genuine different counterplay, not just battle text',()=>{
  const reflect=setup(60);reflect.growth.hp=10;reflect.hp=g.stats().hp;g.step(6);
  reflect.battle.turn=2;
  assert.equal(g.cast('fire1',0),true);
  assert.ok(reflect.battle.log.some(l=>l.includes('水鏡返し')));
  assert.equal(reflect.battle.enemies[0].counterTurn,2);
  const guard=setup(60);guard.growth.hp=10;guard.hp=g.stats().hp;g.step(6);
  guard.battle.turn=2;g.resolveTurn({type:'guard'});
  assert.equal(guard.battle.enemies[0].counterTurn??0,0);
  function sealed(action){
    const s=setup(70);s.growth.hp=10;s.hp=g.stats().hp;s.sp=0;g.step(6);s.battle.turn=3;
    const mp=s.mp;g.resolveTurn({type:action});return {s,spent:mp-s.mp};
  }
  assert.equal(sealed('rest').spent,8);
  assert.equal(sealed('guard').spent,0);
});
test('pre-expansion 100F saves preserve equipment, XP, and the active boss health ratio',()=>{
  const key='hundred-floor-dungeon-v03';
  const old=setup(99);old.floor=100;old.practice=false;old.mp=40;old.xp=813;
  const oldGear=JSON.stringify(old.gear);
  const resumed=game({[key]:JSON.stringify(old)}).g;
  assert.equal(resumed.state.floor,100);
  assert.equal(resumed.state.xp,813);
  assert.equal(JSON.stringify(resumed.state.gear),oldGear);
  assert.equal(resumed.state.cells.filter(t=>t.type==='bossArena').length,9);

  const fight=setup(100);g.step(6);
  fight.practice=false;fight.mp=40;fight.battle.turn=5;
  const current=fight.battle.enemies[0];
  fight.battle.enemies=[{...current,species:'guardian',name:'階層の守護者',hp:60,maxHp:240}];
  const switched=game({[key]:JSON.stringify(fight)}).g;
  assert.ok(switched.state);
  assert.equal(switched.state.battle.turn,5);
  const nova=switched.state.battle.enemies[0];
  assert.equal(nova.species,'originDragon');
  assert.equal(nova.hp,Math.ceil(nova.maxHp/4));
  assert.equal(switched.validSaved(switched.state),true);

  const won=setup(100);won.practice=false;won.mp=40;
  for(const cell of won.cells)if(cell.type==='bossArena')cell.used=true;
  const alreadyCleared=game({[key]:JSON.stringify(won)}).g;
  assert.ok(alreadyCleared.state.cells.filter(c=>c.type==='bossArena').every(c=>c.used));
});
test('all nine new arena bosses can be won with level-appropriate mixed and spell-first trial builds',()=>{

const {g,math}=game();
let seed=91;
math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/2**32);
const spell=(id,target)=>({type:'spell',id,target});
function choose(s,e,strategy){
 const {hp,sp}=g.stats(), code=g.expandedIntent(e)?.code;
 const ok=(id,target)=>!g.canCast(id,target);
 if(['hammer','dive','moonBurst','mirror','seal','storm','starfall'].includes(code)&&s.hp>hp*.2)return {type:'guard'};
 if(code==='forge'&&ok('water5',null))return spell('water5',null);
 if(code==='roots'&&ok('fire4',0))return spell('fire4',0);
 if(code==='renew'&&ok('light5',0))return spell('light5',0);
 if(s.hp<hp*.48&&ok('light4',null))return spell('light4',null);
 if(s.hp<hp*.55&&s.potions>0)return {type:'potion'};
 if(s.hp<hp*.64&&['loft','tailwind','mirror'].includes(code)&&ok('light1',null))return spell('light1',null);
 if(['carapace','solarShield'].includes(code)||strategy==='mage'&&code!=='moonShield'){
  for(const [id,target] of [['fire4',0],['dark1',null],['fire1',0]])if(ok(id,target))return spell(id,target);
 }
 if(s.sp>=4&&g.weaponInfo().skill)return {type:'smash',target:0};
 if(s.sp>=g.weaponInfo().spCost)return {type:'attack',target:0};
 return {type:'guard'};
}
for(let floor=20;floor<=100;floor+=10)for(const strategy of ['mixed','mage']){
 const s=(g.startNew(true,floor),g.state);s.activeAlly=null;
 if(strategy==='mage')s.jobs.sword=[]; // favor spell damage instead of sword bonuses.
 s.hp=g.stats().hp;
 g.step(6); const b=s.battle, e=b.enemies[0], starting=g.stats();
 for(let i=0;i<45&&b.status==='active';i++)g.resolveTurn(choose(s,e,strategy));
 assert.equal(b.status,'won',floor+'F '+strategy);
 assert.ok(b.turn>1&&b.turn<=18,floor+'F '+strategy+' turns='+b.turn);
}
});
console.log(`${checks} test groups passed; all 35 spells exercised.`);
