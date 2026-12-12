const {game}=require('./rpg-harness.cjs'),test=require('node:test'),assert=require('node:assert/strict');
const nodes=n=>[n,...n.children.flatMap(nodes)], key='hundred-floor-dungeon-v03';
function forgeAt(floor=70){
 const h=game(),{g,elements,math}=h;g.startNew();math.random=()=>.5;
 const s=g.state=g.makeFloor(floor,g.state);s.refinedSteel=5;s.allies=[];s.activeAlly=null;
 const forge=()=>{g.step(24);elements.get('actions').children.find(n=>n.textContent==='設備を使う').listeners.click();};
 forge();
 const get=(k,id)=>nodes(elements.get('crafting')).find(n=>n.dataset[k]===id);
 const craft=id=>{const pick=get('refinePick',id);assert.ok(pick&&!pick.disabled);pick.listeners.click();const confirm=get('refineConfirm',id);assert.ok(confirm);confirm.listeners.click();return confirm};
 return {...h,forge,s,get,craft};
}
function scene(equipped=true){
 const h=forgeAt(),{g,s,craft}=h;craft('clearBell');
 if(equipped)g.equipGear(s.equipmentBag.findIndex(x=>x.id==='clearBell'));
 g.startBattle('battle',undefined,[g.expandedEnemies.forgeLizard]);const b=s.battle,e=b.enemies[0];
 Object.assign(e,{hp:800,maxHp:800,speed:1,attack:g.stats().defense+12,defense:1,magic:g.stats().resist+12});
 s.hp=g.stats().hp;s.sp=5;s.mp=25;s.shield=0;return {...h,b,e};
}
test('70F forge cost, one confirmation, exact magic defense and bounded temper',()=>{
 const early=forgeAt(60);assert(early.get('refinePick','clearBell').disabled);
 const {g,s,craft,forge,data,get}=forgeAt(70);const before=g.stats().resist;
 const confirm=craft('clearBell');confirm.listeners.click();assert.equal(s.refinedSteel,3);
 assert.equal(s.equipmentBag.filter(x=>x.id==='clearBell').length,1);
 g.equipGear(s.equipmentBag.findIndex(x=>x.id==='clearBell'));assert.equal(g.stats().resist,before+5);
 forge();for(let i=0;i<3;i++)craft('temperClearBell');
 assert.equal(s.refinedSteel,0);assert.equal(g.stats().resist,before+8);assert(get('refinePick','temperClearBell').disabled);
 const re=game(Object.fromEntries(data)).g;assert.equal(re.state.gear.other.refinedRank,3);
});
test('guard takes only one listed status in advertised order, earns limited SP, and persists use',()=>{
 const h=scene(),g=h.g,plain=scene(false);
 for(const {g,s,e} of [h,plain]){g.effect(s.debuffs,'slow',3);g.effect(s.debuffs,'poison',3);g.effect(s.debuffs,'weak',3);e.effects.freeze={remaining:8,max:8};g.drawBattle();}
 assert.match(h.elements.get('jobBattleHint').textContent,/今なら弱体/);
 assert(g.resolveTurn({type:'guard'}));assert(plain.g.resolveTurn({type:'guard'}));
 assert.equal(h.s.sp-plain.s.sp,4);assert.equal(h.s.hp,plain.s.hp);assert(!h.s.debuffs.weak);assert(h.s.debuffs.slow&&h.s.debuffs.poison);
 const re=game(Object.fromEntries(h.data)).g;assert.equal(re.state.battle.clearBellUsed,true);
 assert(re.resolveTurn({type:'guard'}));assert(!/鈍足を治した/.test(re.state.battle.log.join('')));
 const bad=JSON.parse(h.data.get(key));bad.gear.other=null;assert(!g.validSaved(bad));
});
test('guard without statuses, attack with status, and pre-existing poison use the action as described',()=>{
 const {g,s,b,e}=scene();e.effects.freeze={remaining:10,max:10};
 assert(g.resolveTurn({type:'guard'}));assert(!b.clearBellUsed);
 g.effect(s.debuffs,'poison',3);assert(g.resolveTurn({type:'attack',target:0}));assert(!b.clearBellUsed);
 const hp=s.hp;s.sp=g.stats().sp;assert(g.resolveTurn({type:'guard'}));assert(b.clearBellUsed);assert.equal(s.sp,g.stats().sp);assert.equal(s.hp,hp);assert(!s.debuffs.poison);
});
