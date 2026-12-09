const assert=require('node:assert/strict'), test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const arm=g=>{g.state.gear.weapon={...g.makeGear('sword'),spCost:1,accuracy:100,element:null};};
const cmd=(elements,prefix)=>elements.get('commands').children.find(n=>n.textContent.startsWith(prefix));
const boss=(g,floor)=>{g.state=g.makeFloor(floor,g.fresh(true));g.step(6);return g.state.battle.enemies[0];};
test('boss flee is hidden and direct use cannot consume a turn; one target attacks with one tap',()=>{
 const {g,elements}=game(),e=boss(g,20),s=g.state;
 arm(g);g.drawBattle();assert.equal(cmd(elements,'逃げる'),undefined);
 const before=JSON.stringify(s);assert.equal(g.resolveTurn({type:'flee'}),false);assert.equal(JSON.stringify(s),before);
 const hp=e.hp;cmd(elements,'攻撃').listeners.click();assert.equal(s.battle.turn,2);assert.ok(e.hp<hp);
});
test('multiple enemies still require illustration selection, including early difficulty pacing',()=>{
 const {g,elements,math}=game();math.random=()=>.2;
 for(const [floor,count] of [[1,1],[3,1],[4,2],[9,2]]){
  g.state=g.makeFloor(floor,g.fresh(true));g.startBattle('battle');assert.equal(g.state.battle.enemies.length,count);
 }
 const e=boss(g,10);assert.equal(e.species,'goblin');arm(g);g.drawBattle();
 cmd(elements,'攻撃').listeners.click();assert.equal(g.state.battle.turn,1);
 const target=elements.get('combatants').children[1].children.find(n=>n.className==='enemy-target');assert.ok(target);
 target.listeners.click();assert.equal(g.state.battle.turn,2);
});
test('all nine elite species cue on turn one and crystal armor affects real damage',()=>{
 const {g}=game();const codes=new Set();
 for(let floor=11;floor<=91;floor+=10){g.state=g.makeFloor(floor,g.fresh(true));g.startBattle('strong');codes.add(g.expandedIntent(g.state.battle.enemies[0]).code);}
 assert.equal(codes.size,9);
 const run=turn=>{g.state=g.makeFloor(11,g.fresh(true));arm(g);g.startBattle('strong');g.state.battle.turn=turn;const e=g.state.battle.enemies[0],hp=e.hp;g.resolveTurn({type:'attack',target:0});return hp-e.hp;};
 assert.ok(run(1)<run(2));
});
test('shell crab screens Koi but not area magic; otter drains stamina unless guarded',()=>{
 const {g,math}=game();
 const pair=(dice)=>{math.random=()=>.2;g.state=g.makeFloor(51,g.fresh(true));arm(g);math.random=()=>dice.shift()??.2;g.startBattle('battle');};
 pair([.8,.4,.55]);assert.equal(g.state.battle.enemies.map(e=>e.species).join(','),'shellCrab,mirrorKoi');
 g.resolveTurn({type:'attack',target:1});assert.ok(g.state.battle.log.some(line=>line.includes('をかばった')));
 pair([.8,.4,.55]);g.cast('water5');assert.ok(!g.state.battle.log.some(line=>line.includes('をかばった')));
 const otter=guard=>{pair([.8,0,.4]);g.state.battle.turn=2;g.state.battle.enemies.forEach(e=>e.attack=e.magic=1);g.resolveTurn(guard?{type:'guard'}:{type:'attack',target:1});return g.state.battle.log.some(l=>l.includes('SPが5減少'));};
 assert.equal(otter(false),true);assert.equal(otter(true),false);
});
test('Naga reflection appears in the short caption, damage animation and detailed log',()=>{
 const {g,elements}=game();const e=boss(g,60);arm(g);g.state.battle.turn=2;e.speed=1;e.hp=e.maxHp=400;
 g.resolveTurn({type:'attack',target:0});
 assert.ok(g.state.battle.log.some(l=>l.includes('反射で主人公に')));
 assert.match(elements.get('battleCaption').textContent,/反射で主人公に/);
 assert.ok(elements.get('heroEffects').children.some(n=>n.textContent.startsWith('反射')));
 assert.equal(g.state.battle.turn,3);
});
test('forge elite resists fire but not water and can be cooled before it acts',()=>{
 const {g}=game();
 const run=id=>{g.startNew(true,71);g.state.activeAlly=null;g.startBattle('strong');const s=g.state,e=s.battle.enemies[0],hp=s.hp;e.hp=e.maxHp=1600;g.cast(id,id==='fire4'?0:undefined);return {dmg:hp-s.hp,hit:e.maxHp-e.hp,log:s.battle.log.join(' ')};};
 const fire=run('fire4'),water=run('water5');
 assert.ok(fire.dmg>water.dmg);assert.ok(fire.hit<water.hit);assert.match(water.log,/燃える炉心を崩した/);
});
