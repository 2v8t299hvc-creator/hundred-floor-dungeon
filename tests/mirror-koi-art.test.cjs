const {test}=require('node:test'),assert=require('node:assert/strict'),{game}=require('./rpg-harness.cjs'),fs=require('node:fs');
const art='assets/visual/expanded/mirrorKoi-ink.webp',old=art.replace('-ink',''),nodes=n=>[n,...n.children.flatMap(nodes)];
const trial=()=>{
 const h=game(),{g,elements:e}=h;
 e.get('monsterTrialOpen').listeners.click();e.get('monsterTrialSelect').value='mirrorKoi';e.get('monsterTrialForm').listeners.submit({preventDefault(){}});
 assert(g.validSaved(g.state));assert.equal(g.state.gear.weapon.element,null);assert.equal(g.state.quickSpells[0],'fire1');
 return h;
};
test('mirror koi art is used in combat and guide while saved identity remains compatible',()=>{
 assert.equal(fs.readFileSync(art).toString('ascii',8,12),'WEBP');assert(fs.existsSync(old));assert(fs.statSync(art).size<130000);
 const h=trial(),{g}=h;
 assert.equal(g.state.floor,51);assert.equal(g.state.battle.enemies[0].art,art);assert(g.state.battle.enemies[0].male);
 const s=game();s.g.startNew(true,51);s.g.startBattle('battle',undefined,[s.g.expandedEnemies.mirrorKoi]);s.g.state.battle.enemies[0].art=old;s.g.save();
 const restored=game(Object.fromEntries(s.data));restored.elements.get('practice').listeners.click();assert(restored.g.validSaved(restored.g.state));
 assert.equal(restored.g.state.battle.enemies[0].art,old);
 restored.g.drawBattle();assert(nodes(restored.elements.get('combatants')).some(x=>x.src===art&&x.alt.includes('鏡鱗ゴイ')));
 restored.g.drawFieldGuide();assert(nodes(restored.elements.get('fieldGuideContent')).some(x=>x.src===art&&x.alt.includes('鏡鱗ゴイ')));
});
test('the glow shows exactly the turns when elemental damage is reduced, even if koi is frozen',()=>{
 function hit(spell,turn,frozen=false){
  const h=trial(),{g,math,elements}=h,s=g.state,b=s.battle,e=b.enemies[0];math.random=()=>.4;
  e.hp=e.maxHp=950;e.speed=1;b.turn=turn;
  if(frozen)g.effect(e.effects,'freeze',1);
  g.drawBattle();const lines=nodes(elements.get('combatants'));
  assert.equal(lines.some(n=>n.dataset.koiShell==='true'),turn===3);
  if(turn===3)assert(lines.some(n=>n.textContent.includes('無属性')));
  if(turn===3&&frozen)assert(lines.some(n=>n.textContent.includes('行動不能でも')));
  assert(g.resolveTurn(spell?{type:'spell',id:'fire1',target:0}:{type:'attack',target:0}));return 950-e.hp;
 }
 const normal=hit(true,2),ward=hit(true,3);
 assert(normal>ward&&ward>0);assert(Math.abs(ward-normal*.6)<1.5);
 assert.equal(hit(false,2),hit(false,3));assert.equal(hit(true,3,true),ward);
});
