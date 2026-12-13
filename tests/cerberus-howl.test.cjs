const {game}=require('./rpg-harness.cjs'),{test}=require('node:test'),assert=require('node:assert/strict');
function scenario(first,second,{accuracy=100,turn=1,slowHero=false}={}){
 const {g,math}=game();
 g.startNew(true,91);const s=g.state;s.allies=[];s.activeAlly=null;s.shield=0;
 s.gear.weapon={...s.gear.weapon,skill:'smash',accuracy,spCost:1,element:null};
 g.startBattle('strong',undefined,[g.expandedEnemies.abyssCerberus]);
 const b=s.battle,e=b.enemies[0];e.hp=e.maxHp=1500;e.attack=Math.ceil(g.stats().defense)+50;e.speed=slowHero?500:1;b.turn=turn;
 const start=g.expandedIntent(e,b);
 s.sp=Math.max(12,s.sp-10);math.random=()=>.3;
 const sp0=s.sp;
 const select={type:first,target:0};assert(g.resolveTurn(select));const sp1=s.sp;
 const next=g.expandedIntent(e,b)?.code;
 const hp=s.hp;
 assert(g.validSaved(JSON.parse(JSON.stringify(s))));
 if(next==='cerberusSingle')assert.equal(JSON.parse(JSON.stringify(s)).battle.enemies[0].interruptTurn,turn);
 if(second){assert(g.resolveTurn({type:second,target:0}));assert(b.turn===turn+2);}
 return {start,next,log:b.log.join('/'),loss:hp-s.hp,sp0,sp1,sp2:s.sp};
}
test('a grounded smash during the howl trades SP for a safer next attack, even if the foe goes first',()=>{
 const hit=scenario('smash','attack'), baseline=scenario('attack','attack'), guard=scenario('attack','guard'), after=scenario('smash','attack',{slowHero:true});
 assert.match(hit.start.tip,/スマッシュ/);
 assert.equal(hit.next,'cerberusSingle');assert.equal(after.next,'cerberusSingle');
 assert.equal(baseline.next,'triple');assert.match(hit.log,/乱れた一首/);
 assert(hit.loss<baseline.loss);assert(guard.loss<baseline.loss);
 assert.equal(hit.sp0-hit.sp1,4);assert(guard.sp2>guard.sp1);
});
test('a miss, or a smash after the howl window, does not weaken the next attack',()=>{
 const missed=scenario('smash','guard',{accuracy:1});assert.equal(missed.next,'triple');assert.doesNotMatch(missed.log,/うなりをスマッシュで崩した/);
 const late=scenario('smash',null,{turn:2});assert.equal(late.start.code,'triple');assert.doesNotMatch(late.log,/うなりをスマッシュで崩した/);
});
test('trial loans a Smash weapon and displays the correct next cue',()=>{
 const {g,elements}=game();elements.get('monsterTrialOpen').listeners.click();
 elements.get('monsterTrialSelect').value='abyssCerberus';
 elements.get('monsterTrialForm').listeners.submit({preventDefault(){}});
 const s=g.state,e=s.battle.enemies[0];assert.equal(s.floor,91);assert(g.validSaved(s));
 assert.equal(s.gear.weapon.skill,'smash');assert.match(g.expandedIntent(e,s.battle).tip,/スマッシュ（SP4）/);
 s.sp=0;assert.match(g.expandedIntent(e,s.battle).tip,/SPが足りない/);
});
