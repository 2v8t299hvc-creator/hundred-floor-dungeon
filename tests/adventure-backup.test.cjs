const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test');
const fixture=fs.readFileSync('tests/game.test.cjs','utf8').split('\n').slice(0,4).join('\n')
 .replace('const ctx={document:', 'const ctx={Blob,document:')
 .replace('globalThis.test={expandedEnemies','globalThis.test={packAdventure,unpackAdventure,parseAdventureJSON,expandedEnemies');
const game=new Function('require',fixture+';return game;')(require);
test('file round-trip keeps both exploration and ongoing combat in the normal save',()=>{
 const {g}=game();g.startNew();const exploration=g.state;
 const x=g.packAdventure(exploration);assert.ok(x);assert.equal(JSON.stringify(g.unpackAdventure(x)),JSON.stringify(exploration));
 g.startBattle('battle');assert.ok(g.resolveTurn({type:'guard'}));
 const fighting=g.state,saved=g.packAdventure(fighting);
 assert.equal(fighting.battle.status,'active');assert.equal(g.unpackAdventure(saved).battle.turn,2);
 assert.equal(JSON.stringify(g.unpackAdventure(saved)),JSON.stringify(fighting));
});
test('legacy-v3 gear and jobs normalize; no new practice or other files admitted',()=>{
 const {g}=game();g.startNew();
 const old=JSON.parse(g.packAdventure(g.state));delete old.adventure.jobs;delete old.adventure.mainTree;
 const loaded=g.unpackAdventure(JSON.stringify(old));assert.ok(loaded);assert.deepEqual(Object.keys(loaded.jobs),['adventure','sword','mage']);
 const wrong=JSON.stringify({...old,adventure:{...old.adventure,practice:true}});assert.equal(g.unpackAdventure(wrong),null);
 assert.equal(g.unpackAdventure(JSON.stringify({...old,version:2})),null);
 assert.equal(g.unpackAdventure(JSON.stringify(old.adventure)),null);
 assert.equal(g.unpackAdventure(JSON.stringify({...old,adventure:{...old.adventure,floor:101}})),null);
 assert.equal(g.unpackAdventure('broken'),null);assert.equal(g.unpackAdventure(JSON.stringify(old)+' '.repeat(262144)),null);
 assert.equal(g.unpackAdventure(JSON.stringify(old).replace('"adventure":','"constructor":{},"adventure":')),null);
 assert.equal(g.parseAdventureJSON('{"x":1e400}'),null);
 assert.equal(g.parseAdventureJSON('['.repeat(60)+'1'+']'.repeat(60)),null);
 g.startNew(true,11);assert.equal(g.packAdventure(g.state),null);
});
