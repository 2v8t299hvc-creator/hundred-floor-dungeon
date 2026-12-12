const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const species='ibisArchivist',name='朱典官イザル',campaign='hundred-floor-dungeon-v03';
const guard={type:'guard'},strike={type:'attack',target:0},spell=(id,target=null)=>({type:'spell',id,target});
const cue=x=>x.g.expandedIntent(x.e,x.b),log=x=>x.b.log.join('\n');
function scene(preset='balanced'){
 const h=game(),{g}=h;g.startNew(true,70,preset,4);g.step(6);
 assert.equal(g.state.battle.enemies[0].species,species);
 const s=g.state,b=s.battle,e=b.enemies[0];
 assert.equal(e.male,true);g.resolveTurn(guard);
 assert.equal(b.turn,2);assert.equal(cue({g,b,e}).code,'ibisRead');
 return {...h,s,b,e};
}
function cast(h,a){
 const hp=h.s.hp,ehp=h.e.hp;
 assert.ok(h.g.resolveTurn(a));
 return {harm:hp-h.s.hp,dealt:ehp-h.e.hp,log:log(h)};
}
test('only a committed rank 3+ spell strengthens the late spell, even non-damaging scrolls',()=>{
 const a=scene(),b=scene(),c=scene(),d=scene(),j=scene();
 const strong=cast(a,spell('earth3')),rank4=cast(b,spell('fire4',0)),low=cast(c,spell('dark2')),rank1=cast(d,spell('fire1',0)),blade=cast(j,strike);
 assert.ok(strong.harm>low.harm*1.5);
 assert.equal(rank4.harm,strong.harm);assert.equal(blade.harm,low.harm);assert.equal(low.harm,rank1.harm);
 assert.ok(rank4.dealt>rank1.dealt);assert.match(rank4.log,/フレイムピラーを発動。[\s\S]*第4級の魔力に禁書が反応/);
 assert.match(strong.log,/第3級の魔力に禁書が反応/);
 assert.doesNotMatch(low.log+rank1.log+blade.log,/禁書が反応/);
 assert.equal(cue(a),null);
});
test('an invalid cast does not advance, and a high spell on a closed page is not punished',()=>{
 const h=scene();h.s.scrolls.fire4=0;
 assert.equal(h.g.resolveTurn(spell('fire4',0)),false);assert.equal(h.b.turn,2);
 const before=h.s.hp;h.g.resolveTurn(guard);assert.ok(h.s.hp<before);
 h.s.scrolls.fire4=1;cast(h,spell('fire4',0));
 assert.doesNotMatch(log(h),/禁書が反応/);
});
test('a rank 3+ cast that freezes, stops, or defeats Izzal prevents the reading outright',()=>{
 for(const next of [spell('water3',0),spell('time4'),spell('fire4',0)]){
  const h=scene();if(next.id==='fire4')h.e.hp=1;
  const r=cast(h,next);assert.equal(r.harm,0);
  assert.doesNotMatch(r.log,/禁章の読誦|禁書が反応/);
 }
});
test('70F preserves existing Set and offers Izzal in trials without altering the campaign',()=>{
 const {g,data,math,elements}=game();g.startNew();
 math.random=()=>.1;g.state=g.makeFloor(70,g.state);g.save();const before=data.get(campaign);
 const old=game(Object.fromEntries(data));old.math.random=()=>.99;old.g.step(6);
 assert.equal(old.g.state.battle.enemies[0].species,'sealAnubis');
 elements.get('debugFloorOpen').listeners.click();
 elements.get('debugFloor').value='70';elements.get('debugFloor').listeners.input();
 const choice=elements.get('debugBoss');assert.deepEqual(Array.from(choice.children,o=>o.textContent),['封印神官セト',name,'鐘楼の石工ドルム']);
 choice.value='4';elements.get('debugFloorForm').listeners.submit({preventDefault(){}});g.step(6);
 assert.equal(g.state.battle.enemies[0].species,species);assert.equal(data.get(campaign),before);assert.ok(g.validSaved(g.state));
 g.resolveTurn(guard);const restore=game(Object.fromEntries(data));restore.elements.get('practice').listeners.click();
 assert.equal(restore.g.state.battle.enemies[0].species,species);
 assert.match(restore.g.expandedIntent(restore.g.state.battle.enemies[0],restore.g.state.battle).tip,/第3級以上/);
});
test('both prepared paths win by spending larger scrolls outside the reading',()=>{
 for(const preset of ['blade','scroll']){
  const h=scene(preset),{g,s,b}=h;
  for(let i=0;i<32&&b.status==='active';i++){
   const open=cue(h)?.code==='ibisRead';
   const a=preset==='scroll'&&!open&&!g.canCast('fire4',0)?spell('fire4',0):
     preset==='scroll'&&!g.canCast('fire1',0)?spell('fire1',0):
     s.hp<g.stats().hp*.60&&!g.canCast('light1')?spell('light1'):
     s.sp>=5?strike:guard;
   assert.ok(g.resolveTurn(a),preset);
  }
  assert.equal(b.status,'won',preset);assert.equal(s.defeatedBosses[70],name);
 }
});

test('Izzal has an updated panoramic sprite in both battle and the guide, including old saves',()=>{
 const fs=require('node:fs'),path='assets/visual/expanded/ibisArchivist-ink-wide.webp',old=path.replace('-ink','');
 assert.equal(fs.readFileSync(path).toString('ascii',8,12),'WEBP');assert(fs.existsSync(old));assert(fs.statSync(path).size<180000);
 const h=scene();assert.equal(h.e.art,path);h.e.art=old;h.g.save();
 const r=game(Object.fromEntries(h.data));r.elements.get('practice').listeners.click();
 const nodes=n=>[n,...n.children.flatMap(nodes)];
 assert(r.g.validSaved(r.g.state));assert.equal(r.g.state.battle.enemies[0].art,old);
 const b=r.g.state.battle,e=b.enemies[0],combat=()=>nodes(r.elements.get('combatants'));
 r.g.drawBattle();assert(combat().some(x=>x.src===path&&x.alt.includes(name)));
 assert(combat().some(x=>x.dataset.ibisPhase==='open'));
 r.g.effect(e.effects,'freeze',1);r.g.drawBattle();assert(!combat().some(x=>x.dataset.ibisPhase==='open'));
 delete e.effects.freeze;b.turn=3;r.g.drawBattle();assert(!combat().some(x=>x.dataset.ibisPhase==='open'));
 r.g.drawFieldGuide();assert(nodes(r.elements.get('fieldGuideContent')).some(x=>x.src===path&&x.alt.includes(name)));
});
