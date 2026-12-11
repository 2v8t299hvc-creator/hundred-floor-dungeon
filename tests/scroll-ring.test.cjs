const {game}=require('./rpg-harness.cjs'),test=require('node:test'),assert=require('node:assert/strict');
const all=n=>[n,...n.children.flatMap(all)];
function forgeAt(floor=40){
 const h=game(),{g,elements,math}=h;g.startNew();math.random=()=>.5;
 const s=g.state=g.makeFloor(floor,g.state);s.refinedSteel=5;s.allies=[];s.activeAlly=null;
 const forge=()=>{g.step(24);elements.get('actions').children.find(n=>n.textContent==='設備を使う').listeners.click();};forge();
 const get=(k,id)=>all(elements.get('crafting')).find(n=>n.dataset[k]===id);
 const craft=id=>{const p=get('refinePick',id);assert(p&&!p.disabled);p.listeners.click();const c=get('refineConfirm',id);c.listeners.click();return c;};
 return {...h,s,forge,get,craft};
}
function battle(){
 const h=forgeAt(),{g,s,craft}=h;craft('scrollRing');g.equipGear(s.equipmentBag.findIndex(x=>x.id==='scrollRing'));
 g.startBattle('battle',undefined,[g.expandedEnemies.candleCat,g.expandedEnemies.runeRaven,g.expandedEnemies.crystalRat]);
 const b=s.battle;for(const e of b.enemies)Object.assign(e,{speed:1,hp:99,maxHp:110,resist:1,attack:1});
 s.hp=g.stats().hp;s.mp=g.stats().mp;s.scrolls.fire1=1;s.scrolls.dark1=1;s.scrolls.water1=1;s.levels.dark=1;s.levels.water=1;
 return {...h,b,e:b.enemies[0]};
}
test('forges at 40F, duplicate confirmation is safe, MP temper capped and saved',()=>{
 assert(forgeAt(30).get('refinePick','scrollRing').disabled);
 const {g,s,craft,forge,get,data}=forgeAt();const c=craft('scrollRing');c.listeners.click();
 assert.equal(s.refinedSteel,3);assert.equal(s.equipmentBag.filter(x=>x.id==='scrollRing').length,1);
 const base=g.stats().mp;g.equipGear(s.equipmentBag.findIndex(x=>x.id==='scrollRing'));assert.equal(g.stats().mp,base+6);
 forge();for(let n=0;n<3;n++)craft('temperScrollRing');
 assert.equal(s.refinedSteel,0);assert.equal(g.stats().mp,base+12);assert(get('refinePick','temperScrollRing').disabled);
 assert.equal(game(Object.fromEntries(data)).g.state.gear.hands.refinedRank,3);
});
test('a last Fire kill returns one scroll, cost and once-per-battle survive reload',()=>{
 const {g,s,b,e,data}=battle();e.hp=1;const mp=s.mp,cost=g.spellCost('fire1');
 assert(g.resolveTurn({type:'spell',id:'fire1',target:0}));assert.equal(e.hp,0);
 assert.equal(s.scrolls.fire1,1);assert.equal(s.mp,mp-cost);assert.equal(b.scrollRingUsed,true);
 assert.match(b.log.join(' '),/ファイアの巻物を1枚取り戻した/);
 const re=game(Object.fromEntries(data)).g;assert(re.state.battle.scrollRingUsed);
 re.state.battle.enemies[1].hp=1;assert(re.resolveTurn({type:'spell',id:'fire1',target:1}));assert.equal(re.state.scrolls.fire1,0);
});
test('last Dark Wave can finish multiple foes but returns one; spare stacks, misses to kill and utility have no refund',()=>{
 const h=battle();for(const e of h.b.enemies)e.hp=1;
 assert(h.g.resolveTurn({type:'spell',id:'dark1'}));assert.equal(h.s.scrolls.dark1,1);assert.equal(h.b.scrollRingUsed,true);
 const a=battle();a.s.scrolls.fire1=2;a.e.hp=1;
 assert(a.g.resolveTurn({type:'spell',id:'fire1',target:0}));assert.equal(a.s.scrolls.fire1,1);assert(!a.b.scrollRingUsed);
 const b=battle();b.e.hp=900;b.e.maxHp=900;
 assert(b.g.resolveTurn({type:'spell',id:'fire1',target:0}));assert.equal(b.s.scrolls.fire1,0);assert(!b.b.scrollRingUsed);
 const c=battle();assert(c.g.resolveTurn({type:'spell',id:'water1'}));assert(!c.b.scrollRingUsed);
});
