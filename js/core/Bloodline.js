// ===== Bloodline.js =====
// Generator, localization, and real-time combat trigger engine for bloodlines.
// Exposes global `Bloodline` object.

(function(){
    const BLOODLINE_POOLS = (window.BLOODLINE_DATA && window.BLOODLINE_DATA.pools) ? window.BLOODLINE_DATA.pools : {};
    const TIER_PROB = (window.BLOODLINE_DATA && window.BLOODLINE_DATA.tierProb) ? window.BLOODLINE_DATA.tierProb : [
        {tier:'legendary', weight:5},
        {tier:'epic', weight:10},
        {tier:'rare', weight:20},
        {tier:'fine', weight:25},
        {tier:'common', weight:40}
    ];

    const BOOSTED_TIER_PROB = [
        {tier:'legendary', weight:15},
        {tier:'epic', weight:25},
        {tier:'rare', weight:35},
        {tier:'fine', weight:20},
        {tier:'common', weight:5}
    ];

    function getLang(){
        return (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
    }

    function getName(bl){
        if(!bl) return '';
        const lang = getLang();
        if(bl.name_i18n && (bl.name_i18n[lang] || bl.name_i18n['en'])){
            return bl.name_i18n[lang] || bl.name_i18n['en'];
        }
        return bl.name || bl.id || '';
    }

    function getDesc(bl){
        if(!bl) return '';
        const lang = getLang();
        if(bl.desc_i18n && (bl.desc_i18n[lang] || bl.desc_i18n['en'])){
            return bl.desc_i18n[lang] || bl.desc_i18n['en'];
        }
        return bl.description || '';
    }

    function weightedPickTier(probTable){
        const table = probTable || TIER_PROB;
        const total = table.reduce((s,p)=>s+p.weight,0);
        let r = Math.random()*total;
        for(const p of table){
            if(r < p.weight) return p.tier;
            r -= p.weight;
        }
        return 'common';
    }

    function instantiate(template){
        return JSON.parse(JSON.stringify(template));
    }

    function generateOptionsForClass(cls, options){
        const pool = BLOODLINE_POOLS[cls] || [];
        if(!pool.length) return [];
        const boosted = !!(options && options.boosted);
        const excludeId = (options && options.excludeId) || null;
        const probTable = boosted ? BOOSTED_TIER_PROB : TIER_PROB;
        const candidates = [];
        let attempts = 0;
        while(candidates.length < 3 && attempts < 45){
            attempts++;
            const tier = weightedPickTier(probTable);
            let poolTier = pool.filter(b=>b.tier === tier && b.id !== excludeId);
            if(!poolTier.length) poolTier = pool.filter(b=>b.id !== excludeId);
            const chosenPool = poolTier.length ? poolTier : pool;
            const pick = chosenPool[Math.floor(Math.random()*chosenPool.length)];
            if(pick && !candidates.includes(pick)) candidates.push(pick);
        }
        return candidates.map(instantiate);
    }

    function getClassFromWeapon(player){
        const wType = player && player.equipment && player.equipment.weapon && player.equipment.weapon.type;
        if(wType === 'staff') return 'mage';
        if(wType === 'bow') return 'archer';
        if(wType === 'melee') return 'warrior';
        return null;
    }

    /**
     * Trigger active bloodline effects when the player lands on the '💫' Bloodline symbol.
     * Logs every triggered effect clearly and fires BattleStage visual callouts.
     * @param {Object} game
     * @param {number} dealtDamage
     */
    function applyOnBloodlineSymbol(game, dealtDamage){
        if(!game || !game.player) return;
        const bl = game.player.bloodline || game.player.selectedBloodline;
        if(!bl || !bl.flags) return;

        const flags = bl.flags;
        const lang = getLang();
        const L = (m) => (m && (m[lang] || m['en'])) || '';
        const blName = getName(bl);
        const log = (msg) => {
            if(typeof showMessage === 'function') showMessage(msg);
        };

        // 1. Lifesteal healing
        if(typeof flags.onBloodline_lifestealPct === 'number' && dealtDamage > 0){
            const heal = Math.max(1, Math.floor(dealtDamage * flags.onBloodline_lifestealPct));
            game.player.hp = Math.min(game.player.max_hp, (game.player.hp || 0) + heal);
            log(L({
                'zh-TW': `🩸 血脈【${blName}】發動：吸血回復 +${heal} HP！`,
                'en': `🩸 Bloodline [${blName}]: Lifesteal healed +${heal} HP!`,
                'fr': `🩸 Lignée [${blName}] : Vol de vie +${heal} PV !`
            }));
            if(typeof BattleStage !== 'undefined') BattleStage.playBuff({ label: `+${heal} HP`, color: '#4cd964' });
        }

        // 2. Grant Shield
        if(typeof flags.onBloodline_grantShield === 'number' && flags.onBloodline_grantShield > 0){
            const sh = flags.onBloodline_grantShield;
            game.player.shield = (game.player.shield || 0) + sh;
            log(L({
                'zh-TW': `🛡️ 血脈【${blName}】發動：凝結 +${sh} 護盾！`,
                'en': `🛡️ Bloodline [${blName}]: Gained +${sh} Shield!`,
                'fr': `🛡️ Lignée [${blName}] : +${sh} Bouclier !`
            }));
            if(typeof BattleStage !== 'undefined') BattleStage.playBuff({ label: `+${sh} 🛡️`, color: '#5ac8fa' });
        }

        // 3. Apply enemy status DoT (burn / burn_strong / bleed / poison)
        if(flags.onBloodline_applyStatus && game.enemy && game.enemy.hp > 0){
            const st = flags.onBloodline_applyStatus;
            const statusKey = st.name || 'burn';
            const pctDmg = st.perTurnPct ? Math.floor((game.enemy.max_hp || 100) * st.perTurnPct) : 0;
            const perTurn = Math.max(st.minDmg || 8, pctDmg);
            const duration = st.duration || 3;
            if(typeof game.addDebuffStack === 'function'){
                game.addDebuffStack(game.enemy, statusKey, perTurn, duration, 'bloodline', 5);
            }
            const statusLabels = {
                burn:        { 'zh-TW': '灼燒', 'en': 'Burn', 'fr': 'Brûlure' },
                burn_strong: { 'zh-TW': '強力灼燒', 'en': 'Strong Burn', 'fr': 'Brûlure intense' },
                bleed:       { 'zh-TW': '流血', 'en': 'Bleed', 'fr': 'Saignement' },
                poison:      { 'zh-TW': '劇毒', 'en': 'Poison', 'fr': 'Poison' }
            };
            const stLabel = L(statusLabels[statusKey] || statusLabels.burn);
            log(L({
                'zh-TW': `🔥 血脈【${blName}】發動：附加「${stLabel}」每回合 ${perTurn} 傷害（${duration} 回合）！`,
                'en': `🔥 Bloodline [${blName}]: Inflicted ${stLabel} (${perTurn}/turn for ${duration}T)!`,
                'fr': `🔥 Lignée [${blName}] : Inflige ${stLabel} (${perTurn}/tour, ${duration}T) !`
            }));
        }

        // 4. Temporary Attack Buff (visible in Player Status!)
        if(flags.onBloodline_nextAttackBuff && flags.onBloodline_nextAttackBuff.pct){
            const pct = flags.onBloodline_nextAttackBuff.pct;
            const turns = flags.onBloodline_nextAttackBuff.turns || 2;
            game.player.temp_buffs = game.player.temp_buffs || {};
            game.player.temp_buffs.attack = { pct, turns };
            const pctNum = Math.round(pct * 100);
            log(L({
                'zh-TW': `⚡ 血脈【${blName}】發動：攻擊力 +${pctNum}%（持續 ${turns} 回合）！`,
                'en': `⚡ Bloodline [${blName}]: Attack +${pctNum}% for ${turns} turns!`,
                'fr': `⚡ Lignée [${blName}] : Attaque +${pctNum}% (${turns} tours) !`
            }));
            if(typeof BattleStage !== 'undefined') BattleStage.playBuff({ label: `+${pctNum}% ATK`, color: '#ff9500' });
        }

        // 5. Restore Mana / Stamina
        if(flags.onBloodline_restoreResources){
            const res = flags.onBloodline_restoreResources;
            const parts = [];
            if(res.mana && game.player.max_mana > 0){
                game.player.mana = Math.min(game.player.max_mana, (game.player.mana || 0) + res.mana);
                parts.push(L({ 'zh-TW': `+${res.mana} 魔力`, 'en': `+${res.mana} Mana`, 'fr': `+${res.mana} Mana` }));
            }
            if(res.stamina && game.player.max_stamina > 0){
                game.player.stamina = Math.min(game.player.max_stamina, (game.player.stamina || 0) + res.stamina);
                parts.push(L({ 'zh-TW': `+${res.stamina} 體力`, 'en': `+${res.stamina} Stamina`, 'fr': `+${res.stamina} Endurance` }));
            }
            if(parts.length){
                log(L({
                    'zh-TW': `🔋 血脈【${blName}】發動：回復 ${parts.join('、')}！`,
                    'en': `🔋 Bloodline [${blName}]: Restored ${parts.join(', ')}!`,
                    'fr': `🔋 Lignée [${blName}] : Restauré ${parts.join(', ')} !`
                }));
                if(typeof BattleStage !== 'undefined') BattleStage.playBuff({ label: parts[0], color: '#64d2ff' });
            }
        }
    }

    // Legacy compatibility alias
    function applyOnLightningSkill(game){
        applyOnBloodlineSymbol(game, 0);
    }

    window.Bloodline = {
        generateOptionsForClass,
        applyOnBloodlineSymbol,
        applyOnLightningSkill,
        getClassFromWeapon,
        getName,
        getDesc
    };
})();
