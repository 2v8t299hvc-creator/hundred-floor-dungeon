const {game}=require('./rpg-harness.cjs'),{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const nodes=n=>[n,...n.children.flatMap(nodes)];
function forge(floor,stock=5){
 const h=game(),{g,elements,math}=h;
 g.startNew(true,floor);math.random=()=>.4;const s=g.state;
 s.refinedSteel=stock;s.allies=[];s.activeAlly=null;
 const open=()=>{g.step(24);elements.get('actions').children.find(n=>n.textContent==='設備を使う').listeners.click();};
 open();
 const find=(k,id)=>nodes(elements.get('crafting')).find(n=>n.dataset[k]===id);
 const work=id=>{const pick=find('refinePick',id);assert(pick&&!pick.disabled);pick.listeners.click();const act=find('refineConfirm',id);assert(act);act.listeners.click();return act;};
 return {...h,s,open,find,work};
}
test('90F eligibility, exact resource cost, comparison, three temper steps and resume',()=>{
 assert(fs.existsSync('assets/equipment/dawnCrystal.svg'));
 const early=forge(80);assert(early.find('refinePick','dawnCrystal').disabled);
 const {g,s,work,find,open,data}=forge(90);
 const guard=work('dawnCrystal');guard.listeners.click();assert.equal(s.refinedSteel,3);
 const i=s.equipmentBag.findIndex(x=>x.id==='dawnCrystal');const item=s.equipmentBag[i];
 assert.equal(s.equipmentBag.filter(x=>x.id==='dawnCrystal').length,1);
 assert.equal(item.spCost,2);assert.equal(item.element,'light');assert.equal(item.accuracy,98);assert.equal(item.skill,null);
 const speed=g.stats().speed,oldWeapon=s.gear.weapon.extra?.speed||0;
 g.equipGear(i);assert.equal(g.stats().speed,speed-oldWeapon+4);
 open();for(let i=0;i<3;i++)work('temperDawnCrystal');
 assert.equal(s.refinedSteel,0);assert.equal(s.gear.weapon.power,18);assert(find('refinePick','temperDawnCrystal').disabled);
 const resumed=game(Object.fromEntries(data));
 resumed.elements.get('practice').listeners.click();
 assert.equal(resumed.g.state.gear.weapon.refinedRank,3);assert(resumed.g.validSaved(resumed.g.state));
});
function fight(choice,slow=false){
 const {g,s,work,math}=forge(90);
 if(choice==='crystal'){work('dawnCrystal');g.equipGear(s.equipmentBag.findIndex(x=>x.id==='dawnCrystal'));}
 else s.gear.weapon={...s.gear.weapon,element:null,spCost:2,accuracy:100};
 g.startBattle('battle',undefined,[g.expandedEnemies.voidLynx]);const b=s.battle,e=b.enemies[0];
 Object.assign(e,{hp:650,maxHp:850,defense:1,resist:1,attack:g.stats().defense+40,speed:slow?999:1});
 b.turn=3;s.sp=g.stats().sp;s.mp=g.stats().mp;s.hp=g.stats().hp;s.shield=0;
 const hp=s.hp,sp=s.sp,mp=s.mp,foe=e.hp;
 math.random=()=>.2;assert(g.resolveTurn(choice==='guard'?{type:'guard'}:{type:'attack',target:0}));
 assert(g.validSaved(s));
 return {damage:hp-s.hp,spent:sp-s.sp,mp:mp-s.mp,foe:foe-e.hp,log:b.log.join('/')};
}
test('forged light weapon provides the existing counter without spending a scroll or preventing damage',()=>{
 const armed=fight('crystal'),plain=fight('plain'),slow=fight('crystal',true),guard=fight('guard');
 assert.equal(armed.spent,2);assert.equal(armed.mp,0);assert.equal(armed.damage,plain.damage);
 assert.match(armed.log,/爪に光が残り/);assert.doesNotMatch(plain.log+slow.log,/爪に光が残り/);
 assert(armed.foe>plain.foe&&guard.damage<armed.damage);
});
