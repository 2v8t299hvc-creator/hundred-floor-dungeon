const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/forgeLizard-ink.webp',old=art.replace('-ink','');
const smoke='assets/visual/expanded/forgeLizard-smoke.svg';
const nodes=n=>[n,...n.children.flatMap(nodes)];
function scene(){
 const {g,elements,data}=game();g.startNew(true,71);g.state.allies=[];g.state.activeAlly=null;
 g.startBattle('battle',undefined,[g.expandedEnemies.forgeLizard,g.expandedEnemies.cinderPig]);return {g,elements,data};
}
test('the forge lizard keeps its identity and new art in both battle and guide, including a legacy battle',()=>{
 assert.equal(fs.readFileSync(art).toString('ascii',8,12),'WEBP');assert(fs.statSync(art).size<110000);assert(fs.existsSync(old));
 assert.match(fs.readFileSync(smoke,'utf8'),/<svg/);
 const {g,data}=scene(),e=g.state.battle.enemies[0];assert.equal(e.male,true);assert.equal(e.profile,'weak');
 assert.equal(e.art,art);e.art=old;g.save();
 const h=game(Object.fromEntries(data));h.elements.get('practice').listeners.click();
 assert(h.g.validSaved(h.g.state));assert.equal(h.g.state.battle.enemies[0].art,old);
 for(const [fn,id] of [['drawBattle','combatants'],['drawFieldGuide','fieldGuideContent']]){
  h.g[fn]();assert(nodes(h.elements.get(id)).some(x=>x.src===art&&x.alt.includes('鍛炉トカゲ')));
 }
});
test('smoke is only the lizard’s actionable weak cue and guard still protects against it',()=>{
 const {g,elements}=scene(),b=g.state.battle,[lizard,pig]=b.enemies;lizard.hp=lizard.maxHp=1000;
 const cues=()=>{g.drawBattle();return nodes(elements.get('combatants')).filter(x=>x.className==='forge-lizard-smoke').length};
 assert.equal(cues(),0);b.turn=3;assert.equal(g.expandedIntent(lizard,b).code,'weak');assert.equal(cues(),1);
 g.effect(lizard.effects,'freeze',1);assert.equal(cues(),0);delete lizard.effects.freeze;
 g.resolveTurn({type:'guard'});assert.equal(cues(),0);assert(!g.state.debuffs.weak);
 b.turn=4;lizard.hp=0;assert.equal(g.expandedIntent(pig,b).code,'cinderScatter');assert.equal(cues(),0);
});

test('wind trades one offensive action for smoke protection only if it hits before the caster',()=>{
 function trial({element=null,slow=false,miss=false,spell=false,guard=false}={}){
  const {g,math}=game();g.startNew(true,71);const s=g.state;s.allies=[];s.activeAlly=null;
  g.startBattle('battle',undefined,[g.expandedEnemies.forgeLizard]);const b=s.battle,e=b.enemies[0];
  Object.assign(e,{hp:900,maxHp:900,speed:slow?999:1,resist:1});b.turn=3;
  s.hp=g.stats().hp;s.shield=0;s.sp=20;s.gear.weapon={...s.gear.weapon,accuracy:miss?1:100,element};
  s.scrolls.wind3=Math.max(1,s.scrolls.wind3);s.levels.wind=Math.max(3,s.levels.wind);s.mp=g.stats().mp;math.random=()=>.4;
  const tip=g.expandedIntent(e).tip,hp=s.hp,amount=s.scrolls.wind3;
  const ok=spell?g.cast('wind3',0):g.resolveTurn(guard?{type:'guard'}:{type:'attack',target:0});
  assert(ok);return {hp:hp-s.hp,enemy:900-e.hp,weak:!!s.debuffs.weak,log:b.log.join(' '),valid:g.validSaved(s),tip,used:amount-s.scrolls.wind3};
 }
 const ordinary=trial(),strike=trial({element:'wind'}),scroll=trial({spell:true}),defend=trial({guard:true});
 assert(ordinary.weak);assert(!strike.weak&&!scroll.weak&&!defend.weak);
 assert(strike.enemy>0&&scroll.enemy>0&&defend.enemy===0);
 assert.equal(strike.hp,ordinary.hp);assert.equal(scroll.hp,0);assert(defend.hp<strike.hp);
 assert.equal(scroll.used,1);assert(strike.valid&&scroll.valid&&defend.valid);
 assert.match(strike.log,/鍛炉の煙を払い/);assert.match(strike.tip,/先に風属性/);
 const late=trial({element:'wind',slow:true}),miss=trial({element:'wind',miss:true});
 assert(late.weak&&miss.weak);assert.match(late.tip,/トカゲが先手/);assert.doesNotMatch(late.log,/鍛炉の煙を払い/);
});
