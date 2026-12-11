const test=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./rpg-harness.cjs');
function fight(species='voidLynx',slow=false,pair=false){
 const {g,math}=game();g.startNew(true,91);
 const s=g.state;s.allies=[];s.activeAlly=null;
 g.startBattle('battle',undefined,pair?[g.expandedEnemies.voidLynx,g.expandedEnemies[species]]:[g.expandedEnemies[species]]);
 const b=s.battle,e=b.enemies.at(-1);b.turn=pair?4:3;
 for(const x of b.enemies){x.hp=450;x.maxHp=700;x.defense=1;x.resist=1;x.attack=g.stats().defense+32;x.speed=slow?900:1;}
 s.gear.weapon={...s.gear.weapon,accuracy:100};s.hp=g.stats().hp;s.mp=g.stats().mp;s.sp=g.stats().sp;
 math.random=()=>.2;
 return {g,s,b,e,first:e.hp,hp:s.hp};
}
function compare(style,opts={}){
 const {g,s,b,e,first,hp}=fight(opts.species,opts.slow,opts.pair);
 const turn=b.turn,slot=b.enemies.indexOf(e);
 const tip=g.expandedIntent(e).tip;
 if(style==='cast')assert.ok(g.cast('light1',slot));
 else {if(style==='light')s.gear.weapon.element='light';assert.ok(g.resolveTurn(style==='guard'?{type:'guard'}:{type:'attack',target:opts.other?0:slot}));}
 const text=b.log.join(' ');
 return {tip,text,heal:text.match(new RegExp(e.name+'のHPが(\\d+)回復'))?.[1]??'0',loss:hp-s.hp,turn:turn+1,after:e.hp,before:first,valid:g.validSaved(s)};
}
test('void lynx: guard reduces damage while a landed early light attack prevents healing without reducing damage',()=>{
 const normal=compare('attack'),light=compare('light'),guard=compare('guard');
 assert.match(light.tip,/先手の光属性/);
 assert.match(light.text,/爪に光が残り/);
 assert.ok(Number(normal.heal)>0);
 assert.equal(light.heal,'0');
 assert.equal(light.loss,normal.loss);
 assert.ok(guard.loss<light.loss&&Number(guard.heal)<Number(normal.heal));
 assert.equal(light.valid,true);
});
test('light utility scrolls, late hits and light aimed at the other enemy do not prevent healing',()=>{
 const spell=compare('cast'),slow=compare('light',{slow:true}),wrong=compare('light',{species:'voidLynx',pair:true,other:true});
 assert.doesNotMatch(spell.text,/爪に光が残り/);
 assert.ok(Number(spell.heal)>0);
 assert.match(slow.tip,/敵が先手/);
 assert.ok(Number(slow.heal)>0);
 assert.ok(Number(wrong.heal)>0);
 assert.doesNotMatch(slow.text+wrong.text,/爪に光が残り/);
});
test('moon bat life drain is unchanged and remains healable under light',()=>{
 const bat=compare('light',{species:'lunarBat'});
 assert.ok(Number(bat.heal)>0);
 assert.doesNotMatch(bat.text,/爪に光が残り/);
});
