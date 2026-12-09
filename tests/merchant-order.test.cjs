const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const tree=(rank=1)=>[{id:'adventurer',rank:1},{id:'peddler',rank:1},{id:'merchant',rank}];
const find=(node,id)=>!node||typeof node!=='object'?null:node.id===id?node:node.children.map(c=>find(c,id)).find(Boolean);
const keys='hundred-floor-dungeon-v03';
function market(rank=1,learnt=true){
 const h=game(),{g}=h;g.startNew(false);
 g.state.floor=15;g.state.gold=99;g.state.levels={fire:3,water:2,wind:0,earth:0,light:2,dark:0,time:0};
 g.state.cells[1]={type:'merchant',open:true,used:false,stock:[
  {kind:'scroll',id:'fire2',sold:false},{kind:'scroll',id:'light1',sold:false},
  {kind:'gear',item:g.makeGear('travelerDagger'),sold:false},{kind:'gear',item:g.makeGear('mageStaff'),sold:false},
  {kind:'tool',id:'potion',sold:false},{kind:'tool',id:'tonic',sold:false}
 ]};
 if(learnt)g.state.jobs.adventure=tree(rank);
 g.step(1);
 return h;
}
const picker=h=>find(h.elements.get('shopStock'),'scrollOrderChoice');
const confirm=h=>find(h.elements.get('shopStock'),'scrollOrderConfirm');
const choose=(h,id)=>picker(h).listeners.change({target:{value:id}});
test('special order is exclusive to Merchant and leaves the six regular offers intact',()=>{
 const no=market(1,false);assert.equal(picker(no),undefined);
 const h=market(),c=h.g.state.cells[1];
 assert.equal(c.stock.length,6);
 const ids=picker(h).children.map(x=>x.value);
 assert.ok(ids.includes('water1'));assert.ok(ids.includes('water2'));
 assert.ok(!ids.includes('fire2'),'already on shelf');assert.ok(!ids.includes('fire3'),'beyond this floor');assert.ok(!ids.includes('wind1'),'unlearned');
 assert.equal(confirm(h).disabled,true);
});
test('a paid order grants two scrolls, persists on reload, and cannot be duplicated through stale controls',()=>{
 const h=market(),{g,data}=h,old=g.state.scrolls.water1;let offer={kind:'scroll',id:'water1'};
 const amount=g.shopPrice(offer)+4;
 choose(h,'water1');
 const button=confirm(h);assert.equal(button.textContent,amount+'Gで取り寄せる');button.listeners.click();button.listeners.click();
 assert.equal(g.state.gold,99-amount);assert.equal(g.state.scrolls.water1,old+2);assert.equal(g.state.cells[1].scrollOrder,'water1');
 assert.equal(g.validSaved(g.state),true);assert.equal(picker(h),undefined);
 const re=game(Object.fromEntries(data));assert.ok(re.g.state);re.g.openShop();assert.equal(picker(re),undefined);
 assert.equal(re.g.state.scrolls.water1,old+2);
 assert.equal(JSON.parse(data.get(keys)).cells[1].scrollOrder,'water1');
 const forged=JSON.parse(data.get(keys));forged.cells[1].scrollOrder='water5';assert.equal(g.validSaved(forged),false);
});
test('insufficient funds and a closed shop leave stock and gold unchanged; rank reduces surcharge',()=>{
 for(const rank of [1,3]){
   const h=market(rank),{g}=h,offer={kind:'scroll',id:'water1'},old=g.state.scrolls.water1;
   const price=g.shopPrice(offer)+5-rank;
   g.state.gold=price-1;choose(h,'water1');
   let button=confirm(h);assert.equal(button.disabled,true);assert.match(button.textContent,/金貨不足/);
   button.listeners.click();assert.equal(g.state.gold,price-1);assert.equal(g.state.scrolls.water1,old);
   g.state.gold=price;choose(h,'water1');button=confirm(h);assert.equal(button.disabled,false);
   g.closeShop();button.listeners.click();assert.equal(g.state.gold,price);assert.equal(g.state.scrolls.water1,old);
 }
});
test('the Merchant rehearsal has a real shop at the entrance without modifying ordinary play',()=>{
 const {g,data,elements}=game();g.startNew(false);const normal=data.get(keys);assert.ok(normal);
 for(const f of [1,20,100]){
   g.startNew(true,f,'merchant');assert.equal(g.state.cells[g.state.pos].type,'merchant');assert.equal(g.state.practicePreset,'merchant');
   g.step(g.state.pos);
   assert.equal(elements.get('shopDialog').open,true);assert.ok(find(elements.get('shopStock'),'scrollOrderChoice'));
   assert.equal(g.validSaved(g.state),true);assert.equal(data.get(keys),normal);
 }
});
