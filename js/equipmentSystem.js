// ===== EquipmentSystem.js - single authority for equipment (1.1.57 rebuild) =====
// Rarity, templates bands, affix pools, pyramid sets, valuation, enhancement,
// generation and legacy-save migration all read from this module. UI / shops /
// battle / events must not hard-code rarity colours, names, scales or prices.
// Dependencies: ITEMS (js/data.js). Item totals stay flattened on the item
// (atk/def/...) for battle/UI compatibility, but are always recomputed by
// syncItemStats() from baseStats + affixes[] + setBonusStats + legacyBonus
// + enhancement delta, so every point is decomposable (forge-ready).
(function () {
    'use strict';

    const STAT_KEYS = ['atk','def','max_hp_bonus','stamina_bonus','mana_bonus',
        'crit_rate','combo_rate','skill_power','dodge_rate','luck_combat','luck_gold'];
    // Power-score weights (audit weights; auxiliary comparison + valuation)
    const STAT_WEIGHTS = { atk:6, def:6, max_hp_bonus:0.25, stamina_bonus:0.2,
        mana_bonus:0.2, crit_rate:0.8, combo_rate:0.5, skill_power:0.5,
        dodge_rate:1, luck_combat:4, luck_gold:2 };
    // Reference value per stat for template-profile compression: effective
    // base = ref * sqrt(template/ref), shrinking the 6-7.5x template span to
    // ~2.5x so rarity (not template rank alone) decides strength.
    const STAT_REF = { atk:8, def:6, max_hp_bonus:20, stamina_bonus:15,
        mana_bonus:25, crit_rate:8, combo_rate:7, skill_power:15,
        dodge_rate:8, luck_combat:1.5, luck_gold:1.5 };

    const RARITY_ORDER = ['common','fine','rare','epic','legendary'];
    const RARITIES = {
        common:    { tier:0, color:'#95a5a6', scale:1.0, affixCount:0, affixScore:0,
                     names:{ 'zh-TW':'普通', en:'Common', fr:'Commun' } },
        fine:      { tier:1, color:'#2ecc71', scale:1.5, affixCount:1, affixScore:8,
                     names:{ 'zh-TW':'精良', en:'Fine', fr:'Raffiné' } },
        rare:      { tier:2, color:'#3498db', scale:2.1, affixCount:2, affixScore:10,
                     names:{ 'zh-TW':'稀有', en:'Rare', fr:'Rare' } },
        epic:      { tier:3, color:'#9b59b6', scale:2.9, affixCount:3, affixScore:13,
                     names:{ 'zh-TW':'史詩', en:'Epic', fr:'Épique' } },
        legendary: { tier:4, color:'#e67e22', scale:4.0, affixCount:4, affixScore:16,
                     names:{ 'zh-TW':'傳說', en:'Legendary', fr:'Légendaire' } }
    };
    // Drop tables, weights in RARITY_ORDER. Probabilities preserved from the
    // pre-rebuild game, mapped by tier (old rare->fine, old excellent->rare).
    // Batch 2 (v1.3.0): epic/legendary were too common outside boss/pyramid
    // (elite 30% epic+ per item, 1-2 items at 85%). Trimmed so epic feels
    // epic again; boss/pyramid tables unchanged (collection goal).
    const DROP_WEIGHTS = {
        normal:[72,20,5,2,1], elite:[18,44,18,14,6], mini_boss:[12,52,14,18,4],
        boss:[0,5,10,40,45], pyramid:[10,30,25,25,10], pyramidTough:[0,15,25,35,25],
        blackMarket:[40,30,20,8,2]
    };

    // Affix pools by slot / weapon type: no dead affixes (mana only for
    // staves and mage robe, stamina never on staves).
    const AFFIX_POOLS = {
        melee:['atk','crit_rate','combo_rate','skill_power','stamina_bonus','max_hp_bonus','dodge_rate'],
        staff:['atk','mana_bonus','skill_power','crit_rate','max_hp_bonus','dodge_rate'],
        bow:['atk','crit_rate','combo_rate','dodge_rate','stamina_bonus','skill_power'],
        armor:['def','max_hp_bonus','stamina_bonus','dodge_rate'],
        armorMage:['def','max_hp_bonus','mana_bonus','skill_power','dodge_rate'],
        amulet:['luck_combat','luck_gold','max_hp_bonus','atk','def','crit_rate','skill_power','dodge_rate']
    };

    // Pyramid layer: six god affixes + set bonuses (collection goal).
    // French display is a formal name template "{name} de Râ", not a prefix.
    const PYRAMID_SETS = [
        { id:'ra', color:'#FFD700', bonus:{ atk:3, crit_rate:8 },
          prefix:{ 'zh-TW':'太陽神拉之', en:"Ra's ", fr:'' }, suffixFr:' de Râ',
          setName:{ 'zh-TW':'太陽神的榮耀', en:'Glory of Ra', fr:'Gloire de Râ' },
          effects:{ atk:10, crit_rate:15, skill_power:25 } },
        { id:'anubis', color:'#c97b3f', bonus:{ def:3, max_hp_bonus:30 },
          prefix:{ 'zh-TW':'死神阿努比斯之', en:"Anubis's ", fr:'' }, suffixFr:" d'Anubis",
          setName:{ 'zh-TW':'死神的庇護', en:'Aegis of Anubis', fr:"Égide d'Anubis" },
          effects:{ def:10, max_hp_bonus:80, dodge_rate:15 } },
        { id:'osiris', color:'#8e6cc8', bonus:{ max_hp_bonus:40, stamina_bonus:20 },
          prefix:{ 'zh-TW':'冥王歐西里斯之', en:"Osiris's ", fr:'' }, suffixFr:" d'Osiris",
          setName:{ 'zh-TW':'冥界的力量', en:'Might of the Underworld', fr:"Puissance d'Osiris" },
          effects:{ max_hp_bonus:100, stamina_bonus:50, def:8 } },
        { id:'horus', color:'#1E90FF', bonus:{ atk:4, combo_rate:12 },
          prefix:{ 'zh-TW':'荷魯斯之', en:"Horus's ", fr:'' }, suffixFr:" d'Horus",
          setName:{ 'zh-TW':'天空之神的祝福', en:'Blessing of the Sky God', fr:"Bénédiction d'Horus" },
          effects:{ atk:12, combo_rate:20, crit_rate:12 } },
        { id:'isis', color:'#FF69B4', bonus:{ luck_combat:2, luck_gold:2 },
          prefix:{ 'zh-TW':'女神伊西斯之', en:"Isis's ", fr:'' }, suffixFr:" d'Isis",
          setName:{ 'zh-TW':'魔法女神的恩賜', en:'Grace of Isis', fr:"Grâce d'Isis" },
          effects:{ luck_combat:4, luck_gold:4, max_hp_bonus:50 } },
        { id:'thoth', color:'#00CED1', bonus:{ skill_power:20, dodge_rate:10 },
          prefix:{ 'zh-TW':'智慧神托特之', en:"Thoth's ", fr:'' }, suffixFr:' de Thot',
          setName:{ 'zh-TW':'智慧的啟迪', en:'Enlightenment of Thoth', fr:'Sagesse de Thot' },
          effects:{ skill_power:40, dodge_rate:20, stamina_bonus:30 } }
    ];
    const SET_BY_ID = {};
    PYRAMID_SETS.forEach(s => { SET_BY_ID[s.id] = s; });

    let _uid = 0;
    function uid() { return 'item_' + Date.now().toString(36) + '_' + (++_uid) + '_' + Math.floor(Math.random()*1e6).toString(36); }
    function templates() { return (typeof ITEMS !== 'undefined' && Array.isArray(ITEMS)) ? ITEMS : []; }
    function templateById(id) { return templates().find(t => t.templateId === id) || null; }
    function templateByName(name) { return templates().find(t => t.name === name) || null; }
    function rarityInfo(r) { return RARITIES[r] || RARITIES.common; }
    function rarityName(r, lang) { const i = rarityInfo(r); return i.names[lang] || i.names['zh-TW']; }
    function rarityColor(r) { return rarityInfo(r).color; }
    function pickRarity(weights) {
        const w = Array.isArray(weights) ? weights : DROP_WEIGHTS.normal;
        const total = w.reduce((s,x)=>s+x,0); let r = Math.random()*total;
        for (let i=0;i<RARITY_ORDER.length;i++){ r -= (w[i]||0); if (r < 0) return RARITY_ORDER[i]; }
        return 'common';
    }

    // Template rank band by progress: map Lv.1 early ranks 1-4, late 2-5;
    // each map level opens one more rank. Pyramid/boss get +1 band.
    function rankBand(ctx) {
        ctx = ctx || {};
        const diff = Math.max(1, Number(ctx.difficulty) || 1);
        const step = Math.max(0, Number(ctx.mapSteps) || 0);
        let maxRank = 3 + Math.ceil(diff - 1) + (step >= 28 ? 1 : 0) + (ctx.bandBonus || 0);
        maxRank = Math.max(4, Math.min(7, maxRank));
        return { minRank: Math.max(1, maxRank - 3), maxRank };
    }

    function powerScore(stats) {
        let s = 0;
        for (const k of STAT_KEYS) s += (Number(stats && stats[k]) || 0) * (STAT_WEIGHTS[k] || 0);
        return Math.round(s * 10) / 10;
    }

    function enhanceStats(item, level) {
        const lv = Math.max(0, Math.floor(Number(level) || 0));
        if (!lv || !item) return {};
        if (item.slot === 'weapon') return { atk: 2 * lv };
        if (item.slot === 'armor') return { def: 1 * lv };
        // amulet: enhance its own primary stat, never grows atk+def both
        const t = templateById(item.templateId);
        const primary = (t && t.primaryStat) || item.primaryStat || 'max_hp_bonus';
        if (primary === 'luck_gold' || primary === 'luck_combat') {
            const v = Math.floor(lv / 3); return v ? { [primary]: v } : {};
        }
        if (primary === 'max_hp_bonus') return { max_hp_bonus: 5 * lv };
        return { [primary]: 1 * lv };
    }
    function enhanceCost(level) { return Math.floor(100 * Math.pow(1.6, Math.max(0, level || 0))); }
    function enhanceRate(targetLevel) {
        return targetLevel <= 3 ? 1 : Math.max(0.05, 1 - (targetLevel - 3) * 0.12);
    }

    // Recompute flattened totals from decomposable layers.
    function syncItemStats(item) {
        if (!item) return item;
        const totals = {};
        const add = (obj) => { if (!obj) return;
            for (const k of STAT_KEYS) if (obj[k]) totals[k] = (totals[k]||0) + Number(obj[k]); };
        add(item.baseStats);
        (item.affixes || []).forEach(a => { if (a && a.key) totals[a.key] = (totals[a.key]||0) + Number(a.value||0); });
        add(item.setBonusStats);
        add(item.legacyBonus);
        // Enhancement delta above the level already baked into legacy totals
        const legacyLv = Math.max(0, Math.floor(Number(item._legacyEnhanceLevel) || 0));
        const cur = enhanceStats(item, item.enhanceLevel || 0);
        const baked = enhanceStats(item, legacyLv);
        for (const k of STAT_KEYS) {
            const d = (cur[k]||0) - (baked[k]||0);
            if (d) totals[k] = (totals[k]||0) + d;
        }
        for (const k of STAT_KEYS) {
            if (totals[k]) item[k] = Math.round(totals[k]); else delete item[k];
        }
        item.powerScore = powerScore(item);
        return item;
    }

    function affixPoolFor(template, ctx) {
        if (!template) return AFFIX_POOLS.amulet;
        if (template.slot === 'weapon') return AFFIX_POOLS[template.type] || AFFIX_POOLS.melee;
        if (template.slot === 'armor') {
            const mage = template.templateId === 'armor_03' ||
                (ctx && ctx.player && ctx.player.equipment && ctx.player.equipment.weapon &&
                 ctx.player.equipment.weapon.type === 'staff');
            return mage ? AFFIX_POOLS.armorMage : AFFIX_POOLS.armor;
        }
        return AFFIX_POOLS.amulet;
    }

    // Collection progress: distinct slots owned per set (equipped + bag).
    function setProgress(player) {
        const owned = {};
        PYRAMID_SETS.forEach(s => { owned[s.id] = { weapon:false, armor:false, amulet:false }; });
        const consider = (it) => {
            if (!it) return;
            const setId = it.setId || (it.isPyramid ? it.affix : null);
            if (setId && owned[setId] && owned[setId].hasOwnProperty(it.slot)) owned[setId][it.slot] = true;
        };
        if (player) {
            if (player.equipment) ['weapon','armor','amulet'].forEach(s => consider(player.equipment[s]));
            (player.inventory || []).forEach(consider);
        }
        return PYRAMID_SETS.map(s => {
            const slots = owned[s.id];
            const count = ['weapon','armor','amulet'].filter(k => slots[k]).length;
            return { setId:s.id, set:s, slots, count,
                     missing:['weapon','armor','amulet'].filter(k => !slots[k]) };
        });
    }

    // Pyramid drop targeting (collection goal): weight sets by missing slots,
    // strongly favour completing a 2-slot set; boss drops guarantee a set
    // that is closest to completion when one is incomplete.
    function choosePyramidSetAndSlot(player, opts) {
        opts = opts || {};
        const progress = setProgress(player);
        const incomplete = progress.filter(p => p.count < 3);
        let chosen = null;
        if (opts.bossDrop && incomplete.length) {
            const best = Math.max.apply(null, incomplete.map(p => p.count));
            const cands = incomplete.filter(p => p.count === best);
            chosen = cands[Math.floor(Math.random()*cands.length)];
        } else {
            const weighted = progress.map(p => ({
                p, w: p.count >= 3 ? 1 : (p.count === 2 ? 12 : p.count === 1 ? 5 : 3)
            }));
            let total = weighted.reduce((s,x)=>s+x.w,0), r = Math.random()*total;
            for (const x of weighted) { r -= x.w; if (r < 0) { chosen = x.p; break; } }
            if (!chosen) chosen = progress[0];
        }
        let slot = opts.slot || null;
        if (!slot && chosen.missing.length && Math.random() < 0.75) {
            slot = chosen.missing[Math.floor(Math.random()*chosen.missing.length)];
        }
        return { setId: chosen.setId, slot };
    }

    function generateFromTemplate(template, rarity, ctx) {
        ctx = ctx || {};
        if (!template) return null;
        rarity = RARITIES[rarity] ? rarity : 'common';
        const info = RARITIES[rarity];
        const difficulty = Math.max(1, Number(ctx.difficulty) || 1);
        const step = Math.max(0, Number(ctx.mapSteps) || 0);
        const itemLevel = Math.round((difficulty + step / 40) * 10) / 10;
        const levelFactor = 1 + 0.10 * (difficulty - 1) + 0.10 * (step / 40);
        const pyramid = !!ctx.isPyramid;
        const scale = info.scale * levelFactor * (pyramid ? 1.25 : 1) * 0.9;

        const baseStats = {};
        for (const k of STAT_KEYS) {
            const raw = Number(template[k]) || 0;
            if (!raw) continue;
            const ref = STAT_REF[k] || 10;
            const compressed = ref * Math.sqrt(raw / ref);
            baseStats[k] = Math.max(1, Math.round(compressed * scale));
        }

        // Affixes: fixed score budget per rarity, profession-filtered keys.
        const pool = affixPoolFor(template, ctx).slice();
        const affixes = [];
        for (let n = 0; n < info.affixCount && pool.length; n++) {
            const idx = Math.floor(Math.random()*pool.length);
            const key = pool.splice(idx,1)[0];
            const value = Math.max(1, Math.round(info.affixScore / (STAT_WEIGHTS[key] || 1)));
            affixes.push({ key, value });
        }

        let setId = null, setBonusStats = {};
        if (pyramid) {
            setId = ctx.setId || PYRAMID_SETS[Math.floor(Math.random()*PYRAMID_SETS.length)].id;
            setBonusStats = Object.assign({}, SET_BY_ID[setId].bonus);
        }

        const item = {
            id: uid(), templateId: template.templateId, rank: template.rank,
            spriteKey: template.spriteKey, name: template.name,
            slot: template.slot, type: template.type || null,
            primaryStat: template.primaryStat || null,
            rarity, itemLevel, baseStats, affixes,
            origin: pyramid ? 'pyramid' : (ctx.origin || 'normal'),
            setId, setBonusStats, legacyBonus: {},
            enhanceLevel: 0, _legacyEnhanceLevel: 0
        };
        if (pyramid) { // legacy mirrors for existing UI/set code paths
            item.isPyramid = true; item.affix = setId;
            item.affixName = SET_BY_ID[setId].prefix['zh-TW'];
            item.affixColor = SET_BY_ID[setId].color;
        }
        return syncItemStats(item);
    }

    function generate(rarity, ctx) {
        ctx = ctx || {};
        const band = rankBand(ctx);
        let slot = ctx.slot || null, setId = ctx.setId || null;
        if (ctx.isPyramid && ctx.player && !setId) {
            const pick = choosePyramidSetAndSlot(ctx.player, ctx);
            setId = pick.setId; if (!slot) slot = pick.slot;
        }
        let pool = templates().filter(t =>
            t.rank >= band.minRank && t.rank <= band.maxRank &&
            (!slot || t.slot === slot) && (!ctx.type || t.type === ctx.type));
        if (!pool.length) pool = templates().filter(t => !slot || t.slot === slot);
        const template = pool[Math.floor(Math.random()*pool.length)];
        return generateFromTemplate(template, rarity, Object.assign({}, ctx, { setId }));
    }

    // Unified valuation: trading-post sell, black-market price band and the
    // future forge dismantle (50% of sell) all derive from this.
    function valuation(item) {
        if (!item) return 0;
        const score = (typeof item.powerScore === 'number') ? item.powerScore : powerScore(item);
        const tier = rarityInfo(item.rarity).tier;
        return Math.round(15 + score * 2.2 + tier * tier * 18 +
            (item.enhanceLevel || 0) * 15 + ((item.origin === 'pyramid' || item.isPyramid) ? 40 : 0));
    }
    function sellPrice(item) { return Math.max(5, Math.round(valuation(item) * 0.75)); }
    function dismantleValue(item) { return Math.max(3, Math.floor(sellPrice(item) * 0.5)); }
    function blackMarketPrice(item) {
        // 0.85x-1.75x valuation; sell is 0.75x, so buy->sell never profits.
        return Math.max(10, Math.round(valuation(item) * (0.85 + Math.random() * 0.9)));
    }

    function displayName(item, lang, localize) {
        if (!item) return '';
        const loc = (typeof localize === 'function') ? localize(item.name) : item.name;
        const setId = item.setId || (item.isPyramid ? item.affix : null);
        const set = setId ? SET_BY_ID[setId] : null;
        if (!set) return loc;
        if (lang === 'fr') return loc + set.suffixFr;
        if (lang === 'en') return set.prefix.en + loc;
        return set.prefix['zh-TW'] + loc;
    }
    function setDisplayName(setId, lang) {
        const set = SET_BY_ID[setId];
        return set ? (set.setName[lang] || set.setName['zh-TW']) : '';
    }

    // ---- Legacy migration (pre-1.1.57 saves): totals never change ----
    const LEGACY_RARITY_MAP = { rare:'fine', excellent:'rare' }; // by strength
    function migrateItem(item) {
        if (!item || typeof item !== 'object') return { item, migrated:false };
        if (item.templateId && Array.isArray(item.affixes) && item.baseStats) {
            return { item: syncItemStats(item), migrated:false };
        }
        const before = {};
        STAT_KEYS.forEach(k => { if (item[k]) before[k] = Number(item[k]); });
        const template = templateByName(item.name);
        const setId = item.setId || (item.isPyramid ? item.affix : null);
        item.id = item.id || uid();
        item.templateId = template ? template.templateId : 'legacy';
        item.rank = template ? template.rank : (item.rank || 1);
        item.spriteKey = template ? template.spriteKey : (item.spriteKey || null);
        item.primaryStat = template ? (template.primaryStat || null) : (item.primaryStat || null);
        if (!item.slot && template) item.slot = template.slot;
        if (!item.type && template) item.type = template.type || null;
        item.rarity = LEGACY_RARITY_MAP[item.rarity] || (RARITIES[item.rarity] ? item.rarity : 'common');
        item.itemLevel = item.itemLevel || 1;
        item.baseStats = {};
        item.affixes = [];
        item.origin = setId ? 'pyramid' : (item.origin || 'legacy');
        item.setId = setId || null;
        item.setBonusStats = {}; // already inside legacy totals
        item.legacyBonus = before; // whole old total preserved verbatim
        item.enhanceLevel = Math.max(0, Math.floor(Number(item.enhanceLevel) || 0));
        item._legacyEnhanceLevel = item.enhanceLevel; // baked-in, not confiscated
        delete item.price; delete item._enhance_base_atk; delete item._enhance_base_def;
        if (setId && SET_BY_ID[setId]) {
            item.isPyramid = true; item.affix = setId;
            item.affixName = SET_BY_ID[setId].prefix['zh-TW'];
            item.affixColor = SET_BY_ID[setId].color;
        }
        syncItemStats(item);
        return { item, migrated:true, before };
    }
    function migratePlayer(player) {
        let count = 0;
        if (!player) return 0;
        (player.inventory || []).forEach(it => { if (migrateItem(it).migrated) count++; });
        if (player.equipment) ['weapon','armor','amulet'].forEach(s => {
            if (player.equipment[s] && migrateItem(player.equipment[s]).migrated) count++;
        });
        return count;
    }

    const EquipmentSystem = {
        STAT_KEYS, STAT_WEIGHTS, RARITY_ORDER, RARITIES, DROP_WEIGHTS,
        AFFIX_POOLS, PYRAMID_SETS, SET_BY_ID,
        templateById, templateByName, rarityInfo, rarityName, rarityColor,
        pickRarity, rankBand, powerScore, enhanceStats, enhanceCost, enhanceRate,
        syncItemStats, setProgress, choosePyramidSetAndSlot,
        generateFromTemplate, generate, valuation, sellPrice, dismantleValue,
        blackMarketPrice, displayName, setDisplayName, migrateItem, migratePlayer
    };
    if (typeof window !== 'undefined') {
        window.EquipmentSystem = EquipmentSystem;
        // Compatibility globals for existing modules
        window.RARITIES = RARITY_ORDER;
        window.PYRAMID_AFFIXES = PYRAMID_SETS.map(s => ({
            id:s.id, name:s.prefix['zh-TW'], color:s.color, bonus:s.bonus }));
        window.SET_BONUSES = {};
        PYRAMID_SETS.forEach(s => {
            window.SET_BONUSES[s.id] = { name:s.setName['zh-TW'], names:s.setName, effects:s.effects };
        });
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = EquipmentSystem;
})();
