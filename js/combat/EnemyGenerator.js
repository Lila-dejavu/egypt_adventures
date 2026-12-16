// ===== EnemyGenerator.js - Enemy roster; item generation delegates to
// EquipmentSystem (single authority, 1.1.57 rebuild).
function cloneItem(base, rarity, isPyramid = false, opts = {}) {
    const game = (typeof window !== 'undefined' && window.game) || null;
    const template = (base && base.templateId) ? base
        : EquipmentSystem.templateByName(base && base.name) || base;
    return EquipmentSystem.generateFromTemplate(template, rarity, Object.assign({
        difficulty: (game && game.difficulty) || 1,
        mapSteps: game ? (game.inPyramid ? (game.normalMapSteps || 0) : (game.map_steps || 0)) : 0,
        isPyramid: !!isPyramid,
        player: game ? game.player : null
    }, opts));
}
window.cloneItem = cloneItem;

// ===== Phase 3: 16-Enemy Roster (sprite index = egypt-battle-v2 spritesheet index) =====
// tier: which battle type this enemy naturally belongs to
// hpMul / atkMul: small per-enemy coefficients applied on top of the existing Config curve
const ENEMY_ROSTER = [
    { idx: 0,  tier: 'mini_boss', hpMul: 1.00, atkMul: 1.00, name: { 'zh-TW': '荷魯斯裁決者', en: 'Horus Arbiter',       fr: 'Arbitre d\'Horus' } },
    { idx: 1,  tier: 'monster',   hpMul: 1.05, atkMul: 0.95, name: { 'zh-TW': '法老衛士',     en: 'Pharaoh Guard',       fr: 'Garde du Pharaon' } },
    { idx: 2,  tier: 'monster',   hpMul: 1.10, atkMul: 0.90, name: { 'zh-TW': '木乃伊',       en: 'Mummy',               fr: 'Momie' } },
    { idx: 3,  tier: 'monster',   hpMul: 0.95, atkMul: 1.10, name: { 'zh-TW': '巨蠍',         en: 'Giant Scorpion',      fr: 'Scorpion Géant' } },
    { idx: 4,  tier: 'monster',   hpMul: 0.90, atkMul: 1.10, name: { 'zh-TW': '眼鏡蛇',       en: 'Cobra',               fr: 'Cobra' } },
    { idx: 5,  tier: 'elite',     hpMul: 1.00, atkMul: 1.05, name: { 'zh-TW': '骷髏將軍',     en: 'Skeleton General',    fr: 'Général Squelette' } },
    { idx: 6,  tier: 'elite',     hpMul: 1.05, atkMul: 1.05, name: { 'zh-TW': '阿努比斯',     en: 'Anubis',              fr: 'Anubis' } },
    { idx: 7,  tier: 'elite',     hpMul: 0.95, atkMul: 1.10, name: { 'zh-TW': '法老幽靈',     en: 'Pharaoh Phantom',     fr: 'Spectre du Pharaon' } },
    { idx: 8,  tier: 'elite',     hpMul: 1.20, atkMul: 0.90, name: { 'zh-TW': '石像守衛',     en: 'Stone Guardian',      fr: 'Gardien de Pierre' } },
    { idx: 9,  tier: 'monster',   hpMul: 1.00, atkMul: 1.05, name: { 'zh-TW': '盜墓賊首領',   en: 'Tomb Raider Boss',    fr: 'Chef Pilleur' } },
    { idx: 10, tier: 'monster',   hpMul: 0.95, atkMul: 1.15, name: { 'zh-TW': '火元素',       en: 'Fire Elemental',      fr: 'Élémentaire de Feu' } },
    { idx: 11, tier: 'elite',     hpMul: 0.95, atkMul: 1.10, name: { 'zh-TW': '暗影祭司',     en: 'Shadow Priest',       fr: 'Prêtre de l\'Ombre' } },
    { idx: 12, tier: 'elite',     hpMul: 1.15, atkMul: 1.00, name: { 'zh-TW': '獅身獸',       en: 'Sphinx Beast',        fr: 'Bête Sphinx' } },
    { idx: 13, tier: 'elite',     hpMul: 1.10, atkMul: 1.05, name: { 'zh-TW': '鱷魚神',       en: 'Crocodile God',       fr: 'Dieu Crocodile' } },
    { idx: 14, tier: 'monster',   hpMul: 0.90, atkMul: 1.05, name: { 'zh-TW': '暗影翼魔',     en: 'Shadow Gargoyle',     fr: 'Gargouille de l\'Ombre' } },
    { idx: 15, tier: 'boss',      hpMul: 1.00, atkMul: 1.00, name: { 'zh-TW': '最終法老',     en: 'Final Pharaoh',       fr: 'Pharaon Ultime' } }
];

// Cumulative unlock bands on a 0..40 progress scale
const ENEMY_PROGRESS_BANDS = [
    { maxStep: 10, add: [1, 2, 3, 4] },
    { maxStep: 20, add: [5, 8, 9, 14] },
    { maxStep: 30, add: [6, 7, 10, 11, 12, 13] },
    { maxStep: 39, add: [0] }
];

/**
 * Normalize current map progress to a 0..40 scale (works for NG+ maps with larger goals)
 */
function getEnemyProgress40(game) {
    if (!game) return 0;
    const steps = game.inPyramid ? (game.normalMapSteps || 0) : (game.map_steps || 0);
    const goal = Math.max(1, game.map_goal || 40);
    return Math.max(0, Math.min(40, Math.round((steps / goal) * 40)));
}

/**
 * List of enemy indices unlocked at the given 0..40 progress
 */
function getUnlockedEnemyIndices(progress40) {
    if (progress40 >= 40) return [15];
    const unlocked = [];
    for (const band of ENEMY_PROGRESS_BANDS) {
        unlocked.push(...band.add);
        if (progress40 <= band.maxStep) break;
    }
    return unlocked;
}

/**
 * Pick a roster enemy for a battle type based on current progress
 * @returns {Object} roster entry
 */
function pickRosterEnemy(game, type) {
    // Phase 7: Pyramid Dungeon uses 2 木乃伊 / 7 法老幽靈 / 8 石像守衛, and 15 最終法老 at throne/boss
    if (game && game.inPyramid) {
        if (type === 'boss') return ENEMY_ROSTER[15];
        const pyramidPool = [2, 7, 8];
        return ENEMY_ROSTER[pyramidPool[Math.floor(Math.random() * pyramidPool.length)]];
    }
    const progress40 = getEnemyProgress40(game);
    if (type === 'boss' || progress40 >= 40) return ENEMY_ROSTER[15];
    const unlocked = getUnlockedEnemyIndices(progress40).filter(i => i !== 15);
    let candidates = unlocked.filter(i => ENEMY_ROSTER[i].tier === type);
    if (!candidates.length) {
        // Tier not unlocked yet: fall back to the strongest unlocked tier (keeps Config stats for `type`)
        const fallbackTier = type === 'mini_boss' ? 'elite' : 'monster';
        candidates = unlocked.filter(i => ENEMY_ROSTER[i].tier === fallbackTier);
    }
    if (!candidates.length) candidates = unlocked.length ? unlocked : [1, 2, 3, 4];
    return ENEMY_ROSTER[candidates[Math.floor(Math.random() * candidates.length)]];
}

function getRosterEnemyName(idx, lang) {
    const entry = ENEMY_ROSTER[idx];
    if (!entry) return '';
    const l = lang || (typeof currentLanguage !== 'undefined' ? currentLanguage : 'zh-TW');
    return entry.name[l] || entry.name['zh-TW'];
}

window.ENEMY_ROSTER = ENEMY_ROSTER;
window.getEnemyProgress40 = getEnemyProgress40;
window.getUnlockedEnemyIndices = getUnlockedEnemyIndices;
window.pickRosterEnemy = pickRosterEnemy;
window.getRosterEnemyName = getRosterEnemyName;
