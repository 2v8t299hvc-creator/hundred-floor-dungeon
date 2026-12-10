// Reproducible normal-mode smoke playtest, plus contiguous late trials. No state edits to ease a run.
const fs=require('node:fs'),cp=require('node:child_process');
const baseline=process.argv[2],seeds=Number(process.argv[3]||24);
const fixture=fs.readFileSync('tests/game.test.cjs','utf8').split('\n').slice(0,4).join('\n')
 .replace("const html=fs.readFileSync('index.html','utf8');","const html=sourceHtml;")
 .replace('globalThis.test={expandedEnemies','globalThis.test={adjacent,leaveBattle,expandedEnemies');
const instantiate=source=>new Function('require','sourceHtml',fixture+';return game;')(require,source);
const roll=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const add=(a,b)=>a+b;
const value={attack:3,hp:.3,magic:1.7,defense:2.3,resist:2.5,sp:.45,mp:.3,speed:.8};
const gearScore=z=>z?(value[z.stat]||1)*z.power+(z.slot==='weapon'?((z.accuracy??100)/15+(z.element?5:0)-(z.spCost??0)+(z.skill?4:0)):0)+Object.entries(z.extra||{}).reduce((s,[k,v])=>s+(value[k]||1)*v,0):0;
const spell=(id,target=null)=>({type:'spell',id,target});
function run(game,seed,start=1){
 const {g,math,elements}=game(),root=id=>elements.get(id);
 math.random=roll(seed);g.startNew(start!==1,start);let battles=0,finalKiller='',steps=0,limitReason='';
 const camp=()=>root('actions')?.children.find(n=>n.textContent==='野営（薬草2）'&&!n.disabled);
 const tap=(id,label)=>{const n=root(id)?.children.find(n=>n.textContent===label&&!n.disabled);if(!n)return false;n.listeners.click();return true;};
 const checked=new WeakSet(),descend=()=>root('stairsConfirm').listeners.click();
 for(let n=0;n<10000&&!g.state.complete&&!g.state.dead;n++){
   const s=g.state,a=g.stats(),b=s.battle;
   if(s.transition){g.dismissFloorEvent();continue;}
   if(s.loot){g.dismissLoot();continue;}
   if(root('chestGoblinDialog')?.open){root('chestGoblinIgnore').listeners.click();continue;}
   if(b){
     if(b.status!=='active'){if(b.status==='won')battles++;g.leaveBattle();continue;}
     const visible=b.enemies.map((e,i)=>[e,i]).filter(([e])=>e.hp>0&&!e.escaped).sort(([a],[b])=>a.hp-b.hp);
     const [e,j]=visible[0],code=g.expandedIntent(e,b)?.code,w=g.weaponInfo(),have=(id,target=null)=>!g.canCast(id,target);
     let action=null;
     if(s.hp<a.hp*.61&&have('light4'))action=spell('light4');
     else if(s.hp<a.hp*.52&&have('water4'))action=spell('water4');
     else if(s.hp<a.hp*.5&&have('light1')&&(s.scrolls.light1>1||b.kind==='floorBoss'))action=spell('light1');
     else if(s.hp<a.hp*.57&&s.potions>0)action={type:'potion'};
     else if(code==='forge'&&have('water5'))action=spell('water5');
     else if(code==='roots'&&have('fire1',j))action=spell('fire1',j);
     else if(['mirror','storm','dive','seal','starfall','moonBurst','hammer','eliteDive','eliteBite'].includes(code))action={type:'guard'};
     else if(visible.length>=2&&have('dark1'))action=spell('dark1');
     else if(visible.length>=2&&have('water5'))action=spell('water5');
     else if(!['moonShield','eliteWard','eliteForge'].includes(code)&&e.hp>35&&have('fire4',j)&&s.mp>=18)action=spell('fire4',j);
     else if((e.species==='slimeKing'||code==='carapace'||e.hp>23&&s.scrolls.fire1>=3)&&have('fire1',j)&&s.mp>=8)action=spell('fire1',j);
     else if(code==='chimeStrike'&&e.chimeBeat!==b.turn-1)action={type:'guard'};
     else if(code==='crystalGaze')action={type:'guard'};
     else if(w.skill&&s.sp>=4)action={type:'smash',target:j};
     else if(s.sp>=w.spCost)action={type:'attack',target:j};else action={type:'guard'};
     g.resolveTurn(action);if(s.dead)finalKiller=e.name;continue;
   }
   const swap=s.equipmentBag.findIndex(z=>gearScore(z)>gearScore(s.gear[z.slot]));
   if(swap>=0){g.equipGear(swap);continue;}
   if(s.hp<a.hp*.55&&tap('actions','ポーションで回復'))continue;
   if((s.hp<a.hp*.59||s.mp<a.mp*.25)&&camp()){camp().listeners.click();continue;}
   if(s.tonics&&s.mp<a.mp*.65&&a.mp-s.mp>=10){g.useTonic();continue;}
   if(s.hp<a.hp*.69&&s.scrolls.light1>=2&&s.mp>=12&&g.cast('light1'))continue;
   if(s.xp>=12&&(s.jobs.mage[0]?.rank||0)<1){g.buyJob('apprentice');continue;}
   if(s.xp>=12&&(s.jobs.sword[0]?.rank||0)<1){g.buyJob('swordsman');continue;}
   if(s.xp>=6&&(s.jobs.adventure[0]?.rank||0)<1){g.buyJob('adventurer');continue;}
   if(s.xp>=10*(s.growth.hp+1)&&s.growth.hp<20&&s.growth.hp<=s.growth.attack+2){g.buyGrowth('hp');continue;}
   if(s.xp>=10*(s.growth.attack+1)&&s.growth.attack<20){g.buyGrowth('attack');continue;}
   const learn=Object.entries(g.spells).filter(([id,z])=>['light','water','fire','dark','wind'].includes(z.element)&&z.rank===s.levels[z.element]+1&&s.scrolls[id]>=2&&s.xp>=10*z.rank).sort((x,y)=>y[1].rank-x[1].rank)[0];
   if(learn){g.buyLevel(learn[1].element);continue;}
   if(s.xp>=10*(s.growth.magic+1)&&s.growth.magic<20){g.buyGrowth('magic');continue;}
   if(s.floor%10===0){
     if(!s.cells[6].used){
       const affinity={20:'炎',40:'炎',80:'水',100:'光'}[s.floor];
       if(affinity&&s.cells[24]?.facility==='forge'&&s.ore>=3&&s.dust>=2&&s.gear.weapon){
         g.step(24);tap('actions','設備を使う');
         const subtree=(n,find)=>!n?null:find(n)?n:n.children.map(c=>subtree(c,find)).find(Boolean);
         const tune=subtree(root('crafting'),n=>!n.disabled&&n.textContent?.startsWith(affinity+'を刻む'));
         if(tune){tune.listeners.click();continue;}
       }
       if(!s.cells[27].used&&(s.hp<a.hp||s.mp<a.mp||s.sp<a.sp)){
         g.step(27);if(tap('actions','基地で休憩'))continue;
       }
       g.step(6);continue;
     }
     g.step(2);descend();continue;
   }
   const stair=s.cells.findIndex(c=>c.type==='stairs'&&c.open);
   const tiles=s.cells.map((c,j)=>({c,j})).filter(({c,j})=>c.open?(!c.used&&!['empty','stairs'].includes(c.type)&&c.goblinChest===undefined&&(c.type!=='merchant'||!checked.has(c))):g.adjacent(j));
   const priority=({c})=>{
     if(c.type==='crossroad'&&c.known)return 0;
     if(!c.open)return c.known&&c.type==='stairs'&&s.hp>a.hp*.55?5:8;
     return c.type==='hp'?(s.hp<a.hp-15?0:15):c.type==='sp'?(s.mp<a.mp-9?1:15):c.type==='chest'?1:c.type==='merchant'?2:c.type==='mystery'?5:c.type==='rare'?12:c.type==='strong'?15:13;
   };
   tiles.sort((x,y)=>priority(x)-priority(y));
   if(stair>=0&&(!tiles.length||priority(tiles[0])>=5)){g.step(stair);descend();continue;}
   if(!tiles.length){limitReason='no reachable unexplored tile';break;}
   const {c,j}=tiles[0];const merchant=c.open&&c.type==='merchant';g.step(j);steps++;
   if(c.type==='crossroad'){
     const opt=root('crossroadOptions')?.children.map(z=>z.children[0])||[];
     const prefer={11:1,21:0,31:s.hp<a.hp*.45?0:1,41:s.mp<a.mp*.45?0:1,51:0,61:0,71:1,81:1,91:0}[s.floor]||0;
     const choice=[opt[prefer],opt[1-prefer]].find(x=>x&&!x.disabled);
     if(choice)choice.listeners.click();else root('crossroadClose')?.listeners.click();
   }
   if(merchant){
     (c.stock||[]).forEach((o,k)=>{
       const scroll=o.kind==='scroll'?g.spells[o.id]:null;
       const useful=(o.kind==='tool'&&(o.id==='potion'?s.potions<5:s.tonics<4))||(scroll&&s.levels[scroll.element]>=scroll.rank&&s.scrolls[o.id]<4)||(o.kind==='gear'&&gearScore(o.item)>gearScore(s.gear[o.item.slot]));
       if(useful&&s.gold>=g.shopPrice(o))g.buyShopOffer(k);
     });
     checked.add(c);g.closeShop();
   }
 }
 return {floor:g.state.floor,clear:g.state.complete,battles,steps,killer:finalKiller,limitReason:limitReason||(!g.state.dead&&!g.state.complete?'playtest action limit':'')};
}
function summarize(game,start,count){
 const runs=Array.from({length:count},(_,i)=>run(game,13214+79*i,start));
 const floors=[11,21,31,41,51,61,71,81,91,100].filter(n=>n>start&&runs.some(r=>r.floor>=n));
 return {start,count,entered:Object.fromEntries(floors.map(n=>[n,runs.filter(r=>r.floor>=n).length])),best:Math.max(...runs.map(r=>r.floor)),cleared:runs.filter(r=>r.clear).length,meanBattles:Math.round(runs.map(r=>r.battles).reduce(add)/count),deadEnds:runs.filter(r=>r.limitReason).length,example:runs.slice(0,8).map(r=>r.floor)};
}
if(require.main===module){
 const local=fs.readFileSync('index.html','utf8');
 const cases=baseline&&baseline!=='-'?[['before',cp.execFileSync('git',['show',baseline+':index.html'],{encoding:'utf8'})],['after',local]]:[['local',local]];
 for(const [key,source] of cases){
   const game=instantiate(source);
   for(const start of [1,41,71,91])console.log(key,JSON.stringify(summarize(game,start,start===1?seeds:6)));
 }
}
