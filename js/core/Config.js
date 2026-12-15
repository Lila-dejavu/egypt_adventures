// ===== Config.js - Gameplay Tuning Constants =====
// Centralizes magic numbers for easy balancing
// Dependencies: None

const Config = {
    // Battle system constants (from battle.js)
    BATTLE: {
        // Base multipliers for pyramid vs normal enemies
        HP_MULT: { pyramid: 3.0, normal: 2.0 },
        ATK_MULT: { pyramid: 2.5, normal: 1.0 },
        STRENGTH_MULT: { pyramid: 1.5, normal: 1.5 },

        // Difficulty scaling per map level (pyramid only)
        HP_SCALE_PER_DIFF: 0.5,
        ATK_SCALE_PER_DIFF: 0.3,
        STRENGTH_SCALE_PER_DIFF: 0.2,

        // Enemy type base stats
        MONSTER: { hp: 100, hpPerDiff: 10, atk: 10, atkPerDiff: 2, strength: 1.0 },
        ELITE: { hp: 150, hpPerDiff: 20, atk: 15, atkPerDiff: 5, strength: 1.6 },
        MINI_BOSS: { hp: 250, hpPerDiff: 40, atk: 25, atkPerDiff: 8, strength: 2.4 },

        // Boss stats for map-final encounters
        // 2026-12-15 balance: was hp 800/atk 60 -> final HP 1840 & atk 165 at map Lv.1,
        // a cliff vs step-39 monsters (HP 220). Now HP (405+120)*2=1050, atk (36+9)*2.2=99
        // at step 40: hardest fight on the map, ~18 expected turns, 0-1 potions.
        BOSS: { hp: 405, hpPerDiff: 120, atk: 36, atkPerDiff: 9, strength: 4.0 },

        // 2026-12-15 balance: enemy HP used to be flat across all 40 steps while player
        // damage grew, so steps 21-39 were trivial. Non-boss enemy HP now ramps
        // +1.8%/step (step 39 monster HP 220 -> ~374); attack already ramped +3%/step.
        STEP_HP_RAMP_PER_STEP: 0.018,
        STEP_ATK_RAMP_PER_STEP: 0.03,

        // Shield stacking cap as a ratio of max HP. Shield used to stack unbounded
        // (observed 287) making late steps risk-free; 60% of max HP still rewards
        // shield play without granting a second full health bar.
        SHIELD_CAP_RATIO: 0.6,

        // Boss corpse-poison damage per turn: was 60+20*diff (=80 at map Lv.1, i.e.
        // 240 per proc). Now 25+10*diff (=35), pressure without forcing potion use.
        BOSS_POISON_BASE: 25,
        BOSS_POISON_PER_DIFF: 10,

        // Mini-boss pyramid reduction
        MINI_BOSS_PYRAMID_REDUCTION: 0.8,

        // Combat bonuses
        TRIPLE_BONUS: 2.5,
        // Lowered pyramid multiplier to reduce XP/gold rewards
        PYRAMID_XP_MULTIPLIER: 5,

        // Flee mechanics
        FLEE_BASE_CHANCE: 0.4,
        FLEE_LUCK_BONUS: 0.02,
        FLEE_MAX_CHANCE: 0.9
    },

    // Slot machine constants (from slotMachine.js)
    SLOT: {
        SPIN_SPEED_BASE: 30,
        SPIN_SPEED_VARIANCE: 20,
        SYMBOL_REPEATS: 8,
        AUTO_SPIN_INTERVAL: 900,
        INITIAL_SPIN_DELAY: 900,
        BUTTON_ENABLE_DELAY: 200
    },

    // Shop constants (from shops.js)
    SHOP: {
        // Black market
        BLACK_MARKET_MAX_PURCHASES: 2,
        BLACK_MARKET_PRICE_MIN: 149,
        BLACK_MARKET_PRICE_RANGE: 880,  // max = min + range
        BLACK_MARKET_ITEMS_COUNT: 3,

        // Rarity weights for black market
        RARITY_WEIGHTS: [
            { r: 'common', w: 40 },
            { r: 'rare', w: 30 },
            { r: 'excellent', w: 20 },
            { r: 'epic', w: 8 },
            { r: 'legendary', w: 2 }
        ]
    },

    // XP and leveling constants (from GameState.js)
    XP: {
        BASE: 100,
        CURVE: 1.06,
        MAX_LEVEL: 99
    },

    // UI constants (from App.js)
    UI: {
        MESSAGE_LIMIT: 20
    },

    // Map progression
    MAP: {
        // Increase default map steps by 10
        DEFAULT_GOAL: 40,
        PYRAMID_MAX_STEPS: 8
    }
};

// Expose globally
window.Config = Config;
