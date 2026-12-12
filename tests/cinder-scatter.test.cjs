const test=require('node:test'),assert=require('node:assert/strict');
const {game}=require('./rpg-harness.cjs');
function play({kind='attack',element='wind',solo=false,late=false,miss=false}={}){
 const {g,math}=game();g.startNew(true,71);const s=g.state;
 g.startBattle('battle',undefined,[g.expandedEnemies.cinderPig,...(solo?[]:[g.expandedEnemies.brassGolem])]);
 const b=s.battle,[pig,other]=b.enemies;b.turn=3;
 s.gear.weapon={...s.gear.weapon,element,accuracy:miss?1:100};
 s.hp=g.stats().hp;s.sp=11;s.shield=0;s.allies=[];
 pig.hp=pig.maxHp=1500;pig.attack=90;pig.speed=late?999:0;
 if(other){other.speed=0;other.attack=0;other.magic=0;other.hp=other.maxHp=1500;}
 math.random=()=>.99;
 const hp=s.hp,sp=s.sp,tip=g.expandedIntent(pig,b).tip;
 const before=other?.hp;assert(g.resolveTurn({type:kind,target:0,...(kind==='spell'?{id:'fire1'}:{})}));
 return {tip,loss:hp-s.hp,sp:s.sp-sp,partner:other?before-other.hp:0,log:b.log.join('\n')};
}
test('wind weapon redirects a bounded fraction to a second target, while guard saves more HP and recovers SP',()=>{
 const wind=play(),plain=play({element:'earth'}),guard=play({kind:'guard'});
 assert.match(wind.tip,/真鍮ゴーレム/);assert.match(wind.log,/風で火粉の一部を真鍮ゴーレム(?: 2)?へそらした/);
 assert(wind.partner>0&&wind.partner<=22);assert.equal(plain.partner,0);assert.equal(guard.partner,0);
 assert(plain.loss>wind.loss&&wind.loss>guard.loss);assert(wind.sp<0&&guard.sp>0);
});
test('later hit, miss, scroll and a lone cinder pig do not redirect',()=>{
 const base=play({element:'earth'});for(const options of [{late:true},{miss:true},{kind:'spell'},{solo:true}]){
  const x=play(options);assert.equal(x.partner,0);assert.doesNotMatch(x.log,/風で火粉/);
  if(!options.solo)assert.equal(x.loss,base.loss);
 }
 assert.match(play({late:true}).tip,/敵が先手/);assert.match(play({solo:true}).tip,/一体/);
});
test('the real practice loadout lets the player act before the pig without affecting saves',()=>{
 const h=game(),{g,elements,data,math}=h;
 elements.get('monsterTrialOpen').listeners.click();
 elements.get('monsterTrialSelect').value='cinderPig';
 elements.get('monsterTrialForm').listeners.submit({preventDefault(){}});
 const s=g.state, b=s.battle, [pig,partner]=b.enemies, prior=partner.hp;
 assert.equal(s.floor,71);assert(g.stats().speed>=pig.speed);assert.equal(s.gear.weapon.element,'wind');
 math.random=()=>.4;
 g.resolveTurn({type:'guard'});g.resolveTurn({type:'guard'});assert.equal(b.turn,3);
 assert(g.resolveTurn({type:'attack',target:0}));assert(partner.hp<prior);
 assert.match(b.log.join(' '),/風で火粉/);assert.equal(data.size,0);
});
