const test=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./rpg-harness.cjs');
const guard={type:'guard'},rest={type:'rest'},smash={type:'smash',target:0},attack={type:'attack',target:0};
function setup(rank=1,skill='smash',floor=11){
 const h=game(),{g,math}=h;g.startNew(true,floor);const s=g.state;s.allies=[];s.activeAlly=null;
 s.jobs.sword=['swordsman','samurai','oni',...(rank?['juggernaut']:[])].map(id=>({id,rank:id==='juggernaut'?rank:1}));
 s.gear.weapon={...g.makeGear('sword'),power:40,spCost:1,accuracy:100,element:null,bonus:null,skill};
 s.hp=g.stats().hp;s.mp=g.stats().mp;s.sp=9;
 g.startBattle('battle',undefined,[g.expandedEnemies.quartzPangolin]);math.random=()=>.5;const b=s.battle,[e]=b.enemies;
 assert.equal(e.species,'quartzPangolin');Object.assign(e,{hp:1000,maxHp:1000,attack:g.stats().defense+12});
 return {...h,s,b,e};
}
function hit(h,move){
 const hp=h.e.hp,sp=h.s.sp;assert(h.g.resolveTurn(move));assert.equal(sp-h.s.sp,move===smash?4:1);
 return {damage:hp-h.e.hp,log:h.b.log.join(' ')};
}
test('rest before the armored turn turns a risk into armor penetration without adding base damage or cutting SP',()=>{
 const control=setup();control.b.turn=2;
 const standard=hit(control,smash);assert.match(standard.log,/鉱鱗の構えでダメージを軽減/);
 const ranks=[1,2,3].map(rank=>{const h=setup(rank),hp=h.s.hp;assert(h.g.resolveTurn(rest));assert(h.s.hp<hp);assert.equal(h.b.turn,2);
   assert.match(h.elements.get('jobBattleHint').textContent,new RegExp((25+rank*25)+'%'));
   return hit(h,smash);
 });
 assert(ranks[0].damage>standard.damage&&ranks[1].damage>ranks[0].damage&&ranks[2].damage>ranks[1].damage);
 for(const r of ranks)assert.match(r.log,/甲砕きの呼吸：.*突き崩した/);
 const block=setup(),hp=block.s.hp;assert(block.g.resolveTurn(guard));assert(hp-block.s.hp<20);
 assert.doesNotMatch(hit(block,smash).log,/突き崩した/);
});
test('a regular strike, unarmored target, absent job, invalid rest, or waiting a turn cannot penetrate',()=>{
 const a=setup();a.g.resolveTurn(rest);assert.doesNotMatch(hit(a,attack).log,/突き崩した/);
 const b=setup();b.b.turn=2;b.g.resolveTurn(rest);assert.doesNotMatch(hit(b,smash).log,/突き崩した/);
 const c=setup(0);c.g.resolveTurn(rest);assert.doesNotMatch(hit(c,smash).log,/突き崩した/);
 const d=setup();d.s.sp=d.g.stats().sp;assert(!d.g.resolveTurn(rest));assert(!d.b.jobTactics?.heavyRestTurn);
 const e=setup(1,null);e.g.resolveTurn(rest);assert(!e.b.jobTactics?.heavyRestTurn);
});
test('rest posture stays in the current battle save and bails out on invalid future data',()=>{
 const h=setup(2);h.g.resolveTurn(rest);assert.equal(h.b.jobTactics.heavyRestTurn,1);assert(h.g.validSaved(h.s));h.g.save();
 const loaded=game(Object.fromEntries(h.data));loaded.elements.get('practice').listeners.click();
 assert.equal(loaded.g.state.battle.jobTactics.heavyRestTurn,1);
 const invalid=JSON.parse(JSON.stringify(h.s));invalid.battle.jobTactics.heavyRestTurn=3;assert(!h.g.validSaved(invalid));
 const b=loaded.g.state.battle;assert(loaded.g.resolveTurn(smash));assert.match(b.log.join(' '),/突き崩した/);
});
