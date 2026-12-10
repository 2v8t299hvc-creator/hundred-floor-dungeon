const assert=require('node:assert/strict'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');

function ready(turn=2,solo=false){
 const h=game(),{g,elements}=h;
 elements.get('monsterTrialOpen').listeners.click();
 elements.get('monsterTrialSelect').value='starGlassSlug';
 elements.get('monsterTrialForm').listeners.submit({preventDefault(){}});
 const s=g.state,b=s.battle,[e,other]=b.enemies;
 b.turn=turn;e.hp=e.maxHp;
 if(solo){other.escaped=true;e.hp=e.maxHp=200;}
 return {...h,s,b,e,other};
}
function cast(h,id='fire1',target=0){
 assert.ok(h.g.resolveTurn({type:'spell',id,target}));
}

test('a targeted hit during the named prism cue reaches the other living enemy without changing the primary hit',()=>{
 const off=ready(1),on=ready(2);
 on.g.drawBattle();
 const card=on.elements.get('combatants').children[0];
 const all=n=>[n,...n.children.flatMap(all)];
 assert.ok(all(card).some(n=>n.className==='enemy-star-prism'));
 assert.ok(all(card).some(n=>n.textContent.includes(on.other.name+'へ屈折')));
 assert.equal(on.e.male,true);
 for(const h of [off,on])cast(h);
 const primary=on.e.maxHp-on.e.hp;
 assert.equal(primary,off.e.maxHp-off.e.hp);
 assert.equal(off.other.hp,off.other.maxHp);
 assert.equal(on.other.maxHp-on.other.hp,Math.min(24,Math.floor(primary*.35)));
 assert.match(on.b.log.join(' '),/屈折：.+追加ダメージ/);
 assert.equal(on.g.expandedIntent(on.e),null);
 assert.ok(on.g.validSaved(on.s));
});

test('the prism ignores area attacks, non-damaging spells, and hits aimed elsewhere',()=>{
 for(const [id,target] of [['dark1',null],['fire1',1],['water3',0]]){
  const h=ready();cast(h,id,target);
  assert.doesNotMatch(h.b.log.join(' '),/追加ダメージ|一撃が強まった/);
 }
});

test('a lone prism amplifies single-target damage without hitting a defeated or escaped foe',()=>{
 const base=ready(1,true),boost=ready(2,true);
 for(const h of [base,boost])cast(h);
 assert.equal(boost.e.maxHp-boost.e.hp,Math.round((base.e.maxHp-base.e.hp)*1.2));
 assert.equal(boost.other.hp,boost.other.maxHp);
 assert.match(boost.b.log.join(' '),/一撃が強まった/);
 const down=ready();down.other.hp=0;cast(down);
 assert.equal(down.other.hp,0);assert.doesNotMatch(down.b.log.join(' '),/追加ダメージ/);
});

test('a passive prism works while frozen and can finish the other target without keeping it in turn order',()=>{
 const h=ready();h.e.effects.freeze={remaining:2};h.other.hp=1;h.other.speed=1;
 cast(h);
 assert.equal(h.other.hp,0);
 assert.match(h.b.log.join(' '),/屈折：.+1追加ダメージ/);
 assert.doesNotMatch(h.b.log.join(' '),/虚ろ目ヤマネコ 2が攻撃/);
 const wins=ready();wins.e.hp=4;wins.other.hp=1;
 cast(wins);
 assert.equal(wins.b.status,'won');
 const gold=wins.s.gold,reward=wins.s.xp;
 assert.equal(wins.g.resolveTurn({type:'guard'}),false);
 assert.equal(wins.s.gold,gold);assert.equal(wins.s.xp,reward);
});

test('a second-slot slug waits until the third turn and a missed weapon cannot create a splash',()=>{
 const h=ready();h.e.slot=1;
 assert.equal(h.g.expandedIntent(h.e),null);
 h.b.turn=3;assert.equal(h.g.expandedIntent(h.e).code,'starPrism');
 h.s.gear.weapon.accuracy=50;h.math.random=()=>.99;
 assert.ok(h.g.resolveTurn({type:'attack',target:0}));
 assert.match(h.b.log.join(' '),/攻撃は外れた/);
 assert.equal(h.other.hp,h.other.maxHp);
 assert.doesNotMatch(h.b.log.join(' '),/追加ダメージ/);
});

test('fresh and resumed prism fights use the simplified sprite, as does the guide',()=>{
 const h=game(),art='assets/visual/expanded/starGlassSlug-ink.webp';
 h.g.startNew(true,91);h.g.startBattle('battle',undefined,['starGlassSlug','voidLynx'].map(id=>h.g.expandedEnemies[id]));
 const e=h.g.state.battle.enemies[0];h.g.state.battle.turn=2;
 const flatten=n=>[n,...n.children.flatMap(flatten)];
 const hasArt=(h,root)=>flatten(h.elements.get(root)).some(n=>n.src===art);
 assert.equal(e.art,art);
 e.art='assets/visual/expanded/starGlassSlug.webp';
 h.g.save();
 const slot='hundred-floor-dungeon-practice-v03';
 const r=game({[slot]:h.data.get(slot)});
 r.elements.get('practice').listeners.click();
 assert.equal(r.g.state.battle.turn,2);
 assert.ok(hasArt(r,'combatants'));
 r.elements.get('fieldGuideOpen').listeners.click();
 assert.ok(hasArt(r,'fieldGuideContent'));
 const data=require('node:fs').readFileSync(art);
 assert.equal(data.toString('ascii',8,12),'WEBP');
 assert.ok(data.length<120000);
});
