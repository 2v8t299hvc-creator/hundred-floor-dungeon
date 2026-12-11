const test=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./rpg-harness.cjs');
function ready(floor,turn){
 const h=game(),{g,math}=h;g.startNew(true,floor);const s=g.state;
 s.activeAlly=null; s.allies=[];
 s.gear.weapon={...g.makeGear('sword'),power:32,spCost:1,accuracy:100,element:null};
 const dice=[.2,.9];math.random=()=>dice.shift()??.2;
 g.startBattle('battle'); const b=s.battle,e=b.enemies[0];b.turn=turn;
 // Avoid overkill in controlled comparisons while keeping the real initiative, damage, and commands.
 e.hp=e.maxHp=250;e.attack=g.stats().defense+30;
 assert.equal(b.enemies.length,1);
 return {...h,s,b,e};
}
const labels=nodes=>nodes.map(n=>n.textContent+' '+labels(n.children||[])).join(' ');
test('pangolin rolls into a quiet weapon guard, then opens a clear window to hit',()=>{
 const sample=t=>{
  const {g,e,s,b,elements}=ready(11,t);
  assert.equal(e.species,'quartzPangolin');assert.equal(e.male,true);
  g.drawBattle();
  if(t===2)assert.match(labels(elements.get('combatants').children),/鉱鱗の構え/);
  assert.ok(g.resolveTurn({type:'attack',target:0}));
  assert.equal(b.turn,t+1);
  return {damage:e.maxHp-e.hp,hero:s.hp,log:b.log.join(' ')};
 };
 const guarded=sample(2),open=sample(3),usual=sample(1);
 assert.ok(guarded.damage<usual.damage&&usual.damage<open.damage);
 assert.match(guarded.log,/鉱鱗の構えでダメージを軽減/);
 const h=ready(11,2),hp=h.s.hp;h.g.resolveTurn({type:'guard'});assert.equal(h.s.hp,hp);
 const spell=t=>{const {g,e}=ready(11,t);assert.equal(g.cast('fire1',0),true);return e.maxHp-e.hp;};
 assert.equal(spell(2),spell(1));
});
test('mantis shrimps telegraph a slow punch, weakened by a solid hit before it lands',()=>{
 function run(action){
  const {g,s,b,e,elements}=ready(51,2),hp=s.hp;
  assert.equal(e.species,'reefMantis');assert.equal(e.male,true);e.speed=999;
  g.drawBattle();const shown=labels(elements.get('combatants').children);
  assert.match(shown,/波砕きの一拳/);assert.match(shown,/主人公が先に動く/);
  // A deliberately weak swing does not reach the interrupt threshold.
  if(action==='weak')e.defense=2*(g.stats().attack-1);
  assert.ok(g.resolveTurn(action==='guard'?{type:'guard'}:{type:'attack',target:0}));
  return {damage:hp-s.hp,log:b.log.join(' '),stamp:e.interruptTurn};
 }
 const hit=run('attack'),weak=run('weak'),guard=run('guard');
 assert.equal(hit.stamp,2);assert.match(hit.log,/波砕きの一拳を崩した/);
 assert.notEqual(weak.stamp,2);
 assert.ok(hit.damage<weak.damage);assert.ok(guard.damage<weak.damage);
});
test('new regional encounters render their distinct art and stay out of elite and boss pools',()=>{
 for(const [floor,species,drop] of [[11,'quartzPangolin','earth'],[21,'echoMole','earth'],[31,'damBeaver','water'],[41,'lanternMoth','light'],[51,'reefMantis','water'],[61,'tombHyena','light'],[71,'gearStag','earth'],[81,'windGlider','wind'],[91,'starGlassSlug','light']]){
  const {g,elements,math}=game();g.startNew(true,floor);
  math.random=()=>.9;
  const type=g.expandedEnemyType(floor,'rare');assert.equal(type.species,species);
  g.startBattle('rare');g.drawBattle();assert.equal(g.state.battle.enemies[0].species,species);
  assert.match(g.rareScroll(species,g.state),new RegExp('^'+drop));
  assert.ok(elements.get('combatants').children[0].children.some(x=>x.src===g.expandedEnemies[species].art));
  assert.ok(g.validSaved(g.state));
  assert.notEqual(g.expandedEnemyType(floor,'strong').species,species);
  assert.notEqual(g.expandedEnemyType(floor,'floorBoss').species,species);
 }
});

function gearPair(turn=2){
 const h=game(),{g,math}=h;g.startNew(true,71);const s=g.state;
 s.activeAlly=null;s.allies=[];
 // Two enemies; last of four (beetle), first of the remaining three (golem).
 const dice=[.9,.99,.05];math.random=()=>dice.shift()??.5;
 g.startBattle('battle');const b=s.battle,[drive,ally]=b.enemies;
 assert.equal(drive.species,'gearStag');assert.equal(ally.species,'brassGolem');
 drive.speed=1;ally.speed=1;ally.attack=g.stats().defense+40;
 b.turn=turn;g.drawBattle();assert.ok(g.validSaved(s));
 return {...h,s,b,drive,ally};
}

test('gear stag forecasts both sides of its support move and trades its own attack for one boosted hit',()=>{
 const {g,elements,s,b,drive}=gearPair(),hp=s.hp;
 const shown=labels(elements.get('combatants').children);
 assert.match(shown,/ぜんまいの援護.*真鍮ゴーレム/);
 assert.match(shown,/ぜんまい作動中：このターンは一撃が強い/);
 g.resolveTurn({type:'guard'});
 const boosted=hp-s.hp;
 assert.match(b.log.join(' '),/ぜんまいが.+の一撃を加速した/);
 assert.equal(b.log.filter(l=>l.includes('の一撃を加速した')).length,1);
 assert.equal(b.turn,3);assert.doesNotMatch(labels(elements.get('combatants').children),/ぜんまい作動中/);
 assert.ok(g.fieldGuideBook()[drive.species].moves.includes('ぜんまいの援護'));
 const control=gearPair(),before=control.s.hp;
 control.drive.effects.stun={remaining:1};control.g.drawBattle();
 assert.doesNotMatch(labels(control.elements.get('combatants').children),/ぜんまい作動中/);
 control.g.resolveTurn({type:'guard'});
 assert.ok(boosted>before-control.s.hp);assert.doesNotMatch(control.b.log.join(' '),/加速した/);
});

test('beating or freezing the gear stag before the partner acts removes the boost immediately',()=>{
 for(const type of ['down','freeze']){
  const {g,s,b,drive}=gearPair();
  if(type==='down'){
    drive.hp=1;drive.defense=0;s.gear.weapon={...g.makeGear('sword'),accuracy:100,spCost:1,power:35};
    assert.ok(g.resolveTurn({type:'attack',target:0}));assert.equal(drive.hp,0);
  }else{
    assert.ok(g.cast('water3',0));assert.ok(b.log.some(l=>l.includes('行動不能')));
  }
  assert.doesNotMatch(b.log.join(' '),/加速した/);
 }
});

test('a lone gear stag does not spend a turn winding a defeated partner',()=>{
 const {g,s,b,ally,elements}=gearPair();ally.hp=0;
 g.drawBattle();assert.doesNotMatch(labels(elements.get('combatants').children),/ぜんまい作動中|ぜんまいの援護/);
 const hp=s.hp;g.resolveTurn({type:'guard'});
 assert.ok(s.hp<hp);assert.match(b.log.join(' '),/歯車クワガタ 1が攻撃を仕掛けた/);
});

test('glider telegraphs which buff it steals; guarding saves it and other buffs are not stripped',()=>{
 const fight=action=>{
  const {g,e,s,b,elements}=ready(81,2);
  assert.equal(e.species,'windGlider');
  s.buffs.power={remaining:3};s.buffs.iron={remaining:3};s.buffs.drain={remaining:3};
  s.phoenix=1;e.hp=e.maxHp=500;
  g.drawBattle();assert.match(labels(elements.get('combatants').children),/ひったくり横風.*今なら「鉄壁」/);
  assert.ok(g.resolveTurn(action));assert.equal(b.turn,3);assert.equal(s.phoenix,1);
  assert.ok(s.buffs.power&&s.buffs.drain);
  return {iron:s.buffs.iron,log:b.log.join(' ')};
 };
 const guarded=fight({type:'guard'}),attacked=fight({type:'attack',target:0});
 assert.ok(guarded.iron);assert.match(guarded.log,/「鉄壁」を守った/);
 assert.equal(attacked.iron,undefined);assert.match(attacked.log,/横風が「鉄壁」を奪った/);
});

test('a frozen glider cannot strip a buff; non-stealable effects survive and are not forecast targets',()=>{
 const h=ready(81,2),{g,s,b,e,elements}=h;
 s.buffs.iron={remaining:3}; e.effects.freeze={remaining:2};
 g.drawBattle();assert.doesNotMatch(labels(elements.get('combatants').children),/ひったくり横風/);
 g.resolveTurn({type:'attack',target:0});assert.ok(s.buffs.iron);assert.doesNotMatch(b.log.join(' '),/奪った/);
 const next=ready(81,2);
 next.s.buffs.devil={remaining:3};next.s.phoenix=1; next.g.drawBattle();
 assert.match(labels(next.elements.get('combatants').children),/今は対象の強化なし/);
 next.g.resolveTurn({type:'attack',target:0});assert.ok(next.s.buffs.devil);assert.equal(next.s.phoenix,1);
});

test('the male mole telegraphs your last choice and only amplifies a repeated weapon or scroll',()=>{
 const action={weapon:{type:'attack',target:0},scroll:{type:'spell',id:'fire1',target:0},guard:{type:'guard'}};
 function run(first,second,stop=false){
  const {g,s,b,e,elements}=ready(21,1);
  assert.equal(e.species,'echoMole');assert.equal(e.male,true);
  e.speed=999; // The read is of selected commands, not of advantage on initiative.
  assert.ok(g.resolveTurn(action[first]));
  assert.equal(b.turn,2);
  assert.equal(b.lastEcho,first==='guard'?undefined:first);
  assert.match(labels(elements.get('combatants').children),/こだま打ち/);
  if(first!=='guard')assert.match(labels(elements.get('combatants').children),first==='weapon'?/同じ「武器」/:/同じ「巻物」/);
  const hp=s.hp;if(stop)b.stop=1;
  assert.ok(g.resolveTurn(action[second]));
  return {damage:hp-s.hp,log:b.log.join(' '),b,s};
 }
 const repeat=run('weapon','weapon'),switchIt=run('weapon','scroll'),guard=run('weapon','guard');
 assert.match(repeat.log,/反響が強まる/);assert.doesNotMatch(switchIt.log,/反響が強まる/);
 assert.ok(repeat.damage>switchIt.damage&&switchIt.damage>guard.damage);assert.equal(guard.b.lastEcho,undefined);
 assert.match(run('scroll','scroll').log,/反響が強まる/);
 assert.doesNotMatch(run('guard','weapon').log,/反響が強まる/);
 assert.equal(run('weapon','weapon',true).damage,0);
});
test('mole rhythm survives a reload, without requiring the new field in older battle saves',()=>{
 const key='hundred-floor-dungeon-v03';
 const h=game(),{g,math}=h;g.startNew(false);g.state=g.makeFloor(21,g.state);
 const dice=[.2,.9];math.random=()=>dice.shift()??.2;
 g.startBattle('battle');const b=g.state.battle;assert.equal(b.enemies[0].species,'echoMole');
 assert.ok(g.resolveTurn({type:'attack',target:0}));
 const saved=JSON.parse(h.data.get(key));assert.equal(saved.battle.lastEcho,'weapon');assert.ok(g.validSaved(saved));
 const d=game({[key]:JSON.stringify(saved)});assert.match(d.g.expandedIntent(d.g.state.battle.enemies[0]).tip,/同じ「武器」/);
 delete saved.battle.lastEcho;assert.ok(g.validSaved(saved));saved.battle.lastEcho='invalid';assert.ok(!g.validSaved(saved));
 assert.equal(b.turn,2);
});

function mothBattle(){
 const h=game(),{g,math}=h;
 g.startNew(true,41);g.state.activeAlly=null;
 const dice=[.1,.99];math.random=()=>dice.shift()??.2;
 g.startBattle('battle');const b=g.state.battle,e=b.enemies[0];
 assert.equal(e.species,'lanternMoth');
 e.magic=g.stats().resist+20;e.hp=e.maxHp=200;
 return {...h,b,e};
}
test('lantern veil takes the first direct hit but cannot flash if the veil was broken',()=>{
 const a=mothBattle(),b=mothBattle(),c=mothBattle();
 const {g,e}=a;
 assert.equal(g.expandedIntent(e).code,'lampVeil');
 assert.ok(g.resolveTurn({type:'attack',target:0}));assert.equal(e.veilBrokenTurn,1);
 assert.match(a.b.log.join(' '),/灯の幕が破れた/);assert.equal(g.expandedIntent(e).code,'lampFizzle');
 assert.ok(g.validSaved(g.state));
 const restored=game(Object.fromEntries(a.data));restored.elements.get('practice').listeners.click();
 const re=restored.g.state.battle.enemies[0];
 assert.equal(restored.g.expandedIntent(re).code,'lampFizzle');
 re.veilBrokenTurn=2;assert.equal(restored.g.validSaved(restored.g.state),false);
 assert.ok(b.g.resolveTurn({type:'guard'}));
 assert.equal(b.g.expandedIntent(b.e).code,'lampFlash');
 const hp=g.state.hp, hpB=b.g.state.hp;g.resolveTurn({type:'attack',target:0});b.g.resolveTurn({type:'guard'});
 const hits=a.b.log.filter(line=>line.startsWith(e.name+'に')).map(line=>Number(line.match(/(\d+)ダメージ/)[1]));
 assert.equal(hits.length,2);assert.ok(hits[0]<hits[1]);assert.ok(hp-g.state.hp<hpB-b.g.state.hp);
 assert.ok(c.g.resolveTurn({type:'spell',id:'fire1',target:0}));assert.equal(c.e.veilBrokenTurn,1);
});
test('in a pair, the moth telegraphs on turn two; healing and companion hits do not break the veil',()=>{
 const {g,math}=game();g.startNew(true,41);
 const dice=[.99,.01,.99];math.random=()=>dice.shift()??.2;
 g.startBattle('battle');const b=g.state.battle,[bat,moth]=b.enemies;
 assert.equal(bat.species,'lunarBat');assert.equal(moth.species,'lanternMoth');assert.equal(moth.slot,1);
 assert.equal(g.expandedIntent(moth),null);
 g.resolveTurn({type:'guard'});
 assert.equal(g.expandedIntent(moth).code,'lampVeil');
 // End-of-turn automatic damage lands on the moth, but only the hero's direct strike breaks its veil.
 bat.hp=0;
 b.golem={hp:50,maxHp:50,attack:24,mode:'balanced'};
 const before=moth.hp;
 g.state.hp-=10;g.cast('light1');
 assert.ok(moth.hp<before);assert.match(b.log.join(' '),/ゴーレムの攻撃/);
 assert.equal(moth.veilBrokenTurn,undefined);assert.equal(g.expandedIntent(moth).code,'lampFlash');
});

test('the clockwork beetle uses its redrawn art in battle and guide without replacing the ally or old save fields',()=>{
 const {g,data,drive,ally}=gearPair();
 const art='assets/visual/expanded/gearStag-ink.webp';
 const old='assets/visual/expanded/gearStag.webp';
 assert.equal(drive.art,art);assert.equal(drive.male,true);
 assert.equal(ally.species,'brassGolem');assert.equal(ally.art,g.expandedEnemies.brassGolem.art);
 const image=require('node:fs').readFileSync(art);
 assert.equal(image.toString('ascii',8,12),'WEBP');assert.ok(image.length<120000);
 drive.art=old;g.save();
 const slot='hundred-floor-dungeon-practice-v03';
 const resumed=game({[slot]:data.get(slot)});resumed.elements.get('practice').listeners.click();
 const flatten=n=>[n,...n.children.flatMap(flatten)],has=(root,src)=>flatten(resumed.elements.get(root)).some(n=>n.src===src);
 assert.equal(resumed.g.state.battle.enemies[0].art,old);
 assert.ok(has('combatants',art));assert.ok(has('combatants',ally.art));
 resumed.elements.get('fieldGuideOpen').listeners.click();
 assert.ok(has('fieldGuideContent',art));
 assert.equal(resumed.g.expandedIntent(resumed.g.state.battle.enemies[0]).code,'gearDrive');
});

test('glider theft has two distinct counters: guard, or a landed earth weapon before it acts',()=>{
 const play=(type,earth,speed,miss=false,other=false)=>{
  const h=ready(81,2),{g,s,b,e,math,elements}=h;
  s.buffs.iron={remaining:3};e.speed=speed==='fast'?g.stats().speed-1:g.stats().speed+1;
  e.hp=e.maxHp=500;s.gear.weapon.element=earth?'earth':null;
  if(miss){s.gear.weapon.accuracy=1;math.random=()=>.99;}
  if(other){b.enemies.push({...e,species:'slime',profile:'strike',name:'別の敵',hp:500,effects:{},speed:0});}
  g.drawBattle();
  assert.match(labels(elements.get('combatants').children),speed==='fast'?/先に土属性の武器攻撃/:/今は敵が先手/);
  const hp=s.hp;
  assert.ok(g.resolveTurn(type==='guard'?{type:'guard'}:{type:'attack',target:other?1:0}));
  return {iron:!!s.buffs.iron,received:hp-s.hp,hit:e.hp<500,log:b.log.join(' ')};
 };
 const guard=play('guard',false,'fast'),earth=play('attack',true,'fast'),neutral=play('attack',false,'fast');
 assert(guard.iron&&!guard.hit);assert(earth.iron&&earth.hit);assert(earth.received>guard.received);assert.match(earth.log,/土の一撃で横風を崩し/);
 assert.equal(neutral.received,earth.received);
 for(const h of [neutral,play('attack',true,'slow'),play('attack',true,'fast',true),play('attack',true,'fast',false,true)])assert.equal(h.iron,false);
});

test('Coral Otter linked snare offers defense, early fire, or defeat the partner first',()=>{
 function trial(action,{fast=true,partnerHp=600,solo=false,turn=2}={}){
  const h=game(),{g,math,elements}=h;g.startNew(true,51);const s=g.state;
  s.activeAlly=null;s.allies=[];
  s.gear.weapon={...g.makeGear('sword'),power:45,spCost:1,accuracy:100,element:null};
  s.scrolls.fire1=8;s.scrolls.dark1=8;s.mp=g.stats().mp;
  math.random=()=>.1;
  g.startBattle('battle',undefined,solo?[g.expandedEnemies.coralOtter]:[g.expandedEnemies.coralOtter,g.expandedEnemies.shellCrab]);
  const b=s.battle,[e,partner]=b.enemies;b.turn=turn;
  e.hp=e.maxHp=600;e.attack=g.stats().defense+10;e.speed=fast?1:9999;
  if(partner){partner.hp=partnerHp;partner.maxHp=600;partner.defense=0;partner.speed=1;partner.attack=1;}
  s.sp=Math.min(18,g.stats().sp-5);
  g.drawBattle();const shown=labels(elements.get('combatants').children),sp=s.sp,hp=s.hp,mp=s.mp;
  assert.ok(g.resolveTurn(action));return {shown,sp:s.sp-sp,hp:hp-s.hp,mp:mp-s.mp,otter:600-e.hp,log:b.log.join(' ')};
 }
 const fire={type:'spell',id:'fire1',target:0},dark={type:'spell',id:'dark1',target:0};
 const f=trial(fire),d=trial(dark),guard=trial({type:'guard'}),kill=trial({type:'attack',target:1},{partnerHp:1});
 assert.match(f.shown,/先手の炎/);assert.match(f.log,/珊瑚縄を焼き/);assert.equal(f.sp,0);assert.ok(f.otter>0&&f.mp>0);
 assert.equal(d.sp,-5);assert.doesNotMatch(d.log,/珊瑚縄を焼き/);
 assert.ok(guard.sp>0&&guard.hp<f.hp&&guard.otter===0);assert.equal(guard.mp,0);
 assert.equal(kill.sp,-1);assert.doesNotMatch(kill.log,/珊瑚縄|SPが5減少/);
 const slow=trial(fire,{fast:false});assert.match(slow.shown,/敵が先手/);assert.equal(slow.sp,-5);assert.doesNotMatch(slow.log,/珊瑚縄を焼き/);
 const solo=trial(fire,{solo:true,turn:3});assert.equal(solo.sp,-5);assert.doesNotMatch(solo.log,/珊瑚縄を焼き/);
});

test('Quartz Pangolin uses the new bracing portrait in battle and guide while keeping the old asset',()=>{
 const {g,e,elements}=ready(11,2);
 const art='assets/visual/expanded/quartzPangolin-ink.webp';
 assert.equal(e.species,'quartzPangolin');
 assert.equal(g.expandedEnemies.quartzPangolin.art,art);
 assert(require('node:fs').existsSync('assets/visual/expanded/quartzPangolin.webp'));
 g.drawBattle();assert.ok(elements.get('combatants').children[0].children.some(x=>x.src===art));
 g.drawFieldGuide();
 const find=n=>n.src===art||(n.children||[]).some(find);
 assert.ok(find(elements.get('fieldGuideContent')));
 assert.match(labels(elements.get('combatants').children),/鉱鱗の構え/);
 g.resolveTurn({type:'attack',target:0});
 assert.match(labels(elements.get('combatants').children),/鱗のすき間|殻がほどけた/);
});

test('water on the gear stag before its ally lands a hit removes only the bonus',()=>{
 const run=(element,target=0,late=false,chance=100,turn=2)=>{
   const h=gearPair(turn),{g,math,s,drive,ally,b,elements}=h;
   s.gear.weapon={...g.makeGear('sword'),element,accuracy:chance,spCost:1,power:1};
   drive.hp=drive.maxHp=5000;ally.hp=ally.maxHp=5000;
   if(late)ally.speed=1000;
   math.random=()=>.6;g.drawBattle();
   const hint=labels(elements.get('combatants').children),hp=s.hp;
   assert.ok(g.resolveTurn({type:'attack',target}));
   return {lost:hp-s.hp,log:b.log.join(' '),hint,alive:drive.hp>0&&ally.hp>0};
 };
 const water=run('water'),plain=run(null),earth=run('earth');
 assert(water.alive&&water.lost>0&&water.lost<plain.lost);
 assert.equal(earth.lost,plain.lost);
 assert.match(water.hint,/クワガタに先に水属性攻撃/);
 assert.match(water.log,/ぜんまいが水で止まった/);
 assert.doesNotMatch(water.log,/加速した/);
 assert.match(plain.log,/加速した/);
 const wrong=run('water',1),late=run('water',0,true),miss=run('water',0,false,1),off=run('water',0,false,100,3);
 for(const x of [wrong,late,miss]){assert.doesNotMatch(x.log,/水で止まった/);assert.match(x.log,/加速した/);}
 assert.match(late.hint,/今は相方が先手/);
 assert.doesNotMatch(off.log,/水で止まった|加速した/);
});

test('damaging water scroll works on both enemies, while a water shield is not a hit',()=>{
 const a=gearPair(),slow=gearPair(),def=gearPair();
 for(const x of [a,slow,def]){x.drive.hp=x.drive.maxHp=2500;x.ally.hp=x.ally.maxHp=2500;}
 slow.ally.speed=1000;
 const n=a.s.scrolls.water5,mp=a.s.mp;
 assert.ok(a.g.cast('water5'));assert.equal(a.s.scrolls.water5,n-1);assert(a.s.mp<mp);
 assert.match(a.b.log.join(' '),/ぜんまいが水で止まった/);assert(a.drive.hp<2500&&a.ally.hp<2500);
 assert.ok(a.g.validSaved(a.s));
 assert.ok(slow.g.cast('water5'));assert.match(slow.b.log.join(' '),/加速した/);assert.doesNotMatch(slow.b.log.join(' '),/水で止まった/);
 assert.ok(def.g.cast('water1'));assert.match(def.b.log.join(' '),/加速した/);assert.doesNotMatch(def.b.log.join(' '),/水で止まった/);
});

test('Echo Mole keeps his rhythm cue and historic name, with matching new battle and guide portraits',()=>{
 const {g,s,b,e,elements}=ready(21,1),p=g.expandedEnemies.echoMole,next='assets/visual/expanded/echoMole-ink.webp';
 assert.equal(e.species,'echoMole');assert.equal(p.name,'音叉モグラ');assert.equal(p.male,true);
 assert.equal(p.art,next);assert.equal(p.profile,'echoBeat');
 assert.ok(require('node:fs').existsSync(next));
 assert.ok(require('node:fs').existsSync('assets/visual/expanded/echoMole.webp'));
 g.drawBattle();
 assert.ok(elements.get('combatants').children[0].children.some(n=>n.src===next));
 g.drawFieldGuide();
 const all=n=>[n,...n.children.flatMap(all)];
 assert.equal(all(elements.get('fieldGuideContent')).find(n=>n.alt==='音叉モグラの立ち絵')?.src,next);
 assert.ok(g.resolveTurn({type:'attack',target:0}));
 assert.equal(b.turn,2);assert.equal(b.lastEcho,'weapon');assert.match(g.expandedIntent(e).tip,/同じ「武器」/);assert(g.validSaved(s));
});
