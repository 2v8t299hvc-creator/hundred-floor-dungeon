const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const id='octopusCartographer',name='潮図卿ネリオ',main='hundred-floor-dungeon-v03';
const guard={type:'guard'},fire={type:'spell',id:'fire1',target:0},weapon={type:'smash',target:0};
const allyName='剣士ロルフ',logs=h=>h.b.log.join('\n');
function scene(preset='balanced',hasAlly=true){
 const h=game(),{g}=h;g.startNew(true,60,preset,5);g.step(6);
 const s=g.state,b=s.battle,e=b.enemies[0];
 if(!hasAlly){s.allies=[];s.activeAlly=null;}
 assert.equal(e.species,id);assert.equal(e.male,true);g.resolveTurn(guard);
 assert.equal(b.turn,2);assert.equal(g.expandedIntent(e,b).code,'octopusTrace');
 return {...h,s,b,e};
}
function chart(preset,hasAlly=true){
 const h=scene(preset,hasAlly);assert.ok(h.g.resolveTurn(fire));assert.equal(h.b.turn,3);
 assert.equal(h.g.expandedIntent(h.e,h.b).code,'octopusReach');return h;
}
test('one named companion is marked; attacking allows the 22 damage, guard redirects it and preserves support',()=>{
 const attack=chart(),protect=chart();const target=attack.s.allies[0],body=protect.s.allies[0],hp=attack.s.hp;
 assert.match(attack.g.expandedIntent(attack.e,attack.b).tip,/剣士ロルフ（HP 60\/60）に22/);
 attack.g.resolveTurn(fire);protect.g.resolveTurn(guard);
 assert.equal(target.hp,38);assert.equal(attack.s.allies[1].hp,60);assert.equal(attack.s.hp,hp);
 assert.equal(body.hp,60);assert.ok(protect.s.hp<hp);assert.match(logs(protect),/主人公が剣士ロルフをかばった/);
 for(const h of [attack,protect])assert.match(logs(h),/剣士ロルフの援護攻撃/);
 assert.equal(attack.g.expandedIntent(attack.e,attack.b),null);
});
test('Rally displaces the hit and a solo hero still faces a clear guarded or unguarded strike',()=>{
 const r=chart('support');r.s.activeAlly=2;r.e.octoChart.ally=2;
 // Rolf already supports on the third turn. Request an eligible defensive companion
 // on the eighth turn instead so the ordinary rally restriction remains intact.
 r.b.turn=8;r.e.octoChart.turn=7;
 const ally=r.s.allies[2],sp=r.s.sp;assert.equal(r.g.resolveTurn({type:'rally'}),true);
 assert.equal(ally.hp,ally.maxHp);assert.ok(r.s.sp<sp);assert.match(logs(r),/主人公が守衛ブラムをかばった/);
 const solo=chart('balanced',false),blocked=chart('balanced',false),hp=solo.s.hp;
 assert.equal(solo.e.octoChart.ally,null);assert.match(solo.g.expandedIntent(solo.e,solo.b).tip,/主人公/);
 solo.g.resolveTurn(fire);blocked.g.resolveTurn(guard);
 assert.ok(solo.s.hp<hp);assert.equal(hp-blocked.s.hp,Math.floor((hp-solo.s.hp)/2));
});
test('a marked low-HP companion can fall, but stopped or frozen reaches cannot harm him',()=>{
 const a=chart();a.s.allies[0].hp=10;a.g.resolveTurn(fire);
 assert.equal(a.s.allies[0].hp,0);assert.match(logs(a),/仲間が倒れた/);assert.doesNotMatch(logs(a),/剣士ロルフの援護攻撃/);
 for(const mode of ['freeze','stun','slow','stop']){
  for(const ready of [false,true]){
   const h=ready?chart():scene();if(mode==='stop')h.b.stop=1;else h.g.effect(h.e.effects,mode,1);
   h.g.resolveTurn(fire);assert.equal(h.s.allies[0].hp,60,mode);
   if(!ready){assert.equal(h.e.octoChart,undefined);assert.equal(h.g.expandedIntent(h.e,h.b),null);}
  }
 }
});
test('lock and trial save survive reload; regular slot generation or loss replay does not overwrite the campaign',()=>{
 const a=chart(),r=game(Object.fromEntries(a.data));r.elements.get('practice').listeners.click();
 const s=r.g.state,e=s.battle.enemies[0];assert.equal(e.octoChart.ally,0);assert.match(r.g.expandedIntent(e,s.battle).tip,/剣士ロルフ/);assert.ok(r.g.validSaved(s));
 e.octoChart.ally=9;assert.equal(r.g.validSaved(s),false);
 const {g,math,data,elements}=game();g.startNew();math.random=()=>.99;
 const live=g.state=g.makeFloor(60,g.state);assert.equal(live.cells[6].encounter,5);live.hp=1;g.save();g.step(6);g.resolveTurn(guard);assert.equal(live.battle.status,'lost');
 const raw=data.get(main);elements.get('battleActions').children.find(n=>n.textContent==='このボスを試験で再現').listeners.click();
 assert.equal(g.state.battle.enemies[0].species,id);assert.equal(data.get(main),raw);
});
test('both unmodified prepared builds win with a companion by respecting the reach',()=>{
 for(const preset of ['blade','scroll']){
  const {g,s,b,e}=scene(preset);
  const ally=s.allies[0];
  for(let i=0;i<26&&b.status==='active';i++){
   const action=g.expandedIntent(e,b)?.code==='octopusReach'?guard:preset==='scroll'&&!g.canCast('fire1',0)?fire:s.sp>=4?weapon:guard;
   assert.ok(g.resolveTurn(action));
  }
  assert.equal(b.status,'won',preset);assert.equal(s.defeatedBosses[60],name);assert.equal(ally.hp,60);
 }
});
