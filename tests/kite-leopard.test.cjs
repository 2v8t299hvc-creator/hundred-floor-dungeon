const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const id='kiteLeopard',name='風帆のジン',normal='hundred-floor-dungeon-v03';
const guard={type:'guard'},attack={type:'attack',target:0},fire={type:'spell',id:'fire1',target:0};
const cue=h=>h.g.expandedIntent(h.e,h.b),logs=h=>h.b.log.join('\n');
function scene(preset='balanced',solo=true){
 const h=game(),{g}=h;g.startNew(true,90,preset,4);g.step(6);
 const s=g.state,b=s.battle,e=b.enemies[0];
 if(solo){s.allies=[];s.activeAlly=null;}
 assert.equal(e.species,id);assert.equal(e.male,true);assert.ok(g.resolveTurn(guard));
 assert.equal(b.turn,2);assert.equal(cue({g,b,e}).code,'kiteLift');
 return {...h,s,b,e};
}
function glide(h,decision){const turn=h.b.turn;assert.ok(h.g.resolveTurn(decision));assert.equal(h.b.turn,turn+1);assert.equal(cue(h).code,'kiteGlide');}
test('draft changes real initiative, then expires after the gliding turn; fast builds need not guard',()=>{
 const a=scene(),b=scene(),c=scene('blade');
 const base=a.g.stats().speed;
 glide(a,guard);glide(b,fire);glide(c,fire);
 assert.equal(a.e.kiteDraft,2);
 assert.match(cue(a).tip,new RegExp('素早さ '+(base+15)+'対25。主人公が先手'));
 assert.match(cue(b).tip,/素早さ \d+対25。ジンが先手/);
 assert.match(cue(c).tip,/主人公が先手/);
 const hpA=a.s.hp,hpB=b.s.hp;
 for(const h of [a,b,c])assert.ok(h.g.resolveTurn(fire));
 assert.ok(hpB-b.s.hp>hpA-a.s.hp);
 assert.match(logs(a),/── ターン3 ──[\s\S]*ファイアを発動。[\s\S]*風帆をかすめて/);
 assert.match(logs(b),/── ターン3 ──[\s\S]*雲切り滑空！[\s\S]*ファイアを発動。/);
 assert.doesNotMatch(logs(b),/風帆をかすめて/);
 assert.equal(cue(a),null);
 for(let j=0;j<3;j++)assert.ok(a.g.resolveTurn(guard));
 glide(a,fire);assert.match(cue(a).tip,/ジンが先手/);
});
test('on equal speed hero goes first; only a hit before the sail works, not a miss or aid',()=>{
 for(const move of [fire,attack,{type:'spell',id:'light1',target:null}]){
  const h=scene();
  for(const k of Object.keys(h.s.gear))h.s.gear[k]=null;
  // Only tie the displayed base speed with the boss after drafting, not its enemy HP or behavior.
  for(const k of Object.keys(h.s.jobs))h.s.jobs[k]=[];
  assert.equal(h.g.stats().speed,10);glide(h,guard);assert.match(cue(h).tip,/25対25。主人公が先手/);
  if(move===attack)h.math.random=()=>.9999;
  assert.ok(h.g.resolveTurn(move));
  if(move===fire)assert.match(logs(h),/風帆をかすめて/);else assert.doesNotMatch(logs(h),/風帆をかすめて/);
 }
});
test('a skipped preparation gives no draft and a preemptive status stops the glide',()=>{
 const a=scene(),b=scene();a.b.stop=1;glide(a,guard);
 assert.equal(a.e.kiteDraft,undefined);assert.match(cue(a).tip,/ジンが先手/);
 glide(b,guard);const before=b.s.hp;
 assert.ok(b.g.resolveTurn({type:'spell',id:'water3',target:0}));
 assert.equal(b.s.hp,before);assert.doesNotMatch(logs(b),/雲切り滑空！/);
});
test('90F stored saves and trials keep the chosen boss, and drafting persists on resume',()=>{
 const h=scene();glide(h,guard);const again=game(Object.fromEntries(h.data));again.elements.get('practice').listeners.click();
 const s=again.g.state,e=s.battle.enemies[0];assert.equal(e.kiteDraft,2);assert.ok(again.g.validSaved(s));
 e.kiteDraft=1;assert.equal(again.g.validSaved(s),false);
 const {g,math,data,elements}=game();g.startNew();math.random=()=>.05;g.state=g.makeFloor(90,g.state);g.save();const raw=data.get(normal);
 const old=game(Object.fromEntries(data));old.math.random=()=>.99;old.g.step(6);assert.equal(old.g.state.battle.enemies[0].species,'skyDragon');
 elements.get('debugFloorOpen').listeners.click();elements.get('debugFloor').value='90';elements.get('debugFloor').listeners.input();
 assert.deepEqual(Array.from(elements.get('debugBoss').children,x=>x.textContent),['天嵐竜ヴァーユ',name,'風針提督マーレ']);
 assert.ok(g.startCopiedTrial(90,JSON.parse(raw),4));g.step(6);
 assert.equal(g.state.battle.enemies[0].species,id);assert.equal(data.get(normal),raw);
});
test('prepared physical and magical builds beat the glider without changing gear or stats',()=>{
 for(const preset of ['blade','scroll']){
  const h=scene(preset,false),{g,s,b}=h;
  for(let i=0;i<34&&b.status==='active';i++){
   const a=cue(h)?.code==='kiteLift'?guard:
    s.hp<g.stats().hp*.60&&s.potions>0?{type:'potion'}:
    s.hp<g.stats().hp*.55&&!g.canCast('light1')?{type:'spell',id:'light1',target:null}:
    preset==='scroll'&&!g.canCast('fire4',0)?{type:'spell',id:'fire4',target:0}:
    s.sp>=4?{type:'smash',target:0}:guard;
   assert.ok(g.resolveTurn(a));
  }
  assert.equal(b.status,'won',preset);
  assert.equal(s.defeatedBosses[90],name);
 }
});
