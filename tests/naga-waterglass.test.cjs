const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{game}=require('./rpg-harness.cjs');
const path='assets/visual/effects/mirrorNaga-waterglass.svg';
const nodes=n=>[n,...n.children.flatMap(nodes)];
test('the dedicated reflection art is transparent, lightweight and stops moving with reduced motion',()=>{
 const svg=fs.readFileSync(path,'utf8'),h=fs.readFileSync('index.html','utf8');
 assert.match(svg,/viewBox="0 0 580 290" fill="none"/);assert(svg.length<5000);assert(h.includes("url('"+path+"')"));
 assert.match(h,/@media\(prefers-reduced-motion:reduce\)\{\.boss-mirror-sheen::before\{animation:none\}\}/);
});
test('Waterglass is shown only for a live, unused reflection on the real Naga boss',()=>{
 const {g,elements}=game();
 g.startNew(true,60,'balanced',3);g.state.activeAlly=null;g.step(6);
 const b=g.state.battle,e=b.enemies[0];assert.equal(e.species,'mirrorNaga');
 const draw=has=>{g.drawBattle();assert.equal(nodes(elements.get('combatants')).some(x=>x.className==='boss-mirror-sheen'),has);};
 draw(false);
 b.turn=2;draw(true);
 e.counterTurn=2;draw(false);
 e.counterTurn=0;g.effect(e.effects,'stun',1);draw(false);
});
