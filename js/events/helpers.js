// Event Handlers - Shared Helper Functions
// All equipment generation goes through EquipmentSystem (banding, affixes).

function generateItem(rarity, difficulty = 1, isPyramid = false, opts = {}) {
    const game = (typeof window !== 'undefined' && window.game) || null;
    const item = EquipmentSystem.generate(rarity, Object.assign({
        difficulty: difficulty || (game && game.difficulty) || 1,
        mapSteps: game ? (game.inPyramid ? (game.normalMapSteps || 0) : (game.map_steps || 0)) : 0,
        isPyramid: !!isPyramid,
        player: game ? game.player : null,
        origin: isPyramid ? 'pyramid' : 'event'
    }, opts));
// Batch 2: same duplicate same-slot epic guard as battle drops.
if (item && (rarity === 'epic' || rarity === 'legendary') && game && game.player &&!opts.slot) {
const stepNow = game.inPyramid? (game.normalMapSteps || 0): (game.map_steps || 0);
const last = game.player._lastEpicDrop;
if (last && last.slot === item.slot && stepNow - last.step <= 6) {
const others = ['weapon', 'armor', 'amulet'].filter(s2 => s2!== item.slot);
const alt = EquipmentSystem.generate(rarity, {
difficulty: difficulty || game.difficulty || 1,
mapSteps: stepNow, isPyramid:!!isPyramid,
player: game.player, origin: isPyramid? 'pyramid': 'event',
slot: others[Math.floor(Math.random() * others.length)]
});
if (alt) {
game.player._lastEpicDrop = { slot: alt.slot, step: stepNow};
return alt;
}
}
game.player._lastEpicDrop = { slot: item.slot, step: stepNow};
}
return item;
}
