const assert=require('node:assert/strict'),fs=require('node:fs'),test=require('node:test');
const {game}=require('./rpg-harness.cjs');
test('50F boss uses the wide game image and the image itself can be tapped for a targeted spell',()=>{
 const h=game(),{g}=h;g.startNew(true,50);g.step(6);
 const combat=h.elements.get('combatants'),card=combat.children[0];
 assert.equal(combat.dataset.enemyCount,'1');assert.ok(card.classList.contains('boss-panorama'));
 const frame=card.children.find(x=>x.className==='boss-art-frame');
 const img=frame.children.find(x=>x.className==='enemy-art');
 assert.equal(img.src,'assets/visual/expanded/eclipseUnicorn-wide.webp');
 const data=fs.readFileSync(img.src);assert.equal(data.toString('ascii',0,4),'RIFF');assert.equal(data.toString('ascii',8,12),'WEBP');assert.ok(data.length<180000);
 h.elements.get('commands').children.find(x=>x.textContent==='スキル').listeners.click();
 const all=n=>[n,...n.children.flatMap(all)];
 const fire=all(h.elements.get('skillMenu')).find(x=>x.className==='spell-row'&&all(x).some(y=>y.textContent.startsWith('1 ファイア')));
 all(fire).find(x=>x.textContent==='使う').listeners.click();
 const clicked=combat.children[0].children.find(x=>x.className==='boss-art-frame').children.find(x=>x.className==='enemy-target');
 assert.ok(clicked&&!clicked.disabled);clicked.listeners.click();
 assert.equal(g.state.battle.turn,2);
});
test('10F goblin formation emphasizes the chief without removing independent targets',()=>{
 const h=game(),{g}=h;g.startNew(true,10,'balanced',0);g.step(6);
 const stage=h.elements.get('combatants'),cards=stage.children;
 assert.equal(cards.length,3);assert.equal(stage.dataset.enemyCount,'3');assert.equal(stage.dataset.familyFormation,'true');
 assert.equal(cards.filter(x=>x.classList.contains('family-chief')).length,1);
 assert(cards[0].classList.contains('family-chief'));assert.ok(cards.every(x=>!x.classList.contains('boss-panorama')));
 assert.equal(cards[0].children.find(x=>x.className==='enemy-art').src,'assets/visual/family-chief-ink.webp');
 const attack=h.elements.get('commands').children.find(x=>x.dataset.battleAttack!==undefined);attack.listeners.click();
 const name=h.elements.get('battleTargets').children.flatMap(x=>x.children).find(x=>x.dataset.targetName==='1');
 assert.ok(name);name.listeners.click();assert.equal(g.state.battle.turn,2);
 g.startNew(true,10,'balanced',1);g.step(6);
 assert.equal(stage.dataset.familyFormation,'false');assert(stage.children[0].classList.contains('boss-panorama'));
});

test('60F uses the new panoramic Naga battle sprite and the guide shares the new image',()=>{
 const h=game(),{g}=h;g.startNew(true,60);g.step(6);
 const cards=h.elements.get('combatants');
 const read=n=>[n,...n.children.flatMap(read)];
 const e=g.state.battle.enemies[0];assert.equal(e.species,'mirrorNaga');
 const art=read(cards).find(n=>n.className==='enemy-art');
 assert.equal(art.src,'assets/visual/expanded/mirrorNaga-ink-wide.webp');
 const data=fs.readFileSync(art.src);
 assert.equal(data.toString('ascii',8,12),'WEBP');assert.ok(data.length<180000);
 h.elements.get('fieldGuideOpen').listeners.click();
 const guide=read(h.elements.get('fieldGuideContent')).find(n=>n.alt==='水鏡ナーガ王の立ち絵');
 assert.equal(guide.src,art.src);
});

test('Naga only lights up its defensive stance when mirror can still respond',()=>{
 const h=game(),{g}=h;g.startNew(true,60);g.step(6);
 const cards=h.elements.get('combatants');
 const b=g.state.battle,e=b.enemies[0];
 const read=n=>[n,...n.children.flatMap(read)];
 const hasCue=()=>read(cards).some(n=>n.textContent.startsWith('反射の構え：'));
 const hasSheen=()=>read(cards).some(n=>n.className==='boss-mirror-sheen');
 assert.equal(hasSheen(),false);
 assert.equal(cards.children[0].dataset.guard,undefined);
 h.elements.get('commands').children.find(x=>x.textContent==='ガード').listeners.click();
 assert.equal(b.turn,2);assert.equal(cards.children[0].dataset.guard,'mirror');assert.ok(hasCue()&&hasSheen());
 e.counterTurn=2;g.drawBattle();assert.equal(cards.children[0].dataset.guard,undefined);assert.ok(!hasCue());
 e.counterTurn=0;e.effects.freeze={remaining:1};g.drawBattle();assert.ok(!hasCue());
 delete e.effects.freeze;b.stop=1;g.drawBattle();assert.ok(!hasCue());
 b.stop=0;g.drawBattle();assert.ok(hasCue());
 h.elements.get('commands').children.find(x=>x.textContent==='ガード').listeners.click();
 assert.equal(b.turn,3);assert.ok(!hasCue()&&!hasSheen());
});

test('10F Slime King fills the solo battle frame without replacing the original guide art',()=>{
 const h=game(),{g}=h;g.startNew(true,10);g.state.cells[6].encounter=1;g.step(6);
 const read=n=>[n,...n.children.flatMap(read)],stage=h.elements.get('combatants'),card=stage.children[0];
 assert.equal(g.state.battle.enemies[0].species,'slimeKing');
 assert.equal(stage.children.length,1);assert.ok(card.classList.contains('boss-panorama'));
 const frame=card.children.find(x=>x.className==='boss-art-frame');
 assert.ok(frame);assert.ok(card.children.some(x=>x.className==='enemy-nameplate'));
 const img=read(frame).find(x=>x.className==='enemy-art');
 assert.equal(img.src,'assets/visual/expanded/slimeKing-wide.webp');
 const data=fs.readFileSync(img.src);assert.equal(data.toString('ascii',0,4),'RIFF');assert.equal(data.toString('ascii',8,12),'WEBP');assert.ok(data.length<180000);
 assert.doesNotMatch(h.elements.get('battleCaption').textContent,/無属性半減/);
 assert.ok(read(h.elements.get('battleInfoBody')).some(x=>x.textContent.includes('無属性半減')));
 h.elements.get('commands').children.find(x=>x.textContent==='スキル').listeners.click();
 const fire=read(h.elements.get('skillMenu')).find(x=>x.className==='spell-row'&&read(x).some(y=>y.textContent.startsWith('1 ファイア')));
 read(fire).find(x=>x.textContent==='使う').listeners.click();
 const target=read(stage.children[0].children.find(x=>x.className==='boss-art-frame')).find(x=>x.className==='enemy-target');
 assert.ok(target&&!target.disabled);target.listeners.click();assert.equal(g.state.battle.turn,2);
 h.elements.get('fieldGuideOpen').listeners.click();
 assert.ok(read(h.elements.get('fieldGuideContent')).find(n=>n.src==='assets/visual/boss-slime-king.webp'));
});

test('70F Set shows the panoramic art, with a seal aura only when he is able to cast',()=>{
 const h=game(),{g}=h;g.startNew(true,70);g.step(6);
 const stage=h.elements.get('combatants'),b=g.state.battle,e=b.enemies[0];
 const all=n=>[n,...n.children.flatMap(all)];
 const guard=()=>h.elements.get('commands').children.find(x=>x.textContent==='ガード').listeners.click();
 const aura=()=>all(stage).find(n=>n.className==='boss-seal-aura');
 const sealPath='assets/visual/effects/sealAnubis-scales.svg';
 const sealArt=fs.readFileSync(sealPath,'utf8');
 assert.match(sealArt,/viewBox="0 0 640 320"/);
 assert.ok(sealArt.length<3500);
 assert.doesNotMatch(sealArt,/<rect|linearGradient|radialGradient/);
 const css=fs.readFileSync('index.html','utf8');
 assert.ok(css.includes("background:url('"+sealPath+"') center/contain no-repeat"));
 assert.match(css,/prefers-reduced-motion:reduce\)\{\.boss-seal-aura::before\{animation:none\}\}/);

 const active=()=>stage.children[0].dataset.cast==='seal'&&aura()&&all(stage).some(n=>n.textContent.startsWith('封印の予兆：'));
 assert.equal(e.species,'sealAnubis');
 const art=all(stage).find(n=>n.className==='enemy-art');
 assert.equal(art.src,'assets/visual/expanded/sealAnubis-wide.webp');
 const data=fs.readFileSync(art.src);assert.equal(data.toString('ascii',8,12),'WEBP');assert.ok(data.length<180000);
 assert.equal(aura(),undefined);guard();assert.equal(aura(),undefined);guard();assert.equal(b.turn,3);assert.ok(active());
 e.effects.stun={remaining:1};g.drawBattle();assert.equal(aura(),undefined);
 delete e.effects.stun;b.stop=1;g.drawBattle();assert.equal(aura(),undefined);
 b.stop=0;g.drawBattle();assert.ok(active());
 h.elements.get('commands').children.find(x=>x.textContent==='スキル').listeners.click();
 const fire=all(h.elements.get('skillMenu')).find(x=>x.className==='spell-row'&&all(x).some(y=>y.textContent.startsWith('1 ファイア')));
 all(fire).find(x=>x.textContent==='使う').listeners.click();
 const frame=all(stage).find(n=>n.className==='boss-art-frame');
 assert.ok(active());assert.ok(frame.children.some(n=>n.className==='enemy-target'));
 const mp=g.state.mp;
 h.elements.get('battleTargets').children.find(n=>n.textContent==='戻る').listeners.click();guard();
 assert.equal(g.state.mp,mp);assert.equal(g.state.debuffs.weak,undefined);assert.equal(b.turn,4);assert.equal(aura(),undefined);
 h.elements.get('fieldGuideOpen').listeners.click();
 assert.ok(all(h.elements.get('fieldGuideContent')).some(n=>n.src==='assets/visual/expanded/sealAnubis.webp'));
});

test('Tide Croc shows an actionable water warning while retaining guard counterplay and guide art',()=>{
 const h=game(),{g}=h;g.startNew(true,51);g.startBattle('strong');g.drawBattle();
 const stage=h.elements.get('combatants'),b=g.state.battle,e=b.enemies[0];
 const all=n=>[n,...n.children.flatMap(all)];
 const cue=()=>all(stage).find(n=>n.className==='enemy-tide-current');
 const hasCrocText=t=>all(stage).some(n=>n.className==='enemy-intent'&&n.textContent.includes(t));
 const command=label=>h.elements.get('commands').children.find(n=>n.textContent===label);
 assert.equal(e.species,'tideCroc'); assert.equal(e.boss,false);
 assert.ok(stage.children[0].classList.contains('elite-panorama'));
 assert.ok(!stage.children[0].classList.contains('boss-panorama'));
 const art=all(stage).find(n=>n.className==='enemy-art');
 assert.equal(art.src,'assets/visual/expanded/tideCroc-wide.webp');
 const data=fs.readFileSync(art.src);assert.equal(data.toString('ascii',8,12),'WEBP');assert.ok(data.length<180000);
 assert.ok(cue());assert.ok(hasCrocText('水流の予兆'));
 for(const effect of ['freeze','stun','slow']){
   e.effects[effect]={remaining:1};g.drawBattle();assert.equal(cue(),undefined);
   delete e.effects[effect];
 }
 b.stop=1;g.drawBattle();assert.equal(cue(),undefined);b.stop=0;g.drawBattle();
 command('ガード').listeners.click();
 assert.equal(b.turn,2);assert.equal(e.landingTurn,2);assert.equal(cue(),undefined);
 assert.ok(hasCrocText('与ダメージ35%増'));
 for(let i=0;i<3;i++)command('ガード').listeners.click();
 assert.equal(b.turn,5);assert.ok(cue());
 command('スキル').listeners.click();
 const fire=all(h.elements.get('skillMenu')).find(n=>n.className==='spell-row'&&all(n).some(x=>x.textContent.startsWith('1 ファイア')));
 all(fire).find(x=>x.textContent==='使う').listeners.click();
 const frame=all(stage).find(n=>n.className==='boss-art-frame');
 assert.ok(frame.children.some(n=>n.className==='enemy-tide-current'));
 frame.children.find(n=>n.className==='enemy-target').listeners.click();
 assert.equal(b.turn,6);assert.equal(cue(),undefined);
 h.elements.get('fieldGuideOpen').listeners.click();
 assert.ok(all(h.elements.get('fieldGuideContent')).some(n=>n.src==='assets/visual/expanded/tideCroc.webp'));
});

test('80F Aureo shows flying embers only before an actionable furnace breath, with water counterplay intact',()=>{
 const make=()=>{
  const h=game(),{g}=h;g.startNew(true,80);g.step(6);
  return {...h,b:g.state.battle,e:g.state.battle.enemies[0]};
 };
 const a=make(),b=make(),{g,e}=a;
 const all=n=>[n,...n.children.flatMap(all)];
 const stage=a.elements.get('combatants');
 const embers=()=>all(stage).find(n=>n.className==='boss-furnace-embers');
 const art=all(stage).find(n=>n.className==='enemy-art');
 assert.equal(e.species,'goldenDrake');assert.equal(art.src,'assets/visual/expanded/goldenDrake-wide.webp');
 const bytes=fs.readFileSync(art.src);assert.equal(bytes.toString('ascii',8,12),'WEBP');assert.ok(bytes.length<180000);
 for(const h of [a,b]){
  h.g.state.activeAlly=null;
  h.g.state.shield=0;
  h.g.resolveTurn({type:'guard'});h.g.resolveTurn({type:'guard'});
  assert.equal(h.b.turn,3);
 }
 assert.ok(embers());assert.ok(all(stage).some(n=>n.textContent.startsWith('炉心が赤熱：')));
 e.effects.freeze={remaining:1};g.drawBattle();assert.equal(embers(),undefined);delete e.effects.freeze;
 a.b.stop=1;g.drawBattle();assert.equal(embers(),undefined);a.b.stop=0;g.drawBattle();assert.ok(embers());
 const hp=a.g.state.hp,otherHp=b.g.state.hp;
 a.g.resolveTurn({type:'spell',id:'water5'});b.g.resolveTurn({type:'spell',id:'wind5'});
 assert.match(a.b.log.join(' '),/炉心ブレスを崩した/);assert.doesNotMatch(b.b.log.join(' '),/炉心ブレスを崩した/);
 assert.ok(hp-a.g.state.hp<otherHp-b.g.state.hp);
 assert.equal(a.b.turn,4);assert.equal(embers(),undefined);
 a.elements.get('fieldGuideOpen').listeners.click();
 assert.ok(all(a.elements.get('fieldGuideContent')).some(n=>n.src==='assets/visual/expanded/goldenDrake.webp'));
});

test('90F separates Vayu’s wind buildup, actionable storm and exposed eye in the panoramic frame',()=>{
 const h=game(),{g}=h;g.startNew(true,90);g.step(6);
 const b=g.state.battle,e=b.enemies[0],stage=h.elements.get('combatants');
 const all=n=>[n,...n.children.flatMap(all)];
 const phase=()=>stage.children[0].dataset.windPhase;
 const gust=()=>all(stage).find(n=>n.className==='boss-sky-gust');
 const said=text=>all(stage).some(n=>n.className==='enemy-intent'&&n.textContent.includes(text));
 assert.equal(e.species,'skyDragon');
 assert.equal(e.male,true);
 const art=all(stage).find(n=>n.className==='enemy-art');
 assert.equal(art.src,'assets/visual/expanded/skyDragon-ink-wide.webp');
 const bytes=fs.readFileSync(art.src);
 assert.equal(bytes.toString('ascii',8,12),'WEBP');assert.ok(bytes.length<180000);
 const guard=()=>assert.ok(g.resolveTurn({type:'guard'}));
 assert.ok(!gust());guard();
 assert.equal(phase(),'tailwind');assert.ok(gust());assert.ok(said('風が集まる'));guard();
 assert.equal(phase(),'storm');assert.ok(gust());assert.ok(said('嵐の予兆'));
 for(const fx of ['freeze','stun','slow']){
  e.effects[fx]={remaining:1};g.drawBattle();assert.equal(phase(),undefined);assert.ok(!gust());
  delete e.effects[fx];
 }
 b.stop=1;g.drawBattle();assert.ok(!gust());b.stop=0;g.drawBattle();assert.ok(gust());
 guard();assert.equal(phase(),'eye');assert.ok(!gust());assert.ok(said('与ダメージ35%増'));
 e.effects.stun={remaining:1};g.drawBattle();assert.equal(phase(),'eye');assert.ok(said('与ダメージ35%増'));
 h.elements.get('fieldGuideOpen').listeners.click();
 assert.ok(all(h.elements.get('fieldGuideContent')).some(n=>n.src==='assets/visual/expanded/skyDragon.webp'));
});

test('100F Nova uses distinct panoramic cast cues without misreporting a blocked renewal',()=>{
 const h=game(),{g}=h;g.startNew(true,100);g.step(6);
 const stage=h.elements.get('combatants'),b=g.state.battle,e=b.enemies[0];
 const all=n=>[n,...n.children.flatMap(all)];
 const phase=()=>stage.children[0].dataset.originPhase;
 const aura=()=>all(stage).find(n=>n.className==='boss-origin-aura');
 const said=substr=>all(stage).some(n=>n.className==='enemy-intent'&&n.textContent.includes(substr));
 const guard=()=>assert.ok(g.resolveTurn({type:'guard'}));
 assert.equal(e.species,'originDragon');assert.equal(e.male,true);
 const art=all(stage).find(n=>n.className==='enemy-art');
 assert.equal(art.src,'assets/visual/expanded/originDragon-ink-wide.webp');
 const data=fs.readFileSync(art.src);
 assert.equal(data.toString('ascii',8,12),'WEBP');assert.ok(data.length<180000);
 assert.ok(!aura());guard();
 assert.equal(b.turn,2);assert.ok(!aura());assert.ok(said('原初の鱗'));
 b.stop=1;g.drawBattle();assert.ok(said('原初の鱗'));b.stop=0;
 guard();assert.equal(b.turn,3);assert.equal(phase(),'starfall');
 assert.ok(said('星火の予兆'));assert.ok(aura());
 for(const fx of ['freeze','stun','slow']){
   e.effects[fx]={remaining:1};g.drawBattle();assert.ok(!aura());assert.ok(!said('星火の予兆'));
   delete e.effects[fx];
 }
 guard();assert.equal(b.turn,4);assert.ok(!aura());guard();
 assert.equal(b.turn,5);assert.equal(phase(),'renew');assert.ok(said('再生の予兆'));assert.ok(aura());
 b.stop=1;g.drawBattle();assert.ok(!aura());b.stop=0;
 e.interruptTurn=b.turn;g.drawBattle();assert.ok(!aura());assert.ok(said('再生を阻止した'));
 guard();assert.equal(b.turn,6);assert.ok(!aura());assert.equal(phase(),'opening');
 assert.ok(said('与ダメージ35%増'));
 e.effects.freeze={remaining:1};g.drawBattle();assert.ok(said('与ダメージ35%増'));
 h.elements.get('fieldGuideOpen').listeners.click();
 assert.ok(all(h.elements.get('fieldGuideContent')).some(n=>n.src==='assets/visual/expanded/originDragon.webp'));
});

test('20F Veld fills the arena with his own portrait and lights up only the actionable hammer cue',()=>{
 const h=game(),{g}=h;g.startNew(true,20);g.step(6);
 const stage=h.elements.get('combatants'),b=g.state.battle,e=b.enemies[0];
 const all=n=>[n,...n.children.flatMap(all)];
 const phase=()=>stage.children[0].dataset.jadePhase;
 const aura=()=>all(stage).find(n=>n.className==='boss-jade-aura');
 const artPath='assets/visual/effects/jadeWarden-quake.svg';
 const cue=fs.readFileSync(artPath,'utf8');
 assert.match(cue,/viewBox="0 0 640 320"/);assert.ok(cue.length<3500);
 assert.doesNotMatch(cue,/<rect|[Gg]radient/);
 const css=fs.readFileSync('index.html','utf8');
 assert.ok(css.includes("background:url('"+artPath+"') center/contain no-repeat"));
 assert.match(css,/prefers-reduced-motion:reduce\)\{\.boss-jade-aura::before\{animation:none\}\}/);

 const said=str=>all(stage).some(n=>n.className==='enemy-intent'&&n.textContent.includes(str));
 const guard=()=>assert.ok(g.resolveTurn({type:'guard'}));
 const art=all(stage).find(n=>n.className==='enemy-art');
 assert.equal(e.species,'jadeWarden');assert.equal(e.male,true);
 assert.equal(art.src,'assets/visual/expanded/jadeWarden-wide.webp');
 const data=fs.readFileSync(art.src);
 assert.equal(data.toString('ascii',8,12),'WEBP');assert.ok(data.length<180000);
 assert.ok(said('碧晶の甲殻'));assert.ok(!aura());guard();
 assert.equal(b.turn,2);assert.equal(phase(),'hammer');assert.ok(aura());assert.ok(said('大槌の予兆'));
 for(const fx of ['freeze','stun','slow']){
   e.effects[fx]={remaining:1};g.drawBattle();assert.ok(!aura());assert.ok(!said('大槌の予兆'));
   delete e.effects[fx];
 }
 b.stop=1;g.drawBattle();assert.ok(!aura());b.stop=0;g.drawBattle();assert.ok(aura());
 guard();assert.equal(b.turn,3);assert.equal(phase(),'opening');assert.ok(!aura());assert.ok(said('与ダメージ35%増'));
 e.effects.freeze={remaining:1};g.drawBattle();assert.ok(said('甲殻のひび'));
 h.elements.get('fieldGuideOpen').listeners.click();
 assert.ok(all(h.elements.get('fieldGuideContent')).some(n=>n.src==='assets/visual/expanded/jadeWarden.webp'));
});

test('30F Harpy telegraphs its dive inside wide art and only promises a damage opening after a guarded dive',()=>{
 for(const action of ['guard','attack','stop']){
   const h=game(),{g}=h;g.startNew(true,30);g.step(6);
   const stage=h.elements.get('combatants'),b=g.state.battle,e=b.enemies[0];
   const nodes=n=>[n,...n.children.flatMap(nodes)];
   const phase=()=>stage.children[0].dataset.harpyPhase;
   const wind=()=>nodes(stage).find(n=>n.className==='boss-harpy-wind');
   const said=str=>nodes(stage).some(n=>n.className==='enemy-intent'&&n.textContent.includes(str));
   const guard=()=>assert.ok(g.resolveTurn({type:'guard'}));
   const art=nodes(stage).find(n=>n.className==='enemy-art');
   assert.equal(e.species,'stormHarpy');assert.equal(e.male,true);
   assert.equal(art.src,'assets/visual/expanded/stormHarpy-wide.webp');
   const asset=fs.readFileSync(art.src);assert.equal(asset.toString('ascii',8,12),'WEBP');assert.ok(asset.length<180000);
   assert.ok(!wind());guard();
   assert.equal(b.turn,2);assert.equal(phase(),'loft');assert.ok(wind());assert.ok(said('翼に風が集まる'));
   guard();
   assert.equal(b.turn,3);assert.equal(phase(),'dive');assert.ok(wind());assert.ok(said('急降下の予兆'));
   for(const fx of ['freeze','stun','slow']){
     e.effects[fx]={remaining:1,max:1};g.drawBattle();assert.ok(!wind());assert.ok(!said('急降下の予兆'));
     delete e.effects[fx];
   }
   if(action==='stop')b.stop=1;
   g.drawBattle();assert.equal(!!wind(),action!=='stop');
   assert.ok(g.resolveTurn({type:action==='stop'?'guard':action,target:0}));
   assert.equal(b.turn,4);assert.equal(phase(),action==='guard'?'stagger':'landing');assert.ok(!wind());
   assert.equal(said('与ダメージ35%増'),action==='guard');
   assert.equal(said('体勢は崩れていない'),action!=='guard');
   if(action==='guard'){e.effects.freeze={remaining:1,max:1};g.drawBattle();assert.ok(said('与ダメージ35%増'));}
   h.elements.get('fieldGuideOpen').listeners.click();
   assert.ok(nodes(h.elements.get('fieldGuideContent')).some(n=>n.src==='assets/visual/expanded/stormHarpy.webp'));
 }
});

test('40F Treant signals real regeneration inside its own panorama and removes the light when interruption is certain',()=>{
 for(const route of ['guard','fire','heavy','stop']){
   const h=game(),{g}=h;g.startNew(true,40);g.step(6);
   const stage=h.elements.get('combatants'),s=g.state,b=s.battle,e=b.enemies[0];
   const nodes=n=>[n,...n.children.flatMap(nodes)];
   const aura=()=>nodes(stage).find(n=>n.className==='boss-root-aura');
   const said=str=>nodes(stage).some(n=>n.className==='enemy-intent'&&n.textContent.includes(str));
   const guard=()=>assert.ok(g.resolveTurn({type:'guard'}));
   const art=nodes(stage).find(n=>n.className==='enemy-art');
   assert.equal(e.species,'briarTreant');assert.equal(e.male,true);
   assert.equal(art.src,'assets/visual/expanded/briarTreant-wide.webp');
   const asset=fs.readFileSync(art.src);
   assert.equal(asset.toString('ascii',8,12),'WEBP');assert.ok(asset.length<180000);
   assert.ok(!aura());guard();guard();guard();
   assert.equal(b.turn,4);assert.ok(aura());assert.ok(said('根が光る'));assert.ok(said('12%ぶんの一撃'));
   for(const fx of ['freeze','stun','slow']){
     e.effects[fx]={remaining:1,max:1};g.drawBattle();assert.ok(!aura());assert.ok(!said('根が光る'));
     delete e.effects[fx];
   }
   e.interruptTurn=b.turn;g.drawBattle();assert.ok(!aura());assert.ok(said('再生を阻止した'));delete e.interruptTurn;
   if(route==='stop'){b.stop=1;g.drawBattle();assert.ok(!aura());}
   s.allies=[];s.activeAlly=null;e.hp=e.maxHp-100;const before=e.hp;
   if(route==='fire')assert.ok(g.cast('fire1',0));
   else if(route==='heavy')assert.ok(g.resolveTurn({type:'smash',target:0}));
   else guard();
   assert.equal(b.turn,5,route);assert.ok(!aura());
   const outcome=b.log.join('\n');
   if(route==='guard'){assert.equal(e.hp-before,Math.ceil(e.maxHp*.13));assert.match(outcome,/のHPが32回復/);}
   else{assert.ok(e.hp<=before,route);assert.doesNotMatch(outcome,/古樹王のHPが\d+回復/);}
   if(route==='fire'||route==='heavy')assert.match(outcome,/根の再生を崩した/);
   h.elements.get('fieldGuideOpen').listeners.click();
   assert.ok(nodes(h.elements.get('fieldGuideContent')).some(n=>n.src==='assets/visual/expanded/briarTreant.webp'));
 }
});
