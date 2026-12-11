const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/prismRam-ink.webp',old=art.replace('-ink','');
const nodes=n=>[n,...n.children.flatMap(nodes)];
function scene(element=null){
 const h=game(),{g,math}=h;g.startNew(true,11);g.state.allies=[];g.state.activeAlly=null;
 g.startBattle('strong',undefined,[g.expandedEnemies.prismRam]);const s=g.state,b=s.battle,e=b.enemies[0];
 s.gear.weapon={...s.gear.weapon,power:50,element,accuracy:100};
 e.hp=e.maxHp=650;math.random=()=>.2;g.drawBattle();return {...h,s,b,e};
}
test('new ram art replaces only visual references, including legacy battle saves and the field guide',()=>{
 assert.equal(fs.readFileSync(art).toString('ascii',8,12),'WEBP');assert(fs.statSync(art).size<110000);assert(fs.existsSync(old));
 const h=scene();assert(h.e.male);assert.equal(h.e.art,art);h.e.art=old;
 h.g.save();const back=game(Object.fromEntries(h.data));back.elements.get('practice').listeners.click();
 assert(back.g.validSaved(back.g.state));
 for(const key of ['combatants','fieldGuideContent']){
  if(key==='fieldGuideContent')back.g.drawFieldGuide();
  assert(nodes(back.elements.get(key)).some(n=>n.src===art&&n.alt.includes('晶角の山羊騎士')));
 }
});
test('the red rim marks the real armor phase, not the next attack, and the guard/element rules are unchanged',()=>{
 const neutral=scene(),fire=scene('fire'),frozen=scene();
 for(const h of [neutral,fire]){
  const marked=()=>nodes(h.elements.get('combatants')).some(n=>n.dataset.ramArmor==='ready');
  assert(marked());assert.equal(h.g.expandedIntent(h.e,h.b).code,'eliteArmor');
  assert(h.g.resolveTurn({type:'attack',target:0}));
  assert(!marked());
 }
 frozen.e.effects.freeze={remaining:1,max:1};frozen.g.drawBattle();
 assert(nodes(frozen.elements.get('combatants')).some(n=>n.dataset.ramArmor==='ready'));
 assert(fire.e.hp<neutral.e.hp);
 assert.match(neutral.b.log.join(' '),/構え/);
});
