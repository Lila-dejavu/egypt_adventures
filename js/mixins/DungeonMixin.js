// ===== Dungeon Module =====
// Handles pyramid/dungeon related functionality
// Dependencies: showMessage (global), DOMRefs (global)

/**
 * Dungeon mixin - methods to be attached to Game prototype
 * Manages pyramid dungeon state and transitions
 */
const DungeonMixin = {
	/**
	 * Enter the pyramid dungeon
	 * Saves current map state and starts pyramid exploration
	 */
	enterPyramid() {
		showMessage(t('pyramidEnter1'));
		showMessage(t('pyramidEnter2', { steps: this.pyramidMaxSteps || 8 }));
		this.inPyramid = true;
		this.pyramidSteps = 0;
		this.normalMapSteps = this.map_steps; // Save current steps
		if (typeof BoardMap !== 'undefined') {
			BoardMap.enterPyramid(this);
		}
		this.updateStatus();

		// Re-enable movement buttons
		DOMRefs.enableMovement();
		if (typeof BoardMap !== 'undefined') {
			BoardMap.syncMoveButtons();
		}
	},

	/**
	 * Exit the pyramid dungeon
	 * Restores normal map state
	 */
	exitPyramid() {
		showMessage(t('pyramidExit1'));
		showMessage(t('pyramidExit2', { steps: this.pyramidSteps, maxSteps: this.pyramidMaxSteps }));
		if (this.player) {
			this.player.stats = this.player.stats || { defeated: 0, elitesDefeated: 0, bossesDefeated: 0, maxCombo: 0, pyramidsCleared: 0, stepsTaken: 0, totalGoldEarned: 0 };
			this.player.stats.pyramidsCleared = (this.player.stats.pyramidsCleared || 0) + 1;
		}
		this.inPyramid = false;
		this.pyramidSteps = 0;
		this.map_steps = this.normalMapSteps; // Restore normal map steps
		if (typeof BoardMap !== 'undefined') {
			BoardMap.exitPyramid(this);
		}
		this.updateStatus();

		const resumeAfterPyramid = () => {
			this.updateStatus();
			// Check if boss battle was pending after pyramid
			if (this.pendingBossBattle && this.map_steps >= this.map_goal) {
				this.pendingBossBattle = false;
				this.battle('boss');
			} else if (!this.inBattle && !this.inShop && !this.inStoryEvent) {
				// Generate direction hints for continuing the journey
				this.generateDirectionHints();
			}
		};

		// Pyramid clear reward: high-tier Bloodline Ascension / Reforge altar
		if (typeof this.showBloodlineAwakeningModal === 'function') {
			const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
			const altarMsg = lang === 'en'
				? '🔺 Inside the conquered Pyramid sanctum, Pharaoh\'s Altar awakens a higher bloodline resonance!'
				: (lang === 'fr'
					? '🔺 Au cœur de la Pyramide conquise, l\'Autel du Pharaon éveille une résonance supérieure !'
					: '🔺 征服金字塔深處後，法老聖壇向你的血脈發出高階共鳴！');
			showMessage(altarMsg);
			this.showBloodlineAwakeningModal({
				source: 'pyramid',
				boosted: true,
				onDone: resumeAfterPyramid
			});
		} else {
			resumeAfterPyramid();
		}
	},

	/**
	 * Check if pyramid exploration is complete
	 * @returns {boolean} True if all pyramid steps are exhausted
	 */
	isPyramidComplete() {
		return this.inPyramid && this.pyramidSteps >= this.pyramidMaxSteps;
	},

	/**
	 * Get remaining pyramid steps
	 * @returns {number} Remaining steps in pyramid
	 */
	getRemainingPyramidSteps() {
		if (!this.inPyramid) return 0;
		return Math.max(0, this.pyramidMaxSteps - this.pyramidSteps);
	},

	/**
	 * Advance one step in the pyramid
	 * @returns {boolean} True if still in pyramid, false if exploration ended
	 */
	advancePyramidStep() {
		if (!this.inPyramid) return false;

		this.pyramidSteps++;

		if (this.isPyramidComplete()) {
			this.exitPyramid();
			return false;
		}

		return true;
	},

	/**
	 * Get pyramid difficulty multiplier
	 * Pyramid has higher base difficulty
	 * @returns {number} Difficulty multiplier for pyramid
	 */
	getPyramidDifficultyMultiplier() {
		if (!this.inPyramid) return 1;
		// Pyramid base multiplier + progression bonus
		return 1.5 + (this.pyramidSteps * 0.1);
	}
};
