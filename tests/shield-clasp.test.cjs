const {game}=require('./rpg-harness.cjs'),test=require('node:test'),assert=require('node:assert/strict');
const nodes=n=>[n,...n.children.flatMap(nodes)];
const key='hundred-floor-dungeon-v03';
function at(floor=60){
 const h=game(),{g,elements,math}=h;g.startNew();math.random=()=>.5;
 const s=g.state=g.makeFloor(floor,g.state);s.refinedSteel=5;s.allies=[];s.activeAlly=null;
 g.step(24);elements.get('actions').children.find(n=>n.textContent==='設備を使う').listeners.click();
 const get=(k,id)=>nodes(elements.get('crafting')).find(n=>n.dataset[k]===id);
 const craft=id=>{const pick=get('refinePick',id);assert.ok(pick&&!pick.disabled);pick.listeners.click();const confirm=get('refineConfirm',id);assert.ok(confirm);confirm.listeners.click();return confirm};
 return {...h,s,get,craft};
}
function encounter(){
 const h=at(),{g,s,craft}=h;craft('clasp');g.equipGear(s.equipmentBag.findIndex(x=>x.id==='shieldClasp'));
 g.startBattle('battle',undefined,[g.expandedEnemies.voidLynx]);const b=s.battle,e=b.enemies[0];
 Object.assign(e,{hp:800,maxHp:800,speed:1,attack:g.stats().defense+36,defense:1});
 s.hp=g.stats().hp;s.sp=5;s.mp=25;s.gear.weapon.spCost=1;s.gear.weapon.accuracy=100;
 return {...h,b,e};
}
test('craft and temper at 60F with existing preview, two steel, and a bounded HP tradeoff',()=>{
 assert.equal(at(50).get('refinePick','clasp').disabled,true);
 const {g,s,craft,get,data,elements}=at();
 const stale=craft('clasp');stale.listeners.click();
 assert.equal(s.refinedSteel,3);
 assert.equal(s.equipmentBag.filter(x=>x.id==='shieldClasp').length,1);
 get('forgeReceipt','clasp').listeners.click();
 assert.ok(nodes(elements.get('equipment')).some(n=>n.src==='assets/equipment/shieldClasp.svg'));
 const base=g.stats().hp;g.equipGear(s.equipmentBag.findIndex(x=>x.id==='shieldClasp'));
 assert.equal(g.stats().hp,base+10);
 g.step(24);elements.get('actions').children.find(n=>n.textContent==='設備を使う').listeners.click();
 for(let n=0;n<3;n++)craft('temperClasp');
 assert.equal(s.refinedSteel,0);assert.equal(s.gear.other.power,16);assert.equal(g.stats().hp,base+16);
 assert.equal(get('refinePick','temperClasp').disabled,true);
 assert.equal(game(Object.fromEntries(data)).g.state.gear.other.refinedRank,3);
});
test('a real enemy hit that empties the shield grants at most 4 SP, once per battle even across reload',()=>{
 const {g,s,b,data}=encounter(),hp=s.hp;
 s.shield=2;
 assert.ok(g.resolveTurn({type:'attack',target:0}));
 assert.equal(s.shield,0);assert.ok(s.hp<hp);
 assert.equal(s.sp,8);assert.equal(b.shieldClaspUsed,true);assert.match(b.log.join(' '),/留め金.*SPを4/);
 const reload=game(Object.fromEntries(data)).g,t=reload.state;
 t.shield=2;
 assert.ok(reload.resolveTurn({type:'attack',target:0}));
 assert.equal(t.sp,7);assert.equal(t.battle.shieldClaspUsed,true);
 const forged=JSON.parse(JSON.stringify(t));forged.gear.other=null;
 assert.equal(reload.validSaved(forged),false);
});
test('no activation on partial absorption, no shield, full SP, no gear, or a lethal hit',()=>{
 for(const variant of ['partial','no shield','full SP','no gear','lethal']){
  const {g,s,b}=encounter();
  s.shield=variant==='partial'?999:variant==='no shield'?0:1;
  if(variant==='full SP')s.sp=g.stats().sp;
  if(variant==='no gear')s.gear.other=null;
  if(variant==='lethal'){
   s.hp=1;assert.ok(g.resolveTurn({type:'attack',target:0}));assert.equal(s.dead,true);
  }else assert.ok(g.cast('light1'));
  assert.equal(b.shieldClaspUsed,undefined,variant);
 }
 const {g,s,b}=encounter();s.shield=1;s.sp=g.stats().sp-2;
 assert.ok(g.cast('light1'));assert.equal(b.shieldClaspUsed,true);assert.equal(s.sp,g.stats().sp);
});

test('casting a water shield and then attacking opens the SP recovery, not the cast itself',()=>{
 const {g,s,b,e}=encounter();e.attack=1;s.scrolls.water1=1;s.levels.water=1;
 assert.ok(g.cast('water1'));assert.ok(s.shield>0);assert.equal(b.shieldClaspUsed,undefined);assert.equal(s.sp,5);
 e.attack=100;
 assert.ok(g.resolveTurn({type:'attack',target:0}));
 assert.equal(s.shield,0);assert.equal(s.sp,8);assert.equal(b.shieldClaspUsed,true);
});
