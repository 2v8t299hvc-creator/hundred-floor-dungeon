const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const normalKey='hundred-floor-dungeon-v03';
const buyName='予備ポーション×2（20G）';
const scan=(n)=>n&&typeof n==='object'?[n,...n.children.flatMap(scan)]:[];
const button=(h)=>scan(h.elements.get('actions')).find(n=>n.textContent===buyName);
const words=h=>scan(h.elements.get('actions')).map(n=>n.textContent).join(' ');
function station(floor=50,stock=0,purse=40){
 const h=game();const {g}=h;g.startNew(false);g.state=g.makeFloor(floor,g.state);
 g.state.gold=purse;g.state.potions=stock;g.step(27);return h;
}
test('50F return point teaches both phases before a fight; browsing it costs no resources or visit',()=>{
 const h=station(),s=h.g.state;
 assert.match(words(h),/月蝕の薄幕には武器攻撃、日蝕の薄幕には攻撃巻物/);
 assert.match(words(h),/光をためたら魔法の大技/);
 assert.match(words(h),/準備できている攻撃巻物：ファイア×4/);
 assert.equal(s.gold,40);assert.equal(s.potions,0);assert.equal(s.cells[27].used,false);
 const b=button(h);assert.ok(b);assert.equal(b.disabled,false);assert.equal(s.battle,null);
});
test('one purchase grants two potions, can combine with resting, and survives reload',()=>{
 const h=station(),s=h.g.state,grab=button(h);grab.listeners.click();grab.listeners.click();
 assert.equal(s.gold,20);assert.equal(s.potions,2);assert.deepEqual(Array.from(s.arenaSupply),[50]);assert.equal(s.cells[27].used,false);
 const rest=scan(h.elements.get('actions')).find(n=>n.textContent==='基地で休憩');rest.listeners.click();
 assert.equal(s.cells[27].used,true);assert.equal(h.g.validSaved(s),true);
 const re=game(Object.fromEntries(h.data));re.g.step(27);
 assert.ok(re.g.state);assert.match(words(re),/この階では補給済み/);assert.equal(button(re).disabled,true);
 const old=JSON.parse(h.data.get(normalKey));delete old.arenaSupply;assert.equal(h.g.validSaved(old),true);
 old.arenaSupply=[50,50];assert.equal(h.g.validSaved(old),false);
});
test('no stockpiling: funds and threshold matter; rewinding to the same boss cannot pay twice',()=>{
 let h=station(20,2,99);assert.equal(button(h).disabled,true);button(h).listeners.click();assert.equal(h.g.state.gold,99);
 h=station(20,0,19);assert.equal(button(h).disabled,true);assert.match(words(h),/金貨不足/);
 h=station(20,1,60);let s=h.g.state;button(h).listeners.click();assert.equal(s.potions,3);
 s=h.g.state=h.g.makeFloor(19,s);s=h.g.state=h.g.makeFloor(20,s);s.potions=0;h.g.step(27);
 assert.equal(button(h).disabled,true);assert.equal(s.gold,40);
 s=h.g.state=h.g.makeFloor(30,s);h.g.step(27);assert.equal(button(h).disabled,false);
});
test('unavailable on 10F or after the boss; a copied rehearsal leaves the normal save byte-for-byte unchanged',()=>{
 let h=station(10,0,99);assert.equal(button(h),undefined);
 h=station(50,0,99);const {g,data}=h;g.step(6);g.state.battle.enemies.forEach(e=>e.hp=0);g.finishBattle();
 g.leaveBattle();g.step(27);assert.equal(button(h),undefined);
 g.startNew(false);g.state.gold=99;g.save();const ordinary=data.get(normalKey),s=g.state;
 assert.equal(g.startCopiedTrial(50,s),true);g.step(27);assert.equal(button(h).disabled,false);button(h).listeners.click();
 assert.equal(g.state.potions,3);assert.equal(data.get(normalKey),ordinary);
});
