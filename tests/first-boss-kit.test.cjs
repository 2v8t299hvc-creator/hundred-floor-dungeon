const test=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./rpg-harness.cjs');
const normal='hundred-floor-dungeon-v03';
const rng=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
test('10F kit is explicitly selectable from the floor form, not on other floors or in the normal save',()=>{
 const h=game(),{g,elements,data}=h;
 g.startNew();const original=data.get(normal);
 const el=id=>elements.get(id);
 el('debugFloorOpen').listeners.click();
 const change=x=>{el('debugFloor').value=String(x);el('debugFloor').listeners.input();};
 change(10);assert.equal(el('debugFirstBoss').disabled,false);assert.equal(el('debugFirstBoss').hidden,false);
 el('debugPreset').value='firstBoss';change(11);assert.equal(el('debugPreset').value,'balanced');assert.equal(el('debugFirstBoss').disabled,true);
 change(10);el('debugPreset').value='firstBoss';el('debugBoss').value='2';el('debugFloorForm').listeners.submit({preventDefault(){}});
 const s=g.state;assert.equal(s.practicePreset,'firstBoss');assert.equal(s.gear.weapon.element,'fire');assert.equal(s.gear.other.id,'lid');assert.equal(s.potions,2);assert(g.validSaved(s));assert.equal(data.get(normal),original);
 g.step(6);assert.equal(g.state.battle.enemies[0].species,'lamia');
 const loaded=game(Object.fromEntries(data));loaded.elements.get('practice').listeners.click();
 assert.equal(loaded.g.state.practicePreset,'firstBoss');assert.equal(loaded.g.state.battle.enemies[0].species,'lamia');assert.equal(loaded.data.get(normal),original);
 const other=game();other.g.startNew(true,9,'firstBoss');
 assert.notEqual(other.g.state.practicePreset,'firstBoss');
 const bare=game();bare.g.startNew(true,10,'balanced',2);
 assert.equal(bare.g.state.gear.weapon,null);assert.equal(bare.g.state.potions,0);
});
test('one attainable-style kit handles all three 10F opponents and both Lamia tactics under fixed seeds',()=>{
 const scores={};
 for(let slot=0;slot<3;slot++)for(let seed=0;seed<18;seed++){
  const {g,math}=game();math.random=rng(seed+3077);g.startNew(true,10,'firstBoss',slot);
  g.step(6);const s=g.state,b=s.battle;const k=slot+'/'+seed%2;let magic=0;
  while(b.status==='active'&&b.turn<=28){
   const m=b.enemies.findIndex(e=>e.species==='goblinMage'&&e.hp>0), prey=m>=0?m:b.enemies.findIndex(e=>e.hp>0);
   const burst=slot===2&&b.turn%3===0;
   let act={type:'guard'};
   if(burst){magic++;if(seed%2===0&&s.sp>=4)act={type:'smash',target:prey};}
   else if(s.potions&&s.hp<=g.stats().hp*.58)act={type:'potion'};
   else if(slot!==0&&b.turn%3===2&&s.shield<8&&!g.canCast('water1',0))act={type:'spell',id:'water1',target:0};
   else if(s.sp>=4)act={type:'smash',target:prey};
   else if(!g.canCast('fire1',prey))act={type:'spell',id:'fire1',target:prey};
   assert(g.resolveTurn(act),k);
  }
  const a=scores[k]??={won:0,magic:0};a.won+=+(b.status==='won');a.magic+=magic;
 }
 for(const [k,v] of Object.entries(scores)){assert.ok(v.won>=8,k+': '+JSON.stringify(v));if(k.startsWith('2'))assert(v.magic>=9);}
});
