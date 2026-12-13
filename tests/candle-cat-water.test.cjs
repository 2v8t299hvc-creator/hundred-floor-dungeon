const {test}=require('node:test'),assert=require('node:assert/strict'),{game}=require('./rpg-harness.cjs');
function fight({element='water',late=false,miss=false,guard=false,slot=0,turn=slot?4:3,spell=false}={}){
 const {g,math}=game();g.startNew(true,61);
 const s=g.state;s.allies=[];s.activeAlly=null;
 g.startBattle('battle',undefined,slot?[g.expandedEnemies.duskWolf,g.expandedEnemies.candleCat]:[g.expandedEnemies.candleCat]);
 const b=s.battle,e=b.enemies[slot];if(slot)b.enemies[0].hp=0;Object.assign(e,{hp:900,maxHp:900,speed:late?999:1,attack:38,resist:1,defense:1});
 b.turn=turn;s.gear.weapon={...s.gear.weapon,element,accuracy:miss?1:100};s.hp=g.stats().hp;s.sp=12;s.shield=0;
 s.levels.water=5;s.scrolls.water5=2;s.mp=g.stats().mp;
 math.random=()=>.4;
 const hp=s.hp,raw=g.expandedIntent(e,b),tip=raw?.tip||'';
 assert(spell?g.cast('water5'):g.resolveTurn(guard?{type:'guard'}:{type:'attack',target:slot}));assert(g.validSaved(s));
 return {damage:hp-s.hp,enemy:e.hp,log:b.log.join(' '),tip,sp:s.sp};
}
test('only an on-time hit from a water weapon can douse the Candle Cat’s spell',()=>{
 const d=fight(),plain=fight({element:null}),late=fight({late:true}),miss=fight({miss:true}),guard=fight({guard:true}),wave=fight({spell:true});
 assert.equal(d.damage,0);assert(d.enemy<900);assert.match(d.log,/燭火が消えた/);assert.match(d.tip,/先に水属性/);
 for(const x of [plain,late,miss,guard,wave])assert.doesNotMatch(x.log,/燭火が消えた/);
 assert.equal(late.damage,plain.damage);assert.equal(miss.enemy,900);assert(miss.damage>0&&wave.damage>0);
 assert(guard.damage>0&&guard.damage<plain.damage);assert(guard.sp>d.sp);assert.match(late.tip,/ネコが先手/);
 assert.equal(fight({slot:1}).damage,0);assert(fight({turn:2}).damage>0);
});
test('Candle Cat is available in the isolated practice room with a usable water weapon',()=>{
 const {g,elements}=game();
 elements.get('monsterTrialOpen').listeners.click();elements.get('monsterTrialSelect').value='candleCat';
 elements.get('monsterTrialForm').listeners.submit({preventDefault(){}});
 assert.equal(g.state.battle.enemies[0].species,'candleCat');assert.equal(g.state.gear.weapon.element,'water');assert(g.validSaved(g.state));
});
