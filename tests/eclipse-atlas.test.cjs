const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const guard={type:'guard'},attack={type:'smash',target:0},fire={type:'spell',id:'fire1',target:0},shelter={type:'atlasShelter'};
const id='eclipseAtlas',name='夜環甲カロン',normal='hundred-floor-dungeon-v03';
const shelterButton=h=>h.elements.get('commands').children.find(x=>x.textContent==='灯の陰に入る');
function scene(preset='balanced'){
 const h=game(),{g}=h;g.startNew(true,50,preset,5);g.step(6);
 const s=g.state,b=s.battle,e=b.enemies[0];s.allies=[];s.activeAlly=null;
 assert.equal(e.species,id);assert.equal(e.male,true);g.resolveTurn(guard);
 assert.equal(b.turn,2);assert.equal(g.expandedIntent(e,b).code,'atlasLift');
 return {...h,s,b,e};
}
function wave(action=fire,preset){
 const h=scene(preset);assert.ok(h.g.resolveTurn(action));assert.equal(h.b.turn,3);
 assert.equal(h.g.expandedIntent(h.e,h.b).code,'atlasWave');assert.ok(shelterButton(h));
 return h;
}
test('using the advertised button dodges the lamp wave, recovers at most eight MP, and grants no SP',()=>{
 const h=wave(),{s,g,b,e}=h, hp=s.hp,boss=e.hp,sp=s.sp,mp=s.mp;
 assert.ok(mp<g.stats().mp);shelterButton(h).listeners.click();
 assert.equal(s.hp,hp);assert.equal(e.hp,boss);assert.equal(s.sp,sp);
 assert.equal(s.mp,Math.min(g.stats().mp,mp+8));assert.equal(b.turn,4);assert.equal(shelterButton(h),undefined);
 assert.equal(g.resolveTurn(shelter),false);
 const full=wave(guard);assert.equal(full.s.mp,full.g.stats().mp);assert.ok(full.g.resolveTurn(shelter));
 assert.match(full.b.log.join(' '),/MPは満タン/);
});
test('the same wave remains meaningfully dangerous; guard trades HP for SP',()=>{
 const hit=wave(),block=wave(),dh=hit.s.hp,bh=block.s.hp,bs=block.s.sp;
 hit.g.resolveTurn(fire);block.s.sp-=8;block.g.resolveTurn(guard);
 assert.ok(hit.s.hp<dh);assert.equal(bh-block.s.hp,Math.floor((dh-hit.s.hp)/2));assert.ok(block.s.sp>bs-8);
});
test('persisted lift survives reload; stop, slow, and freeze prevent creation or use of the shelter',()=>{
 const h=wave(),r=game(Object.fromEntries(h.data));r.elements.get('practice').listeners.click();
 const s=r.g.state,e=s.battle.enemies[0];assert.ok(r.g.validSaved(s));assert.ok(shelterButton(r));
 e.atlasLift=3;assert.equal(r.g.validSaved(s),false);e.atlasLift=2;
 for(const effect of ['freeze','stun','slow','stop']){
  for(const prepared of [false,true]){
   const x=prepared?wave():scene();if(effect==='stop')x.b.stop=1;else x.g.effect(x.e.effects,effect,1);
   x.g.drawBattle();assert.equal(shelterButton(x),undefined);assert.equal(x.g.resolveTurn(shelter),false);
   x.g.resolveTurn(guard);
   if(!prepared){assert.equal(x.e.atlasLift,undefined,effect);assert.equal(x.g.expandedIntent(x.e,x.b),null);}
  }
 }
});
test('actual blade and scroll builds can reach victory using the lamp cue',()=>{
 for(const preset of ['blade','scroll']){
  const {g,s,b,e}=scene(preset);
  for(let i=0;i<28&&b.status==='active';i++){
   const code=g.expandedIntent(e,b)?.code;
   const action=code==='atlasWave'?(preset==='blade'&&s.sp<6?guard:shelter):
      preset==='scroll'&&!g.canCast('fire1',0)?fire:s.sp>=4?attack:guard;
   assert.ok(g.resolveTurn(action));
  }
  assert.equal(b.status,'won',preset);assert.equal(s.defeatedBosses[50],name);assert.ok(s.hp>0);
 }
});
test('third slot is selectable, is stable on generation/reload, and replay keeps the exact loser’s boss',()=>{
 const h=game(),{g,math,data,elements}=h;g.startNew();
 const select=elements.get('debugFloor');
 elements.get('debugFloorOpen').listeners.click();select.value='50';select.listeners.input();const boss=elements.get('debugBoss');
 assert.deepEqual(Array.from(boss.children,x=>x.value),['3','4','5']);assert.equal(boss.children[2].textContent,name);
 math.random=()=>.99;const s=g.state=g.makeFloor(50,g.state);assert.equal(s.cells[6].encounter,5);
 s.hp=1;g.save();const r=game(Object.fromEntries(data));r.math.random=()=>0;r.g.step(6);
 assert.equal(r.g.state.battle.enemies[0].species,id);
 g.step(6);g.resolveTurn(guard);assert.equal(s.battle.status,'lost');
 const raw=data.get(normal);elements.get('battleActions').children.find(n=>n.textContent==='このボスを試験で再現').listeners.click();
 assert.equal(g.state.battle.enemies[0].species,id);assert.equal(data.get(normal),raw);
});
