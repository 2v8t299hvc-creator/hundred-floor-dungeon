const fs=require('node:fs'), vm=require('node:vm');
const harness=fs.readFileSync('tests/game.test.cjs','utf8').split('\n').slice(0,4).join('\n');
const names='gearComparison,equipGear,drawMap,attuneWeapon,attuneBlock,attuneScroll,startCopiedTrial,normalTrialSource,campBlock,useCamp,potionPower,depthQuality,makeShopStock,knownStaples,assignQuickSpell,quickSpells,useQuickSpell,crossroadData,chooseCrossroad,openExpeditionResult,adjacent,leaveBattle,drawFieldGuide,fieldGuideBook,rememberEncounter,rememberMonsterMove,awardMonsterDrop,eliteGearKeys,rareScroll,jobSalePrice,jobWeave,jobAffinity,jobRank,jobProbe';
module.exports=vm.runInThisContext('(function(require){'+harness.replace('globalThis.test={expandedEnemies', 'globalThis.test={'+names+',expandedEnemies')+';return {game};})')(require);
