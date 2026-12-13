const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
const all=n=>n&&typeof n==='object'?[n,...n.children.flatMap(all)]:[];
const controls=h=>all(h.elements.get('mapWayfinding'));
const text=h=>controls(h).map(n=>n.textContent).join(' ');
const tile=(h,i)=>h.elements.get('map').children.find(n=>n.dataset.tileIndex===String(i));
const button=(h,t)=>controls(h).find(n=>typeof n.textContent==='string'&&n.textContent.startsWith(t));
function map(){
 const h=game(),{g}=h;g.startNew(true,1);const s=g.state;
 s.cells=Array.from({length:30},(_,i)=>({type:'empty',open:i===0,used:i===0}));s.pos=0;
 s.cells[1]={type:'strong',open:false,used:false};s.cells[5]={type:'battle',open:false,used:false};
 s.cells[12]={type:'stairs',open:false,used:false};s.cells[13]={type:'merchant',open:false,used:false};
 s.cells[18]={type:'rare',open:false,used:false};g.step(0);
 return h;
}

test('unseen strong/rare tiles have the same appearance and labels as ordinary unknown tiles',()=>{
 const h=map(),{g}=h;
 for(const i of [1,5,12,13,18])assert.equal(tile(h,i).dataset.type,'unknown');
 assert.equal(tile(h,1).className,tile(h,5).className);
 assert.match(text(h),/階段：未発見/);assert.equal(button(h,'商人'),undefined);
 g.state.cells[1].known=true;g.step(0);
 assert.equal(tile(h,1).dataset.type,'strong');assert.equal(tile(h,5).dataset.type,'unknown');
});
test('wind shortcut spends one scroll once, highlights but does not open stairs or move the player',()=>{
 const h=map(),{g}=h,s=g.state,mp=s.mp,stock=s.scrolls.wind2;
 const b=button(h,'風の導き');assert.ok(b);b.listeners.click();
 assert.equal(s.mp,mp-g.spellCost('wind2'));assert.equal(s.scrolls.wind2,stock-1);
 assert.equal(s.cells[12].known,true);assert.equal(s.cells[12].open,false);assert.equal(s.pos,0);
 assert.ok(tile(h,12).classList.contains('map-located'));assert.match(text(h),/まだ開けられない（3行3列）/);
 const spent=s.mp;b.listeners.click();assert.equal(s.mp,spent);assert.equal(g.cast('wind2'),false);assert.equal(s.scrolls.wind2,stock-1);
});
test('known landmarks only highlight; stair labels distinguish adjacent, opened, and boss-locked',()=>{
 const h=map(),{g}=h,s=g.state;s.cells[13].known=true;s.cells[12].known=true;s.cells[7].open=true;s.cells[7].used=true;
 g.step(0);assert.match(text(h),/階段：石版を開けられる/);
 const shop=button(h,'商人 3行4列');assert.ok(shop);shop.listeners.click();
 assert.ok(tile(h,13).classList.contains('map-located'));assert.equal(s.cells[13].open,false);assert.equal(s.pos,0);
 button(h,'階段の位置を見る').listeners.click();assert.ok(tile(h,12).classList.contains('map-located'));assert.ok(!tile(h,13).classList.contains('map-located'));
 g.step(12);assert.match(text(h),/階段：下りられる/);assert.ok(!h.elements.get('stairsDialog').open);
 g.startNew(true,50);assert.match(text(h),/階段：ボス撃破で解放/);
 button(h,'階段の位置を見る').listeners.click();assert.ok(!h.elements.get('stairsDialog').open);
});
test('targeting an exploration scroll hides all waypoint actions until targeting is cancelled',()=>{
 const h=map(),{g}=h;const ui=h.elements.get('actions');
 ui.children.find(n=>n.textContent==='探索で巻物を使う').listeners.click();
 const dialog=h.elements.get('exploreSpellDialog');assert.equal(dialog.open,true);
 const p=all(h.elements.get('exploreSpells'));
 assert.ok(p.some(n=>n.dataset?.battleSpell==='fire2'));
 assert.ok(!p.some(n=>n.dataset?.battleSpell==='fire1'),'battle-only fire hidden in exploration');
 assert.ok(p.some(n=>n.textContent==='効果'));
 const earth=p.find(n=>n.textContent==='土 Lv.5');earth.listeners.click();
 const row=all(h.elements.get('exploreSpells')).find(n=>n.className==='spell-row'&&n.children.some(c=>c.textContent?.includes('地ならし')));
 row.children.find(n=>n.textContent==='使う').listeners.click();
 assert.equal(dialog.open,false);assert.equal(text(h).trim(),'');
 ui.children.find(n=>n.textContent==='対象選択をキャンセル').listeners.click();
 assert.match(text(h),/階段：未発見/);
});
test('an owned but unlearned hint scroll explains the lock, and stale controls do not affect a new floor',()=>{
 const h=map(),{g}=h;g.state.levels.wind=1;g.step(0);
 let control=button(h,'風の導き');assert.equal(control.disabled,true);assert.match(control.textContent,/属性Lv\.2が必要/);
 const before=g.state.scrolls.wind2;control.listeners.click();assert.equal(g.state.scrolls.wind2,before);
 g.state.levels.wind=2;g.step(0);control=button(h,'風の導き');assert.equal(control.disabled,false);
 g.startNew(true,2);const stock=g.state.scrolls.wind2;control.listeners.click();assert.equal(g.state.scrolls.wind2,stock);
});

test('recovery waypoints offer exact usable gains, highlight without spending, and remove spent tiles',()=>{
 const h=map(),{g}=h,s=g.state,{hp,mp,sp}=g.stats();
 s.hp=hp-3;s.mp=mp-2;s.sp=sp-4;
 s.cells[6]={type:'hp',open:true,used:false};
 s.cells[7]={type:'sp',open:true,used:false};
 s.cells[8]={type:'hp',open:false,known:true,used:false};
 s.cells[9]={type:'sp',open:false,used:false};
 s.cells[10]={type:'sp',open:true,used:true};
 g.step(0);
 assert.match(text(h),/回復地点（3）/);
 assert.equal(button(h,'MP＋2・SP＋4 ／ 2行3列').disabled,false);
 assert.match(text(h),/HP＋3 ／ 2行4列・未開放/);
 assert.doesNotMatch(text(h),/2行5列|3行1列/);
 button(h,'HP＋3 ／ 2行2列').listeners.click();
 assert.ok(tile(h,6).classList.contains('map-located'));
 assert.equal(s.hp,hp-3);assert.equal(s.pos,0);assert.equal(s.cells[6].used,false);
 g.step(6);assert.equal(s.hp,hp);assert.equal(s.cells[6].used,true);
 assert.match(s.msg,/HP＋3回復/);
 assert.match(text(h),/HP回復（今は満タン） ／ 2行4列/);
 g.step(7);assert.equal(s.mp,mp);assert.equal(s.sp,sp);
 assert.match(s.msg,/MP＋2・SP＋4回復/);assert.match(text(h),/回復地点（1）/);
});

test('opened facility shortcut reaches the same forge panel without consuming or opening tiles',()=>{
 const h=map(),{g}=h,s=g.state;
 s.cells[6]={type:'empty',open:true,used:false,facility:'forge'};
 s.cells[7]={type:'empty',open:false,known:true,used:false,facility:'brew'};
 s.cells[8]={type:'empty',open:false,used:false,facility:'arcane'};
 g.step(0);
 const shortcut=button(h,'鍛冶台を開く');
 assert.ok(shortcut);assert.equal(button(h,'醸造台を開く'),undefined);assert.equal(button(h,'練魔台を開く'),undefined);
 const before=[s.hp,s.sp,s.mp,s.ore,s.dust,s.refinedSteel,JSON.stringify(s.cells)];
 shortcut.listeners.click();
 assert.equal(s.pos,6);
 assert.ok(all(h.elements.get('crafting')).find(n=>n.textContent==='鍛冶台'));
 assert.deepEqual([s.hp,s.sp,s.mp,s.ore,s.dust,s.refinedSteel,JSON.stringify(s.cells)],before);
 assert.equal(button(h,'鍛冶台を開く'),undefined);
 shortcut.listeners.click();
 assert.ok(all(h.elements.get('crafting')).find(n=>n.textContent==='鍛冶台'));
 g.startNew(true,2);
 shortcut.listeners.click();assert.notEqual(g.state,s);assert.equal(g.state.floor,2);
});
