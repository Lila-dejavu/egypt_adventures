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
	 * Validate save data structure
	 * @param {Object} data - Parsed save data
	 * @returns {boolean} True if save data is valid
	 */
	validateSaveData(data) {
		if (!data || typeof data !== 'object') return false;

		// Check required top-level fields
		for (const field of this.REQUIRED_SAVE_FIELDS) {
			if (!(field in data)) {
				console.warn(`Save validation: missing field "${field}"`);
				return false;
			}
		}

		// Check player object has essential properties
		if (!data.player || typeof data.player.hp !== 'number' || typeof data.player.level !== 'number') {
			console.warn('Save validation: invalid player data');
			return false;
		}

		return true;
	},

	/**
	 * Serialize current game state for saving
	 * @returns {Object} Serialized game state
	 */
	serializeState() {
		return {
			player: this.player,
			enemy: this.enemy,
			inBattle: this.inBattle,
			consecutivePrimarySymbol: this.consecutivePrimarySymbol,
			consecutivePrimaryCount: this.consecutivePrimaryCount,
			map_steps: this.map_steps,
			map_goal: this.map_goal,
			difficulty: this.difficulty,
			inPyramid: this.inPyramid,
			pyramidSteps: this.pyramidSteps,
			pyramidMaxSteps: this.pyramidMaxSteps,
			normalMapSteps: this.normalMapSteps,
			hasEncounteredCaravanRest: this.hasEncounteredCaravanRest,
            // Persist NG+ / clear flags so UI can reflect unlocks on new game
            cleared: this.cleared || false,
            clearedRuns: this.clearedRuns || 0,
            unlockedClasses: Array.isArray(this.unlockedClasses) ? this.unlockedClasses : [],
			timestamp: Date.now()
		};
	},

	/**
	 * Restore game state from deserialized data
	 * @param {Object} data - Deserialized save data
	 */
	deserializeState(data) {
		this.player = data.player;
		this.enemy = data.enemy;
		this.inBattle = data.inBattle;
		// Guard against corrupted NaN/null HP in older saved states
		if (this.player) {
			if (!Number.isFinite(this.player.max_hp) || this.player.max_hp <= 0) this.player.max_hp = 100;
			if (!Number.isFinite(this.player.hp)) this.player.hp = this.player.max_hp;
			this.player.stats = Object.assign(
				{ defeated: 0, elitesDefeated: 0, bossesDefeated: 0, maxCombo: 0, pyramidsCleared: 0, stepsTaken: 0, totalGoldEarned: 0 },
				this.player.stats || {}
			);
		}
		if (this.enemy) {
			if (!Number.isFinite(this.enemy.max_hp) || this.enemy.max_hp <= 0) this.enemy.max_hp = 100;
			if (!Number.isFinite(this.enemy.hp)) this.enemy.hp = this.inBattle ? this.enemy.max_hp : 0;
		}
		this.consecutivePrimarySymbol = data.consecutivePrimarySymbol;
		this.consecutivePrimaryCount = data.consecutivePrimaryCount;
		this.map_steps = data.map_steps;
		this.map_goal = data.map_goal;
		this.difficulty = data.difficulty;
		this.inPyramid = data.inPyramid || false;
		this.pyramidSteps = data.pyramidSteps || 0;
		this.pyramidMaxSteps = data.pyramidMaxSteps || 8;
		this.normalMapSteps = data.normalMapSteps || 0;
		this.hasEncounteredCaravanRest = data.hasEncounteredCaravanRest || false;

		// Restore NG+ / clear flags if present
		this.cleared = data.cleared || false;
		this.clearedRuns = data.clearedRuns || 0;
		this.unlockedClasses = Array.isArray(data.unlockedClasses) ? data.unlockedClasses : (this.unlockedClasses || []);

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

			// Restore 8x5 board state (or generate fresh board cleanly for legacy saves)
			if (typeof BoardMap !== 'undefined') {
				BoardMap.loadFromStorage(this);
			}

			// Update UI
			this.updateStatus();
			const saveDate = new Date(data.timestamp);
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
	clearSaveGame() {
		localStorage.removeItem(this.SAVE_KEY);
		if (typeof BoardMap !== 'undefined') {
			BoardMap.clearStorage();
		}
		showMessage(t('saveCleared'));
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
				inPyramid: data.inPyramid
			};
		} catch (e) {
			return null;
		}
	}
};
