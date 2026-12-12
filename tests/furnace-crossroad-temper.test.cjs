const test=require('node:test'),assert=require('node:assert/strict'),{game}=require('./rpg-harness.cjs');
function ready(id,rank=0,steel=1,ore=7){
 const h=game(),{g}=h;g.startNew(false);const s=g.state=g.makeFloor(71,g.state);
 s.refinedSteel=steel;s.ore=ore;
 if(id){
  const d=g.gearDefs[id];s.gear.weapon={id,name:d.name,slot:'weapon',stat:d.stat,power:d.base+d.temperStep*rank,stars:d.stars,spCost:1,accuracy:100,bonus:null,element:null,skill:null,...(rank?{refinedRank:rank}:{})};
 }
 const i=s.cells.findIndex(c=>c.type==='crossroad');g.step(i);return {...h,s,i};
}
const leaf=n=>[n,...n.children.flatMap(leaf)];
test('71F furnace offers exact cost/step to both refined weapons; no repeat or time-spell reset',()=>{
 for(const id of ['galeFoil','seismicHammer']){
  const {g,s,i,data,elements}=ready(id,2,2),w=s.gear.weapon,base=w.power,ore=s.ore;
  assert(leaf(elements.get('crossroadOptions')).some(n=>n.textContent?.includes('精錬 ＋2 → ＋3')));
  assert(g.chooseCrossroad(0));assert.equal(w.power,base+1);assert.equal(w.refinedRank,3);assert.equal(s.ore,ore);assert.equal(s.refinedSteel,1);assert(g.validSaved(s));
  const next=game(Object.fromEntries(data));next.g.step(i);assert(!next.g.chooseCrossroad(0));assert.equal(next.g.state.gear.weapon.refinedRank,3);assert.equal(next.g.state.refinedSteel,1);
  next.g.state=next.g.makeFloor(71,next.g.state);assert(!next.g.state.cells.some(c=>c.type==='crossroad'));
 }
});
test('no materials are spent at the refined rank cap or with no steel; water alternative and basic upgrade stay intact',()=>{
 for(const [rank,steel] of [[3,2],[1,0]]){
  const {g,s,elements}=ready('galeFoil',rank,steel);s.mp=0;const before=JSON.stringify(s);
  assert.equal(elements.get('crossroadOptions').children[0].children[0].disabled,true);
  assert.match(elements.get('crossroadOptions').children[0].children[2].textContent,rank===3?/上限/:/薄明鋼/);
  assert(!g.chooseCrossroad(0));assert.equal(JSON.stringify(s),before);
  const scroll=s.scrolls.water5;assert(g.chooseCrossroad(1));assert(s.mp>0);assert.equal(s.scrolls.water5,scroll+1);assert.equal(s.refinedSteel,steel);
 }
 const {g,s}=ready(null);const w=s.gear.weapon,base=w.power;assert(g.chooseCrossroad(0));assert.equal(w.power,base+3);assert.equal(s.ore,4);assert.equal(s.refinedSteel,1);
});
