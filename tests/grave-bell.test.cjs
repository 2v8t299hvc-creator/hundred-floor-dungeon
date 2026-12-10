const test=require('node:test'), assert=require('node:assert/strict');
const {game}=require('./rpg-harness.cjs');
const saveKey='hundred-floor-dungeon-practice-v03';
function pair(){
 const h=game(),{g,math}=h;
 g.startNew(true,61);
 g.state.allies=[];g.state.activeAlly=null;
 const rolls=[.99,.99,.01];math.random=()=>rolls.shift()??.2;
 g.startBattle('battle');
 const b=g.state.battle,[hyena,wolf]=b.enemies;
 assert.equal(hyena.species,'tombHyena');
 assert.equal(wolf.species,'duskWolf');
 hyena.attack=hyena.magic=1;
 hyena.hp=hyena.maxHp=250;
 h.data.delete(saveKey);
 wolf.hp=1;
 return {...h,b,hyena,wolf};
}
function dropWolf(h){
 const {g,b,hyena,wolf}=h;
 assert.equal(g.expandedIntent(hyena),null);
 assert.ok(g.cast('fire1',1));
 assert.equal(wolf.hp,0);assert.equal(b.turn,2);
 assert.equal(b.graveBellUsed,undefined);
 assert.ok(g.validSaved(g.state));
 assert.equal(g.expandedIntent(hyena).code,'graveBell');
 assert.match(g.expandedIntent(hyena).tip,/宵闇オオカミ.*25%/);
}
test('bell forecasts only after a knockout and revives once without a same-turn enemy action or second reward',()=>{
 const h=pair(),{g,b,wolf,hyena}=h;dropWolf(h);
 const wolfMoves=b.log.filter(l=>l.startsWith(wolf.name)&&/が攻撃|：/.test(l)).length;
 const xp=g.state.xp;
 assert.ok(g.resolveTurn({type:'guard'}));
 assert.equal(wolf.hp,Math.ceil(wolf.maxHp*.25));
 assert.equal(b.graveBellUsed,true);
 assert.equal(b.graveBellPlan,undefined);
 assert.equal(b.log.filter(l=>l.startsWith(wolf.name)&&/が攻撃|：/.test(l)).length,wolfMoves);
 assert.equal(g.state.xp,xp);
 assert.match(b.log.join(' '),/よみがえった。このターンは動かない/);
 wolf.hp=1;g.cast('fire1',1);
 assert.equal(b.graveBellPlan,undefined);
 hyena.hp=1;g.cast('fire1',0);
 assert.equal(b.status,'won');
 assert.equal(g.state.xp-xp,hyena.reward+wolf.reward);
 assert.ok(g.validSaved(g.state));
});
test('an intentional targeted fire hit interrupts through save/reload; plain non-lethal hit does not',()=>{
 const h=pair();dropWolf(h);
 const d=game(Object.fromEntries(h.data));
 d.elements.get('practice').listeners.click();
 const {g}=d,b=g.state.battle,[hyena,wolf]=b.enemies;
 assert.equal(g.expandedIntent(hyena).code,'graveBell');
 assert.ok(g.cast('fire1',0));assert.ok(hyena.hp>0);
 assert.equal(b.graveBellUsed,true);assert.equal(wolf.hp,0);
 assert.match(b.log.join(' '),/鐘を封じた/);
 assert.doesNotMatch(b.log.join(' '),/よみがえった/);
 assert.ok(g.validSaved(g.state));
 const n=pair();dropWolf(n);
 n.g.state.gear.weapon={...n.g.makeGear('sword'),power:8,spCost:1,accuracy:100,element:null};
 delete n.b.jobTactics;
 assert.ok(n.g.resolveTurn({type:'attack',target:0}),JSON.stringify(n.b.log));
 assert.ok(n.hyena.hp>0);assert.ok(n.wolf.hp>0,JSON.stringify(n.b.log));
});
test('wrong plan indices, escaped targets, and already used plans fail save validation',()=>{
 const h=pair();dropWolf(h);
 const fresh=()=>JSON.parse(h.data.get(saveKey));
 for(const mutate of [
   b=>b.graveBellPlan=[0,0],b=>b.graveBellPlan=[0,9],b=>b.graveBellUsed=true,
   b=>b.enemies[1].escaped=true,b=>b.enemies[1].hp=1,b=>b.graveBellPlan=[1,0]
 ]){
   const s=fresh();mutate(s.battle);assert.equal(h.g.validSaved(s),false);
 }
 const s=fresh();delete s.battle.graveBellPlan;assert.ok(h.g.validSaved(s));
 const r=pair();r.wolf.hp=0;r.wolf.escaped=true;
 assert.ok(r.g.resolveTurn({type:'guard'}));assert.equal(r.b.graveBellPlan,undefined);
});

test('wind dismissal cannot produce a grave; freeze defers a real resurrection and nothing loops after losing the bell',()=>{
 const dismissed=pair();assert.ok(dismissed.g.cast('wind4',1));
 assert.equal(dismissed.wolf.escaped,true);
 assert.equal(dismissed.b.graveBellPlan,undefined);
 assert.ok(dismissed.g.resolveTurn({type:'guard'}));assert.doesNotMatch(dismissed.b.log.join(' '),/よみがえった/);
 const h=pair();dropWolf(h);
 assert.ok(h.g.cast('water3',0));
 assert.equal(h.wolf.hp,0);assert.equal(h.b.graveBellUsed,undefined);assert.ok(h.b.graveBellPlan);
 assert.match(h.b.log.join(' '),/凍結/);
 for(let i=0;i<3&&h.wolf.hp===0;i++)assert.ok(h.g.resolveTurn({type:'guard'}));
 assert.ok(h.wolf.hp>0);assert.equal(h.b.graveBellUsed,true);
 h.wolf.hp=1;assert.ok(h.g.cast('fire1',1));
 assert.equal(h.b.graveBellPlan,undefined);
 assert.equal(h.b.log.filter(l=>l.includes('よみがえった')).length,1);
});

test('old duo saves show the updated hyena in battle and guide without changing its partner or bell',()=>{
 const h=pair();h.hyena.art='assets/visual/expanded/tombHyena.webp';dropWolf(h);h.g.save();
 const r=game(Object.fromEntries(h.data));r.elements.get('practice').listeners.click();
 const {g,elements}=r,b=g.state.battle,[e,w]=b.enemies;
 const art='assets/visual/expanded/tombHyena-ink.webp';
 const children=n=>[n,...n.children.flatMap(children)];
 assert.equal(e.art,h.hyena.art);assert.equal(w.species,'duskWolf');
 assert.ok(children(elements.get('combatants')).some(x=>x.src===art&&x.alt.includes('墓灯ハイエナ')));
 assert.ok(children(elements.get('combatants')).some(x=>x.src===w.art&&x.alt.includes('宵闇オオカミ')));
 g.drawFieldGuide();
 assert.ok(children(elements.get('fieldGuideContent')).some(x=>x.src===art&&x.alt.includes('墓灯ハイエナ')));
 assert.equal(g.expandedIntent(e).code,'graveBell');
 assert.ok(g.cast('fire1',0));assert.equal(w.hp,0);assert.equal(b.graveBellUsed,true);
});
