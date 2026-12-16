// ===== GameState.js - Default State Shape =====
// Defines the initial state for a new game
// Dependencies: None

const GameState = {
    // Create a fresh player state
    createPlayerState() {
        return {
            hp: 100,
            max_hp: 100,
            shield: 0,
            stamina: 50,
            max_stamina: 50,
            // Mana resource (used by mage class)
            mana: 0,
            max_mana: 0,
            potions: 2,
            gold: 500,
            luck_combat: 0,
            luck_gold: 0,
            level: 1,
            xp: 0,
            inventory: [],
            equipment: {
                weapon: null,
                armor: null,
                amulet: null
            },
            // Temporary effects
            oasisBlessing: 0,
            banditInfo: 0,
            // Temporary buffs container (e.g., on-hit temporary attack/penetration)
            temp_buffs: {}
            ,
            // New: selected class and bloodline
            selectedClass: null,
            bloodline: null,
            // Player debuffs (for DoT effects applied by enemies or bloodlines)
            debuffs: {},
            // Run summary statistics
            stats: {
                defeated: 0,
                elitesDefeated: 0,
                bossesDefeated: 0,
                maxCombo: 0,
                pyramidsCleared: 0,
                stepsTaken: 0,
                totalGoldEarned: 0
            }
        };
    },

    // Create a fresh enemy state
    createEnemyState() {
        return {
            hp: 100,
            max_hp: 100,
            baseAttack: 10,
            turnsToAttack: 3,
            type: null,
            name: null,
            strength: 1
        };
    },

    // Create initial game flags
    createGameFlags() {
        return {
            inBattle: false,
            inPyramid: false,
            inShop: false,
            hasEncounteredCaravanRest: false,
            // Pyramid entrance guarantee: weight unchanged, but if the
            // entrance has not appeared by pyramidDeadlineStep (<=38) it is
            // forced on all directions that step, so every map sees it
            // before step 39. Reset per map.
            pyramidSeenThisMap: false,
            pyramidDeadlineStep: 28 + Math.floor(Math.random() * 11) // 28-38
            ,
            // New: new-game+ / playthrough tracking
            cleared: false,       // whether player has completed at least one full run
            clearedRuns: 0,       // number of completed runs
            unlockedClasses: []   // extra classes unlocked via clear / ng+ mechanics
        };
    },

    // Create map state
    createMapState() {
        return {
            map_steps: 0,
            // Match Config default so map goal increase is consistent
            map_goal: 40,
            difficulty: 1,
            pyramidSteps: 0,
            pyramidMaxSteps: 8,
            normalMapSteps: 0
        };
    },

    // Create combo tracking state
    createComboState() {
        return {
            consecutivePrimarySymbol: null,
            consecutivePrimaryCount: 0
        };
    },

    // XP curve calculation
    xpForNextLevel(level) {
        if (level >= 99) return Infinity;
        return Math.floor(100 * level * Math.pow(1.06, level - 1));
    }
};

// Expose globally
window.GameState = GameState;
