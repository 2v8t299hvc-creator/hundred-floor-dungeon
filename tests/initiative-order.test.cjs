const {game}=require('./rpg-harness.cjs'),test=require('node:test'),assert=require('node:assert/strict');
function scene(){
 const h=game(),{g,math,elements}=h;g.startNew(true,61);const s=g.state;s.allies=[];s.activeAlly=null;s.mp=40;
 g.startBattle('battle',undefined,[g.expandedEnemies.candleCat,g.expandedEnemies.runeRaven]);const b=s.battle,[cat,raven]=b.enemies;
 for(const e of b.enemies){e.hp=e.maxHp=1000;e.attack=40;e.magic=30;}
 b.turn=4;cat.speed=1;raven.speed=g.stats().speed+50;math.random=()=>.2;
 const labels=()=>{g.drawBattle();return elements.get('turnOrder').children.filter(x=>x.className?.includes('turn-entry')).map(x=>x.textContent);};
 return {...h,s,b,cat,raven,labels};
}
test('the displayed mixed battle order matches the action log; guard and spell work as before',()=>{
 const {g,s,cat,raven,b,labels}=scene();
 assert.deepEqual(labels(),['1 '+raven.name,'2 あなた','3 '+cat.name]);
 assert(g.cast('fire1',0));assert.equal(s.mp,36);
 const lines=b.log;const at=lines.findIndex(x=>x.includes('ファイアを発動'));
 assert(at>=0);assert(lines.slice(0,at).some(x=>x.includes('破魔の呪札')));
});
test('same speed favors hero then original enemy order; unavailable enemies are absent',()=>{
 const {g,s,cat,raven,b,labels,elements}=scene();cat.speed=raven.speed=g.stats().speed;
 assert.deepEqual(labels(),['1 あなた','2 '+cat.name,'3 '+raven.name]);
 raven.effects.stun={remaining:1};assert.deepEqual(labels(),['1 あなた','2 '+cat.name]);
 b.stop=1;assert.deepEqual(labels(),['1 あなた']);
 raven.hp=0;assert.deepEqual(labels(),[]);assert.equal(elements.get('turnOrder').hidden,true);
});
