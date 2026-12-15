// ===== EnemyGenerator.js - Item Generation & Loot Utilities =====
// Handles item cloning with rarity scaling and pyramid affixes
// Dependencies: RARITIES, RARITY_SCALE, BONUS_COUNT_BY_RARITY, QUALITY_BONUS, PYRAMID_AFFIXES (from data.js)

/**
 * Clone item with rarity scaling and pyramid affixes
 * @param {Object} base - Base item template from ITEMS
 * @param {string} rarity - Item rarity
 * @param {boolean} isPyramid - Whether this is a pyramid item
 * @returns {Object} Cloned item with applied bonuses
 */
function cloneItem(base, rarity, isPyramid = false) {
    const it = Object.assign({}, base);
    it.rarity = rarity;

    // Scale attributes based on rarity (Pyramid gear gets an extra 1.25x base stat boost)
    const scale = (RARITY_SCALE[rarity] || 1) * (isPyramid ? 1.25 : 1);
    if (it.atk) it.atk = Math.max(1, Math.round(it.atk * scale));
    if (it.def) it.def = Math.max(1, Math.round(it.def * scale));
    if (it.luck_gold) it.luck_gold = Math.max(1, Math.round(it.luck_gold * scale));
    if (it.luck_combat) it.luck_combat = Math.max(1, Math.round(it.luck_combat * scale));
    if (it.max_hp_bonus) it.max_hp_bonus = Math.max(1, Math.round(it.max_hp_bonus * scale));
    if (it.mana_bonus) it.mana_bonus = Math.max(1, Math.round(it.mana_bonus * scale));
    if (it.stamina_bonus) it.stamina_bonus = Math.max(1, Math.round(it.stamina_bonus * scale));
    if (it.crit_rate) it.crit_rate = Math.max(1, Math.round(it.crit_rate * scale));
    if (it.combo_rate) it.combo_rate = Math.max(1, Math.round(it.combo_rate * scale));
    if (it.skill_power) it.skill_power = Math.max(1, Math.round(it.skill_power * scale));

    // Add quality bonuses based on rarity (additive so base stats are never overwritten)
    const bonusCount = BONUS_COUNT_BY_RARITY[rarity] || 0;
    if (bonusCount > 0 && QUALITY_BONUS[it.slot] && QUALITY_BONUS[it.slot][rarity]) {
        const pool = QUALITY_BONUS[it.slot][rarity].slice();
        for (let n = 0; n < bonusCount && pool.length > 0; n++) {
            const idx = Math.floor(Math.random() * pool.length);
            const bonus = pool.splice(idx, 1)[0];
            for (const key in bonus) {
                if (!Object.prototype.hasOwnProperty.call(bonus, key)) continue;
                it[key] = (Number(it[key]) || 0) + (Number(bonus[key]) || 0);
            }
        }
    }

    // Add pyramid affix for pyramid items of any rarity
    if (isPyramid) {
        const affix = PYRAMID_AFFIXES[Math.floor(Math.random() * PYRAMID_AFFIXES.length)];
        it.affix = affix.id;
        it.affixName = affix.name;
        it.affixColor = affix.color;
        for (const key in affix.bonus) {
            if (it[key]) {
                it[key] += affix.bonus[key];
            } else {
                it[key] = affix.bonus[key];
            }
        }
        it.isPyramid = true;
    }

    return it;
}

// Expose globally for other modules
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
