// ===== 主程式 (UI 初始化與遊戲邏輯) =====
// 依賴: js/core/App.js, js/core/GameState.js, js/data.js, js/music.js, js/enemyNames.js, i18n.js

document.addEventListener('DOMContentLoaded', async function() {
	// Wait for i18n JSON files to load (if initI18n is available)
	if (typeof initI18n === 'function') {
		try { await initI18n(); } catch (e) { console.warn('initI18n failed', e); }
	}
	// Initialize App singleton
	App.init();

	const output = DOMRefs.output;
	const input = DOMRefs.input;
	const button = DOMRefs.submitBtn;
	const spinBtn = DOMRefs.spinBtn;
	const stopBtn = DOMRefs.stopBtn;

	// Legacy compatibility - expose version globally
	window.APP_VERSION = App.version;
	
	// 初始化音樂系統
	MusicSystem.init();
	
	// 調試信息：顯示螢幕尺寸和符號設定
	console.log('=== 螢幕尺寸診斷 ===');
	console.log(`視口寬度: ${window.innerWidth}px`);
	console.log(`視口高度: ${window.innerHeight}px`);
	console.log(`設備像素比: ${window.devicePixelRatio}`);
	console.log(`符號高度: ${Utils.getSymbolHeight()}px`);
	console.log(`高亮框位置: ${Utils.getHighlightTop()}px`);
	console.log(`UserAgent: ${navigator.userAgent}`);

	// 初始化語言選擇器
	const languageSelect = document.getElementById('language-select');
	if (languageSelect) {
		languageSelect.value = currentLanguage;
		languageSelect.addEventListener('change', function() {
			changeLanguage(this.value);
			if (window.game) {
				// Re-translate active enemy name if we have structured nameParts
				if (game.inBattle && game.enemy && game.enemy.nameParts && typeof formatEnemyName === 'function') {
					game.enemy.name = formatEnemyName(game.enemy.nameParts, currentLanguage);
					if (game.inPyramid) {
						game.enemy.name += ` ${t('pyramidEnemyTag', { diff: game.difficulty })}`;
					}
				}
				// Update player and enemy status display without mutating game state.
				// Log messages + banner are re-translated by updateUILanguage();
				// never clear the log on a language switch.
				game.updateStatus();
				if (typeof game.renderDirectionHints === 'function') game.renderDirectionHints();
				if (typeof game.refreshFleeBtn === 'function') game.refreshFleeBtn();
				if (typeof updateSpeedBtn === 'function') updateSpeedBtn();
				if (typeof Batch3 !== 'undefined' && Batch3.updateObjective) Batch3.updateObjective(game);
			}
		});
	}
	
	// 初始化UI語言
	updateUILanguage();

	// 初始不允許旋轉，直到玩家選擇移動方向（自動旋轉同理，避免開局可按、戰後變灰的不一致）
	if (spinBtn) spinBtn.disabled = true;
	if (DOMRefs.autoSpinBtn) DOMRefs.autoSpinBtn.disabled = true;
	if (DOMRefs.fleeBtn) DOMRefs.fleeBtn.disabled = true;
	const reels = DOMRefs.reels;

	// Early slot machine module initialization (before populateReels)
	// Game will be passed later after it's created
	if (typeof initSlotMachine === 'function') {
		initSlotMachine(reels, spinBtn, stopBtn, null);
	}

	// EVENTS, EVENT_WEIGHTS, ENEMY_IMAGE_MAP, chooseEvent 已移至 js/data.js

	// Local alias for App.showMessage
	const showMessage = App.showMessage.bind(App);
	// Global access via App singleton
	window.showMessage = showMessage;

	// SYMBOLS, SYMBOL_WEIGHTS, pickWeightedSymbol, getSymbolHeight, getHighlightTop 已移至 js/data.js
	// ITEMS in js/data.js; equipment authority in js/equipmentSystem.js
	// genEnemyName 已移至 js/enemyNames.js

	// populateReels moved to js/slotMachine.js - module initialized above
	if (typeof populateReels === 'function' && reels) populateReels();

	// 簡單遊戲狀態（玩家與敵人）
	class Game {
		constructor() {
			// Use GameState factories for consistent initialization
			this.player = GameState.createPlayerState();
			this.enemy = GameState.createEnemyState();
			Object.assign(this, GameState.createGameFlags());
			Object.assign(this, GameState.createMapState());
			Object.assign(this, GameState.createComboState());
			
			// 根據周目數調整初始難度和地圖目標
			const playthroughs = parseInt(localStorage.getItem('egypt_playthroughs') || '0', 10);
			if (playthroughs > 0) {
				// 每個周目增加初始難度
				// 第1周目: 難度 1.5
				// 第2周目: 難度 2.0
				// 第3周目: 難度 2.5
				// 第4周目+: 難度 3.0 + (周目-3)*0.3
				if (playthroughs <= 3) {
					this.difficulty = 1 + (playthroughs * 0.5);
				} else {
					this.difficulty = 3 + ((playthroughs - 3) * 0.3);
				}
				
				// 每個周目增加初始地圖目標
				// 基礎步數由 Config 控制；每個周目仍額外增加步數
				this.map_goal = Config.MAP.DEFAULT_GOAL + (playthroughs * 5);
				
				console.log(`周目 ${playthroughs + 1} 開始 - 初始難度: ${this.difficulty.toFixed(1)}, 地圖目標: ${this.map_goal}`);
			}
		}

		// All methods are provided by mixins:
		// - EquipmentMixin: equipItem, unequipItem, formatItem, getActiveSetBonus, getSetBonusValue
		// - UIMixin: updateStatus, showEquipmentPanel, showChoicePanel, showPyramidChoice
		// - BattleMixin: battle, attemptFlee, enemyAutoAttack, applySlotResults
		// - ShopsMixin: blackMarket, tradingPost
		// - NavigationMixin: generateDirectionHints, generateBranchPath, chooseBranchType, moveStep, handleBranchEvents, choosePyramidEvent, nextMap, handleEvent
		// - XPMixin: xpForNext, addXP
		// - PersistenceMixin: saveGame, loadGame
		// - DungeonMixin: enterPyramid, exitPyramid
		// See: js/equipment.js, js/ui.js, js/battle.js, js/shops.js, js/mixins/*.js
	}


	// Required mixins for game functionality
	const REQUIRED_MIXINS = {
		EquipmentMixin: typeof EquipmentMixin !== 'undefined' ? EquipmentMixin : null,
		UIMixin: typeof UIMixin !== 'undefined' ? UIMixin : null,
		BattleMixin: typeof BattleMixin !== 'undefined' ? BattleMixin : null,
		ShopsMixin: typeof ShopsMixin !== 'undefined' ? ShopsMixin : null,
		PersistenceMixin: typeof PersistenceMixin !== 'undefined' ? PersistenceMixin : null,
		DungeonMixin: typeof DungeonMixin !== 'undefined' ? DungeonMixin : null,
		NavigationMixin: typeof NavigationMixin !== 'undefined' ? NavigationMixin : null,
		XPMixin: typeof XPMixin !== 'undefined' ? XPMixin : null,
		BloodlineMixin: typeof BloodlineMixin !== 'undefined' ? BloodlineMixin : null,
		NewGamePlusMixin: typeof NewGamePlusMixin !== 'undefined' ? NewGamePlusMixin : null
	};

	// Validate all required mixins loaded
	const missingMixins = Object.entries(REQUIRED_MIXINS)
		.filter(([name, mixin]) => !mixin)
		.map(([name]) => name);

	if (missingMixins.length > 0) {
		const errorMsg = `Game initialization failed: Missing mixins: ${missingMixins.join(', ')}`;
		console.error(errorMsg);
		showMessage(`❌ ${errorMsg}`);
		return; // Prevent game from starting with missing functionality
	}

	// Apply mixins to Game prototype
	Object.values(REQUIRED_MIXINS).forEach(mixin => {
		Object.assign(Game.prototype, mixin);
	});

	const game = new Game();
	App.game = game;
	// Global reference for event handlers that use window.game
	window.game = game;

	// Update slot machine module with game reference
	if (typeof initSlotMachine === 'function') {
		initSlotMachine(reels, spinBtn, stopBtn, game);
	}

	// Apply carryover equipment from previous playthrough (if any)
	if (typeof game.applyCarryoverEquipment === 'function') {
		game.applyCarryoverEquipment();
	}

	if (typeof BoardMap !== 'undefined') {
		BoardMap.init(game);
	}
	game.updateStatus();
	// Batch 2: direction category hints + battle speed + flee rate labels
	if (typeof game.generateDirectionHints === 'function') game.generateDirectionHints();
	if (typeof updateSpeedBtn === 'function') updateSpeedBtn();
	if (typeof game.refreshFleeBtn === 'function') game.refreshFleeBtn();
	// Batch 3: codex/achievements, objective tracker, save export/import
	if (typeof Batch3 !== 'undefined' && Batch3.init) Batch3.init(game);

	// Initialize debug system
	if (typeof DebugSystem !== 'undefined') {
		DebugSystem.init(game);
	}

	// Adventure Run Summary Card button
	const summaryBtn = document.getElementById('stats-summary-btn');
	if (summaryBtn) {
		summaryBtn.addEventListener('click', () => {
			if (typeof game.showRunSummary === 'function') game.showRunSummary('live');
		});
	}

	// Easter egg: tap version badge 5 times to toggle hidden command/debug input bar
	const verEl = document.getElementById('version-display');
	if (verEl) {
		let verTaps = 0;
		let verTapTimer = null;
		// Batch 1: version badge must not look clickable (single click does
		// nothing; the 5-tap debug toggle stays as a hidden easter egg).
		verEl.style.cursor = 'default';
		verEl.addEventListener('click', () => {
			verTaps++;
			clearTimeout(verTapTimer);
			verTapTimer = setTimeout(() => { verTaps = 0; }, 1600);
			if (verTaps >= 5) {
				verTaps = 0;
				const cmdBar = document.getElementById('command-bar');
				if (cmdBar) {
					const nowHidden = cmdBar.classList.toggle('is-hidden-cmd');
					showMessage(nowHidden ? '🛠️ 已收起底部指令列' : '🛠️ 已開啟底部除錯指令列');
				}
			}
		});
	}

	// Weapon-driven build system: no blocking class-selection popup at startup.
	// Combat style & pixel appearance automatically adapt to equipped weapon + bloodline.

	// 如果音樂已啟用，嘗試播放（可能需要用戶互動）
	if (MusicSystem.isEnabled) {
		// 延遲播放以確保頁面完全載入
		setTimeout(() => {
			MusicSystem.play();
		}, 500);
	}

	// Slot machine functions are provided by js/slotMachine.js module
	// (startSpin, stopSequentially, stopAutoSpinLoop, startAutoSpinLoop, toggleAutoSpin)

	// Slot button event listeners (single-click auto-stop round; independent auto-spin toggle)
	if (spinBtn) {
		spinBtn.addEventListener('click', ()=>{
			if (!game.inBattle) {
				showMessage(t('err_not_in_battle_cant_spin'));
				return;
			}
			if (typeof isAutoSpinning === 'function' && isAutoSpinning()) return;
			if (typeof spinOnce === 'function') {
				spinOnce();
			} else {
				if (spinBtn) spinBtn.disabled = true;
				showMessage(t('start_spinning'));
				startSpin();
				setTimeout(() => stopSequentially(), 420);
			}
		});
	}

	// 簡單的輸入處理（保留用戶原本的指令輸入框功能）
	if (button && input) {
		button.addEventListener('click', function() {
			const cmd = (input.value || '').trim();
			if (!cmd) { showMessage(t('please_enter_command')); return; }
			showMessage(t('input_echo', { cmd }));
			input.value = '';
		});

		input.addEventListener('keydown', function(e) {
			if (e.key === 'Enter') button.click();
		});
	}

	// Movement buttons (using DOMRefs)
	if (DOMRefs.moveFront) DOMRefs.moveFront.addEventListener('click', ()=> { if (game.inBattle) { showMessage(t('cannot_move_in_battle')); return; } game.moveStep('前'); });
	if (DOMRefs.moveLeft) DOMRefs.moveLeft.addEventListener('click', ()=> { if (game.inBattle) { showMessage(t('cannot_move_in_battle')); return; } game.moveStep('左'); });
	if (DOMRefs.moveRight) DOMRefs.moveRight.addEventListener('click', ()=> { if (game.inBattle) { showMessage(t('cannot_move_in_battle')); return; } game.moveStep('右'); });

	// Equipment panel close button
	if (DOMRefs.closeEquipBtn) {
		DOMRefs.closeEquipBtn.addEventListener('click', ()=> {
			if (DOMRefs.equipmentPanel) DOMRefs.equipmentPanel.style.display = 'none';
			const bd = document.getElementById('equipment-modal-backdrop');
			if (bd) bd.style.display = 'none';
		});
	}

		// 使用事件委派處理裝備按鈕，避免重複綁定
		// Use bubbling-phase handler and avoid calling preventDefault()
		// to ensure native touch/scroll behavior on mobile is not blocked.
		document.addEventListener('click', function(e) {
			const button = e.target.closest('.unequip-btn, .open-equip-btn');

			if (button) {
				// 不使用 stopPropagation，讓觸控滾動正常運作
				// 也不使用 preventDefault，確保手機觸控行為不被阻擋

				const slot = button.getAttribute('data-slot');

				if (button.classList.contains('unequip-btn')) {
					if (slot) {
						game.unequipItem(slot);
					}
				} else if (button.classList.contains('open-equip-btn')) {
					if (slot) {
						game.showEquipmentPanel(slot);
					}
				}
			}
		}, false);

	// Auto-spin and flee buttons (using DOMRefs)
	if (DOMRefs.autoSpinBtn) {
		DOMRefs.autoSpinBtn.addEventListener('click', ()=>{
			if (!game.inBattle) {
				showMessage(t('err_not_in_battle_cant_spin'));
				return;
			}
			const isAuto = toggleAutoSpin();
			DOMRefs.autoSpinBtn.textContent = isAuto ? t('auto_spin_text_stop') : t('auto_spin_text_start');
		});
	}
	if (DOMRefs.fleeBtn) {
		DOMRefs.fleeBtn.addEventListener('click', ()=>{ game.attemptFlee(); });
	}
	const speedBtn = document.getElementById('speed-btn');
	if (speedBtn && typeof cycleBattleSpeed === 'function') {
		speedBtn.addEventListener('click', ()=>{ cycleBattleSpeed(); });
	}

	// Delegated click for potion icons: display explanation only once at click target
	document.addEventListener('click', function(e) {
		const potionEl = e.target.closest('[data-potion-info="1"]');
		if (potionEl && typeof App !== 'undefined' && typeof App.showPotionInfo === 'function') {
			App.showPotionInfo(potionEl);
		}
	}, false);

	// Music control buttons (using DOMRefs)
	if (DOMRefs.musicToggle) {
		DOMRefs.musicToggle.addEventListener('click', ()=> {
			MusicSystem.toggle();
			if (typeof MusicSystem.updateUI === 'function') MusicSystem.updateUI();
			if (typeof updateMapInfoText === 'function') updateMapInfoText();
		});
	}

	if (DOMRefs.volumeSlider) {
		DOMRefs.volumeSlider.addEventListener('input', (e) => {
			MusicSystem.setVolume(e.target.value);
			if (DOMRefs.volumeDisplay) {
				DOMRefs.volumeDisplay.textContent = e.target.value + '%';
			}
		});
	}

	// Periodic check to ensure auto-spin stops when battle ends
	setInterval(() => {
		if (!game.inBattle && isAutoSpinning()) {
			console.log('Battle ended but auto-spin still running, stopping');
			stopAutoSpinLoop();
		}
	}, 500);

	// Help / onboarding guide (reopenable any time)
	const helpBtn = document.getElementById('help-btn');
	if (helpBtn && typeof Batch1UI !== 'undefined') {
		helpBtn.addEventListener('click', () => Batch1UI.showGuide());
	}

	// Reset / delete save (confirmation with safe default)
	const resetBtn = document.getElementById('reset-btn');
	if (resetBtn && typeof Batch1UI !== 'undefined') {
		resetBtn.addEventListener('click', () => Batch1UI.confirmReset(game));
	}

	// Save/Load buttons (using DOMRefs)
	if (DOMRefs.saveBtn) {
		DOMRefs.saveBtn.addEventListener('click', () => {
			// Batch 1: warn before overwriting an existing save
			if (typeof Batch1UI !== 'undefined' && typeof game.hasSaveGame === 'function' && game.hasSaveGame()) {
				Batch1UI.confirmOverwrite(game, () => game.saveGame());
			} else {
				game.saveGame();
			}
		});
	}

	if (DOMRefs.loadBtn) {
		DOMRefs.loadBtn.addEventListener('click', () => {
			const data = game.loadGame();
			if (data) {
				// Update UI state based on battle status
				if (game.inBattle) {
					DOMRefs.enableBattle();
					DOMRefs.disableMovement();
				} else {
					DOMRefs.disableBattle();
					DOMRefs.enableMovement();
					if (typeof BoardMap !== 'undefined') BoardMap.syncMoveButtons();
				}
			}
		});
	}

	// Batch 1 startup: if a save exists, ask continue vs new game instead of
	// silently showing a fresh Lv.1 screen (looked like progress vanished).
	// Otherwise show the first-time guide once.
	if (typeof Batch1UI !== 'undefined') {
		const prompted = Batch1UI.maybeShowSavePrompt(game, () => {
			const data = game.loadGame();
			if (data) {
				if (game.inBattle) {
					DOMRefs.enableBattle();
					DOMRefs.disableMovement();
				} else {
					DOMRefs.disableBattle();
					DOMRefs.enableMovement();
					if (typeof BoardMap !== 'undefined') BoardMap.syncMoveButtons();
				}
			}
		});
		if (!prompted) Batch1UI.maybeShowOnboarding();
	}

	// 初始歡迎訊息已放在頁面上方（#welcome-panel），不重複顯示在訊息區。
	// Debug panel moved to js/mixins/DebugMixin.js - initialized via DebugSystem.init(game)
});

