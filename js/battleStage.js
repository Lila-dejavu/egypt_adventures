// ===== Retro Pixel Battle Stage (Tower-of-Destiny style) =====
// Lightweight canvas-based 16-bit pixel combat arena that appears only during battle.
// Self-contained: zero external image dependencies, crisp pixelated rendering,
// queued jump-attack / skill / shield / dodge / victory animations.

(function (global) {
    'use strict';

    const W = 320;
    const H = 112;
    const GROUND_Y = 92;
    const PLAYER_HOME_X = 76;
    const ENEMY_HOME_X = 240;

    // ------------------------------------------------------------------
    // Pixel-art Sprite Definitions (ASCII grids -> crisp pixel sprites)
    // ------------------------------------------------------------------
    const PLAYER_PALETTES = {
        default: {
            '.': null,
            'k': '#23170d', // outline
            's': '#f2c394', // skin
            'S': '#d49a6a', // skin shade
            'h': '#f7ebd0', // turban / headwrap
            'H': '#d6be8d', // headwrap shade
            'g': '#f5c542', // gold trim
            't': '#2f6db5', // tunic blue
            'T': '#1f497d', // tunic shade
            'c': '#d94b38', // scarf / cape
            'b': '#6e4726', // boots / belt
            'w': '#e6f0fa', // weapon blade
            'W': '#9cb4cc', // blade shade
            'e': '#1a1a1a'  // eyes
        },
        warrior: {
            '.': null,
            'k': '#22140a',
            's': '#f2c394',
            'S': '#d49a6a',
            'h': '#e8b938', // golden helm
            'H': '#b88218',
            'g': '#fff199',
            't': '#c43a2b', // crimson armor
            'T': '#8a2217',
            'c': '#f5c542', // gold plume/cape
            'b': '#5c3a1e',
            'w': '#f2f7fc',
            'W': '#94adc4',
            'e': '#1a1a1a'
        },
        mage: {
            '.': null,
            'k': '#17152e',
            's': '#f2c394',
            'S': '#d49a6a',
            'h': '#2a4d9e', // lapis hood
            'H': '#1a316b',
            'g': '#ffd84d',
            't': '#3867c4', // robe
            'T': '#224285',
            'c': '#4ce0ff', // arcane glow
            'b': '#4a3520',
            'w': '#59ecff', // staff crystal
            'W': '#9e6b38', // staff wood
            'e': '#1a1a1a'
        },
        archer: {
            '.': null,
            'k': '#192114',
            's': '#f2c394',
            'S': '#d49a6a',
            'h': '#3a7d44', // ranger hood
            'H': '#24522b',
            'g': '#f2c94c',
            't': '#4d9658', // green cloak
            'T': '#2d6135',
            'c': '#c97b36', // quiver / sash
            'b': '#59391d',
            'w': '#d4944c', // bow wood
            'W': '#fff2cc', // bow string / tip
            'e': '#1a1a1a'
        },
        desert_mage: {
            '.': null,
            'k': '#21132b',
            's': '#e8b484',
            'S': '#c48d5c',
            'h': '#7b3fa1', // mystic violet veil
            'H': '#512470',
            'g': '#ffcf48',
            't': '#9452bd', // robe
            'T': '#5f2d80',
            'c': '#ff9f43', // sand aura
            'b': '#52341b',
            'w': '#ffbe42', // sun orb
            'W': '#8f5a2b',
            'e': '#1a1a1a'
        }
    };

    // 16x16 Hero Sprite (facing right)
    const SPRITE_HERO_MELEE = [
        '.....kkkkk......',
        '....khhhhhk.....',
        '...khhghhhhk....',
        '...kHsssssHk..w.',
        '...kksekeskk.ww.',
        '....ksssssk..ww.',
        '..cckggkggk.wW..',
        '.cckttttttkwW...',
        '.ckttTttTttgk...',
        '..kkttttttkb....',
        '...kbbbbbbk.....',
        '...kTTkkTTk.....',
        '...kTTkkTTk.....',
        '...kbbkkbbk.....',
        '..kbbk..kbbk....',
        '..kkk....kkk....'
    ];

    const SPRITE_HERO_CASTER = [
        '.....kkkkk....w.',
        '....khhhhhk..www',
        '...khhghhhhk..w.',
        '...kHsssssHk..W.',
        '...kksekeskk..W.',
        '....ksssssk...W.',
        '..cckggkggk...W.',
        '.cckttttttkk..W.',
        '.ckttTggTttkkW..',
        '..kktttttttkkW..',
        '...kTTggTTk..W..',
        '...kTTttTTk..W..',
        '...kTTTTTTk..W..',
        '...kbbkkbbk.....',
        '..kbbk..kbbk....',
        '..kkk....kkk....'
    ];

    const SPRITE_HERO_ARCHER = [
        '.....kkkkk......',
        '....khhhhhk.....',
        '...khhghhhhk.w..',
        '...kHsssssHk..w.',
        '...kksekeskk.W.w',
        '....ksssssk..W.w',
        '..cckggkggk..W.w',
        '.cckttttttkkWW.w',
        '.ckttTttTttk.W.w',
        '..kkttttttkk.W.w',
        '...kbbbbbbk...w.',
        '...kTTkkTTk..w..',
        '...kTTkkTTk.....',
        '...kbbkkbbk.....',
        '..kbbk..kbbk....',
        '..kkk....kkk....'
    ];

    // Enemy Sprites (facing left)
    const ENEMY_PALETTES = {
        monster: {
            '.': null,
            'k': '#211c17',
            'b': '#e8dec3', // mummy bandage
            'B': '#bfb18e', // bandage shade
            'd': '#7a6f57', // dark wrap
            'e': '#7cff4f', // eerie green eyes
            'g': '#d9a441', // gold band
            'c': '#a33b2e'  // accent cloth
        },
        elite: {
            '.': null,
            'k': '#17121c',
            'b': '#3b3347', // anubis black fur
            'B': '#251f2e',
            'g': '#f5c542', // pharaoh gold
            'G': '#b88618',
            'e': '#ff4757', // glowing red eyes
            'c': '#2ec4b6', // turquoise collar
            'w': '#e6f0fa', // spear tip
            'W': '#8c5a2b'  // spear shaft
        },
        mini_boss: {
            '.': null,
            'k': '#1a140a',
            'g': '#ffd147', // golden scarab carapace
            'G': '#c98a18',
            'd': '#8a5510',
            'c': '#20d9c0', // jade gem
            'C': '#138a7a',
            'e': '#ff3838', // crimson eyes
            'b': '#423322'  // legs
        },
        boss: {
            '.': null,
            'k': '#140c1c',
            'g': '#ffd747', // royal gold
            'G': '#b88316',
            'u': '#2855b8', // nemes blue stripe
            'U': '#173475',
            's': '#6e8c78', // cursed pharaoh skin
            'S': '#476150',
            'e': '#42f5ff', // glowing cyan eyes
            'r': '#d92647', // royal crimson cape
            'R': '#8c142b',
            'w': '#ff52e5'  // cursed energy
        }
    };

    // 16x16 Mummy Monster (facing left)
    const SPRITE_ENEMY_MONSTER = [
        '.....kkkkkk.....',
        '....kbbbbbbk....',
        '...kbbBbbbBbk...',
        '...kbekkbekbk...',
        '...kbbbbbbbbk...',
        '....kBddddBk....',
        '..kkkgbggbgkk...',
        '.kbbbBbbbbbbk...',
        'kbbk.kBbbbbBk...',
        'kkk..kbbBbbbk...',
        '.....kcccccck...',
        '....kbbBkkbbk...',
        '....kbbk..kBbk..',
        '....kBbk..kbbk..',
        '...kddk....kddk.',
        '...kkk......kkk.'
    ];

    // 18x18 Anubis Elite Warrior (facing left)
    const SPRITE_ENEMY_ELITE = [
        '......kk...kk.....',
        '..w...kbk..kbk....',
        '.www..kbbkkbbk....',
        '..W..kbbbbbbbbk...',
        '..W..kbeebbbBbk...',
        '..W...kbbbbBbk....',
        '..W....kggcggk....',
        '..W..kkggcccggk...',
        '..Wkkbbbbbbbbbbk..',
        '..W.kbbGggggGbbk..',
        '..W..kbbbbbbbbk...',
        '..W...kggggggk....',
        '..W...kbbkkbbk....',
        '..W...kbbkkbbk....',
        '......kBBkkBBk....',
        '.....kggk..kggk...',
        '.....kbbk..kbbk...',
        '.....kkk....kkk...'
    ];

    // 18x16 Golden Scarab / Sphinx Mini-Boss (facing left)
    const SPRITE_ENEMY_MINIBOSS = [
        '.....kkkkkkkk.....',
        '...kkggggggggkk...',
        '..kggGccccccGggk..',
        '.kggGccCCCCccGggk.',
        '.kgGggGggggGggGgk.',
        'kgeeggGggggGgggggk',
        'kgggggGddddGgggggk',
        'kGggggGggggGggggGk',
        '.kGggGggggggGggGk.',
        '..kddggggggggddk..',
        '.kbbkddddddddkbbk.',
        'kbbk.kbbkkbbk.kbbk',
        'kkk..kbbkkbbk..kkk',
        '....kbbk..kbbk....',
        '....kkk....kkk....',
        '..................'
    ];

    // 20x20 Cursed Pharaoh Boss (facing left)
    const SPRITE_ENEMY_BOSS = [
        '......kkkkkkkk......',
        '....kkggggggggkk....',
        '...kgguuuuuuuuggk...',
        '..kguugggggggguugk..',
        '..kgguuksssskuuggk..',
        '.kguugkseeseskguugk.',
        '.kgguuksssssskuuggk.',
        '.kguuukgSSSSgkuuugk.',
        '..kkggkggwwggkggkk..',
        '.w..krrggggggrrk....',
        'www.krrgGggGgrrrk...',
        '.w.krrrgGggGgrrrrk..',
        '.G.kRRrrgggggrrRRk..',
        '.G..kRRrgggggrRRk...',
        '.G...kRruuuurRRk....',
        '.G...kRruUUurRk.....',
        '.....krrk..krrk.....',
        '....kggk....kggk....',
        '....kGGk....kGGk....',
        '....kkkk....kkkk....'
    ];

    // ------------------------------------------------------------------
    // Sprite Cache (pre-rendered tiny offscreen canvases for blazing speed)
    // ------------------------------------------------------------------
    const spriteCache = new Map();

    function getSpriteCanvas(key, grid, palette) {
        if (spriteCache.has(key)) return spriteCache.get(key);
        const h = grid.length;
        const w = grid[0].length;
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const octx = off.getContext('2d');
        for (let y = 0; y < h; y++) {
            const row = grid[y];
            for (let x = 0; x < w; x++) {
                const ch = row[x];
                const col = palette[ch];
                if (col) {
                    octx.fillStyle = col;
                    octx.fillRect(x, y, 1, 1);
                }
            }
        }
        spriteCache.set(key, off);
        return off;
    }

    function getPlayerSprite(cls) {
        const keyClass = PLAYER_PALETTES[cls] ? cls : 'default';
        const grid = (keyClass === 'mage' || keyClass === 'desert_mage')
            ? SPRITE_HERO_CASTER
            : (keyClass === 'archer' ? SPRITE_HERO_ARCHER : SPRITE_HERO_MELEE);
        return getSpriteCanvas('player_' + keyClass, grid, PLAYER_PALETTES[keyClass]);
    }

    function getEnemySprite(type) {
        const t = ENEMY_PALETTES[type] ? type : 'monster';
        const grid = t === 'boss' ? SPRITE_ENEMY_BOSS
            : t === 'mini_boss' ? SPRITE_ENEMY_MINIBOSS
            : t === 'elite' ? SPRITE_ENEMY_ELITE
            : SPRITE_ENEMY_MONSTER;
        return getSpriteCanvas('enemy_' + t, grid, ENEMY_PALETTES[t]);
    }

    // ------------------------------------------------------------------
    // Localization helper for concise in-canvas retro popups
    // ------------------------------------------------------------------
    function stageText(key) {
        const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
        const dict = {
            dodge: { 'zh-TW': '閃避!', 'en': 'DODGE!', 'fr': 'ESQUIVE!' },
            block: { 'zh-TW': '格擋!', 'en': 'BLOCK!', 'fr': 'PARÉ!' },
            crit:  { 'zh-TW': '暴擊!', 'en': 'CRIT!', 'fr': 'CRIT!' },
            win:   { 'zh-TW': '勝利!', 'en': 'VICTORY!', 'fr': 'VICTOIRE!' },
            flee:  { 'zh-TW': '撤退!', 'en': 'FLEE!', 'fr': 'FUITE!' },
            revive:{ 'zh-TW': '復活!', 'en': 'REVIVE!', 'fr': 'RÉSURRECTION!' },
            rage:  { 'zh-TW': '狂怒!', 'en': 'RAGE!', 'fr': 'RAGE!' },
            atkIn: { 'zh-TW': '攻:', 'en': 'ATK:', 'fr': 'ATQ:' }
        };
        return (dict[key] && (dict[key][lang] || dict[key]['en'])) || key;
    }

    // ------------------------------------------------------------------
    // BattleStage Controller
    // ------------------------------------------------------------------
    const BattleStage = {
        wrap: null,
        canvas: null,
        ctx: null,
        rafId: null,
        lastTs: 0,
        time: 0,
        active: false,
        hideTimer: null,

        // Game state snapshot (updated via sync)
        state: {
            inPyramid: false,
            playerClass: 'default',
            playerHp: 100,
            playerMaxHp: 100,
            playerShield: 0,
            playerPotions: 0,
            enemyType: 'monster',
            enemyName: '',
            enemyHp: 100,
            enemyMaxHp: 100,
            enemyTurns: 3,
            enemyRage: false
        },

        // Animated entity transforms
        player: {
            x: PLAYER_HOME_X,
            y: GROUND_Y,
            scaleX: 1,
            scaleY: 1,
            flash: 0,
            flashColor: '#ffffff',
            alpha: 1,
            shieldTimer: 0,
            afterimages: []
        },
        enemy: {
            x: ENEMY_HOME_X,
            y: GROUND_Y,
            scaleX: 1,
            scaleY: 1,
            flash: 0,
            flashColor: '#ffffff',
            alpha: 1,
            dissolve: 0
        },

        // Visual effects
        shakeTime: 0,
        shakeMag: 0,
        slashes: [],
        projectiles: [],
        particles: [],
        popups: [],
        pillars: [],

        // Action queue so back-to-back events play crisply without overlap
        queue: [],
        currentAction: null,

        init() {
            if (this.canvas) return true;
            this.wrap = document.getElementById('battle-stage-wrap');
            this.canvas = document.getElementById('battle-stage-canvas');
            if (!this.wrap || !this.canvas) return false;
            this.canvas.width = W;
            this.canvas.height = H;
            this.ctx = this.canvas.getContext('2d');
            if (this.ctx) {
                this.ctx.imageSmoothingEnabled = false;
            }
            return true;
        },

        _resetEntities() {
            this.player.x = PLAYER_HOME_X;
            this.player.y = GROUND_Y;
            this.player.scaleX = 1;
            this.player.scaleY = 1;
            this.player.flash = 0;
            this.player.alpha = 1;
            this.player.shieldTimer = 0;
            this.player.afterimages = [];

            this.enemy.x = ENEMY_HOME_X;
            this.enemy.y = GROUND_Y;
            this.enemy.scaleX = 1;
            this.enemy.scaleY = 1;
            this.enemy.flash = 0;
            this.enemy.alpha = 1;
            this.enemy.dissolve = 0;

            this.slashes = [];
            this.projectiles = [];
            this.particles = [];
            this.popups = [];
            this.pillars = [];
            this.shakeTime = 0;
            this.shakeMag = 0;
        },

        _resolveHeroStyle(player) {
            const wType = player && player.equipment && player.equipment.weapon && player.equipment.weapon.type;
            if (wType === 'staff') return 'mage';
            if (wType === 'bow') return 'archer';
            if (wType === 'melee') return 'warrior';
            if (player && player.selectedClass) return player.selectedClass;
            return 'default';
        },

        _applySnapshot(game) {
            if (!game) return;
            const p = game.player || {};
            const e = game.enemy || {};
            this.state.inPyramid = !!game.inPyramid;
            this.state.playerClass = this._resolveHeroStyle(p);
            this.state.playerHp = Math.max(0, Math.round(p.hp || 0));
            this.state.playerMaxHp = Math.max(1, Math.round(p.max_hp || 100));
            this.state.playerShield = Math.max(0, Math.round(p.shield || 0));
            this.state.playerPotions = Math.max(0, Math.round(p.potions || 0));
            this.state.enemyType = e.type || 'monster';
            this.state.enemyName = e.name || '';
            this.state.enemyHp = Math.max(0, Math.round(e.hp || 0));
            this.state.enemyMaxHp = Math.max(1, Math.round(e.max_hp || 100));
            this.state.enemyTurns = (typeof e.turnsToAttack === 'number') ? Math.max(0, e.turnsToAttack) : 3;
            this.state.enemyRage = !!(e.buffs && e.buffs.rage && e.buffs.rage.turns > 0);
        },

        syncState(game) {
            if (!game) return;
            this._applySnapshot(game);

            // Auto-show if loaded mid-battle; auto-hide if not in battle and no outro playing
            if (game.inBattle && !this.active) {
                this.enterBattle(game);
            } else if (!game.inBattle && this.active && !this.hideTimer && !this.currentAction && this.queue.length === 0) {
                this.hideNow();
            }
        },

        enterBattle(game) {
            if (!this.init()) return;
            if (this.hideTimer) {
                clearTimeout(this.hideTimer);
                this.hideTimer = null;
            }
            this.active = true;
            this.queue = [];
            this.currentAction = null;
            this._resetEntities();
            if (game) this._applySnapshot(game);

            // Brief drop-in entrance for enemy
            this.enemy.x = W + 24;
            this.enqueue({
                type: 'entrance',
                duration: 0.34,
                update: (t) => {
                    const ease = 1 - Math.pow(1 - t, 3);
                    this.enemy.x = (W + 24) + (ENEMY_HOME_X - (W + 24)) * ease;
                    this.enemy.y = GROUND_Y - Math.sin(t * Math.PI) * 18;
                },
                onEnd: () => {
                    this.enemy.x = ENEMY_HOME_X;
                    this.enemy.y = GROUND_Y;
                    this._spawnDust(ENEMY_HOME_X, GROUND_Y, 6, '#e5c687');
                }
            });

            this.wrap.classList.add('is-active');
            this.wrap.setAttribute('aria-hidden', 'false');
            this._startLoop();
        },

        hideNow() {
            if (this.hideTimer) {
                clearTimeout(this.hideTimer);
                this.hideTimer = null;
            }
            this.active = false;
            this.queue = [];
            this.currentAction = null;
            if (this.wrap) {
                this.wrap.classList.remove('is-active');
                this.wrap.setAttribute('aria-hidden', 'true');
            }
            this._stopLoop();
        },

        scheduleHide(delayMs) {
            if (this.hideTimer) clearTimeout(this.hideTimer);
            this.hideTimer = setTimeout(() => {
                this.hideTimer = null;
                // Only hide if game is not currently in battle
                if (global.game && global.game.inBattle) return;
                this.hideNow();
            }, delayMs);
        },

        enqueue(action) {
            if (!this.active) return;
            // Cap queue so ultra-fast auto-spin never builds a long backlog
            if (this.queue.length >= 4 && !action.important) {
                this.queue.shift();
            }
            this.queue.push(action);
        },

        // ------------------------------------------------------------------
        // Public Combat Animation Triggers
        // ------------------------------------------------------------------

        /** Player jump-attack (Tower of Destiny parabolic leap + slash) */
        playPlayerAttack(opts) {
            if (!this.active) return;
            const damage = (opts && opts.damage) || 0;
            const isCrit = !!(opts && opts.isCrit);
            let impacted = false;

            this.enqueue({
                type: 'player_attack',
                duration: 0.48,
                update: (t) => {
                    const targetX = ENEMY_HOME_X - 30;
                    if (t < 0.14) {
                        // Anticipation crouch
                        const p = t / 0.14;
                        this.player.x = PLAYER_HOME_X - 4 * p;
                        this.player.y = GROUND_Y;
                        this.player.scaleY = 1 - 0.16 * p;
                        this.player.scaleX = 1 + 0.12 * p;
                    } else if (t < 0.50) {
                        // High parabolic leap forward
                        const p = (t - 0.14) / 0.36;
                        this.player.x = (PLAYER_HOME_X - 4) + (targetX - (PLAYER_HOME_X - 4)) * p;
                        this.player.y = GROUND_Y - Math.sin(p * Math.PI) * 34;
                        this.player.scaleX = 1;
                        this.player.scaleY = 1;
                    } else {
                        if (!impacted) {
                            impacted = true;
                            this._triggerEnemyHit(damage, isCrit, isCrit ? '#ffe44d' : '#ffffff');
                            this.slashes.push({
                                x: ENEMY_HOME_X - 6,
                                y: GROUND_Y - 18,
                                color: isCrit ? '#ffe44d' : '#aef0ff',
                                life: 0.20,
                                maxLife: 0.20,
                                big: isCrit
                            });
                        }
                        // Spring back to home stance
                        const p = (t - 0.50) / 0.50;
                        const ease = 1 - Math.pow(1 - p, 2);
                        this.player.x = targetX + (PLAYER_HOME_X - targetX) * ease;
                        this.player.y = GROUND_Y - Math.sin(p * Math.PI) * 20;
                    }
                },
                onEnd: () => {
                    this.player.x = PLAYER_HOME_X;
                    this.player.y = GROUND_Y;
                    this.player.scaleX = 1;
                    this.player.scaleY = 1;
                }
            });
        },

        /** Player skill attack (hop + projectile/beam to enemy) */
        playPlayerSkill(opts) {
            if (!this.active) return;
            const damage = (opts && opts.damage) || 0;
            const isCrit = !!(opts && opts.isCrit);
            const cls = (opts && opts.playerClass) || this.state.playerClass;
            const projColor = cls === 'mage' ? '#52e3ff'
                : cls === 'desert_mage' ? '#ff9f43'
                : cls === 'archer' ? '#7dff72'
                : cls === 'warrior' ? '#ff5c4d'
                : '#ffe04d';
            let fired = false;
            let impacted = false;

            this.enqueue({
                type: 'player_skill',
                duration: 0.50,
                update: (t) => {
                    if (t < 0.28) {
                        const p = t / 0.28;
                        this.player.y = GROUND_Y - Math.sin(p * Math.PI) * 14;
                        this.player.x = PLAYER_HOME_X + Math.sin(p * Math.PI) * 10;
                        if (Math.random() < 0.45) {
                            this._spawnSparks(this.player.x + 10, this.player.y - 16, 1, projColor);
                        }
                    } else {
                        this.player.x = PLAYER_HOME_X;
                        this.player.y = GROUND_Y;
                        if (!fired) {
                            fired = true;
                            this.projectiles.push({
                                x: PLAYER_HOME_X + 18,
                                y: GROUND_Y - 18,
                                tx: ENEMY_HOME_X - 8,
                                ty: GROUND_Y - 18,
                                color: projColor,
                                kind: cls === 'archer' ? 'arrow' : 'orb',
                                t: 0,
                                duration: 0.20
                            });
                        }
                        if (t >= 0.66 && !impacted) {
                            impacted = true;
                            this._triggerEnemyHit(damage, isCrit, projColor);
                            this._spawnSparks(ENEMY_HOME_X, GROUND_Y - 18, 12, projColor);
                        }
                    }
                },
                onEnd: () => {
                    this.player.x = PLAYER_HOME_X;
                    this.player.y = GROUND_Y;
                }
            });
        },

        /** Bloodline burst (solar/celestial pillar descending on enemy) */
        playBloodline(opts) {
            if (!this.active) return;
            const damage = (opts && opts.damage) || 0;
            const isCrit = !!(opts && opts.isCrit);
            let struck = false;

            this.enqueue({
                type: 'bloodline',
                duration: 0.56,
                update: (t) => {
                    this.player.y = GROUND_Y - Math.sin(Math.min(1, t * 2) * Math.PI) * 18;
                    if (t >= 0.24 && !struck) {
                        struck = true;
                        this.pillars.push({
                            x: ENEMY_HOME_X,
                            color: '#ffd84d',
                            core: '#ffffff',
                            life: 0.34,
                            maxLife: 0.34
                        });
                        this._triggerEnemyHit(damage, isCrit, '#ffd84d');
                        this._spawnSparks(ENEMY_HOME_X, GROUND_Y - 22, 16, '#ffd84d');
                    }
                },
                onEnd: () => {
                    this.player.y = GROUND_Y;
                }
            });
        },

        /** Player shield / defense */
        playDefend(opts) {
            if (!this.active) return;
            const shield = (opts && opts.shield) || 0;
            let popped = false;

            this.enqueue({
                type: 'defend',
                duration: 0.38,
                update: (t) => {
                    this.player.shieldTimer = 0.55;
                    this.player.y = GROUND_Y - Math.sin(t * Math.PI) * 6;
                    if (!popped) {
                        popped = true;
                        this._spawnSparks(PLAYER_HOME_X + 12, GROUND_Y - 16, 8, '#6bd4ff');
                        if (shield > 0) {
                            this._spawnPopup(PLAYER_HOME_X, GROUND_Y - 36, `+${shield}`, '#6bd4ff', false);
                        }
                    }
                },
                onEnd: () => {
                    this.player.y = GROUND_Y;
                }
            });
        },

        /** Potion heal */
        playHeal(opts) {
            if (!this.active) return;
            const hp = (opts && opts.hp) || 0;
            let popped = false;

            this.enqueue({
                type: 'heal',
                duration: 0.36,
                update: (t) => {
                    this.player.y = GROUND_Y - Math.sin(t * Math.PI) * 8;
                    if (!popped) {
                        popped = true;
                        this._spawnSparks(PLAYER_HOME_X, GROUND_Y - 16, 10, '#62f582');
                        if (hp > 0) {
                            this._spawnPopup(PLAYER_HOME_X, GROUND_Y - 36, `+${hp} HP`, '#62f582', false);
                        }
                    }
                },
                onEnd: () => {
                    this.player.y = GROUND_Y;
                }
            });
        },

        /** Luck / Gold popup */
        playBuff(opts) {
            if (!this.active) return;
            const label = (opts && opts.label) || '+1';
            const color = (opts && opts.color) || '#ffd84d';
            let popped = false;

            this.enqueue({
                type: 'buff',
                duration: 0.30,
                update: (t) => {
                    this.player.y = GROUND_Y - Math.sin(t * Math.PI) * 7;
                    if (!popped) {
                        popped = true;
                        this._spawnSparks(PLAYER_HOME_X, GROUND_Y - 18, 7, color);
                        this._spawnPopup(PLAYER_HOME_X, GROUND_Y - 36, label, color, false);
                    }
                },
                onEnd: () => {
                    this.player.y = GROUND_Y;
                }
            });
        },

        /**
         * Enemy leap-attack!
         * If dodged === true: player leaps backward with cyan afterimage trails + DODGE! popup.
         * If dodged === false: player blocks or flashes red & recoils with damage popup.
         */
        playEnemyAttack(opts) {
            if (!this.active) return;
            const dodged = !!(opts && opts.dodged);
            const actual = (opts && opts.actual) || 0;
            const absorbed = (opts && opts.absorbed) || 0;
            const isRage = !!(opts && opts.rage);
            let resolved = false;

            this.enqueue({
                type: 'enemy_attack',
                duration: 0.54,
                update: (t) => {
                    const targetX = PLAYER_HOME_X + 28;
                    if (t < 0.14) {
                        const p = t / 0.14;
                        this.enemy.x = ENEMY_HOME_X + 5 * p;
                        this.enemy.scaleY = 1 - 0.14 * p;
                        if (isRage && p < 0.2) {
                            this._spawnPopup(ENEMY_HOME_X, GROUND_Y - 40, stageText('rage'), '#ff5252', true);
                        }
                    } else if (t < 0.48) {
                        const p = (t - 0.14) / 0.34;
                        this.enemy.x = (ENEMY_HOME_X + 5) + (targetX - (ENEMY_HOME_X + 5)) * p;
                        this.enemy.y = GROUND_Y - Math.sin(p * Math.PI) * 30;
                        this.enemy.scaleY = 1;

                        // If dodging, start player's nimble backflip/back-hop right as enemy closes in!
                        if (dodged && p > 0.45) {
                            const dp = (p - 0.45) / 0.55;
                            this.player.x = PLAYER_HOME_X - Math.sin(dp * Math.PI * 0.5) * 34;
                            this.player.y = GROUND_Y - Math.sin(dp * Math.PI) * 26;
                            if (Math.random() < 0.6) {
                                this.player.afterimages.push({
                                    x: this.player.x,
                                    y: this.player.y,
                                    life: 0.22,
                                    maxLife: 0.22
                                });
                            }
                        }
                    } else {
                        if (!resolved) {
                            resolved = true;
                            if (dodged) {
                                this._spawnPopup(PLAYER_HOME_X - 18, GROUND_Y - 42, stageText('dodge'), '#4cf7ff', true);
                                this._spawnDust(PLAYER_HOME_X - 28, GROUND_Y, 6, '#a5f3fc');
                            } else if (actual <= 0 && absorbed > 0) {
                                this.player.shieldTimer = 0.45;
                                this._spawnSparks(PLAYER_HOME_X + 10, GROUND_Y - 16, 10, '#6bd4ff');
                                this._spawnPopup(PLAYER_HOME_X, GROUND_Y - 38, stageText('block'), '#6bd4ff', true);
                                this._shake(0.14, 2);
                            } else {
                                this.player.flash = 0.24;
                                this.player.flashColor = '#ff3b3b';
                                this.slashes.push({
                                    x: PLAYER_HOME_X + 6,
                                    y: GROUND_Y - 16,
                                    color: '#ff4d4d',
                                    life: 0.20,
                                    maxLife: 0.20,
                                    big: false
                                });
                                this._spawnSparks(PLAYER_HOME_X, GROUND_Y - 16, 10, '#ff5959');
                                const label = actual > 0 ? `-${actual}` : `-${absorbed}`;
                                this._spawnPopup(PLAYER_HOME_X, GROUND_Y - 38, label, '#ff5959', actual >= 30);
                                this._shake(0.20, 4);
                            }
                        }
                        const p = (t - 0.48) / 0.52;
                        const ease = 1 - Math.pow(1 - p, 2);
                        this.enemy.x = targetX + (ENEMY_HOME_X - targetX) * ease;
                        this.enemy.y = GROUND_Y - Math.sin(p * Math.PI) * 16;

                        if (dodged) {
                            // Player hops cleanly back to home spot
                            this.player.x = (PLAYER_HOME_X - 34) + 34 * ease;
                            this.player.y = GROUND_Y - Math.sin(p * Math.PI) * 10;
                        } else if (actual > 0) {
                            // Recoil and recover
                            this.player.x = PLAYER_HOME_X - Math.sin(p * Math.PI) * 10;
                        }
                    }
                },
                onEnd: () => {
                    this.enemy.x = ENEMY_HOME_X;
                    this.enemy.y = GROUND_Y;
                    this.enemy.scaleY = 1;
                    this.player.x = PLAYER_HOME_X;
                    this.player.y = GROUND_Y;
                }
            });
        },

        /** Enemy defeated + player victory hops -> smooth collapse */
        playVictory() {
            if (!this.active) return;
            let burst = false;

            this.enqueue({
                type: 'victory',
                important: true,
                duration: 0.95,
                update: (t) => {
                    if (!burst) {
                        burst = true;
                        this.state.enemyHp = 0;
                        this._spawnSparks(ENEMY_HOME_X, GROUND_Y - 18, 18, '#ffd84d');
                        this._spawnPopup(W / 2, 46, stageText('win'), '#ffe44d', true);
                    }
                    // Enemy dissolves and fades
                    this.enemy.alpha = Math.max(0, 1 - t * 2.1);
                    this.enemy.y = GROUND_Y + t * 10;
                    // Player does two happy victory hops
                    const hops = Math.abs(Math.sin(t * Math.PI * 3));
                    this.player.y = GROUND_Y - hops * 18;
                },
                onEnd: () => {
                    this.player.y = GROUND_Y;
                    this.scheduleHide(300);
                }
            });
        },

        /** Player flees left with dust puffs -> hide */
        playFlee() {
            if (!this.active) return;
            let popped = false;

            this.enqueue({
                type: 'flee',
                important: true,
                duration: 0.45,
                update: (t) => {
                    if (!popped) {
                        popped = true;
                        this._spawnPopup(PLAYER_HOME_X, GROUND_Y - 38, stageText('flee'), '#ffe89e', false);
                        this._spawnDust(PLAYER_HOME_X, GROUND_Y, 8, '#f0d8a8');
                    }
                    this.player.x = PLAYER_HOME_X - t * 110;
                    this.player.y = GROUND_Y - Math.abs(Math.sin(t * Math.PI * 3)) * 10;
                    this.player.alpha = Math.max(0, 1 - t * 1.2);
                },
                onEnd: () => {
                    this.scheduleHide(120);
                }
            });
        },

        /** Player auto-revive with potion */
        playRevive() {
            if (!this.active) return;
            let popped = false;
            this.enqueue({
                type: 'revive',
                important: true,
                duration: 0.50,
                update: (t) => {
                    if (!popped) {
                        popped = true;
                        this.pillars.push({
                            x: PLAYER_HOME_X,
                            color: '#62f582',
                            core: '#ffffff',
                            life: 0.40,
                            maxLife: 0.40
                        });
                        this._spawnPopup(PLAYER_HOME_X, GROUND_Y - 40, stageText('revive'), '#62f582', true);
                    }
                    this.player.y = GROUND_Y - Math.sin(t * Math.PI) * 16;
                },
                onEnd: () => {
                    this.player.y = GROUND_Y;
                }
            });
        },

        /** Player defeated (game over) */
        playDefeat() {
            if (!this.active) return;
            this.enqueue({
                type: 'defeat',
                important: true,
                duration: 0.70,
                update: (t) => {
                    this.player.alpha = Math.max(0.2, 1 - t * 0.9);
                    this.player.y = GROUND_Y + t * 8;
                },
                onEnd: () => {
                    this.scheduleHide(400);
                }
            });
        },

        // ------------------------------------------------------------------
        // Internal VFX Helpers
        // ------------------------------------------------------------------
        _triggerEnemyHit(damage, isCrit, sparkColor) {
            this.enemy.flash = 0.22;
            this.enemy.flashColor = isCrit ? '#ffe44d' : '#ff4757';
            this.enemy.x = ENEMY_HOME_X + (isCrit ? 12 : 7);
            this._spawnSparks(ENEMY_HOME_X, GROUND_Y - 18, isCrit ? 16 : 9, sparkColor);
            if (damage > 0) {
                const txt = isCrit ? `${stageText('crit')} -${damage}` : `-${damage}`;
                this._spawnPopup(ENEMY_HOME_X, GROUND_Y - 40, txt, isCrit ? '#ffe44d' : '#ffffff', isCrit);
            }
            this._shake(isCrit ? 0.24 : 0.13, isCrit ? 5 : 2.5);
        },

        _shake(duration, magnitude) {
            this.shakeTime = Math.max(this.shakeTime, duration);
            this.shakeMag = Math.max(this.shakeMag, magnitude);
        },

        _spawnSparks(x, y, count, color) {
            for (let i = 0; i < count; i++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 28 + Math.random() * 68;
                this.particles.push({
                    x, y,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd - 20,
                    size: Math.random() < 0.45 ? 3 : 2,
                    color,
                    gravity: 160,
                    life: 0.28 + Math.random() * 0.22,
                    maxLife: 0.50
                });
            }
        },

        _spawnDust(x, y, count, color) {
            for (let i = 0; i < count; i++) {
                this.particles.push({
                    x: x + (Math.random() - 0.5) * 16,
                    y: y - 2,
                    vx: (Math.random() - 0.5) * 34,
                    vy: -10 - Math.random() * 24,
                    size: 3,
                    color,
                    gravity: 40,
                    life: 0.30 + Math.random() * 0.15,
                    maxLife: 0.45
                });
            }
        },

        _spawnPopup(x, y, text, color, big) {
            this.popups.push({
                x, y,
                text,
                color,
                big: !!big,
                life: 0.85,
                maxLife: 0.85
            });
        },

        // ------------------------------------------------------------------
        // Main Loop
        // ------------------------------------------------------------------
        _startLoop() {
            if (this.rafId) return;
            this.lastTs = performance.now();
            const tick = (now) => {
                if (!this.active) {
                    this.rafId = null;
                    return;
                }
                const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
                this.lastTs = now;
                this._update(dt);
                this._render();
                this.rafId = requestAnimationFrame(tick);
            };
            this.rafId = requestAnimationFrame(tick);
        },

        _stopLoop() {
            if (this.rafId) {
                cancelAnimationFrame(this.rafId);
                this.rafId = null;
            }
        },

        _update(dt) {
            this.time += dt;

            // Advance active queued action
            if (!this.currentAction && this.queue.length > 0) {
                this.currentAction = this.queue.shift();
                this.currentAction.elapsed = 0;
            }
            if (this.currentAction) {
                this.currentAction.elapsed += dt;
                const t = Math.min(1, this.currentAction.elapsed / this.currentAction.duration);
                if (typeof this.currentAction.update === 'function') {
                    this.currentAction.update(t);
                }
                if (t >= 1) {
                    const done = this.currentAction;
                    this.currentAction = null;
                    if (typeof done.onEnd === 'function') done.onEnd();
                }
            } else {
                // Smoothly settle enemy knockback back to home x
                this.enemy.x += (ENEMY_HOME_X - this.enemy.x) * Math.min(1, dt * 12);
                this.player.x += (PLAYER_HOME_X - this.player.x) * Math.min(1, dt * 12);
            }

            // Decay entity flashes / shield
            if (this.player.flash > 0) this.player.flash = Math.max(0, this.player.flash - dt);
            if (this.enemy.flash > 0) this.enemy.flash = Math.max(0, this.enemy.flash - dt);
            if (this.player.shieldTimer > 0) this.player.shieldTimer = Math.max(0, this.player.shieldTimer - dt);
            if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

            // Afterimages
            for (let i = this.player.afterimages.length - 1; i >= 0; i--) {
                this.player.afterimages[i].life -= dt;
                if (this.player.afterimages[i].life <= 0) this.player.afterimages.splice(i, 1);
            }

            // Projectiles
            for (let i = this.projectiles.length - 1; i >= 0; i--) {
                const pr = this.projectiles[i];
                pr.t += dt / pr.duration;
                if (pr.t >= 1) {
                    this.projectiles.splice(i, 1);
                }
            }

            // Slashes
            for (let i = this.slashes.length - 1; i >= 0; i--) {
                this.slashes[i].life -= dt;
                if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
            }

            // Pillars
            for (let i = this.pillars.length - 1; i >= 0; i--) {
                this.pillars[i].life -= dt;
                if (this.pillars[i].life <= 0) this.pillars.splice(i, 1);
            }

            // Particles
            for (let i = this.particles.length - 1; i >= 0; i--) {
                const pt = this.particles[i];
                pt.x += pt.vx * dt;
                pt.y += pt.vy * dt;
                pt.vy += pt.gravity * dt;
                pt.life -= dt;
                if (pt.life <= 0) this.particles.splice(i, 1);
            }

            // Floating popups
            for (let i = this.popups.length - 1; i >= 0; i--) {
                const po = this.popups[i];
                po.y -= 22 * dt;
                po.life -= dt;
                if (po.life <= 0) this.popups.splice(i, 1);
            }
        },

        // ------------------------------------------------------------------
        // Retro Pixel Rendering
        // ------------------------------------------------------------------
        _render() {
            const ctx = this.ctx;
            if (!ctx) return;
            ctx.save();
            ctx.imageSmoothingEnabled = false;

            // Camera shake
            if (this.shakeTime > 0) {
                const sx = Math.round((Math.random() - 0.5) * 2 * this.shakeMag);
                const sy = Math.round((Math.random() - 0.5) * 2 * this.shakeMag);
                ctx.translate(sx, sy);
            }

            // 1. Background
            if (this.state.inPyramid) {
                this._drawPyramidBg(ctx);
            } else {
                this._drawDesertBg(ctx);
            }

            // 2. Ground shadows (shrink with jump height)
            this._drawShadow(ctx, this.player.x, Math.max(0, GROUND_Y - this.player.y), 14, this.player.alpha);
            const enemyShadowW = this.state.enemyType === 'boss' ? 22 : (this.state.enemyType === 'mini_boss' ? 20 : 15);
            this._drawShadow(ctx, this.enemy.x, Math.max(0, GROUND_Y - this.enemy.y), enemyShadowW, this.enemy.alpha);

            // 3. Light pillars behind entities
            for (const pil of this.pillars) {
                const ratio = pil.life / pil.maxLife;
                const pw = Math.round(24 * ratio) + 6;
                ctx.save();
                ctx.globalAlpha = Math.min(0.85, ratio * 1.1);
                ctx.fillStyle = pil.color;
                ctx.fillRect(Math.round(pil.x - pw / 2), 0, pw, GROUND_Y + 4);
                ctx.fillStyle = pil.core;
                ctx.fillRect(Math.round(pil.x - pw / 4), 0, Math.max(2, Math.round(pw / 2)), GROUND_Y + 4);
                ctx.restore();
            }

            // 4. Player dodge afterimages
            const pSprite = getPlayerSprite(this.state.playerClass);
            for (const ai of this.player.afterimages) {
                ctx.save();
                ctx.globalAlpha = (ai.life / ai.maxLife) * 0.45;
                this._drawSprite(ctx, pSprite, ai.x, ai.y, 2, 1, 1, '#52e3ff');
                ctx.restore();
            }

            // 5. Player sprite (with subtle idle breathing bob when grounded)
            const pIdleBob = (!this.currentAction) ? Math.round(Math.sin(this.time * 4.5) * 1.2) : 0;
            ctx.save();
            ctx.globalAlpha = this.player.alpha;
            this._drawSprite(
                ctx, pSprite,
                this.player.x, this.player.y + pIdleBob,
                2, this.player.scaleX, this.player.scaleY,
                this.player.flash > 0 ? this.player.flashColor : null
            );
            ctx.restore();

            // Active shield barrier shimmer
            if (this.player.shieldTimer > 0 || this.state.playerShield > 0) {
                const pulse = this.player.shieldTimer > 0 ? 0.72 : (0.20 + Math.sin(this.time * 4) * 0.08);
                ctx.save();
                ctx.globalAlpha = pulse;
                ctx.fillStyle = '#6bd4ff';
                const sx = Math.round(this.player.x + 17);
                const sy = Math.round(this.player.y - 30 + pIdleBob);
                ctx.fillRect(sx, sy + 4, 2, 22);
                ctx.fillRect(sx + 2, sy + 2, 2, 26);
                ctx.fillStyle = '#dff7ff';
                ctx.fillRect(sx + 1, sy + 6, 1, 16);
                ctx.restore();
            }

            // 6. Enemy sprite (with idle bob & rage aura)
            const eSprite = getEnemySprite(this.state.enemyType);
            const eScale = this.state.enemyType === 'boss' ? 2.2 : 2;
            const eIdleBob = (!this.currentAction) ? Math.round(Math.sin(this.time * 3.8 + 1.4) * 1.4) : 0;
            if (this.state.enemyRage && this.enemy.alpha > 0.1) {
                ctx.save();
                ctx.globalAlpha = 0.35 + Math.sin(this.time * 12) * 0.15;
                ctx.fillStyle = '#ff4757';
                ctx.fillRect(Math.round(this.enemy.x - 20), Math.round(this.enemy.y - 40), 40, 40);
                ctx.restore();
            }
            ctx.save();
            ctx.globalAlpha = this.enemy.alpha;
            this._drawSprite(
                ctx, eSprite,
                this.enemy.x, this.enemy.y + eIdleBob,
                eScale, this.enemy.scaleX, this.enemy.scaleY,
                this.enemy.flash > 0 ? this.enemy.flashColor : null
            );
            ctx.restore();

            // 7. Projectiles
            for (const pr of this.projectiles) {
                const px = Math.round(pr.x + (pr.tx - pr.x) * pr.t);
                const py = Math.round(pr.y + (pr.ty - pr.y) * pr.t - Math.sin(pr.t * Math.PI) * 10);
                if (pr.kind === 'arrow') {
                    ctx.fillStyle = '#5c3a1e';
                    ctx.fillRect(px - 8, py, 12, 2);
                    ctx.fillStyle = pr.color;
                    ctx.fillRect(px + 2, py - 1, 4, 4);
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(px - 10, py - 1, 3, 4);
                } else {
                    ctx.fillStyle = pr.color;
                    ctx.fillRect(px - 5, py - 5, 10, 10);
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(px - 2, py - 2, 4, 4);
                    // Trail pixels
                    ctx.globalAlpha = 0.55;
                    ctx.fillStyle = pr.color;
                    ctx.fillRect(px - 11, py - 3, 5, 6);
                    ctx.globalAlpha = 1;
                }
            }

            // 8. Pixel Slash Arcs
            for (const sl of this.slashes) {
                const r = sl.life / sl.maxLife;
                ctx.save();
                ctx.globalAlpha = r;
                ctx.fillStyle = sl.color;
                const sz = sl.big ? 1.4 : 1;
                const cx = Math.round(sl.x);
                const cy = Math.round(sl.y);
                for (let k = -4; k <= 4; k++) {
                    const ox = Math.round(k * 3 * sz);
                    const oy = Math.round(k * 3 * sz - (16 - k * k) * 0.45 * sz);
                    ctx.fillRect(cx + ox, cy + oy, Math.round(4 * sz), Math.round(3 * sz));
                }
                ctx.restore();
            }

            // 9. Particles
            for (const pt of this.particles) {
                ctx.save();
                ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
                ctx.fillStyle = pt.color;
                ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
                ctx.restore();
            }

            // 10. Top Mini Retro HUD (HP bars + Enemy Attack Countdown)
            this._drawMiniHud(ctx);

            // 11. Floating Retro Damage / Dodge Popups
            for (const po of this.popups) {
                ctx.save();
                ctx.globalAlpha = Math.min(1, (po.life / po.maxLife) * 1.6);
                ctx.font = po.big ? 'bold 12px monospace' : 'bold 10px monospace';
                ctx.textAlign = 'center';
                ctx.fillStyle = '#1b1108';
                ctx.fillText(po.text, Math.round(po.x) + 1, Math.round(po.y) + 1);
                ctx.fillText(po.text, Math.round(po.x) - 1, Math.round(po.y));
                ctx.fillStyle = po.color;
                ctx.fillText(po.text, Math.round(po.x), Math.round(po.y));
                ctx.restore();
            }

            ctx.restore();
        },

        _drawDesertBg(ctx) {
            // Layered retro sunset sky bands
            ctx.fillStyle = '#3c2c5e';
            ctx.fillRect(0, 0, W, 18);
            ctx.fillStyle = '#75416b';
            ctx.fillRect(0, 18, W, 16);
            ctx.fillStyle = '#c46a4d';
            ctx.fillRect(0, 34, W, 18);
            ctx.fillStyle = '#eba459';
            ctx.fillRect(0, 52, W, 20);
            ctx.fillStyle = '#f5cf7d';
            ctx.fillRect(0, 72, W, 12);

            // Pixel twinkling stars in upper sky
            ctx.fillStyle = '#fff5cc';
            const stars = [[26, 8], [74, 14], [142, 6], [218, 12], [286, 9], [188, 22]];
            for (let i = 0; i < stars.length; i++) {
                if (Math.sin(this.time * 3 + i * 1.7) > -0.3) {
                    ctx.fillRect(stars[i][0], stars[i][1], 2, 2);
                }
            }

            // Glowing Egyptian sun disc
            ctx.fillStyle = '#ffe580';
            ctx.fillRect(150, 34, 20, 20);
            ctx.fillStyle = '#fff7cc';
            ctx.fillRect(154, 38, 12, 12);

            // Distant pixel pyramids (with sunlit & shaded faces)
            this._drawPyramidSilhouette(ctx, 118, 78, 52, '#d49a4c', '#a87032');
            this._drawPyramidSilhouette(ctx, 205, 78, 38, '#c98e44', '#9c662b');
            this._drawPyramidSilhouette(ctx, 48, 78, 26, '#c78c42', '#996329');

            // Sand arena floor
            ctx.fillStyle = '#e0b467';
            ctx.fillRect(0, 78, W, 18);
            ctx.fillStyle = '#c99749';
            ctx.fillRect(0, 96, W, H - 96);

            // Subtle sandstone floor tile accents
            ctx.fillStyle = '#b58038';
            ctx.fillRect(0, 95, W, 2);
            for (let x = 8; x < W; x += 24) {
                ctx.fillRect(x, 100, 12, 2);
                ctx.fillRect(x + 12, 106, 8, 2);
            }
        },

        _drawPyramidBg(ctx) {
            // Deep torchlit tomb chamber
            ctx.fillStyle = '#241a12';
            ctx.fillRect(0, 0, W, 80);

            // Stone masonry courses
            ctx.fillStyle = '#332418';
            for (let y = 14; y < 78; y += 16) {
                ctx.fillRect(0, y, W, 14);
                ctx.fillStyle = '#261b12';
                const off = (y % 32 === 0) ? 0 : 16;
                for (let x = off; x < W; x += 32) {
                    ctx.fillRect(x, y, 2, 14);
                }
                ctx.fillStyle = '#332418';
            }

            // Carved stone pillars
            const pillars = [24, 152, 282];
            for (const px of pillars) {
                ctx.fillStyle = '#4a3522';
                ctx.fillRect(px, 12, 14, 68);
                ctx.fillStyle = '#5e452d';
                ctx.fillRect(px + 2, 12, 4, 68);
                ctx.fillStyle = '#b8860b';
                ctx.fillRect(px - 2, 12, 18, 4);
                ctx.fillRect(px - 2, 74, 18, 4);
            }

            // Flickering wall torches
            const torches = [88, 224];
            const flick = Math.floor(this.time * 10) % 2;
            for (const tx of torches) {
                // Warm glow halo
                ctx.save();
                ctx.globalAlpha = 0.20 + flick * 0.06;
                ctx.fillStyle = '#ff9f43';
                ctx.fillRect(tx - 12, 24, 28, 28);
                ctx.restore();
                // Sconce
                ctx.fillStyle = '#7a5733';
                ctx.fillRect(tx, 40, 4, 10);
                // Flame
                ctx.fillStyle = '#ff6b2b';
                ctx.fillRect(tx - 1, 32 - flick, 6, 8 + flick);
                ctx.fillStyle = '#ffe45e';
                ctx.fillRect(tx, 34, 4, 5);
            }

            // Temple floor
            ctx.fillStyle = '#634930';
            ctx.fillRect(0, 78, W, 18);
            ctx.fillStyle = '#473320';
            ctx.fillRect(0, 96, W, H - 96);
            ctx.fillStyle = '#8c6b43';
            ctx.fillRect(0, 78, W, 2);
            for (let x = 0; x < W; x += 20) {
                ctx.fillRect(x, 96, 10, 2);
            }
        },

        _drawPyramidSilhouette(ctx, cx, baseY, height, lightColor, darkColor) {
            for (let row = 0; row < height; row += 2) {
                const half = Math.round((row / height) * height);
                ctx.fillStyle = lightColor;
                ctx.fillRect(cx - half, baseY - height + row, half, 2);
                ctx.fillStyle = darkColor;
                ctx.fillRect(cx, baseY - height + row, half + 1, 2);
            }
        },

        _drawShadow(ctx, x, jumpHeight, width, alpha) {
            const scale = Math.max(0.45, 1 - jumpHeight / 70);
            const w = Math.round(width * 2 * scale);
            ctx.save();
            ctx.globalAlpha = 0.32 * alpha * scale;
            ctx.fillStyle = '#1f140a';
            ctx.fillRect(Math.round(x - w / 2), GROUND_Y - 1, w, 4);
            ctx.restore();
        },

        _drawSprite(ctx, sprite, cx, bottomY, scale, sx, sy, tintColor) {
            const dw = Math.round(sprite.width * scale * sx);
            const dh = Math.round(sprite.height * scale * sy);
            const dx = Math.round(cx - dw / 2);
            const dy = Math.round(bottomY - dh);

            if (tintColor) {
                // Render tinted silhouette on an offscreen sprite buffer so only opaque pixels flash
                if (!this._tintBuf) {
                    this._tintBuf = document.createElement('canvas');
                    this._tintCtx = this._tintBuf.getContext('2d');
                }
                if (this._tintBuf.width !== sprite.width || this._tintBuf.height !== sprite.height) {
                    this._tintBuf.width = sprite.width;
                    this._tintBuf.height = sprite.height;
                }
                const tctx = this._tintCtx;
                tctx.globalCompositeOperation = 'source-over';
                tctx.globalAlpha = 1;
                tctx.clearRect(0, 0, sprite.width, sprite.height);
                tctx.drawImage(sprite, 0, 0);
                tctx.globalCompositeOperation = 'source-atop';
                tctx.globalAlpha = 0.72;
                tctx.fillStyle = tintColor;
                tctx.fillRect(0, 0, sprite.width, sprite.height);
                tctx.globalCompositeOperation = 'source-over';
                tctx.globalAlpha = 1;

                ctx.drawImage(this._tintBuf, dx, dy, dw, dh);
                return;
            }

            ctx.drawImage(sprite, dx, dy, dw, dh);
        },

        _drawMiniHud(ctx) {
            // Left: Player Mini HP Bar
            const barW = 86;
            const barH = 7;
            const pPct = Math.max(0, Math.min(1, this.state.playerHp / this.state.playerMaxHp));
            const sPct = Math.max(0, Math.min(1, this.state.playerShield / this.state.playerMaxHp));

            ctx.fillStyle = 'rgba(20, 13, 6, 0.72)';
            ctx.fillRect(6, 5, barW + 4, barH + 4);
            ctx.fillStyle = '#3d241c';
            ctx.fillRect(8, 7, barW, barH);
            ctx.fillStyle = pPct > 0.35 ? '#4cd964' : '#ff4757';
            ctx.fillRect(8, 7, Math.round(barW * pPct), barH);
            if (sPct > 0) {
                ctx.fillStyle = '#6bd4ff';
                ctx.fillRect(8, 7, Math.round(barW * sPct), 2);
            }

            // Player Revive Potion Counter Pill (bottom-left of player HP bar)
            {
                const pots = this.state.playerPotions || 0;
                const low = pots <= 1;
                const label = `x${pots}`;
                const pBadgeW = pots >= 100 ? 44 : (pots >= 10 ? 38 : 32);
                const pbx = 6;
                const pby = 18;
                ctx.fillStyle = low
                    ? (Math.sin(this.time * 10) > 0 ? '#c0392b' : '#7f1d1d')
                    : 'rgba(20, 13, 6, 0.76)';
                ctx.fillRect(pbx, pby, pBadgeW, 11);

                // Crisp tiny 5x7 pixel potion flask icon
                const fx = pbx + 4;
                const fy = pby + 2;
                ctx.fillStyle = '#d4a359'; // cork
                ctx.fillRect(fx + 1, fy, 3, 1);
                ctx.fillStyle = '#d9f2ff'; // glass neck
                ctx.fillRect(fx + 1, fy + 1, 3, 1);
                ctx.fillStyle = low ? (pots === 0 ? '#7f8c8d' : '#ff6b6b') : '#4cd964'; // liquid
                ctx.fillRect(fx, fy + 2, 5, 5);
                ctx.fillStyle = '#ffffff'; // glass specular pixel
                ctx.fillRect(fx + 1, fy + 3, 1, 2);

                ctx.fillStyle = low ? '#ffe44d' : '#b7ffca';
                ctx.font = 'bold 8px monospace';
                ctx.textAlign = 'left';
                ctx.fillText(label, pbx + 12, pby + 8);
            }

            // Center VS / Pyramid tag
            ctx.font = 'bold 8px monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = 'rgba(20, 13, 6, 0.65)';
            ctx.fillRect(W / 2 - 14, 4, 28, 12);
            ctx.fillStyle = '#ffd84d';
            ctx.fillText('VS', W / 2, 13);

            // Right: Enemy Mini HP Bar
            const ePct = Math.max(0, Math.min(1, this.state.enemyHp / this.state.enemyMaxHp));
            const ex = W - barW - 10;
            ctx.fillStyle = 'rgba(20, 13, 6, 0.72)';
            ctx.fillRect(ex, 5, barW + 4, barH + 4);
            ctx.fillStyle = '#3d1c1c';
            ctx.fillRect(ex + 2, 7, barW, barH);
            ctx.fillStyle = '#ff5252';
            const ew = Math.round(barW * ePct);
            ctx.fillRect(ex + 2 + (barW - ew), 7, ew, barH);

            // Enemy Attack Countdown Pill (bottom-right of enemy HP bar)
            if (this.state.enemyHp > 0) {
                const urgent = this.state.enemyTurns <= 1;
                const badgeW = 36;
                const bx = W - badgeW - 6;
                const by = 18;
                ctx.fillStyle = urgent
                    ? (Math.sin(this.time * 12) > 0 ? '#c0392b' : '#7f1d1d')
                    : 'rgba(20, 13, 6, 0.72)';
                ctx.fillRect(bx, by, badgeW, 11);
                ctx.fillStyle = urgent ? '#ffe44d' : '#f5d78e';
                ctx.font = 'bold 8px monospace';
                ctx.textAlign = 'center';
                ctx.fillText(`${stageText('atkIn')}${this.state.enemyTurns}`, bx + badgeW / 2, by + 8);
            }
        }
    };

    global.BattleStage = BattleStage;
})(window);
