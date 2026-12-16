// Event Handlers - Shared Helper Functions
// All equipment generation goes through EquipmentSystem (banding, affixes).

function generateItem(rarity, difficulty = 1, isPyramid = false, opts = {}) {
    const game = (typeof window !== 'undefined' && window.game) || null;
    return EquipmentSystem.generate(rarity, Object.assign({
        difficulty: difficulty || (game && game.difficulty) || 1,
        mapSteps: game ? (game.inPyramid ? (game.normalMapSteps || 0) : (game.map_steps || 0)) : 0,
        isPyramid: !!isPyramid,
        player: game ? game.player : null,
        origin: isPyramid ? 'pyramid' : 'event'
    }, opts));
}
