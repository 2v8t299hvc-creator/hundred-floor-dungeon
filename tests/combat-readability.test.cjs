const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const go=(h,id)=>h.elements.get(id);
const read=n=>n&&typeof n==='object'?[n,...n.children.flatMap(read)]:[];
const text=n=>read(n).map(x=>x.textContent).join(' ');
const targets=h=>read(go(h,'combatants')).filter(n=>n.className==='enemy-target');
function two(){
 const h=game(),{g,math}=h;g.startNew(true,51);
 let rolling=[.8,.2,.7];math.random=()=>rolling.shift()??.2;g.startBattle('battle');g.drawBattle();
 assert.equal(g.state.battle.enemies.length,2);return h;
}
test('all ineligible enemies disable the shortcut and the normal spell list without spending a turn',()=>{
 const h=two(),{g}=h,s=g.state,stock=s.scrolls.wind3;
 s.battle.enemies.forEach(e=>e.effects.stunResist={remaining:2});
 g.assignQuickSpell(0,'wind3');g.drawBattle();
 const shortcut=go(h,'quickCasts').children[0];assert.equal(shortcut.disabled,true);assert.match(text(shortcut),/気絶耐性/);
 shortcut.listeners.click();assert.equal(s.battle.turn,1);assert.equal(s.scrolls.wind3,stock);
 go(h,'commands').children.find(c=>c.textContent==='スキル').listeners.click();
 const menu=go(h,'skillMenu');read(menu).find(c=>c.textContent==='風 Lv.5').listeners.click();
 const spell=read(menu).find(c=>c.textContent==='気絶耐性があります');assert.equal(spell.disabled,true);
 assert.equal(targets(h).length,0);assert.equal(s.battle.turn,1);
});
test('mixed resistance keeps illustration selection, identifies the valid count, and cancel spends nothing',()=>{
 const h=two(),{g}=h,s=g.state,stock=s.scrolls.wind3,mp=s.mp;
 s.battle.enemies[0].effects.stunResist={remaining:2};g.assignQuickSpell(0,'wind3');g.drawBattle();
 const pick=()=>go(h,'quickCasts').children[0];assert.match(text(pick()),/対象 1\/2体/);
 pick().listeners.click();let cards=targets(h);assert.equal(cards.length,2);assert.equal(cards[0].disabled,true);assert.equal(cards[1].disabled,false);
 go(h,'battleTargets').children.find(n=>n.textContent==='戻る').listeners.click();
 assert.equal(s.battle.turn,1);assert.equal(s.scrolls.wind3,stock);assert.equal(s.mp,mp);
 pick().listeners.click();cards=targets(h);cards[1].listeners.click();
 assert.equal(s.battle.turn,2);assert.equal(s.scrolls.wind3,stock-1);
});
test('50F readable turn order matches engine ties, timeskip and actual blocked actions',()=>{
 const h=game(),{g}=h;g.startNew(true,50);g.step(6);
 const b=g.state.battle,enemy=b.enemies[0],cards=go(h,'combatants');
 b.turn=4;enemy.speed=g.stats().speed;g.drawBattle();
 assert.match(text(cards),/主人公が先に動く/);assert.match(text(cards),/予兆：/);
 enemy.speed+=1;g.drawBattle();assert.match(text(cards),/敵が先に動く/);
 enemy.effects.freeze={remaining:2};g.drawBattle();assert.match(text(cards),/凍結：このターン行動できない/);assert.doesNotMatch(text(cards),/予兆：/);
 g.resolveTurn({type:'guard'});assert.match(b.log.join(' '),/は行動不能/);
 b.stop=1;g.drawBattle();assert.match(text(cards),/時間停止：このターン行動できない/);
});
test('enemy defenses still appear when stunned, but a skipped-hit forecast does not look like a pending attack',()=>{
 const h=game(),{g}=h;g.startNew(true,50);g.step(6);
 const b=g.state.battle,e=b.enemies[0],cards=go(h,'combatants');
 b.turn=2;e.effects.slow={remaining:2};e.slowCount=0;g.drawBattle();
 assert.match(text(cards),/スロウ：このターン行動できない/);
 assert.match(text(cards),/状態：月蝕の薄幕/);
 g.resolveTurn({type:'guard'});assert.match(b.log.join(' '),/スロウで行動できない/);
 g.drawBattle();assert.doesNotMatch(text(cards),/スロウ：このターン行動できない/);
});
test('the Goblin Family presents three tappable illustrations with the three-target layout',()=>{
 const h=game(),{g}=h;g.startNew(true,10);g.state.cells[6].encounter=0;g.step(6);
 const group=go(h,'combatants');assert.equal(group.dataset.enemyCount,'3');
 go(h,'commands').children.find(n=>n.textContent.startsWith('攻撃（SP')).listeners.click();
 assert.equal(targets(h).length,3);assert.ok(targets(h).every(n=>!n.disabled));assert.match(text(group),/先に動く/);
});

test('target toolbar shows the pending attack or spell and cancellation preserves the combat state',()=>{
 const h=two(),{g}=h,s=g.state,b=s.battle,toolbar=go(h,'battleTargets'),commands=go(h,'commands');
 const cancel=()=>toolbar.children.find(n=>n.textContent==='戻る').listeners.click();
 commands.children.find(n=>n.dataset.battleAttack).listeners.click();
 assert.match(text(toolbar),/攻撃の対象.*敵のイラストをタップ/);
 assert.equal(commands.children.length,0);
 assert.equal(go(h,'battleActions').children.length,0);
 assert.equal(targets(h).length,2);
 cancel();assert.equal(toolbar.children.length,0);
 assert.equal(b.turn,1);
 commands.children.find(n=>n.dataset.battleSkills).listeners.click();
 const fire=()=>read(go(h,'skillMenu')).find(n=>n.dataset.battleSpell==='fire1');
 const before=[s.mp,s.sp,s.scrolls.fire1];
 fire().listeners.click();assert.match(text(toolbar),/ファイアの対象/);
 cancel();assert.ok(fire());
 assert.deepEqual([s.mp,s.sp,s.scrolls.fire1],before);assert.equal(b.turn,1);
 fire().listeners.click();targets(h)[1].listeners.click();
 assert.equal(toolbar.children.length,0);assert.equal(b.turn,2);
 assert.equal(s.scrolls.fire1,before[2]-1);
});

test('the spell sheet preserves its selected scroll on cancel and provides the same guard as battle commands',()=>{
 const h=two(),{g}=h,s=g.state,b=s.battle,commands=go(h,'commands'),quick=go(h,'quickCasts'),menu=go(h,'skillMenu');
 const spell=()=>read(menu).find(n=>n.dataset.battleSpell==='fire1');
 const open=()=>commands.children.find(n=>n.dataset.battleSkills).listeners.click();
 const close=()=>read(menu).find(n=>n.dataset.skillClose).listeners.click();
 const noCost={mp:s.mp,fire:s.scrolls.fire1,turn:b.turn};
 open();assert.equal(commands.inert,true);assert.ok(commands.classList.contains('hide'));assert.ok(quick.classList.contains('hide'));
 spell().listeners.click();assert.equal(targets(h).length,2);
 go(h,'battleTargets').children.find(n=>n.textContent==='戻る').listeners.click();
 assert.ok(spell());assert.equal(commands.inert,true);
 close();assert.equal(commands.inert,false);assert.ok(!commands.classList.contains('hide'));
 assert.deepEqual({mp:s.mp,fire:s.scrolls.fire1,turn:b.turn},noCost);
 open();
 s.sp-=10;
 const guard=read(menu).find(n=>n.dataset.skillGuard);
 guard.listeners.click();
 assert.equal(b.turn,2);assert.equal(s.scrolls.fire1,noCost.fire);assert.equal(s.mp,noCost.mp);
 assert.match(b.log.join(' '),/ガード！ 被ダメージを半減、SP/);
 assert.equal(read(menu).find(n=>n.dataset.skillGuard),undefined);
 assert.equal(commands.inert,false);assert.ok(!commands.classList.contains('hide'));
 guard.listeners.click();assert.equal(b.turn,2);
});

test('compact target names mirror art eligibility and spend exactly one valid action',()=>{
 const h=two(),{g}=h,s=g.state,b=s.battle,toolbar=go(h,'battleTargets');
 s.allies=[];s.activeAlly=null;b.enemies.forEach(e=>{e.hp=e.maxHp=1000;e.speed=1;});
 b.enemies[0].effects.stunResist={remaining:2};g.assignQuickSpell(0,'wind3');g.drawBattle();
 const shortcut=()=>go(h,'quickCasts').children[0], names=()=>read(toolbar).filter(n=>n.dataset?.targetName!==undefined),initial=s.scrolls.wind3;
 shortcut().listeners.click();const [blocked,active]=names();
 assert.equal(blocked.disabled,true);assert.match(text(blocked),/気絶耐性/);
 blocked.listeners.click();assert.equal(b.turn,1);assert.equal(s.scrolls.wind3,initial);
 toolbar.children.find(n=>n.textContent==='戻る').listeners.click();
 active.listeners.click();assert.equal(b.turn,1);
 shortcut().listeners.click();const [x,valid]=names();assert.equal(valid.disabled,false);
 valid.listeners.click();assert.equal(b.turn,2);assert.equal(s.scrolls.wind3,initial-1);
 assert.equal(b.enemies[0].hp,1000);assert.ok(b.enemies[1].hp<1000);
 valid.listeners.click();assert.equal(b.turn,2);
});

test('single panoramic boss has a named target and can still be targeted by art',()=>{
 const h=game(),{g}=h;g.startNew(true,10);g.state.cells[6].encounter=1;g.step(6);
 const s=g.state,b=s.battle,commands=go(h,'commands'),toolbar=go(h,'battleTargets');
 assert.equal(b.enemies.length,1);const enemy=b.enemies[0];assert.equal(enemy.species,'slimeKing');
 s.allies=[];s.activeAlly=null;enemy.hp=enemy.maxHp=1000;g.drawBattle();
 const openFire=()=>{commands.children.find(n=>n.dataset.battleSkills).listeners.click();read(go(h,'skillMenu')).find(n=>n.dataset.battleSpell==='fire1').listeners.click();};
 const name=()=>read(toolbar).find(n=>n.dataset?.targetName==='0');
 const initial=[s.mp,s.scrolls.fire1];
 openFire();assert.equal(name().disabled,false);assert.match(text(name()),/スライムキング/);
 const stale=name();toolbar.children.find(n=>n.textContent==='戻る').listeners.click();
 stale.listeners.click();assert.equal(b.turn,1);assert.deepEqual([s.mp,s.scrolls.fire1],initial);
 read(go(h,'skillMenu')).find(n=>n.dataset.battleSpell==='fire1').listeners.click();
 name().listeners.click();assert.equal(b.turn,2);assert.equal(s.scrolls.fire1,initial[1]-1);assert.ok(enemy.hp<1000);
 openFire();assert.ok(targets(h)[0]);targets(h)[0].listeners.click();
 assert.equal(b.turn,3);assert.equal(s.scrolls.fire1,initial[1]-2);
});
