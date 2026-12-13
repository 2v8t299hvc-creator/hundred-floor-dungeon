const {test}=require('node:test'),assert=require('node:assert/strict'),{game}=require('./rpg-harness.cjs');
function battle(species,element,turn,opt={}){
 const {g,math}=game();g.startNew(true,91);
 const s=g.state;s.allies=[];s.activeAlly=null;
 const pack=opt.pair?[g.expandedEnemies.voidLynx,g.expandedEnemies[species]]:[g.expandedEnemies[species]];
 g.startBattle('battle',undefined,pack);
 const b=s.battle,target=b.enemies.length-1,e=b.enemies[target];
 e.hp=e.maxHp=2000;b.turn=turn;math.random=()=>.1;
 s.gear.weapon={...s.gear.weapon,element,accuracy:100};s.sp=15;s.hp=g.stats().hp;s.shield=0;
 if(opt.freeze)g.effect(e.effects,'freeze',1);
 return {g,b,s,e,target};
}
function act(t,type='attack'){
 const {g,s,b,e,target}=t,hp=e.hp,sp=s.sp,hero=s.hp;
 assert(g.resolveTurn({type,target}));
 return {dealt:hp-e.hp,sp:s.sp-sp,hurt:hero-s.hp,log:b.log.join(' '),turn:b.turn};
}
test('a direct grounded weapon hit pierces only the armored obsidian tortoise, while guard saves SP',()=>{
 const earth=battle('obsidianTortoise','earth',3);assert.match(earth.g.expandedIntent(earth.e,earth.b).tip,/土属性の武器なら鎧を貫く/);
 const bright=act(earth),guard=act(battle('obsidianTortoise','earth',3),'guard'),plain=act(battle('obsidianTortoise',null,3));
 const unarmored=act(battle('obsidianTortoise','earth',4));
 assert.equal(bright.dealt,unarmored.dealt);assert(bright.dealt>plain.dealt);
 assert.match(bright.log,/土属性の一撃が黒曜ガメの鎧を貫いた/);
 assert.doesNotMatch(unarmored.log,/の鎧を貫いた/);
 assert.match(plain.log,/黒曜の鎧でダメージを軽減/);
 assert(guard.sp>0&&guard.hurt<bright.hurt);assert.equal(guard.turn,4);assert.equal(guard.dealt,0);
});
test('frozen armor persists, the cover stance and other braces remain distinct',()=>{
 const earth=act(battle('obsidianTortoise','earth',3,{freeze:true})),plain=act(battle('obsidianTortoise',null,3,{freeze:true}));
 assert(earth.dealt>plain.dealt);assert.equal(earth.hurt,0);
 const pair=battle('obsidianTortoise','earth',1,{pair:true});
 assert.equal(pair.g.expandedIntent(pair.e,pair.b).code,'duoCover');assert.doesNotMatch(act(pair).log,/の鎧を貫いた/);
 const badger=act(battle('quartzBadger','earth',3));
 assert.match(badger.log,/灰晶の殻でダメージを軽減/);assert.doesNotMatch(badger.log,/の鎧を貫いた/);
});
