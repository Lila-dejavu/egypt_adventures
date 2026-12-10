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
