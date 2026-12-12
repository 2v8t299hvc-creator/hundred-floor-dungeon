const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/kirinKnight-ink.webp',old=art.replace('-ink','');
const nodes=n=>[n,...n.children.flatMap(nodes)];
function scene(){
 const {g,elements,data}=game();g.startNew(true,81);g.state.allies=[];g.state.activeAlly=null;
 g.startBattle('strong',undefined,[g.expandedEnemies.kirinKnight]);return {g,elements,data};
}
test('the kirin uses the new art in the battle and guide, without migrating its legacy battle',()=>{
 assert.equal(fs.readFileSync(art).toString('ascii',8,12),'WEBP');
 assert(fs.statSync(art).size<120000);assert(fs.existsSync(old));
 const {g,data}=scene(),e=g.state.battle.enemies[0];
 assert.equal(e.male,true);assert.equal(e.role,'elite');assert.equal(e.profile,'counter');assert.equal(e.art,art);
 e.art=old;g.save();
 const h=game(Object.fromEntries(data));h.elements.get('practice').listeners.click();
 assert(h.g.validSaved(h.g.state));assert.equal(h.g.state.battle.enemies[0].art,old);
 for(const [fn,id] of [['drawBattle','combatants'],['drawFieldGuide','fieldGuideContent']]){
  h.g[fn]();assert(nodes(h.elements.get(id)).some(x=>x.src===art&&x.alt.includes('雲騎キリン')));
 }
});
test('the warm aura matches the actionable thunder cue and does not change the SP counterplay',()=>{
 const set=()=>{const h=scene(),s=h.g.state,b=s.battle,e=b.enemies[0];e.hp=e.maxHp=1000;e.attack=1;e.magic=1;s.sp=10;return {...h,s,b,e};};
 const a=set(),x=set();
 const cue=h=>{h.g.drawBattle();return nodes(h.elements.get('combatants')).filter(z=>z.dataset.kirinReady==='true').length};
 assert.equal(a.g.expandedIntent(a.e,a.b).code,'eliteKirin');assert.equal(cue(a),1);
 a.g.effect(a.e.effects,'freeze',1);assert.equal(cue(a),0);delete a.e.effects.freeze;
 assert(a.g.resolveTurn({type:'guard'}));assert.equal(cue(a),0);
 assert(x.g.resolveTurn({type:'attack',target:0}));
 assert(a.s.sp>x.s.sp);assert(x.b.log.some(z=>z.includes('SP')&&z.includes('4')));
});
