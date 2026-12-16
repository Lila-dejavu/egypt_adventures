// ===== Forge.js - Sekhmet's Forge (1.1.58) =====
// Equipment forge: fuse 3 -> 1 (rarity up), inherit 2 -> 1 (same slot, weapons
// same type), dismantle for gold, reforge affixes (optional lock x2 fee).
// Logic functions are pure w.r.t. the player object and exported for node
// tests; the UI half only runs in the browser. All rarity / affix / set /
// valuation facts come from EquipmentSystem (single authority, 1.1.57).
// Fees follow the 2026-12-15 spec table mapped by tier onto the new rarity
// order (old rare -> fine, old excellent -> rare). Tune fees HERE only.
(function () {
    'use strict';

    const FEES = {
        // by material rarity; legendary = reforge-legendary with guaranteed set
        fuse:     { common: 50, fine: 120, rare: 250, epic: 500, legendary: 800 },
        // by output rarity
        inherit:  { common: 30, fine: 80, rare: 150, epic: 300, legendary: 600 },
        // by item rarity; locking one affix doubles the fee
        reforge:  { fine: 60, rare: 100, epic: 200, legendary: 400 }
    };

    function ES() {
        if (typeof EquipmentSystem !== 'undefined') return EquipmentSystem;
        if (typeof window !== 'undefined' && window.EquipmentSystem) return window.EquipmentSystem;
        if (typeof globalThis !== 'undefined' && globalThis.EquipmentSystem) return globalThis.EquipmentSystem;
        return null;
    }
    function tier(rarity) { return ES().rarityInfo(rarity).tier; }
    function setIdOf(item) { return item ? (item.setId || (item.isPyramid ? item.affix : null)) : null; }
    function isLegacy(item) {
        if (!item) return false;
        if (item.templateId === 'legacy' || !item.baseStats) return true;
        return !!(item.legacyBonus && Object.keys(item.legacyBonus).length);
    }
    function affixValueFor(rarity, key) {
        const info = ES().rarityInfo(rarity);
        return Math.max(1, Math.round(info.affixScore / (ES().STAT_WEIGHTS[key] || 1)));
    }
    // Same pool rules as EquipmentSystem.affixPoolFor (not exported there).
    function affixPoolFor(template, player) {
        const pools = ES().AFFIX_POOLS;
        if (!template) return pools.amulet;
        if (template.slot === 'weapon') return pools[template.type] || pools.melee;
        if (template.slot === 'armor') {
            const mage = template.templateId === 'armor_03' ||
                (player && player.equipment && player.equipment.weapon &&
                 player.equipment.weapon.type === 'staff');
            return mage ? pools.armorMage : pools.armor;
        }
        return pools.amulet;
    }
    function templateFor(slot, type, rank) {
        const list = (typeof ITEMS !== 'undefined' && Array.isArray(ITEMS)) ? ITEMS
            : (typeof globalThis !== 'undefined' && Array.isArray(globalThis.ITEMS)) ? globalThis.ITEMS : [];
        return list.find(t => t.slot === slot && t.rank === rank &&
            (slot !== 'weapon' || t.type === type)) || null;
    }
    // Dismantle: spec = 50% of sell + enhance*10, min 10, capped at sell price
    // so the trading post always pays at least as much (anti-arbitrage).
    // EquipmentSystem.dismantleValue already includes enhance via valuation;
    // the +enhance*10 here is the spec's extra, the cap keeps it honest.
    function dismantleValueForge(item) {
        const sell = ES().sellPrice(item);
        const raw = Math.max(10, ES().dismantleValue(item) + (item.enhanceLevel || 0) * 10);
        return Math.min(sell, raw);
    }

    function findMaterials(player, ids) {
        if (!player || !Array.isArray(player.inventory) || !Array.isArray(ids)) return null;
        if (new Set(ids).size !== ids.length) return null; // no duplicate material
        const items = ids.map(id => player.inventory.find(it => it && it.id === id));
        return items.every(Boolean) ? items : null;
    }
    function spendAndRemove(player, cost, materials) {
        player.gold = (player.gold || 0) - cost;
        const ids = new Set(materials.map(m => m.id));
        player.inventory = player.inventory.filter(it => !ids.has(it.id));
    }
    function goldCheck(player, cost) {
        const gold = player.gold || 0;
        return gold >= cost ? null : { ok: false, error: 'gold', cost, gold, short: cost - gold };
    }

    // ---- Fuse 3 -> 1 ----
    // Output form (slot/type/rank) is drawn from one of the 3 materials, so
    // slot weighting follows the materials and the output can never out-sell
    // the materials + fee (verified by enumeration in the logic tests).
    // Rank is additionally capped by the engine rank band for map progress.
    function fuseOutputRarity(rarity) {
        const order = ES().RARITY_ORDER;
        return order[Math.min(tier(rarity) + 1, order.length - 1)];
    }
    function fuseRankCap(materials, ctx) {
        // Rank cap = map band AND average material rank (rounded), so one
        // high-rank material diluted with junk cannot out-sell trio + fee.
        const band = ES().rankBand(ctx || {});
        const avg = materials.reduce((sum, m) => sum + (m.rank || 1), 0) / materials.length;
        return Math.max(1, Math.min(band.maxRank, Math.round(avg)));
    }
    function executeFuse(player, ids, ctx, rng) {
        ctx = ctx || {}; rng = rng || Math.random;
        const materials = findMaterials(player, ids);
        if (!materials || materials.length !== 3) return { ok: false, error: 'materials' };
        const rarity = materials[0].rarity;
        if (!materials.every(m => m.rarity === rarity)) return { ok: false, error: 'sameRarity' };
        const cost = FEES.fuse[rarity];
        const goldErr = goldCheck(player, cost);
        if (goldErr) return goldErr;

        const outRarity = fuseOutputRarity(rarity);
        const picked = materials[Math.floor(rng() * 3)];
        const rank = Math.max(1, Math.min(picked.rank || 1, fuseRankCap(materials, ctx)));
        const template = templateFor(picked.slot, picked.type, rank) ||
            ES().templateById(picked.templateId);
        if (!template) return { ok: false, error: 'template' };

        const sets = materials.map(setIdOf);
        let setId = (sets[0] && sets.every(s => s === sets[0])) ? sets[0] : null;
        if (!setId && rarity === 'legendary') {
            const all = ES().PYRAMID_SETS;
            setId = all[Math.floor(rng() * all.length)].id; // reforge-legendary: guaranteed set
        }
        // Output strength scales from the materials' own item level, not the
        // current map, so carrying cheap junk to a later map cannot inflate
        // the output sell price past materials + fee (anti-arbitrage).
        const matLevel = Math.max.apply(null, materials.map(m => m.itemLevel || 1));
        const output = ES().generateFromTemplate(template, outRarity, {
            difficulty: Math.max(1, matLevel), mapSteps: 0,
            isPyramid: !!setId, setId, origin: 'forge', player
        });
        if (!output) return { ok: false, error: 'template' };
        spendAndRemove(player, cost, materials);
        player.inventory.push(output);
        return { ok: true, output, cost, goldAfter: player.gold, materials, setId };
    }

    // ---- Inherit 2 -> 1 ----
    function inheritOutputInfo(materials) {
        const sorted = materials.slice().sort((a, b) =>
            ((b.rank || 1) - (a.rank || 1)) || (tier(b.rarity) - tier(a.rarity)));
        const templateSource = sorted[0];
        const rarity = tier(materials[0].rarity) >= tier(materials[1].rarity)
            ? materials[0].rarity : materials[1].rarity;
        const sets = materials.map(setIdOf);
        const setId = (sets[0] && sets[0] === sets[1]) ? sets[0] : null;
        return {
            templateSource, rarity, setId,
            enhanceLevel: Math.max(0, Math.max(materials[0].enhanceLevel || 0,
                materials[1].enhanceLevel || 0) - 1),
            cost: FEES.inherit[rarity]
        };
    }
    // Union of selectable affixes: max value per key, capped at output rarity.
    function inheritAffixOptions(materials, player) {
        const info = inheritOutputInfo(materials);
        const template = ES().templateById(info.templateSource.templateId) ||
            templateFor(info.templateSource.slot, info.templateSource.type, info.templateSource.rank || 1);
        const pool = affixPoolFor(template, player);
        const best = {};
        materials.forEach(m => (m.affixes || []).forEach(a => {
            if (a && a.key) best[a.key] = Math.max(best[a.key] || 0, Number(a.value) || 0);
        }));
        return Object.keys(best).map(key => {
            const cap = affixValueFor(info.rarity, key);
            return { key, rawValue: best[key], value: Math.min(best[key], cap),
                     capped: best[key] > cap, inPool: pool.includes(key) };
        });
    }
    function executeInherit(player, ids, chosenKeys, ctx, rng) {
        ctx = ctx || {}; rng = rng || Math.random;
        const materials = findMaterials(player, ids);
        if (!materials || materials.length !== 2) return { ok: false, error: 'materials' };
        if (materials[0].slot !== materials[1].slot) return { ok: false, error: 'sameSlot' };
        if (materials[0].slot === 'weapon' && materials[0].type !== materials[1].type) {
            return { ok: false, error: 'sameType' };
        }
        chosenKeys = Array.isArray(chosenKeys) ? chosenKeys : [];
        if (chosenKeys.length > 2 || new Set(chosenKeys).size !== chosenKeys.length) {
            return { ok: false, error: 'affixCount' };
        }
        const options = inheritAffixOptions(materials, player);
        for (const key of chosenKeys) {
            const opt = options.find(o => o.key === key);
            if (!opt || !opt.inPool) return { ok: false, error: 'affixPool', key };
        }
        const info = inheritOutputInfo(materials);
        const goldErr = goldCheck(player, info.cost);
        if (goldErr) return goldErr;
        const template = ES().templateById(info.templateSource.templateId) ||
            templateFor(info.templateSource.slot, info.templateSource.type, info.templateSource.rank || 1);
        if (!template) return { ok: false, error: 'template' };
        const matLevel = Math.max.apply(null, materials.map(m => m.itemLevel || 1));
        const output = ES().generateFromTemplate(template, info.rarity, {
            difficulty: Math.max(1, matLevel), mapSteps: 0,
            isPyramid: !!info.setId, setId: info.setId, origin: 'forge', player
        });
        if (!output) return { ok: false, error: 'template' };
        if (chosenKeys.length) {
            // Chosen affixes replace the rolled package; none chosen keeps it.
            output.affixes = chosenKeys.map(key => ({
                key, value: options.find(o => o.key === key).value
            }));
        }
        output.enhanceLevel = info.enhanceLevel;
        output._legacyEnhanceLevel = 0;
        ES().syncItemStats(output);
        spendAndRemove(player, info.cost, materials);
        player.inventory.push(output);
        return { ok: true, output, cost: info.cost, goldAfter: player.gold, materials };
    }

    // ---- Dismantle (batch) ----
    function executeDismantle(player, ids) {
        const materials = findMaterials(player, ids);
        if (!materials || !materials.length) return { ok: false, error: 'materials' };
        const total = materials.reduce((s, m) => s + dismantleValueForge(m), 0);
        const removeIds = new Set(materials.map(m => m.id));
        player.inventory = player.inventory.filter(it => !removeIds.has(it.id));
        player.gold = (player.gold || 0) + total;
        return { ok: true, total, goldAfter: player.gold, materials };
    }

    // ---- Reforge affixes ----
    function reforgeCost(item, lockKey) {
        const base = FEES.reforge[item && item.rarity];
        return base ? base * (lockKey ? 2 : 1) : null;
    }
    function reforgeEligible(item) {
        if (!item || item.rarity === 'common') return { ok: false, error: 'common' };
        if (isLegacy(item) || !Array.isArray(item.affixes) || !item.affixes.length) {
            return { ok: false, error: 'legacyAffix' };
        }
        if (!ES().templateById(item.templateId)) return { ok: false, error: 'template' };
        return { ok: true };
    }
    function executeReforge(player, id, lockKey, ctx, rng) {
        rng = rng || Math.random;
        const materials = findMaterials(player, [id]);
        if (!materials) return { ok: false, error: 'materials' };
        const item = materials[0];
        const elig = reforgeEligible(item);
        if (!elig.ok) return elig;
        const locked = lockKey ? (item.affixes || []).find(a => a.key === lockKey) : null;
        if (lockKey && !locked) return { ok: false, error: 'lock' };
        const cost = reforgeCost(item, lockKey);
        const goldErr = goldCheck(player, cost);
        if (goldErr) return goldErr;

        const template = ES().templateById(item.templateId);
        const pool = affixPoolFor(template, player).filter(k => k !== lockKey);
        const count = ES().rarityInfo(item.rarity).affixCount;
        const before = (item.affixes || []).map(a => ({ key: a.key, value: a.value }));
        const affixes = locked ? [{ key: locked.key, value: locked.value }] : [];
        const draw = pool.slice();
        while (affixes.length < count && draw.length) {
            const key = draw.splice(Math.floor(rng() * draw.length), 1)[0];
            affixes.push({ key, value: affixValueFor(item.rarity, key) });
        }
        const output = JSON.parse(JSON.stringify(item));
        output.affixes = affixes;
        ES().syncItemStats(output);
        const idx = player.inventory.findIndex(it => it.id === id);
        player.gold = (player.gold || 0) - cost;
        player.inventory[idx] = output;
        return { ok: true, output, before, cost, goldAfter: player.gold, materials: [item] };
    }

    const Forge = {
        FEES, setIdOf, isLegacy, affixValueFor, affixPoolFor, dismantleValueForge,
        fuseOutputRarity, fuseRankCap, executeFuse,
        inheritOutputInfo, inheritAffixOptions, executeInherit,
        executeDismantle, reforgeCost, reforgeEligible, executeReforge
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = Forge;
    if (typeof window !== 'undefined') window.Forge = Forge;

    // ================= UI (browser only) =================
    if (typeof document === 'undefined') return;

    const STAT_LABEL_KEYS = {
        atk: 'attrAtk', def: 'attrDef', max_hp_bonus: 'attrHp',
        stamina_bonus: 'attrStamina', mana_bonus: 'attrMana', crit_rate: 'attrCrit',
        combo_rate: 'attrCombo', skill_power: 'attrSkill', dodge_rate: 'attrDodge',
        luck_combat: 'attrCombatLuck', luck_gold: 'attrGoldLuck'
    };
    const PCT_KEYS = { crit_rate: 1, combo_rate: 1, skill_power: 1, dodge_rate: 1 };
    const TABS = [
        { id: 'fuse', labelKey: 'forgeTabFuse', max: 3 },
        { id: 'inherit', labelKey: 'forgeTabInherit', max: 2 },
        { id: 'dismantle', labelKey: 'forgeTabDismantle', max: Infinity },
        { id: 'reforge', labelKey: 'forgeTabReforge', max: 1 }
    ];

    let game = null, tab = 'fuse', selected = [], chosenAffixes = [],
        lockKey = null, confirming = false, result = null,
        returnToBagOnClose = false;

    function lang() { return (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW'; }
    function ctx() { return { difficulty: game.difficulty || 1, mapSteps: game.map_steps || 0 }; }
    function inv() { return Array.isArray(game.player.inventory) ? game.player.inventory : []; }
    function selectedItems() {
        return selected.map(id => inv().find(it => it.id === id)).filter(Boolean);
    }
    function plainName(item) {
        return ES().displayName(item, lang(),
            (typeof localizeTerm === 'function') ? localizeTerm : null);
    }
    function affixText(a) {
        const label = t(STAT_LABEL_KEYS[a.key] || a.key);
        return `${label} +${a.value}${PCT_KEYS[a.key] ? '%' : ''}`;
    }
    function affixListText(affixes) {
        return (affixes && affixes.length) ? affixes.map(affixText).join(lang() === 'zh-TW' ? '、' : ', ')
            : t('forgeNoAffixes');
    }
    function typeLabel(item) {
        if (item.slot !== 'weapon') return t(item.slot);
        return t('forgeType_' + (item.type || 'melee'));
    }

    // Why an item cannot be picked right now (null = pickable / selected).
    function disabledReason(item) {
        if (selected.includes(item.id)) return null;
        const sel = selectedItems();
        const max = TABS.find(x => x.id === tab).max;
        if (tab === 'fuse') {
            if (sel.length && item.rarity !== sel[0].rarity) return t('forgeReasonSameRarity');
            if (sel.length >= max) return t('forgeReasonFull');
        } else if (tab === 'inherit') {
            if (sel.length && item.slot !== sel[0].slot) return t('forgeReasonSameSlot');
            if (sel.length && sel[0].slot === 'weapon' && item.type !== sel[0].type) {
                return t('forgeReasonSameType');
            }
            if (sel.length >= max) return t('forgeReasonFull');
        } else if (tab === 'reforge') {
            const elig = reforgeEligible(item);
            if (!elig.ok) return elig.error === 'common' ? t('forgeReasonCommon')
                : t('forgeReasonLegacyAffix');
            if (sel.length >= max) return t('forgeReasonFull');
        }
        return null;
    }

    function previewInfo() {
        const sel = selectedItems();
        const gold = game.player.gold || 0;
        const info = { lines: [], cost: null, total: null, ready: false, need: 0 };
        if (tab === 'fuse') {
            info.need = Math.max(0, 3 - sel.length);
            if (sel.length) {
                info.cost = FEES.fuse[sel[0].rarity];
                const outRarity = fuseOutputRarity(sel[0].rarity);
                info.lines.push(sel[0].rarity === 'legendary'
                    ? t('forgePreviewFuseLegendary')
                    : t('forgePreviewFuse', {
                        rarity: ES().rarityName(outRarity, lang()),
                        rank: fuseRankCap(sel, ctx()) }));
                const sets = sel.map(setIdOf);
                if (sel.length === 3 && sets[0] && sets.every(s => s === sets[0])) {
                    info.lines.push(t('forgePreviewSetKeep',
                        { set: ES().setDisplayName(sets[0], lang()) }));
                } else if (sets.some(Boolean) && sel[0].rarity !== 'legendary') {
                    info.lines.push(t('forgePreviewSetLost'));
                }
                const levels = sel.map(m => m.enhanceLevel || 0).filter(Boolean);
                if (levels.length) {
                    info.lines.push(t('forgePreviewEnhanceLost',
                        { levels: levels.map(l => '+' + l).join(', ') }));
                }
            }
            info.ready = sel.length === 3;
        } else if (tab === 'inherit') {
            info.need = Math.max(0, 2 - sel.length);
            if (sel.length === 2) {
                const out = inheritOutputInfo(sel);
                info.cost = out.cost;
                info.lines.push(t('forgePreviewInherit', {
                    rarity: ES().rarityName(out.rarity, lang()),
                    slot: typeLabel(out.templateSource),
                    name: plainName(out.templateSource) }));
                info.lines.push(t('forgePreviewInheritEnhance', { level: out.enhanceLevel }));
                const opts = inheritAffixOptions(sel, game.player);
                info.lines.push(chosenAffixes.length
                    ? t('forgePreviewInheritAffixes', { list: chosenAffixes.map(k => {
                        const o = opts.find(x => x.key === k);
                        return affixText({ key: k, value: o ? o.value : 0 });
                    }).join(lang() === 'zh-TW' ? '、' : ', ') })
                    : t('forgePreviewInheritAffixRandom'));
                const sets = sel.map(setIdOf);
                if (out.setId) {
                    info.lines.push(t('forgePreviewSetKeep',
                        { set: ES().setDisplayName(out.setId, lang()) }));
                } else if (sets.some(Boolean)) {
                    info.lines.push(t('forgePreviewSetLost'));
                }
                if (sel.some(isLegacy)) info.lines.push(t('forgeLegacyNote'));
            }
            info.ready = sel.length === 2;
        } else if (tab === 'dismantle') {
            info.total = sel.reduce((s, m) => s + dismantleValueForge(m), 0);
            if (sel.length) {
                info.lines.push(t('forgePreviewDismantle',
                    { count: sel.length, total: info.total }));
            }
            info.ready = sel.length >= 1;
        } else if (tab === 'reforge') {
            info.need = Math.max(0, 1 - sel.length);
            if (sel.length === 1) {
                info.cost = reforgeCost(sel[0], lockKey);
                info.lines.push(t('forgePreviewReforge', {
                    rarity: ES().rarityName(sel[0].rarity, lang()),
                    list: affixListText(sel[0].affixes) }));
                if (lockKey) {
                    const locked = sel[0].affixes.find(a => a.key === lockKey);
                    if (locked) info.lines.push(t('forgeLockAffix', { affix: affixText(locked) }));
                }
            }
            info.ready = sel.length === 1;
        }
        if (info.cost !== null) {
            info.lines.push(t('forgePreviewCost', { cost: info.cost }));
            if (gold < info.cost) {
                info.lines.push(t('forgeGoldShort', { diff: info.cost - gold }));
                info.ready = false;
            }
        }
        if (info.need > 0) info.lines.push(t('forgeNeedMore', { count: info.need }));
        return info;
    }

    function confirmSentence(info) {
        const sel = selectedItems();
        if (tab === 'fuse') {
            return t('forgeConfirmFuse', { count: 3,
                rarity: ES().rarityName(sel[0].rarity, lang()), cost: info.cost });
        }
        if (tab === 'inherit') return t('forgeConfirmInherit', { cost: info.cost });
        if (tab === 'reforge') return t('forgeConfirmReforge', { cost: info.cost });
        return t('forgeConfirmDismantle', { count: sel.length, total: info.total });
    }

    function itemCardHtml(item) {
        const reason = disabledReason(item);
        const isSel = selected.includes(item.id);
        const rarityLbl = ES().rarityName(item.rarity, lang());
        let extra = '';
        if (tab === 'dismantle') {
            extra = `<div class="forge-item-extra">${t('forgeDismantleValue',
                { value: dismantleValueForge(item) })}</div>`;
        }
        if (isLegacy(item)) {
            extra += `<div class="forge-item-extra forge-warn">${t('forgeLegacyTag')}</div>`;
        }
        if ((tab === 'inherit' || tab === 'reforge') && item.affixes && item.affixes.length) {
            extra += `<div class="forge-item-extra">${t('forgeAffixListLabel')}${affixListText(item.affixes)}</div>`;
        }
        return `<button type="button" class="forge-item${isSel ? ' is-selected' : ''}"
            data-forge-item="${item.id}" ${reason ? 'disabled' : ''}>
            <span class="forge-item-main">${game.formatItem(item)}
            <small class="equip-rarity-tag">(${rarityLbl} · ${typeLabel(item)} · ${t('forgeRankLabel', { rank: item.rank || 1 })})</small></span>
            ${extra}
            ${reason ? `<span class="forge-item-reason">${reason}</span>` : ''}
        </button>`;
    }

    function affixPickerHtml() {
        const sel = selectedItems();
        if (tab === 'inherit' && sel.length === 2) {
            const opts = inheritAffixOptions(sel, game.player);
            if (!opts.length) return `<div class="forge-picker">${t('forgeNoAffixes')}</div>`;
            const rows = opts.map(o => {
                const checked = chosenAffixes.includes(o.key);
                const disabled = !o.inPool || (!checked && chosenAffixes.length >= 2);
                return `<label class="forge-check${disabled ? ' is-disabled' : ''}">
                    <input type="checkbox" data-forge-affix="${o.key}" ${checked ? 'checked' : ''}
                        ${disabled ? 'disabled' : ''}>
                    <span>${affixText(o)}${o.capped ? ` <small>${t('forgeAffixCapNote', { value: o.value })}</small>` : ''}${!o.inPool ? ` <small>${t('forgeReasonAffixPool')}</small>` : ''}</span>
                </label>`;
            }).join('');
            return `<div class="forge-picker"><div class="forge-picker-title">${t('forgeChooseAffixes')}</div>${rows}</div>`;
        }
        if (tab === 'reforge' && sel.length === 1) {
            const item = sel[0];
            if ((item.affixes || []).length <= 1) {
                return `<div class="forge-picker">${t('forgeLockUnavailable')}</div>`;
            }
            const rows = [`<label class="forge-check">
                    <input type="radio" name="forge-lock" data-forge-lock="" ${!lockKey ? 'checked' : ''}>
                    <span>${t('forgeLockNone')}</span></label>`]
                .concat(item.affixes.map(a => `<label class="forge-check">
                    <input type="radio" name="forge-lock" data-forge-lock="${a.key}"
                        ${lockKey === a.key ? 'checked' : ''}>
                    <span>${t('forgeLockAffix', { affix: affixText(a) })}</span></label>`)).join('');
            return `<div class="forge-picker"><div class="forge-picker-title">${t('forgeLockHint')}</div>${rows}</div>`;
        }
        return '';
    }

    function resultHtml() {
        if (!result) return '';
        let body = '';
        if (result.output) {
            body += `<div class="forge-result-item">${game.formatItem(result.output)}
                <small class="equip-rarity-tag">(${ES().rarityName(result.output.rarity, lang())})</small></div>`;
            if (typeof game.formatItemDiff === 'function') body += game.formatItemDiff(result.output);
            if (result.before) {
                body += `<div class="forge-item-extra">${t('forgeReforgeBefore')}${affixListText(result.before)}</div>
                         <div class="forge-item-extra">${t('forgeReforgeAfter')}${affixListText(result.output.affixes)}</div>`;
            }
        } else if (typeof result.total === 'number') {
            body += `<div class="forge-result-item">${t('forgePreviewDismantle',
                { count: result.materials.length, total: result.total })}</div>`;
        }
        const equipBtn = result.output
            ? `<button type="button" class="forge-btn forge-btn-main" data-forge-action="equip">${t('forgeResultEquip')}</button>` : '';
        return `<div class="forge-result"><h4>${t('forgeResultTitle')}</h4>${body}
            <div class="forge-result-btns">${equipBtn}
            <button type="button" class="forge-btn" data-forge-action="continue">${t('forgeResultContinue')}</button>
            <button type="button" class="forge-btn" data-forge-action="close">${t('forgeResultKeepBag')}</button>
            </div></div>`;
    }

    function render() {
        const panel = document.getElementById('forge-panel');
        if (!panel) return;
        const info = previewInfo();
        const sel = selectedItems();
        const tabsHtml = TABS.map(x =>
            `<button type="button" class="forge-tab${tab === x.id ? ' is-active' : ''}"
                data-forge-tab="${x.id}">${t(x.labelKey)}</button>`).join('');
        const slotsHtml = sel.length
            ? sel.map(m => `<span class="forge-slot-chip">${plainName(m)}</span>`).join('')
            : `<span class="forge-slot-empty">${t('forgeSelected', { count: 0, max: TABS.find(x => x.id === tab).max === Infinity ? '∞' : TABS.find(x => x.id === tab).max })}</span>`;
        const hintKey = { fuse: 'forgeHintFuse', inherit: 'forgeHintInherit',
            dismantle: 'forgeHintDismantle', reforge: 'forgeHintReforge' }[tab];
        const items = inv();
        const listHtml = items.length ? items.map(itemCardHtml).join('')
            : `<div class="forge-empty">${t('forgeEmptyBag')}</div>`;

        let footer;
        if (confirming) {
            footer = `<div class="forge-confirm-text">${confirmSentence(info)}</div>
                <div class="forge-footer-btns">
                <button type="button" class="forge-btn" data-forge-action="cancel-confirm">${t('cancel')}</button>
                <button type="button" class="forge-btn forge-btn-main" data-forge-action="execute">
                    ${tab === 'dismantle' ? t('forgeConfirmDismantleBtn', { total: info.total })
                                          : t('forgeConfirmBtn', { cost: info.cost })}</button>
                </div>`;
        } else {
            footer = `<div class="forge-preview"><strong>${t('forgePreviewTitle')}</strong>
                ${info.lines.map(l => `<div>${l}</div>`).join('')}</div>
                <div class="forge-footer-btns">
                <button type="button" class="forge-btn" data-forge-action="close">${t('close')}</button>
                <button type="button" class="forge-btn forge-btn-main" data-forge-action="confirm"
                    ${info.ready ? '' : 'disabled'}>
                    ${tab === 'dismantle'
                        ? t('forgeConfirmDismantleBtn', { total: info.total || 0 })
                        : t('forgeConfirmBtn', { cost: info.cost === null ? '?' : info.cost })}</button>
                </div>`;
        }

        panel.innerHTML = `
            <div class="forge-head">
                <h3>${t('forgeName')}</h3>
                <span class="forge-gold">${t('forgeBalance', { gold: game.player.gold || 0 })}</span>
            </div>
            <div class="forge-tabs">${tabsHtml}</div>
            ${result ? `<div class="forge-body">${resultHtml()}</div>` : `
            <div class="forge-hint">${t(hintKey)}</div>
            <div class="forge-equipped-hint">${t('forgeEquippedHint')}</div>
            <div class="forge-slots">${slotsHtml}</div>
            ${affixPickerHtml()}
            <div class="forge-list">${listHtml}</div>
            <div class="forge-footer">${footer}</div>`}`;
        if (typeof App !== 'undefined' && typeof App.replaceVisibleEmojis === 'function') {
            panel.innerHTML = App.replaceVisibleEmojis(panel.innerHTML);
        }
    }

    function resetSelection() {
        selected = []; chosenAffixes = []; lockKey = null; confirming = false;
    }

    function execute() {
        const sel = selectedItems();
        const names = sel.map(plainName);
        let res;
        if (tab === 'fuse') res = executeFuse(game.player, selected.slice(), ctx());
        else if (tab === 'inherit') res = executeInherit(game.player, selected.slice(), chosenAffixes.slice(), ctx());
        else if (tab === 'dismantle') res = executeDismantle(game.player, selected.slice());
        else res = executeReforge(game.player, selected[0], lockKey, ctx());
        confirming = false;
        if (!res.ok) {
            showMessage(res.error === 'gold'
                ? t('forgeGoldShort', { diff: res.short }) : t('forgeErrGeneric'));
            render();
            return;
        }
        if (tab === 'dismantle') {
            showMessage(t('forgeMsgDismantle', { count: res.materials.length,
                total: res.total, gold: res.goldAfter }));
        } else if (tab === 'reforge') {
            showMessage(t('forgeMsgReforge', { name: plainName(res.output),
                cost: res.cost, gold: res.goldAfter }));
        } else {
            showMessage(t('forgeMsgDone', { name: plainName(res.output),
                rarity: ES().rarityName(res.output.rarity, lang()),
                count: res.materials.length, cost: res.cost, gold: res.goldAfter }));
        }
        void names;
        result = res;
        resetSelection();
        if (typeof game.updateStatus === 'function') game.updateStatus();
        render();
    }

    function closeForge(returnToBag) {
        const shouldReturn = (typeof returnToBag === 'boolean')
            ? returnToBag : returnToBagOnClose;
        const backdrop = document.getElementById('forge-backdrop');
        if (backdrop) backdrop.remove();
        result = null; resetSelection();
        if (shouldReturn && game && typeof game.showEquipmentPanel === 'function') {
            game.showEquipmentPanel();
        }
    }

    function open(g, opts) {
        game = g;
        returnToBagOnClose = !!(opts && opts.returnToBag);
        if (!game || !game.player) return;
        if (game.inBattle) { showMessage(t('forgeErrBattle')); return; }
        const story = document.getElementById('story-modal-backdrop');
        const trading = document.getElementById('trading-post-panel');
        const black = document.getElementById('blackmarket-panel');
        const visible = el => el && el.style.display !== 'none' &&
            getComputedStyle(el).display !== 'none';
        if (game.inStoryEvent || story || visible(trading) || visible(black)) {
            showMessage(t('forgeErrBusy'));
            return;
        }
        // Hide the bag panel if it was open; closing returns to the bag
        // only when the caller asked for that (main cube entry does not).
        const equipPanel = document.getElementById('equipment-panel');
        if (equipPanel) equipPanel.style.display = 'none';
        const equipBackdrop = document.getElementById('equipment-modal-backdrop');
        if (equipBackdrop) equipBackdrop.style.display = 'none';

        closeForge(false);
        tab = 'fuse'; resetSelection(); result = null;
        const backdrop = document.createElement('div');
        backdrop.id = 'forge-backdrop';
        backdrop.className = 'forge-backdrop';
        backdrop.innerHTML = '<div id="forge-panel" class="forge-panel" role="dialog" aria-modal="true"></div>';
        document.body.appendChild(backdrop);
        backdrop.addEventListener('click', e => {
            if (e.target === backdrop) closeForge();
        });
        backdrop.addEventListener('click', e => {
            const tabBtn = e.target.closest('[data-forge-tab]');
            if (tabBtn) {
                tab = tabBtn.getAttribute('data-forge-tab');
                result = null; resetSelection(); render(); return;
            }
            const itemBtn = e.target.closest('[data-forge-item]');
            if (itemBtn && !itemBtn.disabled) {
                const id = itemBtn.getAttribute('data-forge-item');
                const at = selected.indexOf(id);
                if (at >= 0) selected.splice(at, 1); else selected.push(id);
                chosenAffixes = []; lockKey = null; confirming = false;
                render(); return;
            }
            const actionBtn = e.target.closest('[data-forge-action]');
            if (!actionBtn || actionBtn.disabled) return;
            const action = actionBtn.getAttribute('data-forge-action');
            if (action === 'close') closeForge();
            else if (action === 'confirm') { confirming = true; render(); }
            else if (action === 'cancel-confirm') { confirming = false; render(); }
            else if (action === 'execute') execute();
            else if (action === 'continue') { result = null; resetSelection(); render(); }
            else if (action === 'equip' && result && result.output) {
                const idx = inv().findIndex(it => it.id === result.output.id);
                const out = result.output;
                closeForge(false);
                if (idx >= 0 && typeof game.equipItem === 'function') game.equipItem(idx);
                void out;
                if (typeof game.showEquipmentPanel === 'function') game.showEquipmentPanel();
            }
        });
        backdrop.addEventListener('change', e => {
            const affixBox = e.target.closest('[data-forge-affix]');
            if (affixBox) {
                const key = affixBox.getAttribute('data-forge-affix');
                if (affixBox.checked) {
                    if (chosenAffixes.length < 2) chosenAffixes.push(key);
                } else {
                    chosenAffixes = chosenAffixes.filter(k => k !== key);
                }
                confirming = false; render(); return;
            }
            const lockRadio = e.target.closest('[data-forge-lock]');
            if (lockRadio) {
                lockKey = lockRadio.getAttribute('data-forge-lock') || null;
                confirming = false; render();
            }
        });
        render();
    }

    Forge.open = open;
    Forge.close = closeForge;
})();
