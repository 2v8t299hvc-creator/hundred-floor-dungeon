const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const path=(...ids)=>ids.map(id=>({id,rank:1}));
const cmd=(g,type,target=0)=>g.resolveTurn({type,target});
const cast=(g,id,target=null)=>g.resolveTurn({type:'spell',id,target});
const find=(node,word)=>[...node.children].flatMap(c=>c&&typeof c==='object'?[c,...find(c,word)]:[]).filter(n=>n.textContent?.includes(word));
function ready(tree,...ids){const h=game();const {g}=h;g.startNew(true,1);g.state.activeAlly=null;g.state.jobs[tree]=path(...ids);g.startBattle('strong');const e=g.state.battle.enemies[0];Object.assign(e,{hp:10000,maxHp:10000,attack:1,magic:1,defense:1,resist:1,speed:1000});return {...h,e};}
test('Samurai uses guard then a 25% stronger counter; old combat saves and posture survive reload',()=>{
 const {g,e,elements,data}=ready('sword','swordsman','samurai');
 g.state.practice=false;g.state.mp=g.stats().mp;g.save();assert.equal(g.validSaved(game(Object.fromEntries(data)).g.state),true);
 cmd(g,'attack');const bare=10000-e.hp,hp=e.hp;cmd(g,'guard');
 assert.match(elements.get('jobBattleHint').textContent,/返し刃/);assert.equal(g.validSaved(g.state),true);
 const resumed=game(Object.fromEntries(data)).g;assert.equal(resumed.state.battle.jobTactics.guardTurn,2);cmd(resumed,'attack');assert.equal(hp-resumed.state.battle.enemies[0].hp,Math.round(bare*1.25));
 assert.match(resumed.state.battle.log.join(' '),/返し刃！/);
});
test('Spellblade applies and consumes the previous offensive scroll affinity',()=>{
 const {g,elements}=ready('sword','swordsman','spellblade');cast(g,'fire1',0);
 assert.equal(g.jobAffinity(),'fire');assert.match(elements.get('jobBattleHint').textContent,/帯魔/);cmd(g,'attack');
 assert.match(g.state.battle.log.join(' '),/帯魔：炎属性/);assert.equal(g.jobAffinity(),null);
});
test('Magician discounts a sequence of distinct offensive elements but not repeats or interruptions',()=>{
 const {g}=ready('mage','apprentice','magician');const base=g.spellCost('water5');assert.equal(g.jobWeave('water5'),0);cast(g,'fire1',0);
 assert.ok(g.spellCost('water5')<base);assert.equal(g.jobWeave('fire1'),0);cast(g,'water5');
 assert.match(g.state.battle.log.join(' '),/元素連鎖！/);assert.ok(g.jobWeave('wind3')>0);cmd(g,'guard');assert.equal(g.jobWeave('wind3'),0);
});
test('prayer and guardian create shields via different triggers',()=>{
 const a=ready('mage','apprentice','prayer').g;cast(a,'light1');assert.equal(a.state.shield,8);assert.match(a.state.battle.log.join(' '),/癒やしの護り/);
 const b=ready('sword','swordsman','spellblade','holyBlade','guardian').g;cmd(b,'guard');assert.equal(b.state.shield,8);assert.match(b.state.battle.log.join(' '),/守護の構え/);
});
test('both legal Spirit King paths allow one utility turn between offensive casts',()=>{
 const a=ready('mage','apprentice','magician','elementalist','spiritGuide','spiritKing').g;cast(a,'fire1',0);cmd(a,'guard');assert.equal(a.jobWeave('water5'),.25);
 const b=ready('mage','apprentice','prayer','priest','spiritGuide','spiritKing').g;cast(b,'fire1',0);cmd(b,'guard');assert.equal(b.jobWeave('water5'),.20);
});
test('tree previews show route skills; scouting and selling execute from the game UI',()=>{
 const {g,elements}=game();g.startNew(true,1);assert.ok(find(elements.get('treeNodes'),'目利き').length);
 g.state.jobs.adventure=path('adventurer','seeker');g.state.cells=Array.from({length:30},(_,i)=>({type:'empty',open:i===0,used:i===0}));g.state.pos=0;
 g.step(1);assert.equal(g.state.cells[2].known,true);assert.equal(g.state.cells[2].open,false);assert.match(g.state.msg,/先読み/);g.step(2);assert.equal(g.state.cells[3].known,true);g.step(3);assert.notEqual(g.state.cells[4].known,true);
 g.state.jobs.adventure=path('adventurer','peddler','merchant','magnate','tradeKing');g.chooseGear({index:0});
 const controls=[...elements.values()].flatMap(node=>find(node,'売却 5G'));assert.ok(controls.length);const gold=g.state.gold;controls[0].listeners.click();assert.equal(g.state.gold,gold+5);assert.equal(g.jobSalePrice(),5);
});
