const {test}=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./rpg-harness.cjs');
test('compact gear comparison shows actual attack and SP tradeoff, leaving detailed changes and state intact',()=>{
 const {g}=game();g.startNew(true,1);const s=g.state;s.sp=11;
 const w=g.makeGear('sword');Object.assign(w,{power:5,spCost:1,accuracy:95,element:null,skill:null,bonus:null});s.gear.weapon=w;
 const candidate={...w,power:9,spCost:3,accuracy:91,element:'earth',skill:'smash'};
 const before=JSON.stringify(s);
 assert.equal(g.gearComparison(candidate,true),'攻撃 +4 ・ 攻撃SP 1→3 他3');
 assert.match(g.gearComparison(candidate),/通常攻撃SP 1→3（今のSPで 11→3回）/);
 assert.match(g.gearComparison(candidate),/武器属性 無→土/);
 assert.equal(g.gearComparison(w,true),'数値差なし');
 const weaker={...w,power:2};
 assert.equal(g.gearComparison(weaker,true),'攻撃 -3');
 assert.equal(JSON.stringify(s),before);
});
