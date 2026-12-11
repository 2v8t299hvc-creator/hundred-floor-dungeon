const test=require('node:test'),assert=require('node:assert/strict'),{game}=require('./rpg-harness.cjs');
function duel({species='runeRaven',first=true,style='fire1',disabled=false,slot=0}={}){
 const {g,math}=game();g.startNew(true,species==='runeRaven'?61:11);const s=g.state;s.allies=[];s.activeAlly=null;
 const data=g.expandedEnemies[species];g.startBattle('battle',undefined,slot?[g.expandedEnemies.candleCat,data]:[data]);const b=s.battle,e=b.enemies.at(-1);b.turn=slot?4:3;
 s.mp=40;s.hp=g.stats().hp-14;e.speed=first?1:g.stats().speed+100;b.enemies.forEach(x=>{x.hp=x.maxHp=1000;x.attack=45;x.magic=63;});
 if(disabled)e.effects.stun={remaining:1};
 const cue=g.expandedIntent(e,b),mp=s.mp,hp=s.hp;math.random=()=>.2;
 if(style==='attack'||style==='guard'||style==='potion')assert(g.resolveTurn({type:style,target:slot}));else assert(g.cast(style,style==='fire1'?slot:undefined));
 return {mp:mp-s.mp,hp:hp-s.hp,tip:cue.tip,code:cue.code,text:b.log.join(' '),valid:g.validSaved(s)};
}
test('raven drains MP only if the hero paid for a scroll before the curse, leaving attack and guard as distinct answers',()=>{
 const early=duel(),late=duel({first:false}),weapon=duel({style:'attack'}),guard=duel({style:'guard'});
 assert.equal(early.mp,8);assert.equal(late.mp,4);assert.equal(weapon.mp,0);assert.equal(guard.mp,0);
 assert.equal(early.hp,late.hp);assert.equal(early.hp,weapon.hp);assert(guard.hp<weapon.hp);
 assert.match(early.tip,/先手。巻物の後/);assert.match(late.tip,/カラスが先手/);
 assert.match(early.text,/呪札が巻物の魔力に反応/);assert.doesNotMatch(late.text+weapon.text,/呪札が巻物の魔力に反応/);assert(early.valid);
});
test('healing scroll still triggers, potion and disable do not; paired second slot and crystal rat keep distinct rules',()=>{
 assert.equal(duel({style:'light1'}).mp,8);assert.equal(duel({style:'potion'}).mp,0);
 assert.equal(duel({disabled:true}).mp,4);
 assert.equal(duel({slot:1}).code,'ravenSeal');assert.equal(duel({slot:1}).mp,8);
 const rat=duel({species:'crystalRat',style:'attack'});assert.equal(rat.code,'sap');assert.equal(rat.mp,4);
});
