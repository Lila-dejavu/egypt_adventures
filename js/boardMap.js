// ===== BoardMap Module (Metro-Line Route Exploration) =====
// Subway/metro-line route overlaid directly on the full parchment desert/pyramid artwork:
// - No grid cells, no fog-of-war, no tile numbers
// - 41 stations (station 0 start camp -> station 40 Great Pyramid BOSS), percentage-based coordinates
// - Unvisited path: light dashed polyline + hollow small station circles; BOSS station always visible
// - Visited path: bold solid highlighted polyline + filled stations + pulsing green ring + hero icon
// - 前/左/右 determine the step's event (existing event system); route always advances +1 station
// - Persisted in localStorage under 'egypt_board_state' with legacy grid-save conversion

(function (global) {
    'use strict';

    const TOTAL_STEPS = 40;
    const STORAGE_KEY = 'egypt_board_state';
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const SVG_W = 150; // 3:2 viewBox matching .board-map-frame aspect-ratio
    const SVG_H = 100;

    // 41 evenly-spaced stations [xPct, yPct] winding from bottom-left camp (0)
    // cleanly around left oasis, upper dunes, temple, bottom oasis, treasure chest -> top-right Great Pyramid (40)
    const DESERT_ROUTE = [
        [12.0, 84.0], // 0: Start Camp
        [14.2, 78.6], // 1
        [15.8, 72.8], // 2
        [15.4, 66.8], // 3
        [13.6, 61.0], // 4
        [12.2, 55.0], // 5
        [11.8, 49.0], // 6
        [12.2, 43.0], // 7
        [13.0, 37.0], // 8
        [14.4, 31.2], // 9
        [16.8, 25.8], // 10
        [20.6, 21.8], // 11
        [25.2, 20.0], // 12
        [30.0, 19.6], // 13
        [34.8, 20.0], // 14
        [39.2, 21.8], // 15
        [41.6, 26.2], // 16
        [42.2, 32.0], // 17
        [41.8, 38.0], // 18
        [41.0, 44.0], // 19
        [40.6, 50.0], // 20
        [40.6, 56.0], // 21
        [41.4, 62.0], // 22
        [42.8, 67.8], // 23
        [45.6, 73.0], // 24
        [49.8, 76.6], // 25
        [54.6, 78.4], // 26
        [59.6, 78.8], // 27
        [64.6, 78.4], // 28
        [69.4, 76.8], // 29
        [73.8, 73.6], // 30
        [77.2, 68.8], // 31
        [79.4, 63.2], // 32
        [80.4, 57.2], // 33
        [80.2, 51.2], // 34
        [78.8, 45.2], // 35
        [77.0, 39.4], // 36
        [76.2, 33.4], // 37
        [77.4, 27.6], // 38
        [80.2, 23.6], // 39
        [83.6, 21.0]  // 40: Great Pyramid BOSS
    ];

    // 9 stations [xPct, yPct] for Pyramid Dungeon (0..8) from bottom-left stone door to top-right Pharaoh Throne
    const PYRAMID_ROUTE = [
        [13.0, 86.0], // 0: Stone Door
        [24.0, 83.0], // 1
        [36.0, 78.0], // 2
        [45.0, 67.0], // 3
        [46.0, 51.0], // 4
        [54.0, 38.0], // 5
        [67.0, 36.0], // 6
        [78.0, 30.0], // 7
        [84.0, 20.0]  // 8: Pharaoh Throne BOSS
    ];

    function clamp(val, min, max) {
        const n = Number(val);
        if (!Number.isFinite(n)) return min;
        return Math.max(min, Math.min(max, Math.floor(n)));
    }

    function toSvgPoint(coord) {
        return {
            x: Number((coord[0] * (SVG_W / 100)).toFixed(2)),
            y: Number((coord[1] * (SVG_H / 100)).toFixed(2))
        };
    }

    function createSvgEl(tag, attrs) {
        const el = document.createElementNS(SVG_NS, tag);
        if (attrs) {
            Object.keys(attrs).forEach(k => el.setAttribute(k, String(attrs[k])));
        }
        return el;
    }

    function convertLegacyGridToStep(data, maxStep) {
        if (!data || !Array.isArray(data.cells)) return 0;
        let opened = 0;
        for (let i = 0; i < data.cells.length; i++) {
            if (data.cells[i] && data.cells[i].opened) opened++;
        }
        return clamp(opened - 1, 0, maxStep);
    }

    const BoardMap = {
        TOTAL: TOTAL_STEPS,
        DESERT_ROUTE,
        PYRAMID_ROUTE,
        STORAGE_KEY,
        state: null,
        pyramidState: null,
        _game: null,
        _animTimer: null,
        _moving: false,
        _loadedBgMap: {},

        _ensureMapLoaded(inPyramid) {
            const bgUrl = inPyramid ? 'images/backgrounds/pyramid_map.jpg' : 'images/backgrounds/desert_map.jpg';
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

        createFreshState(isPyramid = false) {
            const total = isPyramid
                ? ((this._game && this._game.pyramidMaxSteps) ? clamp(this._game.pyramidMaxSteps, 1, PYRAMID_ROUTE.length - 1) : (PYRAMID_ROUTE.length - 1))
                : TOTAL_STEPS;
            return {
                version: 2,
                step: 0,
                total
            };
        },

        _activeState() {
            if (this._game && this._game.inPyramid) {
                if (!this.pyramidState) this.pyramidState = this.createFreshState(true);
                return this.pyramidState;
            }
            if (!this.state) this.state = this.createFreshState(false);
            return this.state;
        },

        getStep(st) {
            const target = st || this._activeState();
            if (!target) return 0;
            return clamp(target.step, 0, target.total || TOTAL_STEPS);
        },

        setStep(step, isPyramid = false) {
            if (isPyramid) {
                if (!this.pyramidState) this.pyramidState = this.createFreshState(true);
                this.pyramidState.step = clamp(step, 0, this.pyramidState.total);
            } else {
                if (!this.state) this.state = this.createFreshState(false);
                this.state.step = clamp(step, 0, this.state.total);
            }
            this._syncGameSteps();
            this.render();
        },

        enterPyramid(game) {
            if (game) this._game = game;
            this._clearAnimTimer();
            this._moving = false;
            this.pyramidState = this.createFreshState(true);
            this._syncGameSteps();
            this.render();
        },

        exitPyramid(game) {
            if (game) this._game = game;
            this._clearAnimTimer();
            this._moving = false;
            this.pyramidState = null;
            this._syncGameSteps();
            this.render();
        },

        init(game) {
            this._game = game;
            this.state = this.createFreshState(false);
            this._syncGameSteps();
            this.render();
        },

        reset(game) {
            if (game) this._game = game;
            this._clearAnimTimer();
            this._moving = false;
            this.state = this.createFreshState(false);
            this._syncGameSteps();
            this.render();
        },

        /**
         * Restore exact saved station(s) from PersistenceMixin.loadGame()
         */
        restoreFromSave(game, desertStep, pyramidStep = 0) {
            if (game) this._game = game;
            const g = this._game;
            this._clearAnimTimer();
            this._moving = false;

            this.state = {
                version: 2,
                step: clamp(desertStep, 0, TOTAL_STEPS),
                total: TOTAL_STEPS
            };

            if (g && g.inPyramid) {
                const pyrMax = g.pyramidMaxSteps ? clamp(g.pyramidMaxSteps, 1, PYRAMID_ROUTE.length - 1) : (PYRAMID_ROUTE.length - 1);
                this.pyramidState = {
                    version: 2,
                    step: clamp(pyramidStep, 0, pyrMax),
                    total: pyrMax
                };
            } else {
                this.pyramidState = null;
            }

            this._syncGameSteps();
            this.render();
        },

        _clearAnimTimer() {
            if (this._animTimer) {
                clearTimeout(this._animTimer);
                this._animTimer = null;
            }
        },

        _syncGameSteps() {
            const g = this._game;
            if (!g) return;
            if (g.inPyramid) {
                const pst = this.pyramidState || this.createFreshState(true);
                g.pyramidSteps = clamp(pst.step, 0, pst.total);
                return;
            }
            const st = this.state || this.createFreshState(false);
            g.map_steps = clamp(st.step, 0, st.total);
            g.map_goal = st.total;
        },

        serialize() {
            const st = this.state || this.createFreshState(false);
            const out = {
                version: 2,
                step: clamp(st.step, 0, st.total),
                total: st.total
            };
            if (this.pyramidState) {
                out.pyramid = {
                    step: clamp(this.pyramidState.step, 0, this.pyramidState.total),
                    total: this.pyramidState.total
                };
            }
            return out;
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
            const g = this._game;
            const pyrMax = (g && g.pyramidMaxSteps) ? clamp(g.pyramidMaxSteps, 1, PYRAMID_ROUTE.length - 1) : (PYRAMID_ROUTE.length - 1);

            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && typeof parsed === 'object') {
                        // Format v2: metro route step
                        if (typeof parsed.step === 'number') {
                            this.state = {
                                version: 2,
                                step: clamp(parsed.step, 0, TOTAL_STEPS),
                                total: TOTAL_STEPS
                            };
                            if (parsed.pyramid && typeof parsed.pyramid.step === 'number') {
                                this.pyramidState = {
                                    version: 2,
                                    step: clamp(parsed.pyramid.step, 0, pyrMax),
                                    total: pyrMax
                                };
                            } else {
                                this.pyramidState = null;
                            }
                            this._syncGameSteps();
                            this.render();
                            return true;
                        }
                        // Legacy grid save conversion: step = openedCount - 1 (clamped 0..40)
                        if (Array.isArray(parsed.cells)) {
                            const convertedStep = convertLegacyGridToStep(parsed, TOTAL_STEPS);
                            this.state = {
                                version: 2,
                                step: convertedStep,
                                total: TOTAL_STEPS
                            };
                            if (parsed.pyramid && Array.isArray(parsed.pyramid.cells)) {
                                this.pyramidState = {
                                    version: 2,
                                    step: convertLegacyGridToStep(parsed.pyramid, pyrMax),
                                    total: pyrMax
                                };
                            } else {
                                this.pyramidState = null;
                            }
                            this._syncGameSteps();
                            this.saveToStorage();
                            this.render();
                            return true;
                        }
                    }
                }
            } catch (e) {
                console.warn('BoardMap load failed, falling back to saved map_steps:', e);
            }

            // Legacy save without egypt_board_state: restore from game.map_steps (default 0)
            const fallbackStep = g ? clamp(g.map_steps, 0, TOTAL_STEPS) : 0;
            this.state = {
                version: 2,
                step: fallbackStep,
                total: TOTAL_STEPS
            };
            if (g && g.inPyramid) {
                this.pyramidState = {
                    version: 2,
                    step: clamp(g.pyramidSteps, 0, pyrMax),
                    total: pyrMax
                };
            } else {
                this.pyramidState = null;
            }
            this._syncGameSteps();
            this.render();
            return false;
        },

        clearStorage() {
            try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
        },

        /**
         * Move 1 station forward along the metro route; direction ('前'|'左'|'右') selects the event.
         */
        moveDirection(game, direction) {
            if (game) this._game = game;
            const g = this._game;
            if (!g) return false;
            if (!this.state) this.init(g);
            if (this._moving) return false;
            if (g.inBattle || g.inShop || g.inStoryEvent) return false;

            const st = this._activeState();

            // If already standing at final station, trigger final encounter directly
            if (st.step >= st.total) {
                this._triggerFinalEncounter(g);
                return true;
            }

            // Prepare 3-direction events using existing NavigationMixin logic if not yet prepared
            if (!g.currentDirections && typeof g.prepareDirectionEvents === 'function') {
                g.prepareDirectionEvents();
            }
            const eventPath = (g.currentDirections && g.currentDirections[direction])
                ? g.currentDirections[direction]
                : (typeof g.generateBranchPath === 'function' ? g.generateBranchPath(new Set()) : { main: 'empty', branches: [] });
            g.currentDirections = null;

            // Advance 1 station along the route
            st.step = clamp(st.step + 1, 0, st.total);

            if (g.player) {
                g.player.stats = g.player.stats || { defeated: 0, elitesDefeated: 0, bossesDefeated: 0, maxCombo: 0, pyramidsCleared: 0, stepsTaken: 0, totalGoldEarned: 0 };
                g.player.stats.stepsTaken = (g.player.stats.stepsTaken || 0) + 1;
            }

            this._syncGameSteps();
            this.render();

            const reachedGoal = (st.step >= st.total);

            // Brief glide animation before resolving the step's event
            this._moving = true;
            this.syncMoveButtons();
            this._clearAnimTimer();
            this._animTimer = setTimeout(() => {
                this._animTimer = null;
                this._moving = false;

                if (reachedGoal) {
                    this._triggerFinalEncounter(g);
                } else {
                    this._resolveStepEvent(g, eventPath);
                }

                if (typeof g.updateStatus === 'function') g.updateStatus();
                this.render();
            }, 260);

            return true;
        },

        _triggerFinalEncounter(game) {
            const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
            const L = (m) => m[lang] || m['zh-TW'];

            if (game.inPyramid) {
                const msg = L({
                    'zh-TW': '👑 你步入法老墓室王座前，最終法老甦醒迎戰！',
                    'en': '👑 You stand before the Pharaoh\'s Throne — the Final Pharaoh awakens!',
                    'fr': '👑 Vous entrez dans la chambre du Trône — le Pharaon Ultime s\'éveille !'
                });
                if (typeof showMessage === 'function') showMessage(msg);
                if (typeof App !== 'undefined' && typeof App.setStoryHeadline === 'function') App.setStoryHeadline(msg);
            } else {
                const msg = L({
                    'zh-TW': '👑 你踏上了終點站大金字塔，最終法老降臨迎戰！',
                    'en': '👑 You reached the Great Pyramid! The Final Pharaoh awaits!',
                    'fr': '👑 Vous atteignez la Grande Pyramide ! Le Pharaon Ultime vous défie !'
                });
                if (typeof showMessage === 'function') showMessage(msg);
                if (typeof App !== 'undefined' && typeof App.setStoryHeadline === 'function') App.setStoryHeadline(msg);
            }
            game.battle('boss');
        },

        _resolveStepEvent(game, eventPath) {
            const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
            const L = (m) => m[lang] || m['zh-TW'];

            // Check cross-step adventure follow-up first
            const triggeredFollowup = (typeof AdventureSystem !== 'undefined' && typeof AdventureSystem.checkPendingFollowup === 'function')
                ? AdventureSystem.checkPendingFollowup(game)
                : false;
            if (triggeredFollowup) return;

            // Guaranteed early Bloodline Awakening Obelisk (step 5+ with weapon, or step 7)
            if (!game.inPyramid && game.player && !game.player.bloodline && !game.player._bloodlineObeliskTriggered) {
                const hasWeapon = !!(game.player.equipment && game.player.equipment.weapon);
                if ((hasWeapon && game.map_steps >= 5) || game.map_steps >= 7) {
                    game.player._bloodlineObeliskTriggered = true;
                    if (typeof game.showBloodlineAwakeningModal === 'function') {
                        const msg = L({
                            'zh-TW': '✨ 沙漠深處升起一座古老方尖碑，神聖血脈符文與你產生共鳴！',
                            'en': '✨ An Ancient Obelisk rises from the dunes—divine bloodline runes resonate!',
                            'fr': '✨ Un obélisque antique surgit des dunes — des runes divines résonnent !'
                        });
                        if (typeof showMessage === 'function') showMessage(msg);
                        if (typeof App !== 'undefined' && typeof App.setStoryHeadline === 'function') App.setStoryHeadline(msg);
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

            // Run the chosen direction's main event + any branch events via existing NavigationMixin
            if (eventPath && eventPath.main && typeof game.handleEvent === 'function') {
                game.handleEvent(eventPath.main);
            }
            if (eventPath && Array.isArray(eventPath.branches) && eventPath.branches.length > 0 && typeof game.handleBranchEvents === 'function') {
                if (game.inBattle) {
                    game._pendingBattleBranches = eventPath.branches.slice();
                } else if (game.inStoryEvent) {
                    // Story modal is open: defer branches until it finishes instead of dropping them
                    game._pendingStoryBranches = eventPath.branches.slice();
                } else {
                    game.handleBranchEvents(eventPath.branches);
                }
            }
        },

        syncMoveButtons() {
            const g = this._game;
            const st = this._activeState();
            if (!g || !st) return;
            const locked = !!(this._moving || g.inBattle || g.inShop || g.inStoryEvent);
            if (typeof DOMRefs !== 'undefined') {
                if (DOMRefs.moveFront) DOMRefs.moveFront.disabled = locked;
                if (DOMRefs.moveLeft) DOMRefs.moveLeft.disabled = locked;
                if (DOMRefs.moveRight) DOMRefs.moveRight.disabled = locked;
            }
        },

        getProgress() {
            const g = this._game;
            const inPyramid = !!(g && g.inPyramid);
            const st = this._activeState();
            const defaultTotal = inPyramid ? (PYRAMID_ROUTE.length - 1) : TOTAL_STEPS;
            const total = (st && st.total > 0) ? st.total : defaultTotal;
            const cur = st ? clamp(st.step, 0, total) : 0;
            const pct = total > 0 ? Math.max(0, Math.min(100, Math.round((cur / total) * 100))) : 0;
            return { cur, total, pct, inPyramid };
        },

        updateProgressUI() {
            const { cur, total, pct, inPyramid } = this.getProgress();
            const g = this._game;
            const fillEl = document.getElementById('board-progress-fill');
            const textEl = document.getElementById('map-steps');
            const diffEl = document.getElementById('map-diff-badge');
            if (fillEl) fillEl.style.width = `${pct}%`;
            if (textEl) textEl.textContent = inPyramid ? `🔺 ${cur}/${total}` : `${cur}/${total}`;
            const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
            const mapLvPrefix = lang === 'en' ? 'Map Lv.' : (lang === 'fr' ? 'Carte Nv.' : '地圖 Lv.');
            if (diffEl && g) diffEl.textContent = inPyramid ? `🔺 ${mapLvPrefix}${g.difficulty}` : `${mapLvPrefix}${g.difficulty}`;
        },

        render() {
            const svgEl = document.getElementById('route-svg');
            const cursorEl = document.getElementById('board-cursor');
            const wrapEl = document.getElementById('board-map-wrap');
            const st = this._activeState();
            if (!svgEl || !st) return;

            const g = this._game;
            const inPyramid = !!(g && g.inPyramid);
            if (wrapEl) {
                wrapEl.classList.toggle('is-pyramid-mode', inPyramid);
            }
            this._ensureMapLoaded(inPyramid);

            const route = inPyramid ? PYRAMID_ROUTE : DESERT_ROUTE;
            const lastIdx = route.length - 1;
            const total = st.total || lastIdx;
            const curStep = clamp(st.step, 0, total);
            const curIdx = total > 0 ? clamp(Math.round((curStep / total) * lastIdx), 0, lastIdx) : 0;

            const svgPts = route.map(toSvgPoint);
            const allPointsStr = svgPts.map(p => `${p.x},${p.y}`).join(' ');
            const visitedPointsStr = curIdx > 0
                ? svgPts.slice(0, curIdx + 1).map(p => `${p.x},${p.y}`).join(' ')
                : '';

            // Rebuild clean SVG route layers
            svgEl.innerHTML = '';

            // 1. Full unvisited dashed route line (always visible so player sees where the line leads)
            svgEl.appendChild(createSvgEl('polyline', {
                class: 'route-line-unvisited-bg',
                points: allPointsStr
            }));
            svgEl.appendChild(createSvgEl('polyline', {
                class: 'route-line-unvisited',
                points: allPointsStr
            }));

            // 2. Visited solid highlighted route line (stations 0..curIdx)
            if (visitedPointsStr) {
                svgEl.appendChild(createSvgEl('polyline', {
                    class: 'route-line-visited-casing',
                    points: visitedPointsStr
                }));
                svgEl.appendChild(createSvgEl('polyline', {
                    class: 'route-line-visited',
                    points: visitedPointsStr
                }));
            }

            // 3. Station circles (0..lastIdx - 1)
            for (let i = 0; i < lastIdx; i++) {
                const p = svgPts[i];
                const isVisited = i <= curIdx;
                const cls = 'route-station'
                    + (isVisited ? ' is-visited' : ' is-unvisited')
                    + (i === 0 ? ' is-start' : '')
                    + (i === curIdx ? ' is-current' : '');
                svgEl.appendChild(createSvgEl('circle', {
                    class: cls,
                    cx: p.x,
                    cy: p.y,
                    r: i === 0 ? 1.9 : (isVisited ? 1.55 : 1.25)
                }));
            }

            // 4. Final BOSS station (always visible from step 0 as big red dot + "BOSS" label)
            const bossPt = svgPts[lastIdx];
            svgEl.appendChild(createSvgEl('circle', {
                class: 'route-station-boss-halo',
                cx: bossPt.x,
                cy: bossPt.y,
                r: 4.5
            }));
            svgEl.appendChild(createSvgEl('circle', {
                class: 'route-station-boss',
                cx: bossPt.x,
                cy: bossPt.y,
                r: 3.1
            }));

            const bossBadgeGroup = createSvgEl('g', { class: 'route-boss-badge' });
            const badgeW = 16.5;
            const badgeH = 6.2;
            const badgeX = bossPt.x - badgeW / 2;
            const badgeY = bossPt.y + 4.4;
            bossBadgeGroup.appendChild(createSvgEl('rect', {
                class: 'route-boss-badge-bg',
                x: badgeX,
                y: badgeY,
                width: badgeW,
                height: badgeH,
                rx: 1.6,
                ry: 1.6
            }));
            const bossText = createSvgEl('text', {
                class: 'route-boss-badge-text',
                x: bossPt.x,
                y: badgeY + 4.5,
                'text-anchor': 'middle'
            });
            bossText.textContent = 'BOSS';
            bossBadgeGroup.appendChild(bossText);
            svgEl.appendChild(bossBadgeGroup);

            // 5. Pulsing green outer ring at current station
            const curPt = svgPts[curIdx];
            svgEl.appendChild(createSvgEl('circle', {
                class: 'route-current-pulse',
                cx: curPt.x,
                cy: curPt.y,
                r: 3.6
            }));
            svgEl.appendChild(createSvgEl('circle', {
                class: 'route-current-ring',
                cx: curPt.x,
                cy: curPt.y,
                r: 2.8
            }));

            // 6. Position hero mini-icon at current station (percentage coordinates)
            if (cursorEl) {
                const curCoord = route[curIdx];
                cursorEl.style.left = `${curCoord[0]}%`;
                cursorEl.style.top = `${curCoord[1]}%`;
            }

            // 7. Update progress bar & text from single source of truth
            this.updateProgressUI();

            this.syncMoveButtons();
        },

        /**
         * Debug helper: jump directly to a target step for testing/screenshots
         */
        debugWalkTo(game, targetSteps, openGoal = false) {
            if (game) this._game = game;
            const g = this._game;
            const inPyr = !!(g && g.inPyramid);
            if (inPyr) {
                if (!this.pyramidState) this.pyramidState = this.createFreshState(true);
            } else {
                if (!this.state) this.state = this.createFreshState(false);
            }
            const st = this._activeState();
            st.step = openGoal ? st.total : clamp(targetSteps, 0, st.total);
            this._syncGameSteps();
            this.render();
            if (g && typeof g.updateStatus === 'function') {
                g.updateStatus();
            }
        }
    };

    global.BoardMap = BoardMap;
})(window);
