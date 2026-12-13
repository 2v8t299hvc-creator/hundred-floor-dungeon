const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{game}=require('./rpg-harness.cjs');
const nodes=n=>[n,...n.children.flatMap(nodes)];
test('the two lightweight Harpy drawings are stage-specific and keep the reduced-motion rule',()=>{
 const src=fs.readFileSync('index.html','utf8');
 for(const s of ['loft','dive']){
  const path='assets/visual/effects/stormHarpy-'+s+'.svg',svg=fs.readFileSync(path,'utf8');
  assert(svg.length<4500);assert.match(svg,/viewBox="0 0 580 290" fill="none"/);assert(src.includes("url('"+path+"')"));
 }
 assert.match(src,/@media\(prefers-reduced-motion:reduce\)\{\.boss-harpy-wind::before,\.boss-panorama\[data-harpy-phase="dive"\] \.boss-harpy-wind::before\{animation:none\}\}/);
});
test('the 30F Harpy wind appears upstairs and during the dive, not after landing or interruption',()=>{
 const {g,elements}=game();g.startNew(true,30,'balanced',3);g.state.activeAlly=null;g.step(6);
 const b=g.state.battle,e=b.enemies[0];assert.equal(e.species,'stormHarpy');
 const draw=(phase,wind)=>{g.drawBattle();const n=nodes(elements.get('combatants'));assert.equal(n.find(x=>x.dataset.harpyPhase)?.dataset.harpyPhase,phase);assert.equal(n.some(x=>x.className==='boss-harpy-wind'),wind);};
 draw(undefined,false);b.turn=2;draw('loft',true);b.turn=3;draw('dive',true);
 g.effect(e.effects,'stun',1);draw(undefined,false);e.effects.stun=0;b.turn=4;draw('landing',false);e.landingTurn=4;draw('stagger',false);
});
