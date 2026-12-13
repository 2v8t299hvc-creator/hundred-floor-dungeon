const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const core='hundred-floor-dungeon-v03',id='mooncapSage',name='月茸導師オルム';
const fire={type:'spell',id:'fire1',target:0},guard={type:'guard'},wash={type:'spell',id:'water4'};
const logs=b=>b.log.join('\n');
function encounter(preset='scroll'){
 const h=game(),{g}=h;g.startNew(true,40,preset,5);g.step(6);
 const s=g.state,b=s.battle,e=b.enemies[0];s.allies=[];s.activeAlly=null;
 assert.equal(e.species,id);assert.equal(e.male,true);g.resolveTurn(guard);
 assert.equal(b.turn,2);assert.equal(g.expandedIntent(e,b).code,'sageSpore');
 return {...h,s,b,e};
}
function afterSpore(action){
 const h=encounter();h.g.resolveTurn(action);assert.equal(h.b.turn,3);
 assert.equal(h.g.expandedIntent(h.e,h.b),null);
 h.g.resolveTurn(guard);assert.equal(h.b.turn,4);
 return h;
}
test('early guard blocks spores and permits an ordinary weak bloom, poison makes it stronger and then disappears',()=>{
 const clean=afterSpore(guard),poison=afterSpore(fire);assert.equal(clean.s.debuffs.poison,undefined);assert.equal(poison.s.debuffs.poison.remaining,1);
 assert.match(clean.g.expandedIntent(clean.e,clean.b).tip,/今は攻めやすい/);
 assert.match(poison.g.expandedIntent(poison.e,poison.b).tip,/フルウォッシュ/);
 const cHP=clean.s.hp,pHP=poison.s.hp;
 clean.g.resolveTurn(fire);poison.g.resolveTurn(fire);
 assert.ok(pHP-poison.s.hp>2*(cHP-clean.s.hp));
 assert.doesNotMatch(logs(clean.b),/強まった/);assert.match(logs(poison.b),/毒を吸い取り、開花が強まった/);
 assert.equal(poison.s.debuffs.poison,undefined);
 assert.equal(poison.b.turn,5);assert.equal(poison.g.expandedIntent(poison.e,poison.b),null);
});
test('after reloading at T4, actual same-turn cleanse comes before bloom',()=>{
 const h=afterSpore(fire),r=game(Object.fromEntries(h.data));r.elements.get('practice').listeners.click();
 const f=r.g,s=f.state,b=s.battle;assert.equal(s.debuffs.poison.remaining,1);
 // Trial stock is not guaranteed to include the fourth water circle.
 s.levels.water=Math.max(s.levels.water,4);s.scrolls.water4=Math.max(s.scrolls.water4,1);f.save();
 assert.equal(f.resolveTurn(wash),true);assert.equal(s.debuffs.poison,undefined);
 const seq=logs(b);assert.match(seq,/開花の光は弱い/);assert.doesNotMatch(seq,/開花が強まった/);
 assert.ok(seq.lastIndexOf('フルウォッシュを発動')<seq.lastIndexOf('茸月の開花！'));
 assert.ok(f.validSaved(s));
});
test('guard mitigates the infused hit; freeze, stun, slow, stop or defeat prevents absorption',()=>{
 const a=afterSpore(fire),b=afterSpore(fire),hp=a.s.hp;
 a.g.resolveTurn(guard);b.g.resolveTurn(fire);assert.equal(hp-a.s.hp,Math.floor((hp-b.s.hp)/2));
 for(const mode of ['freeze','stun','slow','time stop','defeat']){
   const {g,s,e,b}=afterSpore(fire);
   if(mode==='time stop')b.stop=1;else if(mode==='defeat')e.hp=1;else g.effect(e.effects,mode,1);
   assert.ok(g.resolveTurn(fire));assert.doesNotMatch(logs(b),/開花が強まった|茸月の開花！/);
   if(mode==='time stop')assert.equal(s.debuffs.poison.remaining,1);
 }
 const h=encounter();h.g.effect(h.s.buffs,'devil',1);h.g.resolveTurn(fire);assert.equal(h.s.debuffs.poison,undefined);
});
test('both a weapon path with guard and a spell path can defeat the sage without editing the build',()=>{
 for(const preset of ['blade','scroll']){
  const {g,s,b}=encounter(preset);
  for(let i=0;i<26&&b.status==='active';i++){
    const action=b.turn%5===2||b.turn%5===4&&s.debuffs.poison?guard:
       preset==='scroll'&&!g.canCast('fire1',0)?fire:s.sp>=4?{type:'smash',target:0}:guard;
    assert.ok(g.resolveTurn(action));
  }
  assert.equal(b.status,'won',preset);assert.equal(s.defeatedBosses[40],name);assert.ok(s.hp>0);
 }
});
test('the third slot and loss replay use the authored species, without changing normal saves',()=>{
 const {g,math,elements,data}=game();g.startNew();math.random=()=>.99;
 const s=g.state=g.makeFloor(40,g.state);assert.equal(s.cells[6].encounter,5);g.save();
 assert.equal(game(Object.fromEntries(data)).g.state.cells[6].encounter,5);
 s.hp=1;g.step(6);g.resolveTurn(guard);assert.equal(s.battle.status,'lost');
 const saved=data.get(core);const replay=elements.get('battleActions').children.find(n=>n.textContent==='このボスを試験で再現');
 replay.listeners.click();assert.equal(g.state.battle.enemies[0].species,id);assert.equal(g.state.cells[6].encounter,5);assert.ok(g.validSaved(g.state));assert.equal(data.get(core),saved);
});
test('spore turn offers an MP-and-scroll reflection or an SP-recovering guard; both keep bloom weak',()=>{
 const f=encounter('scroll'),g=encounter('scroll'),plain=encounter('scroll');
 for(const h of [f,g,plain]){
   h.s.sp=0;h.e.speed=999;
   h.s.mp=h.g.stats().mp;h.s.levels.fire=5;h.s.scrolls.fire3=8;
 }
 assert.match(f.g.expandedIntent(f.e,f.b).tip,/火炎の障壁/);
 const oldMP=f.s.mp,oldE=f.e.hp;
 assert.equal(f.g.resolveTurn({type:'spell',id:'fire3'}),true);
 assert.equal(f.s.scrolls.fire3,7);assert.ok(f.s.mp<oldMP&&f.e.hp<oldE);
 assert.match(logs(f.b),/火炎の障壁で反射！/);assert.match(logs(f.b),/胞子を焼き払い、毒を防いだ/);
 assert.equal(g.g.resolveTurn(guard),true);assert.equal(g.s.mp,oldMP);assert.equal(g.s.scrolls.fire3,8);
 assert.ok(g.s.sp>f.s.sp);assert.equal(g.e.hp,oldE);
 assert.equal(plain.g.resolveTurn({type:'spell',id:'earth1'}),true);
 assert.ok(plain.s.debuffs.poison);assert.doesNotMatch(logs(plain.b),/胞子を焼き払い/);
 for(const h of [f,g]){assert.equal(h.s.debuffs.poison,undefined);h.g.resolveTurn(guard);h.g.resolveTurn(fire);assert.match(logs(h.b),/開花の光は弱い/);}
});
test('casting the barrier one turn early or after poison does not cleanse it',()=>{
 const early=encounter();early.b.turn=1;early.s.levels.fire=5;early.s.scrolls.fire3=8;
 assert.ok(early.g.resolveTurn({type:'spell',id:'fire3'}));assert.ok(!early.s.buffs.barrier);
 early.g.resolveTurn(fire);assert.ok(early.s.debuffs.poison);
 const late=afterSpore(fire);late.s.levels.fire=5;late.s.scrolls.fire3=8;
 assert.ok(late.g.resolveTurn({type:'spell',id:'fire3'}));assert.match(logs(late.b),/開花が強まった/);
});
test('spore and poisoned bloom use different decorative files; quiet bloom draws neither',()=>{
 const nodes=n=>[n,...n.children.flatMap(nodes)];
 const hasArt=h=>nodes(h.elements.get('combatants')).some(n=>n.className==='boss-mooncap-pollen');
 assert(hasArt(encounter()));
 assert(hasArt(afterSpore(fire)));
 assert(!hasArt(afterSpore(guard)));
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
 assert.match(html,/\.boss-mooncap-pollen\{[^}]*pointer-events:none/);
 assert.match(html,/\.boss-mooncap-pollen::before\{[^}]*mooncapSage-spores\.svg/);
 assert.match(html,/\[data-sage-phase="infused"\] \.boss-mooncap-pollen::before\{[^}]*mooncapSage-bloom\.svg/);
 assert.match(html,/@media\(prefers-reduced-motion:reduce\)\{\.boss-mooncap-pollen::before,[^{]+\{animation:none\}\}/);
});
