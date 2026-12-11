const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {game}=require('./rpg-harness.cjs');
const art='assets/visual/expanded/furnaceMinotaur-ink.webp',old=art.replace('-ink','');
const nodes=n=>[n,...n.children.flatMap(nodes)];
function fight(water=false){
 const h=game(),{g,math}=h;g.startNew(true,71);g.state.allies=[];g.state.activeAlly=null;
 g.startBattle('strong',undefined,[g.expandedEnemies.furnaceMinotaur]);
 const e=g.state.battle.enemies[0];e.attack=25;e.magic=40;e.speed=1;e.hp=e.maxHp=1000;
 g.state.gear.weapon={...g.state.gear.weapon,accuracy:100,element:water?'water':null};g.state.sp=20;math.random=()=>.2;
 return {...h,e,s:g.state};
}
test('furnace minotaur uses the warm replacement sprite in a solo elite battle and encyclopedia with a legacy saved image',()=>{
 assert.equal(fs.readFileSync(art).toString('ascii',8,12),'WEBP');assert(fs.statSync(art).size<120000);assert(fs.existsSync(old));
 const h=fight(),{g,e}=h;assert.equal(e.male,true);assert.equal(e.art,art);
 e.art=old;g.save();const loaded=game(Object.fromEntries(h.data));loaded.elements.get('practice').listeners.click();
 assert(loaded.g.validSaved(loaded.g.state));assert.equal(loaded.g.state.battle.enemies[0].art,old);
 loaded.g.drawBattle();assert(nodes(loaded.elements.get('combatants')).some(x=>x.src===art&&x.alt.includes('炉心ミノタウロス')));
 loaded.g.drawFieldGuide();assert(nodes(loaded.elements.get('fieldGuideContent')).some(x=>x.src===art&&x.alt.includes('炉心ミノタウロス')));
});
test('furnace still telegraphs heat and early water reduces the same strike',()=>{
 const plain=fight(),water=fight(true);
 for(const h of [plain,water]){
  h.g.drawBattle();
  assert(nodes(h.elements.get('combatants')).some(x=>x.textContent.includes('水で冷やす')));
  assert(h.g.resolveTurn({type:'attack',target:0}));
 }
 assert(water.s.hp>plain.s.hp);assert.match(water.s.battle.log.join(' '),/燃える炉心を崩した/);
});
