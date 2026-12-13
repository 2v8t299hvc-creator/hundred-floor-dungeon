const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const saveKey='hundred-floor-dungeon-v03',tactic='応援の合図';
const path=(...ids)=>ids.map(id=>({id,rank:1}));
const rally=h=>h.elements.get('commands')?.children.find(n=>n.textContent.startsWith(tactic));
const logs=h=>h.g.state.battle.log.join(' ');
const guard=h=>h.g.resolveTurn({type:'guard'});
function ready(id=0,advanced=false,withJob=true){
 const h=game();const {g}=h;g.startNew(false);g.recruit();g.recruit();g.recruit();g.state.activeAlly=id;
 g.state.jobs.adventure=withJob?path('adventurer','peddler','performer',...(advanced?['minstrel']:[])):[];
 g.startBattle('battle');const s=g.state,e=s.battle.enemies[0];Object.assign(e,{hp:5000,maxHp:5000,attack:16,magic:16,defense:1,resist:1,speed:1000});
 s.hp=g.stats().hp;s.sp=g.stats().sp;s.mp=g.stats().mp;g.drawBattle();return h;
}
test('Rolf answers early, rally mitigates damage, spends SP, and consumes only one use',()=>{
 const h=ready(),{g}=h;const s=g.state,e=s.battle.enemies[0];const hp=s.hp,sp=s.sp;
 assert.match(h.elements.get('jobBattleHint').textContent,/ロルフ：あと2ターン/);
 const btn=rally(h);assert.match(btn.textContent,/SP6/);assert.equal(btn.disabled,false);
 btn.listeners.click();assert.equal(s.battle.turn,2);assert.equal(s.sp,sp-6);assert.ok(e.hp<5000);assert.match(logs(h),/援護攻撃/);
 const control=ready(),other=control.g.state,otherHp=other.hp;guard(control);
 assert.equal(otherHp-other.hp,hp-s.hp,'Rally and standalone guard mitigate identically');
 assert.equal(rally(h).disabled,true);assert.match(rally(h).children[0].textContent,/使用済み/);
 assert.equal(g.resolveTurn({type:'rally'}),false);assert.equal(s.battle.turn,2);
});
test('Minstrel earns a second order, while ordinary supporter timing and legacy saves persist',()=>{
 const h=ready(2,true),{g,data}=h;const s=g.state;
 rally(h).listeners.click();assert.equal(s.shield,8);
 assert.equal(g.validSaved(s),true);assert.equal(JSON.parse(data.get(saveKey)).battle.jobTactics.rallies,1);
 const re=game(Object.fromEntries(data));re.g.drawBattle();
 assert.equal(rally(re).disabled,false);rally(re).listeners.click();
 assert.equal(re.g.state.battle.jobTactics.rallies,2);assert.equal(rally(re).disabled,true);
 const legacy=JSON.parse(data.get(saveKey));delete legacy.battle.jobTactics;
 assert.equal(g.validSaved(legacy),true);assert.ok(game({[saveKey]:JSON.stringify(legacy)}).g.state);
 const old=ready(2,false,false);assert.equal(rally(old),undefined);guard(old);guard(old);
 assert.match(old.elements.get('jobBattleHint').textContent,/盾＋8予定/);
 guard(old);assert.equal(old.g.state.shield,8);
});
test('Finn can be asked early, but cannot skip cooldown or use up an already scheduled heal',()=>{
 const h=ready(1,true),s=h.g.state;
 assert.equal(rally(h).disabled,true);s.hp=Math.floor(h.g.stats().hp*.62);h.g.drawBattle();
 assert.equal(rally(h).disabled,false);rally(h).listeners.click();
 assert.match(logs(h),/フィンの手当て/);assert.equal(s.allies[1].cooldown,4);
 assert.match(rally(h).children[0].textContent,/準備中/);
 s.hp=16;s.allies[1].cooldown=1;h.g.drawBattle();
 assert.match(rally(h).children[0].textContent,/今ターン手当て予定/);
 guard(h);assert.equal(s.allies[1].cooldown,4);assert.equal(s.battle.jobTactics.rallies,1);
});
test('no live companion, SP shortage, and normally scheduled support do not spend an action',()=>{
 const h=ready(0,true),s=h.g.state,sp=s.sp;
 s.allies[0].hp=0;h.g.drawBattle();assert.equal(rally(h).disabled,true);assert.equal(h.g.resolveTurn({type:'rally'}),false);assert.equal(s.sp,sp);
 s.allies[0].hp=60;s.sp=5;h.g.drawBattle();assert.match(rally(h).children[0].textContent,/SPが足りない/);
 assert.equal(h.g.resolveTurn({type:'rally'}),false);s.sp=sp;s.battle.turn=3;h.g.drawBattle();assert.match(rally(h).children[0].textContent,/今ターン支援予定/);
 guard(h);assert.match(logs(h),/援護攻撃/);assert.equal(s.battle.jobTactics?.rallies,undefined);
});
test('the support rehearsal sets up rally and a living ally without spending from the normal save',()=>{
 const h=game(),{g,data}=h;g.startNew(false);const normal=data.get(saveKey);
 g.startNew(true,10,'support');assert.equal(g.state.practicePreset,'support');assert.equal(g.state.activeAlly,0);
 g.step(6);assert.equal(g.state.battle.status,'active');assert.equal(rally(h).disabled,false);
 rally(h).listeners.click();assert.match(logs(h),/ロルフの援護攻撃/);
 assert.equal(g.state.battle.jobTactics.rallies,1);assert.equal(data.get(saveKey),normal);
});

test('companion cards describe support before switching and preserve the one-ally save',()=>{
 const {g,elements,data}=game();g.startNew(true,31,'support');
 const cards=()=>elements.get('allies').children.find(n=>n.className==='support-list').children;
 const prose=n=>[n.textContent,...n.children.map(prose)].join(' ');
 assert.match(prose(cards()[0]),/3ターンごとに攻撃.*同行中/);
 assert.match(prose(cards()[1]),/主人公HP30%以下で手当て/);
 assert.match(prose(cards()[2]),/3ターンごとに盾＋8/);
 const btn=cards()[1].children.at(-1);btn.listeners.click();
 assert.equal(g.state.activeAlly,1);assert.equal(cards().filter(n=>n.dataset.active==='true').length,1);
 const snapshot=JSON.parse(data.get('hundred-floor-dungeon-v03-practice')||[...data.values()].find(v=>v.includes('"activeAlly":1')));
 assert.equal(snapshot.activeAlly,1);
 const stale=cards()[2].children.at(-1);
 g.startBattle('battle');
 stale.listeners.click();assert.equal(g.state.activeAlly,1);
});
