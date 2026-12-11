const {game}=require('./rpg-harness.cjs'),test=require('node:test'),assert=require('node:assert/strict');
const nodes=n=>[n,...n.children.flatMap(nodes)];
function forgeAt(floor=50){
 const h=game(),{g,elements,math}=h;g.startNew();math.random=()=>.5;
 const s=g.state=g.makeFloor(floor,g.state);s.refinedSteel=5;s.allies=[];s.activeAlly=null;
 function forge(){g.step(24);elements.get('actions').children.find(n=>n.textContent==='設備を使う').listeners.click();}
 forge();
 const get=(k,id)=>nodes(elements.get('crafting')).find(n=>n.dataset[k]===id);
 const craft=id=>{const pick=get('refinePick',id);assert.ok(pick&&!pick.disabled);pick.listeners.click();const confirm=get('refineConfirm',id);assert.ok(confirm);confirm.listeners.click();return confirm};
 return {...h,forge,s,get,craft};
}
function scene(){
 const h=forgeAt(),{g,s,craft}=h;craft('hearth');g.equipGear(s.equipmentBag.findIndex(x=>x.id==='hearthCharm'));
 g.startBattle('battle',undefined,[g.expandedEnemies.voidLynx]);const b=s.battle,e=b.enemies[0];
 Object.assign(e,{hp:800,maxHp:800,speed:1,attack:g.stats().defense+36,defense:1});
 s.hp=g.stats().hp;s.sp=5;s.mp=25;s.shield=0;return {...h,b,e};
}
test('forge at 50F, existing confirmation, bounded temper and intact save',()=>{
 assert( forgeAt(40).get('refinePick','hearth').disabled );
 const {g,s,craft,get,forge,data}=forgeAt();const confirm=craft('hearth');confirm.listeners.click();
 assert.equal(s.refinedSteel,3);assert.equal(s.equipmentBag.filter(x=>x.id==='hearthCharm').length,1);
 const base=g.stats().hp;g.equipGear(s.equipmentBag.findIndex(x=>x.id==='hearthCharm'));assert.equal(g.stats().hp,base+8);
 forge();for(let i=0;i<3;i++)craft('temperHearth');
 assert.equal(s.refinedSteel,0);assert.equal(g.stats().hp,base+14);assert(get('refinePick','temperHearth').disabled);
 assert.equal(game(Object.fromEntries(data)).g.state.gear.neck.refinedRank,3);
});
test('rest choice absorbs a first fast hit but a slow rest shields only the next attack',()=>{
 const r=scene(),no=scene(),slow=scene();
 no.s.gear.neck=null;no.s.hp=no.g.stats().hp;slow.e.speed=999;
 const getLoss=x=>{const hp=x.s.hp;assert(x.g.resolveTurn({type:'rest'}));return hp-x.s.hp;};
 const baseline=getLoss(no);
 assert.equal(getLoss(r),baseline-14);
 assert.equal(getLoss(slow),baseline);assert.equal(slow.s.shield,14);
 assert(r.b.hearthUsed);assert.match(r.b.log.join(' '),/火守りの首飾り：盾＋14/);
 const re=game(Object.fromEntries(r.data)).g;assert(re.state.battle.hearthUsed);
 const before=re.state.battle.log.join(' ').match(/火守りの首飾り：盾/g).length;
 re.state.sp=2;re.state.shield=0;
 assert(re.resolveTurn({type:'rest'}));assert.equal(re.state.battle.log.join(' ').match(/火守りの首飾り：盾/g).length,before);
 const tampered=JSON.parse(JSON.stringify(re.state));tampered.gear.neck=null;assert.equal(re.validSaved(tampered),false);
});
test('ordinary guard, full SP, or a stronger existing shield does not use the effect',()=>{
 for(const kind of ['guard','full','shield']){
  const x=scene();if(kind==='full')x.s.sp=x.g.stats().sp;if(kind==='shield')x.s.shield=100;
  assert.equal(x.g.resolveTurn({type:kind==='guard'?'guard':'rest'}),kind!=='full');assert.equal(x.b.hearthUsed,undefined);
 }
});
