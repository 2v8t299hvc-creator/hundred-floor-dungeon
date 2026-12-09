const {game}=require('./rpg-harness.cjs');
const assert=require('node:assert/strict'),test=require('node:test');
const all=n=>[n,...n.children.flatMap(all)];
function onFloor(g,floor){g.startNew();g.state=g.makeFloor(floor,g.state);return g.state;}
test('camp recovers exact resources, costs two herbs and stays used after reload and regenerated floors',()=>{
 const {g,data}=game();const s=onFloor(g,11);s.hp=21;s.mp=0;s.sp=0;s.herbs=3;const a=g.stats();
 assert.equal(g.useCamp(),true);assert.equal(s.herbs,1);assert.equal(s.hp,21+Math.ceil(a.hp*.4));assert.equal(s.mp,Math.ceil(a.mp*.25));assert.equal(s.sp,Math.ceil(a.sp*.4));
 assert.equal(g.useCamp(),false);
 const resumed=game(Object.fromEntries(data)).g;assert.ok(resumed.state);
 resumed.state=resumed.makeFloor(19,resumed.state);resumed.state.hp=10;resumed.state.herbs=3;assert.match(resumed.campBlock(),/野営済み/);
 resumed.state=resumed.makeFloor(20,resumed.state);assert.equal(resumed.useCamp(),false);
 resumed.state=resumed.makeFloor(21,resumed.state);assert.equal(resumed.useCamp(),true);
 assert.deepEqual(Array.from(resumed.state.camps),[1,2]);assert.equal(resumed.validSaved(resumed.state),true);
});
test('camp cannot spend while in combat, a modal, or already full',()=>{
 const {g}=game();let s=onFloor(g,11);s.herbs=6;
 assert.match(g.campBlock(),/全快/);assert.equal(g.useCamp(),false);
 s.hp--;g.step(s.cells.findIndex(c=>c.type==='crossroad'));assert.equal(g.useCamp(),false);assert.equal(s.herbs,6);
 s=onFloor(g,12);s.herbs=6;s.hp=30;g.startBattle('battle');assert.equal(g.useCamp(),false);assert.equal(s.herbs,6);
});
test('21F and every 20 floors give existing equipment a stronger depth grade without changing rarity',()=>{
 const {g,math}=game();g.startNew();math.random=()=>.1;
 const loot=[1,21,41,61,81].map(f=>{g.state=g.makeFloor(f,g.state);return g.rollTreasureGear();});
 assert.deepEqual(loot.map(x=>x.depthQuality||0),[0,1,2,3,4]);
 assert.equal(new Set(loot.map(x=>x.id)).size,1);assert.equal(new Set(loot.map(x=>x.stars)).size,1);
 for(let i=1;i<loot.length;i++)assert.ok(loot[i].power>loot[i-1].power);
 g.state.equipmentBag.push(loot[4]);g.equipGear(g.state.equipmentBag.length-1);assert.equal(g.validSaved(g.state),true);
 loot[4].depthQuality=9;assert.equal(g.validSaved(g.state),false);
});
test('deep merchant stocks an actually usable scroll even at starter levels and carries depth-quality gear',()=>{
 const {g,data,elements}=game();const s=onFloor(g,81);
 const i=s.pos;s.cells[i]={type:'merchant',open:true,used:false};g.openShop();
 const stock=s.cells[i].stock;
 assert.ok(['fire1','light1'].includes(stock[0].id));assert.equal(g.spells[stock[1].id].rank,5);
 assert.equal(stock[2].item.depthQuality,4);assert.equal(g.shopPrice(stock[2]),50);
 const reboot=game(Object.fromEntries(data)).g;assert.equal(JSON.stringify(reboot.state.cells[i].stock),JSON.stringify(stock));
 assert.ok(all(elements.get('shopStock')).some(n=>/遺跡等級 4/.test(n.textContent||'')));
});
test('ordinary healing and medicine stay cheap early but potion recovery scales with large HP',()=>{
 const {g,elements}=game();let s=onFloor(g,8);assert.equal(g.potionPower(),40);
 s=onFloor(g,81);s.growth.hp=15;s.hp=1;s.potions=1;g.step(s.pos);
 const h=g.potionPower();assert.ok(h>40);
 const b=all(elements.get('actions')).find(n=>n.textContent==='ポーションで回復');assert.ok(b);
 b.listeners.click();assert.equal(s.hp,1+h);assert.equal(s.potions,0);
});
test('quick choices can be reassigned in inventory and saved without consuming a turn or changing the normal game',()=>{
 const {g,elements,data}=game();g.startNew();
 elements.get('bagNav').listeners.click();
 const select=elements.get('quickAssign0');assert.equal(select.value,'fire1');
 assert.ok(select.children.some(o=>o.value==='water5'));assert.ok(!select.children.some(o=>o.value==='time5'));
 select.listeners.change({target:{value:'water5'}});assert.deepEqual(Array.from(g.quickSpells()),['water5','light1']);
 assert.equal(g.assignQuickSpell(0,'time5'),false);assert.equal(g.assignQuickSpell(0,'light1'),true);
 assert.deepEqual(Array.from(g.quickSpells()),['light1','water5']);
 const reboot=game(Object.fromEntries(data)).g;assert.deepEqual(Array.from(reboot.quickSpells()),['light1','water5']);
 g.startNew(true,11);assert.deepEqual(Array.from(g.quickSpells()),['fire1','light1']);
});
test('quick cast respects affinity and MP, uses one tap on a lone enemy, and still asks who to target in groups',()=>{
 const {g,elements,math}=game();g.startNew(true,20);g.step(6);
 let s=g.state,b=s.battle,stock=s.scrolls.fire1;
 const quick=elements.get('quickCasts').children[0];quick.listeners.click();
 assert.equal(b.turn,2);assert.equal(s.scrolls.fire1,stock-1);
 s.mp=0;g.drawBattle();const unavailable=elements.get('quickCasts').children[0];assert.equal(unavailable.disabled,true);assert.equal(g.useQuickSpell('fire1'),false);assert.equal(b.turn,2);
 g.startNew(true,51);s=g.state;let dice=[.8,.2,.7];math.random=()=>dice.shift()??.2;g.startBattle('battle');b=s.battle;stock=s.scrolls.fire1;g.drawBattle();
 elements.get('quickCasts').children[0].listeners.click();
 assert.equal(b.turn,1);assert.equal(s.scrolls.fire1,stock);
 const target=all(elements.get('combatants')).find(n=>n.className==='enemy-target');
 assert.ok(target);target.listeners.click();assert.equal(b.turn,2);assert.equal(s.scrolls.fire1,stock-1);
});
test('visited shops are passages, but an undefeated enemy still blocks the route',()=>{
 const {g}=game(),s=onFloor(g,10);s.floor=9;s.pos=0;
 s.cells=Array.from({length:30},(_,i)=>({type:'empty',open:i===0,used:i===0}));
 s.cells[1]={type:'merchant',open:false,used:false};s.cells[5]={type:'battle',open:false,used:false};
 assert.equal(g.adjacent(2),false);g.step(1);assert.equal(g.adjacent(2),false);g.step(1);assert.equal(g.adjacent(2),true);
 s.cells[5].open=true;assert.equal(g.adjacent(10),false);
});
test('advancing a later region supplies learned scrolls only on the first crossing and saves the result',()=>{
 const {g,data,elements}=game(),s=onFloor(g,30);
 for(const c of s.cells)if(c.type==='bossArena')c.used=true;
 s.hp=30;s.sp=2;s.mp=2;s.levels.fire=4;s.levels.light=4;
 const original={p:s.potions,t:s.tonics,attack:s.scrolls.fire4,heal:s.scrolls.light4};
 const descend=()=>{g.step(2);g.descend();};
 descend();
 const landing=g.state;assert.equal(landing.floor,31);
 assert.equal(landing.potions,original.p+1);assert.equal(landing.tonics,original.t+1);
 assert.equal(landing.scrolls.fire4,original.attack+1);assert.equal(landing.scrolls.light4,original.heal+1);
 assert.match(elements.get('floorEventRecovery').textContent,/フレイムピラー・ホーリーグレイル/);
 const after=game(Object.fromEntries(data)).g;assert.ok(after.state);
 assert.equal(after.state.transition.supply,true);
 g.dismissFloorEvent();g.state=g.makeFloor(30,g.state);
 for(const c of g.state.cells)if(c.type==='bossArena')c.used=true;
 descend();
 assert.equal(g.state.potions,original.p+1);
 assert.equal(g.state.transition.supply,false);
});
