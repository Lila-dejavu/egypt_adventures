// ===== bloodline_data.js =====
// Curated, 100%-implemented trilingual bloodlines designed for slot-machine combat.
// Every modifier and flag here is actively wired in battle.js, Bloodline.js, and ui.js.
// Exposes window.BLOODLINE_DATA with pools and tierProb.

(function(){
    function bl(id, tier, name_i18n, desc_i18n, modifiers, flags){
        return {
            id,
            tier,
            name: name_i18n['zh-TW'],
            description: desc_i18n['zh-TW'],
            name_i18n,
            desc_i18n,
            modifiers: modifiers || {},
            flags: flags || {}
        };
    }

    const pools = {
        warrior: [
            bl('war_brawn', 'common',
                { 'zh-TW': '壯健沙裔', 'en': 'Sturdy Nomad', 'fr': 'Sang Robuste' },
                { 'zh-TW': '最大 HP +50、最大體力 +15；轉到 💫 額外獲得 +20 護盾',
                  'en': 'Max HP +50, Max Stamina +15; 💫 grants +20 Shield',
                  'fr': 'PV max +50, Endurance max +15 ; 💫 octroie +20 Bouclier' },
                { max_hp: 50, max_stamina: 15 },
                { onBloodline_grantShield: 20 }
            ),
            bl('war_iron', 'fine',
                { 'zh-TW': '聖甲蟲鐵壁', 'en': 'Scarab Bulwark', 'fr': 'Rempart Scarabée' },
                { 'zh-TW': '受到傷害 -15%、🛡️ 護盾量 +25%；每場開場獲得 25 護盾',
                  'en': 'Damage Taken -15%, 🛡️ Shield +25%; start every battle with +25 Shield',
                  'fr': 'Dégâts subis -15%, 🛡️ Bouclier +25% ; +25 Bouclier en début de combat' },
                { damage_taken_pct: -0.15, shield_bonus_pct: 0.25 },
                { onBattleStart_shield: 25 }
            ),
            bl('war_blade', 'rare',
                { 'zh-TW': '嗜血彎刀裔', 'en': 'Crimson Khopesh', 'fr': 'Lame Écarlate' },
                { 'zh-TW': '攻擊傷害 +20%、暴擊率 +12%；轉到 💫 附加流血（每回合 8% 敵方最大HP，3 回合）',
                  'en': 'Attack +20%, Crit +12%; 💫 inflicts Bleed (8% enemy max HP/turn, 3T)',
                  'fr': 'Attaque +20%, Crit +12% ; 💫 inflige Saignement (8% PV max/tour, 3T)' },
                { attack_pct: 0.20, crit_chance: 0.12 },
                { onBloodline_applyStatus: { name: 'bleed', perTurnPct: 0.08, minDmg: 12, duration: 3 } }
            ),
            bl('war_vampire', 'epic',
                { 'zh-TW': '阿努比斯血裔', 'en': 'Anubis Bloodline', 'fr': 'Lignée d\'Anubis' },
                { 'zh-TW': '最大 HP +80、攻擊傷害 +25%；轉到 💫 吸血回復 40% 傷害，且擊殺回復 20% HP',
                  'en': 'Max HP +80, Attack +25%; 💫 heals 40% of damage dealt, +20% HP on kill',
                  'fr': 'PV max +80, Attaque +25% ; 💫 vole 40% des dégâts en PV, +20% PV par élimination' },
                { max_hp: 80, attack_pct: 0.25 },
                { onBloodline_lifestealPct: 0.40, onKill_healPercent: 0.20 }
            ),
            bl('war_titan', 'legendary',
                { 'zh-TW': '太陽泰坦之裔', 'en': 'Solar Titan', 'fr': 'Titan Solaire' },
                { 'zh-TW': '攻擊傷害 +40%、受到傷害 -25%、最大 HP +100；轉到 💫 獲得 40 護盾與 2 回合「攻擊 +40%」',
                  'en': 'Attack +40%, Damage Taken -25%, Max HP +100; 💫 grants +40 Shield & +40% Attack (2T)',
                  'fr': 'Attaque +40%, Dégâts subis -25%, PV max +100 ; 💫 donne +40 Bouclier & +40% Attaque (2T)' },
                { attack_pct: 0.40, damage_taken_pct: -0.25, max_hp: 100 },
                { onBloodline_grantShield: 40, onBloodline_nextAttackBuff: { pct: 0.40, turns: 2 } }
            )
        ],
        mage: [
            bl('mage_ember', 'common',
                { 'zh-TW': '餘燼秘裔', 'en': 'Ember Arcanist', 'fr': 'Sang de Braise' },
                { 'zh-TW': '最大魔力 +40、技能傷害 +18%；轉到 💫 回復 20 點魔力',
                  'en': 'Max Mana +40, Skill Damage +18%; 💫 restores +20 Mana',
                  'fr': 'Mana max +40, Dégâts de sort +18% ; 💫 restaure +20 Mana' },
                { max_mana: 40, spell_damage_pct: 0.18 },
                { onBloodline_restoreResources: { mana: 20 } }
            ),
            bl('mage_ward', 'fine',
                { 'zh-TW': '奧術結界裔', 'en': 'Arcane Ward', 'fr': 'Égide Arcanique' },
                { 'zh-TW': '技能傷害 +22%、受到傷害 -12%；轉到 💫 獲得 +30 護盾並回復 20 魔力',
                  'en': 'Skill Damage +22%, Damage Taken -12%; 💫 grants +30 Shield & +20 Mana',
                  'fr': 'Dégâts de sort +22%, Dégâts subis -12% ; 💫 donne +30 Bouclier & +20 Mana' },
                { spell_damage_pct: 0.22, damage_taken_pct: -0.12 },
                { onBloodline_grantShield: 30, onBloodline_restoreResources: { mana: 20 } }
            ),
            bl('mage_inferno', 'rare',
                { 'zh-TW': '拉神烈焰裔', 'en': 'Inferno of Ra', 'fr': 'Flamme de Râ' },
                { 'zh-TW': '技能傷害 +30%、暴擊率 +12%；轉到 💫 施加灼燒（每回合 10% 敵方最大HP，3 回合）',
                  'en': 'Skill Damage +30%, Crit +12%; 💫 inflicts Burn (10% enemy max HP/turn, 3T)',
                  'fr': 'Dégâts de sort +30%, Crit +12% ; 💫 inflige Brûlure (10% PV max/tour, 3T)' },
                { spell_damage_pct: 0.30, crit_chance: 0.12 },
                { onBloodline_applyStatus: { name: 'burn', perTurnPct: 0.10, minDmg: 15, duration: 3 } }
            ),
            bl('mage_phoenix', 'epic',
                { 'zh-TW': '不死鳳凰血脈', 'en': 'Phoenix Rebirth', 'fr': 'Phénix Éternel' },
                { 'zh-TW': '最大 HP +60、技能傷害 +35%；每場戰鬥致命時自動復活並回復 60% HP（1 次）',
                  'en': 'Max HP +60, Skill Damage +35%; auto-revive with 60% HP once per battle',
                  'fr': 'PV max +60, Dégâts de sort +35% ; résurrection auto à 60% PV (1x/combat)' },
                { max_hp: 60, spell_damage_pct: 0.35 },
                { onDeath_reviveOnce: { hpPct: 0.60 } }
            ),
            bl('mage_archmage', 'legendary',
                { 'zh-TW': '托特神諭大法師', 'en': 'Oracle of Thoth', 'fr': 'Archimage de Thot' },
                { 'zh-TW': '技能傷害 +55%、暴擊率 +20%、最大魔力 +60；轉到 💫 必定暴擊並施加強力灼燒（12%/回合，4 回合）',
                  'en': 'Skill Damage +55%, Crit +20%, Max Mana +60; 💫 always Crits & inflicts Strong Burn (12%/turn, 4T)',
                  'fr': 'Dégâts de sort +55%, Crit +20%, Mana max +60 ; 💫 Critique garanti + Brûlure intense (12%/tour, 4T)' },
                { spell_damage_pct: 0.55, crit_chance: 0.20, max_mana: 60 },
                { onBloodline_guaranteedCrit: true, onBloodline_applyStatus: { name: 'burn_strong', perTurnPct: 0.12, minDmg: 20, duration: 4 } }
            )
        ],
        archer: [
            bl('arch_keen', 'common',
                { 'zh-TW': '鷹眼獵裔', 'en': 'Hawkeye Tracker', 'fr': 'Œil de Faucon' },
                { 'zh-TW': '暴擊率 +12%、閃避率 +8%；轉到 💫 回復 20 點體力',
                  'en': 'Crit +12%, Dodge +8%; 💫 restores +20 Stamina',
                  'fr': 'Crit +12%, Esquive +8% ; 💫 restaure +20 Endurance' },
                { crit_chance: 0.12, evasion_pct: 0.08 },
                { onBloodline_restoreResources: { stamina: 20 } }
            ),
            bl('arch_venom', 'fine',
                { 'zh-TW': '沙蠍毒矢裔', 'en': 'Scorpion Fang', 'fr': 'Venin du Scorpion' },
                { 'zh-TW': '攻擊傷害 +18%、暴擊率 +10%；轉到 💫 施加劇毒（每回合 9% 敵方最大HP，3 回合）',
                  'en': 'Attack +18%, Crit +10%; 💫 inflicts Poison (9% enemy max HP/turn, 3T)',
                  'fr': 'Attaque +18%, Crit +10% ; 💫 inflige Poison (9% PV max/tour, 3T)' },
                { attack_pct: 0.18, crit_chance: 0.10 },
                { onBloodline_applyStatus: { name: 'poison', perTurnPct: 0.09, minDmg: 14, duration: 3 } }
            ),
            bl('arch_mirage', 'rare',
                { 'zh-TW': '幻影疾風裔', 'en': 'Mirage Wind', 'fr': 'Vent de Mirage' },
                { 'zh-TW': '閃避率 +16%、暴擊率 +15%、每回合回復 10 HP；轉到 💫 獲得 2 回合「攻擊 +30%」',
                  'en': 'Dodge +16%, Crit +15%, Regen +10 HP/turn; 💫 grants +30% Attack (2T)',
                  'fr': 'Esquive +16%, Crit +15%, Régén +10 PV/tour ; 💫 donne +30% Attaque (2T)' },
                { evasion_pct: 0.16, crit_chance: 0.15, hpRegenPerTurn: 10 },
                { onBloodline_nextAttackBuff: { pct: 0.30, turns: 2 } }
            ),
            bl('arch_horus', 'epic',
                { 'zh-TW': '荷魯斯狙魂裔', 'en': 'Horus Deadeye', 'fr': 'Visée d\'Horus' },
                { 'zh-TW': '暴擊率 +22%、攻擊傷害 +28%；轉到 💫 必定暴擊並吸血回復 30% 傷害',
                  'en': 'Crit +22%, Attack +28%; 💫 always Crits & heals 30% of damage dealt',
                  'fr': 'Crit +22%, Attaque +28% ; 💫 Critique garanti + vol de vie 30%' },
                { crit_chance: 0.22, attack_pct: 0.28 },
                { onBloodline_guaranteedCrit: true, onBloodline_lifestealPct: 0.30 }
            ),
            bl('arch_everwind', 'legendary',
                { 'zh-TW': '永風神箭傳承', 'en': 'Everwind Sovereign', 'fr': 'Souverain des Vents' },
                { 'zh-TW': '暴擊率 +28%、閃避率 +20%、攻擊傷害 +35%；轉到 💫 必定暴擊並施加劇毒（12%/回合，4 回合）',
                  'en': 'Crit +28%, Dodge +20%, Attack +35%; 💫 always Crits & inflicts Poison (12%/turn, 4T)',
                  'fr': 'Crit +28%, Esquive +20%, Attaque +35% ; 💫 Critique garanti + Poison (12%/tour, 4T)' },
                { crit_chance: 0.28, evasion_pct: 0.20, attack_pct: 0.35 },
                { onBloodline_guaranteedCrit: true, onBloodline_applyStatus: { name: 'poison', perTurnPct: 0.12, minDmg: 20, duration: 4 } }
            )
        ],
        desert_mage: [
            bl('desert_oasis', 'common',
                { 'zh-TW': '綠洲祝福裔', 'en': 'Oasis Touched', 'fr': 'Béni de l\'Oasis' },
                { 'zh-TW': '最大 HP +40、最大魔力 +40；每回合自動回復 10 HP',
                  'en': 'Max HP +40, Max Mana +40; regenerate +10 HP every battle turn',
                  'fr': 'PV max +40, Mana max +40 ; régénère +10 PV par tour' },
                { max_hp: 40, max_mana: 40, hpRegenPerTurn: 10 },
                {}
            ),
            bl('desert_sandward', 'fine',
                { 'zh-TW': '沙暴護佑裔', 'en': 'Sandward Mystic', 'fr': 'Garde des Sables' },
                { 'zh-TW': '技能傷害 +25%、閃避率 +10%；每場開場獲得 30 護盾',
                  'en': 'Skill Damage +25%, Dodge +10%; start every battle with +30 Shield',
                  'fr': 'Dégâts de sort +25%, Esquive +10% ; +30 Bouclier en début de combat' },
                { spell_damage_pct: 0.25, evasion_pct: 0.10 },
                { onBattleStart_shield: 30 }
            ),
            bl('desert_sunking', 'rare',
                { 'zh-TW': '烈日神官裔', 'en': 'Sun Priest', 'fr': 'Prêtre Solaire' },
                { 'zh-TW': '技能傷害 +35%、暴擊率 +15%；轉到 💫 施加日炎灼燒（每回合 10% 敵方最大HP，4 回合）',
                  'en': 'Skill Damage +35%, Crit +15%; 💫 inflicts Solar Burn (10% enemy max HP/turn, 4T)',
                  'fr': 'Dégâts de sort +35%, Crit +15% ; 💫 inflige Brûlure solaire (10% PV max/tour, 4T)' },
                { spell_damage_pct: 0.35, crit_chance: 0.15 },
                { onBloodline_applyStatus: { name: 'burn', perTurnPct: 0.10, minDmg: 16, duration: 4 } }
            ),
            bl('desert_phoenix', 'epic',
                { 'zh-TW': '沙漠不死鳥', 'en': 'Desert Phoenix', 'fr': 'Phénix des Dunes' },
                { 'zh-TW': '最大 HP +80、技能傷害 +40%、閃避率 +12%；每場戰鬥致命時復活並回復 70% HP（1 次）',
                  'en': 'Max HP +80, Skill Damage +40%, Dodge +12%; auto-revive with 70% HP once per battle',
                  'fr': 'PV max +80, Dégâts de sort +40%, Esquive +12% ; résurrection auto à 70% PV (1x/combat)' },
                { max_hp: 80, spell_damage_pct: 0.40, evasion_pct: 0.12 },
                { onDeath_reviveOnce: { hpPct: 0.70 } }
            ),
            bl('desert_immortal', 'legendary',
                { 'zh-TW': '不朽沙王血脈', 'en': 'Immortal Sand King', 'fr': 'Roi des Sables' },
                { 'zh-TW': '技能傷害 +60%、受到傷害 -25%、暴擊率 +22%；轉到 💫 必定暴擊、獲得 45 護盾並吸血 35%',
                  'en': 'Skill Damage +60%, Damage Taken -25%, Crit +22%; 💫 always Crits, +45 Shield & 35% Lifesteal',
                  'fr': 'Dégâts de sort +60%, Dégâts subis -25%, Crit +22% ; 💫 Critique garanti, +45 Bouclier & 35% vol de vie' },
                { spell_damage_pct: 0.60, damage_taken_pct: -0.25, crit_chance: 0.22 },
                { onBloodline_guaranteedCrit: true, onBloodline_grantShield: 45, onBloodline_lifestealPct: 0.35 }
            )
        ]
    };

    const tierProb = [
        {tier:'legendary', weight:5},
        {tier:'epic', weight:10},
        {tier:'rare', weight:20},
        {tier:'fine', weight:25},
        {tier:'common', weight:40}
    ];

    window.BLOODLINE_DATA = { pools: pools, tierProb: tierProb };
})();
