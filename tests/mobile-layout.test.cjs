const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');

const html = readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const start = html.indexOf('/* Short screens must scroll in document order');
assert.ok(start >= 0, 'mobile layout overrides must follow the desktop CSS');
const end = html.indexOf('</style>', start);
const css = html.slice(start, end);

test('short landscape uses separate rows for HUD, playfield and navigation', () => {
  const landscape = css.slice(css.lastIndexOf('@media'));
  assert.match(landscape, /\(min-width:601px\).*\(max-height:520px\)/);
  assert.match(landscape, /grid-template-rows:auto auto auto/);
  assert.match(landscape, /\.hero-hud \{grid-column:1;grid-row:1\}/);
  assert.match(landscape, /\.exploration-stage \{grid-column:1\/-1;grid-row:2\}/);
  assert.match(landscape, /\.game-nav \{grid-column:1\/-1;grid-row:3\}/);
  assert.match(landscape, /\.support-badge \{[^}]*width:auto/);
});

test('mobile targets have room to tap and battle panels scroll', () => {
  assert.match(css, /\.enemy-target \{min-height:44px\}/);
  assert.match(css, /\.command-grid \.action \{min-width:0;min-height:44px/);
  assert.match(css, /\.nav-item \{min-width:0;min-height:44px/);
  assert.match(css, /\.job-detail-mode \.job-detail \{overflow:auto/);
  assert.match(css, /\.overlay-panel>\.actions \{position:static\}/);
  assert.match(css, /env\(safe-area-inset-bottom\)/);
});

test('inventory and other long panels keep their headings outside the scrollport', () => {
  for (const id of ['bagPanel','allyPanel','logPanel','fieldGuidePanel','helpPanel']) {
    const panel=html.match(new RegExp('<section id="'+id+'"[^>]*>(.*?)</section>','s'));
    assert.ok(panel, id);
    assert.match(panel[0], /class="overlay-panel panel-with-scroll hide"/);
    const fixedControls=id==='bagPanel'
      ? /data-close="bagPanel"[^>]*>[^<]*<\/button><\/div><div id="bagTabs"[^>]*>.*?<\/div><div class="panel-scroll" id="bagScrollport">/s
      : id==='logPanel'
      ? /data-close="logPanel"[^>]*>[^<]*<\/button><\/div><div id="logTabs"[^>]*>[\s\S]*?<\/div><div id="logScrollport" class="panel-scroll">/
      : id === 'helpPanel'
      ? /data-close="helpPanel"[^>]*>[^<]*<\/button><\/div><div id="helpTabs"[^>]*>[\s\S]*?<\/div><div id="helpScrollport" class="panel-scroll">/
      : /data-close="[^"]+"[^>]*>[^<]*<\/button><\/div><div class="panel-scroll">/;
    assert.match(panel[1],fixedControls);
  }
  assert.match(html, /\.panel-with-scroll>\.panel-scroll\s*\{[^}]*min-height:0;overflow:auto/);
});

test('bag views keep the gear visible first and hide secondary pages until selected', () => {
  for (const [name,hidden] of [['Gear',false],['Scroll',true],['Stats',true]]) {
    assert.match(html,new RegExp('id="bag'+name+'Tab" aria-pressed="'+!hidden+'" aria-controls="bag'+name+'Page"'));
    assert.match(html,new RegExp('id="bag'+name+'Page" aria-label="[^"]+"'+(hidden?' hidden':'')+'>'));
  }
  assert.match(html,/#bagPanel \.bag-page\[hidden\] \{display:none\}/);
  assert.match(html,/function bringGearIntoView\(\)[\s\S]{0,250}scrollIntoView\?\.\(\{block:'start'\}\)/);
});

test('the shop close and purchase feedback remain outside the scrolling stock', () => {
  const shop=html.match(/<dialog id="shopDialog"[\s\S]*?<\/dialog>/)[0];
  assert.match(shop, /id="shopClose"[^>]*>[^<]*<\/button>\s*<\/header>\s*<div class="shop-content" id="shopStock"><\/div>\s*<p id="shopStatus"/);
  assert.match(html, /#shopDialog\[open\]\s*\{display:flex;flex-direction:column;overflow:hidden\}/);
  assert.match(html, /#shopDialog \.shop-content\s*\{[^}]*overflow:auto/);
  assert.match(css, /#shopDialog \.shop-close\s*\{width:44px;height:44px/);
  assert.match(html, /dialog\.showModal\(\);\s*dialog\.scrollTop = 0;\s*\$\('shopStock'\)\.scrollTop = 0;/);
});

test('taller battle layout keeps longer enemy intents in flow rather than over the commands', () => {
  assert.match(html, /body\.in-game\.in-battle #game \{height:auto;min-height:/);
  assert.match(html, /body\.in-game\.in-battle \.enemy-stage \{flex:none;min-height:0/);
});

test('redrawing the forge brings the next action, cancel return, or crafted receipt into view',()=>{
  assert.match(html,/function focusForgeControl\(selector\)\{[\s\S]*?scrollIntoView\?\.\(\{block:'center'\}\)/);
  assert.match(html,/if\(r\.gear\)focusForgeControl\('\[data-forge-equip="/);
  assert.match(html,/forgePending=\{id:'refine',qty:forgeRefineQty,stock:steelStock\(\)\};\s+draw\(\);focusForgeControl/);
  assert.match(html,/forgePending=\{id,item:worn,temperBatch:[^\n]+\};\s*draw\(\);focusForgeControl\('\[data-refine-confirm=/);
  assert.match(html,/forgePending=null;draw\(\);focusForgeControl\('\[data-refine-pick=/);
});

test('completing an action from skills returns focus to a live battle control',()=>{
 assert.match(html,/const usedSkillSheet=skillsOpen;\s+skillsOpen=false;selectedSpell=null;save\(\);draw\(\);\s+if\(usedSkillSheet\)focusAfterBattleSkill\(\)/);
 assert.match(html,/function focusAfterBattleSkill\(\)\{[\s\S]*?data-battle-guard[\s\S]*?battleActions[\s\S]*?focus\(\{preventScroll:true\}\)[\s\S]*?block:'center'/);
});

test('a valid target from name or artwork returns to an enabled live control, without making a second action',()=>{
 assert.match(html,/function focusAfterBattleTarget\(\)\s*\{[\s\S]*?data-battle-attack\]:not\(:disabled\)[\s\S]*?battleActions[\s\S]*?focus\(\{preventScroll:true\}\)[\s\S]*?block:'center'/);
 assert.match(html,/const fromSkills=skillsOpen;\s+const resolved=selection==='plainSmash'\?resolveTurn\(\{type:'smash',target:index,keepShield:true\}\)\s+:spells\[selection\]\?cast\(selection,index\):resolveTurn\(\{type:selection,target:index\}\);[\s\S]*?if\(resolved&&!fromSkills\)focusAfterBattleTarget\(\);\s+return resolved;/);
 assert.equal((html.match(/battleTargetAction\(b,selectedSpell,index\)/g)||[]).length,2);
});

test('a turn-ending result focuses the primary exit, never the optional boss replay',()=>{
 assert.match(html,/else if\(b\.status!==.active.\)focusBattleExit\(\)/);
 assert.match(html,/function focusBattleExit\(\)[\s\S]*?data-battle-exit[\s\S]*?preventScroll:true[\s\S]*?block:'nearest'/);
 assert.match(html,/button\(result,label,leaveBattle\)\.dataset\.battleExit='true'/);
 assert.match(html,/\.result-actions \[data-battle-exit\] \{min-height:44px/);
});


test('Game record tabs are fixed outside the scrollport and have one initially visible panel',()=>{
 assert.match(html,/id="logExploreTab"[^>]*aria-pressed="true" aria-controls="logExplorePage"/);
 for(const name of ['Battle','Ledger']){
  assert.match(html,new RegExp('id="log'+name+'Tab"[^>]*aria-pressed="false" aria-controls="log'+name+'Page"'));
  assert.match(html,new RegExp('id="log'+name+'Page"[^>]* hidden>'));
 }
 assert.match(html,/if\(selected==='Ledger'\)drawExpeditionLedger/);
 assert.match(html,/open.scrollTop=selected==='Battle'\?open.scrollHeight:0/);
});
