// ===== BoardMap Module (Phase 5+6: 8x5 Grid Board Exploration) =====
// Tower-of-Destiny-style fogless parchment board:
// - 8 columns x 5 rows = 40 tiles (bottom-left 0 = Start Camp, top-right 39 = Great Pyramid, 38 = Mini-Boss)
// - Unopened tiles stay clean/semi-transparent (no fog or '?' icon)
// - Stepping reveals stone-slab path tile + event icon, hops green highlight frame (300ms), triggers existing events
// - Persisted in localStorage under 'egypt_board_state' (graceful fallback on legacy saves)

(function (global) {
    'use strict';

    const COLS = 8;
    const ROWS = 5;
    const TOTAL = COLS * ROWS; // 40
    const STORAGE_KEY = 'egypt_board_state';

    // Exact Phase 5+6 event weights (sum = 100)
    const DESERT_WEIGHTS = [
        { type: 'enemy',    w: 35 },
        { type: 'chest',    w: 15 },
        { type: 'merchant', w: 10 },
        { type: 'spring',   w: 10 },
        { type: 'trap',     w: 10 },
        { type: 'shrine',   w: 5  },
        { type: 'gold',     w: 10 },
        { type: 'empty',    w: 5  }
    ];

    const DESERT_ICON_MAP = {
        start:     'images/sprites/grid_00.png',
        goal:      'images/sprites/grid_01.png',
        enemy:     'images/sprites/grid_02.png',
        mini_boss: 'images/sprites/grid_02.png',
        chest:     'images/sprites/grid_03.png',
        merchant:  'images/sprites/grid_04.png',
        spring:    'images/sprites/grid_05.png',
        trap:      'images/sprites/grid_06.png',
        shrine:    'images/sprites/grid_07.png',
        gold:      'images/sprites/grid_14.png',
        empty:     null
    };

    // Phase 7: Pyramid Dungeon weights (trap 20%, enemy 40%, chest 20%, other 20%)
    const PYRAMID_WEIGHTS = [
        { type: 'enemy',        w: 40 },
        { type: 'chest',        w: 20 },
        { type: 'trap_spike',   w: 10 },
        { type: 'trap_boulder', w: 10 },
        { type: 'shrine',       w: 8  },
        { type: 'spring',       w: 6  },
        { type: 'gold',         w: 6  }
    ];

    const PYRAMID_ICON_MAP = {
        start:        'images/sprites/dungeon_03.png', // 石門
        goal:         'images/sprites/dungeon_15.png', // 法老王座
        enemy:        'images/sprites/dungeon_07.png', // 雕像守衛
        mini_boss:    'images/sprites/dungeon_07.png', // 雕像守衛
        chest:        'images/sprites/dungeon_06.png', // 寶藏堆
        trap_spike:   'images/sprites/dungeon_04.png', // 陷阱尖刺
        trap_boulder: 'images/sprites/dungeon_05.png', // 滾石
        trap:         'images/sprites/dungeon_04.png',
        shrine:       'images/sprites/dungeon_01.png', // 祭壇
        spring:       'images/sprites/dungeon_02.png', // 火把休整
        gold:         'images/sprites/dungeon_06.png', // 寶藏堆
        empty:        null
    };

    function pickWeightedEvent(table) {
        const total = table.reduce((s, e) => s + e.w, 0);
        let r = Math.random() * total;
        for (let i = 0; i < table.length; i++) {
            r -= table[i].w;
            if (r < 0) return table[i].type;
        }
        return table[0].type;
    }

    function idxToRC(idx) {
        return { r: Math.floor(idx / COLS), c: idx % COLS };
    }

    function rcToIdx(r, c) {
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return -1;
        return r * COLS + c;
    }

    const BoardMap = {
        COLS,
        ROWS,
        TOTAL,
        STORAGE_KEY,
        state: null,
        pyramidState: null,
        _game: null,
        _animTimer: null,
        _moving: false,
        _loadedBgMap: {},

        _ensureMapLoaded(inPyramid) {
            const bgUrl = inPyramid ? 'images/backgrounds/dungeon_map.png' : 'images/backgrounds/grid_map.png';
            const hintEl = document.getElementById('board-loading-hint');
            if (!hintEl) return;

            const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
            hintEl.textContent = lang === 'en' ? 'Loading desert map…'
                : lang === 'fr' ? 'Chargement de la carte…'
                : '地圖載入中…';

            if (this._loadedBgMap[bgUrl]) {
                hintEl.classList.add('is-hidden');
                return;
            }

            hintEl.classList.remove('is-hidden');
            const img = new Image();
            const finish = () => {
                this._loadedBgMap[bgUrl] = true;
                const el = document.getElementById('board-loading-hint');
                if (el) el.classList.add('is-hidden');
            };
            img.onload = finish;
            img.onerror = finish;
            img.src = bgUrl;
            if (img.complete) finish();
        },

        _activeState() {
            if (this._game && this._game.inPyramid) {
                if (!this.pyramidState) this.pyramidState = this.createFreshState(true);
                return this.pyramidState;
            }
            if (!this.state) this.state = this.createFreshState(false);
            return this.state;
        },

        createFreshState(isPyramid = false) {
            const weights = isPyramid ? PYRAMID_WEIGHTS : DESERT_WEIGHTS;
            const cells = [];
            for (let i = 0; i < TOTAL; i++) {
                if (i === 0) {
                    cells.push({ type: 'start', opened: true, resolved: true });
                } else if (i === TOTAL - 2) {
                    // Cell 38 (right before goal): fixed mini-boss
                    cells.push({ type: 'mini_boss', opened: false, resolved: false });
                } else if (i === TOTAL - 1) {
                    // Cell 39 (top-right): fixed Great Pyramid / Pharaoh Throne goal
                    cells.push({ type: 'goal', opened: false, resolved: false });
                } else {
                    cells.push({ type: pickWeightedEvent(weights), opened: false, resolved: false });
                }
            }
            return {
                cols: COLS,
                rows: ROWS,
                currentIndex: 0,
                cells
            };
        },

        enterPyramid(game) {
            if (game) this._game = game;
            this._clearAnimTimer();
            this._moving = false;
            this.pyramidState = this.createFreshState(true);
            this._syncGameSteps();
            this.saveToStorage();
            this.render();
        },

        exitPyramid(game) {
            if (game) this._game = game;
            this._clearAnimTimer();
            this._moving = false;
            this.pyramidState = null;
            this._syncGameSteps();
            this.saveToStorage();
            this.render();
        },

        init(game) {
            this._game = game;
            this.state = this.createFreshState();
            this._syncGameSteps();
            this.render();
        },

        reset(game) {
            if (game) this._game = game;
            this._clearAnimTimer();
            this._moving = false;
            this.state = this.createFreshState();
            this._syncGameSteps();
            this.saveToStorage();
            this.render();
        },

        _clearAnimTimer() {
            if (this._animTimer) {
                clearTimeout(this._animTimer);
                this._animTimer = null;
            }
        },

        getOpenedCount(st) {
            const target = st || this._activeState();
            if (!target || !Array.isArray(target.cells)) return 1;
            let n = 0;
            for (let i = 0; i < target.cells.length; i++) {
                if (target.cells[i] && target.cells[i].opened) n++;
            }
            return n;
        },

        _syncGameSteps() {
            const g = this._game;
            if (!g) return;
            const st = this._activeState();
            const opened = this.getOpenedCount(st);
            if (g.inPyramid) {
                g.pyramidSteps = Math.max(0, opened - 1);
                return;
            }
            // Keep map_steps synced with explored tiles so enemy scaling & unlock bands stay accurate
            g.map_steps = Math.max(0, opened - 1);
            if (st && st.currentIndex === TOTAL - 1) {
                g.map_steps = g.map_goal || TOTAL;
            }
        },

        serialize() {
            if (!this.state) return null;
            const out = {
                cols: COLS,
                rows: ROWS,
                currentIndex: this.state.currentIndex,
                cells: this.state.cells.map(c => ({
                    type: c.type,
                    opened: !!c.opened,
                    resolved: !!c.resolved
                }))
            };
            if (this.pyramidState) {
                out.pyramid = {
                    cols: COLS,
                    rows: ROWS,
                    currentIndex: this.pyramidState.currentIndex,
                    cells: this.pyramidState.cells.map(c => ({
                        type: c.type,
                        opened: !!c.opened,
                        resolved: !!c.resolved
                    }))
                };
            }
            return out;
        },

        validateState(data) {
            if (!data || typeof data !== 'object') return false;
            if (!Array.isArray(data.cells) || data.cells.length !== TOTAL) return false;
            if (typeof data.currentIndex !== 'number' || data.currentIndex < 0 || data.currentIndex >= TOTAL) return false;
            return data.cells.every(c => c && typeof c.type === 'string');
        },

        saveToStorage() {
            try {
                const payload = this.serialize();
                if (payload) {
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
                }
            } catch (e) {
                console.warn('BoardMap save failed:', e);
            }
        },

        loadFromStorage(game) {
            if (game) this._game = game;
            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (this.validateState(parsed)) {
                        this.state = {
                            cols: COLS,
                            rows: ROWS,
                            currentIndex: parsed.currentIndex,
                            cells: parsed.cells.map(c => ({
                                type: c.type,
                                opened: !!c.opened,
                                resolved: !!c.resolved
                            }))
                        };
                        if (parsed.pyramid && this.validateState(parsed.pyramid)) {
                            this.pyramidState = {
                                cols: COLS,
                                rows: ROWS,
                                currentIndex: parsed.pyramid.currentIndex,
                                cells: parsed.pyramid.cells.map(c => ({
                                    type: c.type,
                                    opened: !!c.opened,
                                    resolved: !!c.resolved
                                }))
                            };
                        } else {
                            this.pyramidState = null;
                        }
                        this._syncGameSteps();
                        this.render();
                        return true;
                    }
                }
            } catch (e) {
                console.warn('BoardMap load failed, generating fresh board:', e);
            }
            // Legacy save without egypt_board_state: generate fresh board without error
            this.state = this.createFreshState();
            this._syncGameSteps();
            this.render();
            return false;
        },

        clearStorage() {
            try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
        },

        getNeighborForDirection(direction) {
            const st = this._activeState();
            if (!st) return -1;
            const { r, c } = idxToRC(st.currentIndex);
            if (direction === '左') return rcToIdx(r, c - 1);
            if (direction === '右') return rcToIdx(r, c + 1);
            if (direction === '前') {
                // Forward moves up a row toward top-right goal; on top row (r=4), moves right toward cell 39
                if (r < ROWS - 1) return rcToIdx(r + 1, c);
                if (c < COLS - 1) return rcToIdx(r, c + 1);
                return -1;
            }
            return -1;
        },

        canStepTo(targetIdx) {
            const st = this._activeState();
            if (!st || targetIdx < 0 || targetIdx >= TOTAL) return false;
            const cur = idxToRC(st.currentIndex);
            const tgt = idxToRC(targetIdx);
            const dist = Math.abs(cur.r - tgt.r) + Math.abs(cur.c - tgt.c);
            if (dist !== 1) return false;
            const targetCell = st.cells[targetIdx];
            // Never allow stepping backward into an unopened lower row; opened cells can be revisited freely
            if (tgt.r < cur.r && !targetCell.opened) return false;
            return true;
        },

        moveDirection(game, direction) {
            if (game) this._game = game;
            if (!this.state) this.init(game);
            const targetIdx = this.getNeighborForDirection(direction);
            if (targetIdx < 0 || !this.canStepTo(targetIdx)) {
                const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
                const msg = lang === 'en' ? '🏜️ Edge of the desert map — choose another direction.'
                    : lang === 'fr' ? '🏜️ Bord de la carte — choisissez une autre direction.'
                    : '🏜️ 前方已是沙漠邊界，請選擇其他方向！';
                if (typeof showMessage === 'function') showMessage(msg);
                this.syncMoveButtons();
                return false;
            }
            return this.stepTo(game, targetIdx);
        },

        stepTo(game, targetIdx, opts = {}) {
            if (game) this._game = game;
            const g = this._game;
            const st = this._activeState();
            if (!st || !g) return false;
            if (this._moving && !opts.instant) return false;
            if (g.inBattle || g.inShop || g.inStoryEvent) return false;
            if (!this.canStepTo(targetIdx)) return false;

            const cell = st.cells[targetIdx];
            const wasOpened = !!cell.opened;

            // Update board state immediately
            st.currentIndex = targetIdx;
            cell.opened = true;
            cell.resolved = true;

            // Track player stats & oasis blessing
            if (g.player) {
                g.player.stats = g.player.stats || { defeated: 0, elitesDefeated: 0, bossesDefeated: 0, maxCombo: 0, pyramidsCleared: 0, stepsTaken: 0, totalGoldEarned: 0 };
                g.player.stats.stepsTaken = (g.player.stats.stepsTaken || 0) + 1;
                if (g.player.oasisBlessing && g.player.oasisBlessing > 0) {
                    const healAmt = Math.floor(g.player.max_hp * 0.05);
                    const staAmt = Math.floor(g.player.max_stamina * 0.05);
                    g.player.hp = Math.min(g.player.max_hp, g.player.hp + healAmt);
                    g.player.stamina = Math.min(g.player.max_stamina, g.player.stamina + staAmt);
                    g.player.oasisBlessing--;
                    if (typeof showMessage === 'function') {
                        showMessage(`🌴 綠洲祝福：自動恢復 ${healAmt} HP 和 ${staAmt} 體力（剩餘 ${g.player.oasisBlessing} 次）`);
                    }
                }
            }

            this._syncGameSteps();
            this.saveToStorage();
            this.render();

            if (opts.silent) {
                if (typeof g.updateStatus === 'function') g.updateStatus();
                return true;
            }

            if (wasOpened) {
                const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
                const msg = lang === 'en' ? '🪨 Moved along the lit stone path (already explored).'
                    : lang === 'fr' ? '🪨 Déplacement sur la voie de pierre (déjà exploré).'
                    : '🪨 沿著已探索路徑移動，此格已經探索過了。';
                if (typeof showMessage === 'function') showMessage(msg);
                if (typeof App !== 'undefined' && typeof App.setStoryHeadline === 'function') App.setStoryHeadline(msg);
                if (typeof g.updateStatus === 'function') g.updateStatus();
                return true;
            }

            // Wait 300ms for the green cursor hop animation before triggering the cell's event
            this._moving = true;
            this._clearAnimTimer();
            this._animTimer = setTimeout(() => {
                this._animTimer = null;
                this._moving = false;
                this._triggerCellEvent(g, cell, targetIdx);
                if (typeof g.updateStatus === 'function') g.updateStatus();
                this.render();
            }, 310);

            return true;
        },

        _triggerCellEvent(game, cell, idx) {
            const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
            const L = (m) => m[lang] || m['zh-TW'];
            const type = cell.type;

            // Guaranteed early Bloodline Obelisk awakening on step 5+ (preserving existing system)
            if (type !== 'goal' && type !== 'mini_boss' && game.player && !game.player.bloodline && !game.player._bloodlineObeliskTriggered) {
                const hasWeapon = !!(game.player.equipment && game.player.equipment.weapon);
                if ((hasWeapon && game.map_steps >= 5) || game.map_steps >= 7) {
                    game.player._bloodlineObeliskTriggered = true;
                    if (typeof game.showBloodlineAwakeningModal === 'function') {
                        showMessage(L({
                            'zh-TW': '✨ 沙漠深處升起一座古老方尖碑，神聖血脈符文與你產生共鳴！',
                            'en': '✨ An Ancient Obelisk rises from the dunes—divine bloodline runes resonate!',
                            'fr': '✨ Un obélisque antique surgit des dunes — des runes divines résonnent !'
                        }));
                        game.showBloodlineAwakeningModal({
                            source: 'obelisk',
                            boosted: false,
                            onDone: () => {
                                game.updateStatus();
                                this.render();
                            }
                        });
                        return;
                    }
                }
            }

            if (type === 'goal') {
                if (game.inPyramid) {
                    showMessage(L({
                        'zh-TW': '👑 你步入法老墓室王座前，最終法老甦醒迎戰！',
                        'en': '👑 You stand before the Pharaoh\'s Throne — the Final Pharaoh awakens!',
                        'fr': '👑 Vous entrez dans la chambre du Trône — le Pharaon Ultime s\'éveille !'
                    }));
                } else {
                    showMessage(L({
                        'zh-TW': '👑 你踏入了終點大金字塔，最終法老降臨迎戰！',
                        'en': '👑 You reached the Great Pyramid! The Final Pharaoh awaits!',
                        'fr': '👑 Vous atteignez la Grande Pyramide ! Le Pharaon Ultime vous défie !'
                    }));
                }
                game.battle('boss');
                return;
            }

            if (type === 'mini_boss') {
                showMessage(L({
                    'zh-TW': '⚔️ 金字塔門前的強大守衛現身了——小頭目戰開始！',
                    'en': '⚔️ The guardian before the Great Pyramid blocks your path—Mini-Boss Battle!',
                    'fr': '⚔️ Le gardien devant la Pyramide barre la route — Combat de Mini-Boss !'
                }));
                game.battle('mini_boss');
                return;
            }

            if (type === 'enemy') {
                const p40 = (typeof getEnemyProgress40 === 'function') ? getEnemyProgress40(game) : (game.map_steps || 0);
                const battleType = (p40 >= 11 && Math.random() < 0.30) ? 'elite' : 'monster';
                game.battle(battleType);
                return;
            }

            if (type === 'chest') {
                if (typeof App !== 'undefined' && typeof App.setStoryHeadline === 'function') {
                    App.setStoryHeadline(L({ 'zh-TW': '🎁 發現沙漠寶藏！', 'en': '🎁 Discovered Desert Treasure!', 'fr': '🎁 Trésor du désert découvert !' }));
                }
                if (game.inPyramid && typeof ITEMS !== 'undefined' && typeof cloneItem === 'function') {
                    // Pyramid treasure pile: drop Pyramid-affix gear + gold!
                    const base = ITEMS[Math.floor(Math.random() * ITEMS.length)];
                    const r = Math.random();
                    const rarity = r < 0.12 ? 'legendary' : r < 0.40 ? 'epic' : r < 0.72 ? 'excellent' : 'rare';
                    const gear = cloneItem(base, rarity, true);
                    game.player.inventory.push(gear);
                    const bonusGold = 120 + Math.floor(Math.random() * 140);
                    game.player.gold += bonusGold;
                    const wepHint = gear && gear.slot === 'weapon' ? '（請點擊右側「裝備」開啟背包裝備）' : '（已加入背包）';
                    showMessage(`💰 在金字塔寶藏堆中發現了 ${game.formatItem(gear)} 與 ${bonusGold} 金幣！${wepHint}`);
                } else {
                    game.handleEvent('buried_treasure');
                }
                return;
            }

            if (type === 'merchant') {
                if (typeof App !== 'undefined' && typeof App.setStoryHeadline === 'function') {
                    App.setStoryHeadline(L({ 'zh-TW': '🏪 遇見沙漠商隊驛站', 'en': '🏪 Desert Caravan Trading Post', 'fr': '🏪 Comptoir marchand du désert' }));
                }
                if (Math.random() < 0.35 && typeof game.blackMarket === 'function') {
                    game.blackMarket();
                } else if (typeof game.tradingPost === 'function') {
                    game.tradingPost();
                } else {
                    game.handleEvent('merchant');
                }
                return;
            }

            if (type === 'spring') {
                const hpHeal = Math.max(25, Math.round(game.player.max_hp * 0.40));
                const staHeal = Math.max(15, Math.round(game.player.max_stamina * 0.45));
                game.player.hp = Math.min(game.player.max_hp, game.player.hp + hpHeal);
                game.player.stamina = Math.min(game.player.max_stamina, game.player.stamina + staHeal);
                if (game.player.max_mana > 0) {
                    game.player.mana = Math.min(game.player.max_mana, (game.player.mana || 0) + Math.round(game.player.max_mana * 0.45));
                }
                const springMsg = L({
                    'zh-TW': `💧 發現清涼沙漠泉水！恢復 ${hpHeal} HP 與 ${staHeal} 體力。`,
                    'en': `💧 Found a refreshing desert spring! Restored ${hpHeal} HP and ${staHeal} Stamina.`,
                    'fr': `💧 Source fraîche trouvée ! +${hpHeal} PV et +${staHeal} Endurance.`
                });
                showMessage(springMsg);
                if (typeof App !== 'undefined' && typeof App.setStoryHeadline === 'function') App.setStoryHeadline(springMsg);
                return;
            }

            if (type === 'trap' || type === 'trap_spike' || type === 'trap_boulder') {
                const rawDmg = Math.max(8, Math.round(game.player.max_hp * (type === 'trap_boulder' ? 0.14 : (0.10 + Math.random() * 0.08))));
                const shieldAbsorb = Math.min(game.player.shield || 0, rawDmg);
                game.player.shield = Math.max(0, (game.player.shield || 0) - shieldAbsorb);
                const hpLoss = rawDmg - shieldAbsorb;
                game.player.hp = Math.max(1, game.player.hp - hpLoss);
                const trapLabel = type === 'trap_boulder' ? '滾石機關' : '尖刺陷阱';
                const trapMsg = L({
                    'zh-TW': `⚠️ 觸發${trapLabel}！受到 ${rawDmg} 點傷害${shieldAbsorb > 0 ? `（護盾吸收 ${shieldAbsorb}）` : ''}。`,
                    'en': `⚠️ Triggered a ${type === 'trap_boulder' ? 'rolling boulder' : 'spike'} trap! Took ${rawDmg} damage${shieldAbsorb > 0 ? ` (${shieldAbsorb} blocked)` : ''}.`,
                    'fr': `⚠️ Piège déclenché ! -${rawDmg} dégâts.`
                });
                showMessage(trapMsg);
                if (typeof App !== 'undefined' && typeof App.setStoryHeadline === 'function') App.setStoryHeadline(trapMsg);
                return;
            }

            if (type === 'shrine') {
                if (typeof App !== 'undefined' && typeof App.setStoryHeadline === 'function') {
                    App.setStoryHeadline(L({ 'zh-TW': '✨ 踏入古老神殿遺址', 'en': '✨ Entered an Ancient Shrine', 'fr': '✨ Sanctuaire antique découvert' }));
                }
                // Pick an uncompleted immersive story event if available, otherwise ancient_shrine
                if (typeof AdventureSystem !== 'undefined' && Array.isArray(AdventureSystem.IMMERSIVE_IDS)) {
                    const remaining = AdventureSystem.IMMERSIVE_IDS.filter(id => !AdventureSystem.isCompleted(game, id));
                    if (remaining.length > 0) {
                        const pick = remaining[Math.floor(Math.random() * remaining.length)];
                        game.handleEvent(pick);
                        return;
                    }
                }
                game.handleEvent('ancient_shrine');
                return;
            }

            if (type === 'gold') {
                const base = 55 + Math.floor(Math.random() * 65) + Math.floor((game.map_steps || 0) * 3);
                const finalGold = Math.round(base * (1 + 0.12 * (game.player.luck_gold || 0)));
                game.player.gold += finalGold;
                if (game.player.stats) {
                    game.player.stats.totalGoldEarned = (game.player.stats.totalGoldEarned || 0) + finalGold;
                }
                const goldMsg = L({
                    'zh-TW': `🪙 在沙石間拾獲 ${finalGold} 金幣！`,
                    'en': `🪙 Found ${finalGold} gold coins gleaming in the sand!`,
                    'fr': `🪙 Vous trouvez ${finalGold} pièces d'or dans le sable !`
                });
                showMessage(goldMsg);
                if (typeof App !== 'undefined' && typeof App.setStoryHeadline === 'function') App.setStoryHeadline(goldMsg);
                return;
            }

            // empty
            const emptyMsg = L({
                'zh-TW': '🌬️ 平靜的沙丘微風吹過，這裡沒有發生特別的事。',
                'en': '🌬️ A calm desert breeze blows across the dunes. Nothing happens here.',
                'fr': '🌬️ Une brise calme souffle sur les dunes. Rien à signaler.'
            });
            showMessage(emptyMsg);
            if (typeof App !== 'undefined' && typeof App.setStoryHeadline === 'function') App.setStoryHeadline(emptyMsg);
        },

        syncMoveButtons() {
            const g = this._game;
            const st = this._activeState();
            if (!g || !st) return;
            const locked = !!(g.inBattle || g.inShop || g.inStoryEvent);
            const setBtn = (btn, dir) => {
                if (!btn) return;
                if (locked) {
                    btn.disabled = true;
                    return;
                }
                const target = this.getNeighborForDirection(dir);
                btn.disabled = (target < 0 || !this.canStepTo(target));
            };
            if (typeof DOMRefs !== 'undefined') {
                setBtn(DOMRefs.moveFront, '前');
                setBtn(DOMRefs.moveLeft, '左');
                setBtn(DOMRefs.moveRight, '右');
            }
        },

        render() {
            const gridEl = document.getElementById('board-grid');
            const cursorEl = document.getElementById('board-cursor');
            const wrapEl = document.getElementById('board-map-wrap');
            const st = this._activeState();
            if (!gridEl || !st) return;

            const g = this._game;
            const inPyramid = !!(g && g.inPyramid);
            const iconMap = inPyramid ? PYRAMID_ICON_MAP : DESERT_ICON_MAP;
            if (wrapEl) {
                wrapEl.classList.toggle('is-pyramid-mode', inPyramid);
            }
            this._ensureMapLoaded(inPyramid);

            // Build 40 cells once if not yet created (top row r=4 down to bottom row r=0)
            if (gridEl.children.length !== TOTAL) {
                gridEl.innerHTML = '';
                for (let r = ROWS - 1; r >= 0; r--) {
                    for (let c = 0; c < COLS; c++) {
                        const idx = rcToIdx(r, c);
                        const cellEl = document.createElement('button');
                        cellEl.type = 'button';
                        cellEl.className = 'board-cell';
                        cellEl.dataset.index = String(idx);
                        cellEl.setAttribute('aria-label', `Tile ${idx}`);
                        cellEl.addEventListener('click', () => {
                            if (this._game) {
                                this.stepTo(this._game, idx);
                            }
                        });
                        gridEl.appendChild(cellEl);
                    }
                }
            }

            const cells = st.cells;
            const curIdx = st.currentIndex;

            Array.from(gridEl.children).forEach((el) => {
                const idx = parseInt(el.dataset.index, 10);
                const cell = cells[idx];
                const { r, c } = idxToRC(idx);

                const isOpened = !!cell.opened;
                const isCurrent = (idx === curIdx);
                const isReachable = this.canStepTo(idx);

                el.classList.toggle('is-opened', isOpened);
                el.classList.toggle('is-unopened', !isOpened);
                el.classList.toggle('is-current', isCurrent);
                el.classList.toggle('is-reachable', isReachable);
                el.classList.toggle('is-miniboss', isOpened && cell.type === 'mini_boss');
                el.classList.toggle('is-goal', isOpened && cell.type === 'goal');

                // Path connectivity classes with orthogonal opened neighbors
                const upIdx = rcToIdx(r + 1, c);
                const dnIdx = rcToIdx(r - 1, c);
                const ltIdx = rcToIdx(r, c - 1);
                const rtIdx = rcToIdx(r, c + 1);
                el.classList.toggle('conn-up', isOpened && upIdx >= 0 && cells[upIdx].opened);
                el.classList.toggle('conn-down', isOpened && dnIdx >= 0 && cells[dnIdx].opened);
                el.classList.toggle('conn-left', isOpened && ltIdx >= 0 && cells[ltIdx].opened);
                el.classList.toggle('conn-right', isOpened && rtIdx >= 0 && cells[rtIdx].opened);

                // Unopened cells: NO icon at all (leave empty/semi-transparent showing parchment)
                if (!isOpened) {
                    if (el.innerHTML !== '') {
                        el.innerHTML = '';
                        el.dataset.renderedIcon = '';
                    }
                } else {
                    const iconSrc = iconMap[cell.type] || null;
                    const expectedSrc = (iconSrc || '') + (cell.type === 'mini_boss' ? '|boss' : '');
                    if (el.dataset.renderedIcon !== expectedSrc) {
                        el.dataset.renderedIcon = expectedSrc;
                        if (iconSrc) {
                            const badge = cell.type === 'mini_boss' ? '<span class="board-miniboss-badge">BOSS</span>' : '';
                            el.innerHTML = `<img class="board-cell-icon" src="${iconSrc}" alt="">${badge}`;
                        } else {
                            el.innerHTML = '';
                        }
                    }
                }
            });

            // Position animated green highlight frame (300ms CSS transition)
            if (cursorEl) {
                const { r, c } = idxToRC(curIdx);
                const visualRow = (ROWS - 1) - r; // r=4 is top (0), r=0 is bottom (4)
                cursorEl.style.left = `${(c / COLS) * 100}%`;
                cursorEl.style.top = `${(visualRow / ROWS) * 100}%`;
            }

            // Update thin bottom progress bar (opened/40)
            const opened = this.getOpenedCount(st);
            const pct = Math.max(0, Math.min(100, Math.round((opened / TOTAL) * 100)));
            const fillEl = document.getElementById('board-progress-fill');
            const textEl = document.getElementById('map-steps');
            const diffEl = document.getElementById('map-diff-badge');
            if (fillEl) fillEl.style.width = `${pct}%`;
            if (textEl) textEl.textContent = inPyramid ? `🔺 ${opened}/${TOTAL}` : `${opened}/${TOTAL}`;
            if (diffEl && g) diffEl.textContent = inPyramid ? `🔺 Lv.${g.difficulty}` : `Lv.${g.difficulty}`;

            this.syncMoveButtons();
        },

        /**
         * Debug helper: step silently along a connected path toward the goal for screenshot testing
         */
        debugWalkTo(game, targetSteps, openGoal = false) {
            if (game) this._game = game;
            const inPyr = !!(game && game.inPyramid);
            if (inPyr) {
                this.enterPyramid(game);
            } else {
                this.reset(game);
            }
            const st = this._activeState();
            const route10 = [1, 2, 3, 11, 12, 20, 21, 22, 30, 31];
            const routePreGoal = [1, 2, 3, 11, 12, 13, 21, 22, 23, 31, 30, 29, 37, 38];
            let chosen = targetSteps >= 12 ? routePreGoal.slice() : route10.slice(0, Math.max(1, targetSteps));
            if (openGoal) chosen.push(39);
            for (let i = 0; i < chosen.length; i++) {
                const idx = chosen[i];
                st.currentIndex = idx;
                st.cells[idx].opened = true;
                st.cells[idx].resolved = true;
            }
            this._syncGameSteps();
            this.saveToStorage();
            this.render();
            if (this._game && typeof this._game.updateStatus === 'function') {
                this._game.updateStatus();
            }
        }
    };

    global.BoardMap = BoardMap;
})(window);
