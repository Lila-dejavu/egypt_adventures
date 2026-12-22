// ===== Persistence Module =====
// Handles save/load functionality for the game
// Dependencies: showMessage (global)

/**
 * Persistence mixin - methods to be attached to Game prototype
 * Provides save/load/clear game state functionality
 */
const PersistenceMixin = {
	/**
	 * Storage key for localStorage
	 */
	SAVE_KEY: 'egypt_adventures_save',

	/**
	 * Required fields for a valid save
	 */
	REQUIRED_SAVE_FIELDS: ['player', 'enemy', 'map_steps', 'map_goal', 'difficulty'],

	/**
	 * Validate save data structure (permissive for legacy saves so old saves never fail)
	 * @param {Object} data - Parsed save data
	 * @returns {boolean} True if save data is valid
	 */
	validateSaveData(data) {
		if (!data || typeof data !== 'object') return false;

		// Check player object has essential properties
		if (!data.player || typeof data.player.hp !== 'number' || typeof data.player.level !== 'number') {
			console.warn('Save validation: invalid player data');
			return false;
		}

		return true;
	},

	/**
	 * Resolve saved desert station index with legacy compatibility:
	 * - New saves: use data.stationIndex (0..40)
	 * - Legacy grid saves: convert openedCount - 1 (clamped 0..40)
	 * - Legacy saves missing station field: default to 0 (0/40)
	 */
	_resolveSavedStationIndex(data) {
		const clampStep = (v, max = 40) => {
			const n = Number(v);
			if (!Number.isFinite(n)) return 0;
			return Math.max(0, Math.min(max, Math.floor(n)));
		};

		if (typeof data.stationIndex === 'number' && Number.isFinite(data.stationIndex)) {
			return clampStep(data.stationIndex, 40);
		}

		// Legacy grid save embedded in save payload
		if (data.boardState && Array.isArray(data.boardState.cells)) {
			const opened = data.boardState.cells.filter(c => c && c.opened).length;
			return clampStep(opened - 1, 40);
		}

		// Legacy grid save stored in separate localStorage 'egypt_board_state'
		try {
			const rawBoard = localStorage.getItem('egypt_board_state');
			if (rawBoard) {
				const parsed = JSON.parse(rawBoard);
				if (parsed && Array.isArray(parsed.cells)) {
					const opened = parsed.cells.filter(c => c && c.opened).length;
					return clampStep(opened - 1, 40);
				}
			}
		} catch (e) {
			console.warn('Legacy board state read ignored:', e);
		}

		// Legacy save without station field defaults to station 0 (0/40)
		return 0;
	},

	/**
	 * Serialize current game state for saving
	 * Single atomic snapshot: player stats, inventory, equipment, bloodline, stationIndex, run stats.
	 * @returns {Object} Serialized game state
	 */
	serializeState() {
		const desertStep = (typeof BoardMap !== 'undefined' && BoardMap.state)
			? BoardMap.getStep(BoardMap.state)
			: Math.max(0, Math.min(40, Math.floor(Number(this.map_steps) || 0)));
		const pyrStep = (this.inPyramid && typeof BoardMap !== 'undefined' && BoardMap.pyramidState)
			? BoardMap.getStep(BoardMap.pyramidState)
			: Math.max(0, Math.floor(Number(this.pyramidSteps) || 0));

		const playerCopy = JSON.parse(JSON.stringify(this.player || {}));
		const enemyCopy = JSON.parse(JSON.stringify(this.enemy || {}));

		return {
			saveVersion: 3,
			player: playerCopy,
			enemy: enemyCopy,
			inBattle: !!this.inBattle,
			consecutivePrimarySymbol: this.consecutivePrimarySymbol,
			consecutivePrimaryCount: this.consecutivePrimaryCount,
			stationIndex: desertStep,
			map_steps: desertStep,
			map_goal: 40,
			difficulty: this.difficulty || 1,
			inPyramid: !!this.inPyramid,
			pyramidStationIndex: pyrStep,
			pyramidSteps: pyrStep,
			pyramidMaxSteps: this.pyramidMaxSteps || 8,
			normalMapSteps: desertStep,
			hasEncounteredCaravanRest: !!this.hasEncounteredCaravanRest,
			pyramidSeenThisMap: !!this.pyramidSeenThisMap,
			pyramidDeadlineStep: this.pyramidDeadlineStep || 38,
			// Persist NG+ / clear flags so UI can reflect unlocks on new game
			cleared: this.cleared || false,
			clearedRuns: this.clearedRuns || 0,
			unlockedClasses: Array.isArray(this.unlockedClasses) ? this.unlockedClasses.slice() : [],
			timestamp: Date.now()
		};
	},

	/**
	 * Restore game state from deserialized data
	 * @param {Object} data - Deserialized save data
	 */
	deserializeState(data) {
		this.player = JSON.parse(JSON.stringify(data.player));
		this.enemy = data.enemy ? JSON.parse(JSON.stringify(data.enemy)) : (typeof GameState !== 'undefined' ? GameState.createEnemyState() : { hp: 0, max_hp: 100, baseAttack: 10, turnsToAttack: 3, type: null, name: null, strength: 1 });
		this.inBattle = !!data.inBattle;
		this.inShop = false;
		this.inStoryEvent = false;
		this.currentDirections = null;

		// Guard against corrupted NaN/null HP and restore inventory/equipment/bloodline/stats
		if (this.player) {
			if (!Number.isFinite(this.player.max_hp) || this.player.max_hp <= 0) this.player.max_hp = 100;
			if (!Number.isFinite(this.player.hp)) this.player.hp = this.player.max_hp;
			if (!Array.isArray(this.player.inventory)) this.player.inventory = [];
			if (!this.player.equipment || typeof this.player.equipment !== 'object') {
				this.player.equipment = { weapon: null, armor: null, amulet: null };
			} else {
				this.player.equipment = {
					weapon: this.player.equipment.weapon || null,
					armor: this.player.equipment.armor || null,
					amulet: this.player.equipment.amulet || null
				};
			}
			// Batch 3: codex/achievements meta defaults safely for old saves
			if (!this.player.meta || typeof this.player.meta !== 'object') {
				this.player.meta = { enemies: {}, gear: {}, bloodlines: {}, achievements: {}, riddlesCorrect: 0, riddlesWrong: 0, chainsDone: [] };
			}
			if (!Array.isArray(this.player.batch3Pending)) this.player.batch3Pending = [];
			this.player.stats = Object.assign(
				{ defeated: 0, elitesDefeated: 0, bossesDefeated: 0, maxCombo: 0, pyramidsCleared: 0, stepsTaken: 0, totalGoldEarned: 0 },
				this.player.stats || {}
			);
		}
		if (this.enemy) {
			if (!Number.isFinite(this.enemy.max_hp) || this.enemy.max_hp <= 0) this.enemy.max_hp = 100;
			if (!Number.isFinite(this.enemy.hp)) this.enemy.hp = this.inBattle ? this.enemy.max_hp : 0;
		}
		this.consecutivePrimarySymbol = data.consecutivePrimarySymbol || null;
		this.consecutivePrimaryCount = data.consecutivePrimaryCount || 0;

		const restoredStation = this._resolveSavedStationIndex(data);
		this.map_steps = restoredStation;
		this.map_goal = 40;
		this.difficulty = (typeof data.difficulty === 'number' && Number.isFinite(data.difficulty)) ? data.difficulty : 1;
		this.inPyramid = !!data.inPyramid;
		this.pyramidMaxSteps = (typeof data.pyramidMaxSteps === 'number' && data.pyramidMaxSteps > 0) ? data.pyramidMaxSteps : 8;
		const restoredPyrStep = (typeof data.pyramidStationIndex === 'number' && Number.isFinite(data.pyramidStationIndex))
			? Math.max(0, Math.min(this.pyramidMaxSteps, Math.floor(data.pyramidStationIndex)))
			: Math.max(0, Math.min(this.pyramidMaxSteps, Math.floor(Number(data.pyramidSteps) || 0)));
		this.pyramidSteps = this.inPyramid ? restoredPyrStep : 0;
		this.normalMapSteps = restoredStation;
		this.hasEncounteredCaravanRest = !!data.hasEncounteredCaravanRest;
		this.pyramidSeenThisMap = !!data.pyramidSeenThisMap;
		this.pyramidDeadlineStep = (typeof data.pyramidDeadlineStep === 'number' && data.pyramidDeadlineStep >= 12)
			? Math.min(38, Math.floor(data.pyramidDeadlineStep)) : 38;
		// Equipment rebuild migration: totals preserved, rarity by strength
		this._migratedItemCount = (typeof EquipmentSystem !== 'undefined')
			? EquipmentSystem.migratePlayer(this.player) : 0;

		// Restore NG+ / clear flags if present
		this.cleared = data.cleared || false;
		this.clearedRuns = data.clearedRuns || 0;
		this.unlockedClasses = Array.isArray(data.unlockedClasses) ? data.unlockedClasses.slice() : (this.unlockedClasses || []);

		// After restoring player, re-apply class and bloodline derived effects
		try{
			if(typeof this.applyClassBonuses === 'function'){
				try{ this.applyClassBonuses(this.player && this.player.selectedClass); }catch(e){ console.warn('applyClassBonuses failed on load', e); }
			}
			// Re-apply bloodline modifiers on load ONLY for legacy saves without _appliedBloodlineMods
			// (Newer saves already include the applied modifier deltas on player)
			if(typeof this.applyBloodlineModifiers === 'function' && this.player){
				try{
					const bl = this.player.bloodline || this.player.selectedBloodline;
					if(bl && !this.player._appliedBloodlineMods){
						this.applyBloodlineModifiers(bl);
					} else if(bl) {
						this.player.bloodline = bl;
						this.player.selectedBloodline = bl;
					} else {
						this.player.bloodline = null;
						this.player.selectedBloodline = null;
					}
				}catch(e){ console.warn('applyBloodlineModifiers failed on load', e); }
			}
			// Ensure mage has a default skill if missing
			if(this.player && this.player.selectedClass === 'mage' && !this.player.mage_selected_skill && window.MageSkills){
				this.player.mage_selected_skill = MageSkills.getDefaultSkillId();
			}
		}catch(e){ console.warn('Post-load re-init failed', e); }
	},

	/**
	 * Save game to localStorage
	 * @returns {boolean} True if save was successful
	 */
	saveGame() {
		try {
			const saveData = this.serializeState();
			const saveString = JSON.stringify(saveData);
			localStorage.setItem(this.SAVE_KEY, saveString);

			// Verify save was successful
			const verify = localStorage.getItem(this.SAVE_KEY);
			if (verify && verify === saveString) {
				if (typeof BoardMap !== 'undefined') {
					BoardMap.saveToStorage();
				}
				const saveDate = new Date(saveData.timestamp);
				const loc = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
				showMessage(t('saveSuccess', { level: this.player.level, gold: this.player.gold, time: saveDate.toLocaleTimeString(loc) }));
				return true;
			} else {
				showMessage(t('saveVerifyFailed'));
				return false;
			}
		} catch (e) {
			showMessage(t('saveFailed', { err: e.message }));
			console.error('Save error:', e);
			return false;
		}
	},

	/**
	 * Load game from localStorage
	 * @returns {Object|null} Loaded save data or null if no save exists
	 */
	loadGame() {
		try {
			const saveData = localStorage.getItem(this.SAVE_KEY);
			if (!saveData) {
				showMessage(t('noSaveFound'));
				return null;
			}

			const data = JSON.parse(saveData);

			// Validate save data structure
			if (!this.validateSaveData(data)) {
				showMessage(t('saveCorrupted'));
				console.error('Save data validation failed');
				this.clearSaveGame();
				return null;
			}

			// Restore game state
			this.deserializeState(data);

			// Close any open modal panels from before loading
			const bmPanel = document.getElementById('blackmarket-panel');
			if (bmPanel) bmPanel.style.display = 'none';
			const eqPanel = document.getElementById('equipment-panel');
			if (eqPanel) eqPanel.style.display = 'none';
			if (!this.inBattle && typeof stopAutoSpinLoop === 'function') {
				try { stopAutoSpinLoop(); } catch (e) {}
			}

			// Restore exact saved station and redraw route highlight
			if (typeof BoardMap !== 'undefined') {
				if (typeof BoardMap.restoreFromSave === 'function') {
					BoardMap.restoreFromSave(this, this.map_steps, this.pyramidSteps);
				} else {
					BoardMap.loadFromStorage(this);
				}
			}

			// Update UI (stats, equipment, bloodline, battle stage, progress)
			this.updateStatus();
			if (this._migratedItemCount > 0) {
				const lang0 = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
				showMessage(lang0 === 'en'
					? '🛠️ Equipment updated: rarity colours are back to the usual order (green below blue). Your gear keeps its strength.'
					: lang0 === 'fr'
					? '🛠️ Équipement mis à jour : les couleurs de rareté reviennent à l\'ordre habituel (vert sous bleu). Votre équipement garde sa puissance.'
					: '🛠️ 裝備系統更新：稀有度顏色回到慣例（綠低於藍），你的裝備強度不變。');
				this._migratedItemCount = 0;
			}
			const saveDate = new Date(data.timestamp || Date.now());
			const loc = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
			showMessage(t('loadSuccess', { time: saveDate.toLocaleString(loc) }));

			return data;
		} catch (e) {
			showMessage(t('loadFailed'));
			console.error('Load error:', e);
			return null;
		}
	},

	/**
	 * Check if a save exists
	 * @returns {boolean} True if save exists
	 */
	hasSaveGame() {
		return localStorage.getItem(this.SAVE_KEY) !== null;
	},

	/**
	 * Clear saved game data
	 */
	clearSaveGame(silent) {
		localStorage.removeItem(this.SAVE_KEY);
		if (typeof BoardMap !== 'undefined') {
			BoardMap.clearStorage();
		}
		if (!silent) showMessage(t('saveCleared'));
	},

	/**
	 * Get save metadata without loading full state
	 * @returns {Object|null} Save metadata (timestamp, level, gold) or null
	 */
	getSaveInfo() {
		try {
			const saveData = localStorage.getItem(this.SAVE_KEY);
			if (!saveData) return null;

			const data = JSON.parse(saveData);
			return {
				timestamp: data.timestamp,
				level: data.player?.level,
				gold: data.player?.gold,
				hp: data.player?.hp,
				maxHp: data.player?.max_hp,
				steps: this._resolveSavedStationIndex(data),
				goal: data.map_goal || 40,
				inBattle: !!data.inBattle,
				inPyramid: data.inPyramid
			};
		} catch (e) {
			return null;
		}
	}
};
