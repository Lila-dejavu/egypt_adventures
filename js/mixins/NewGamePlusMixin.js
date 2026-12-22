// ===== New Game Plus Module =====
// Handles game completion, victory screen, equipment carry-over, and new game+ initialization

/**
 * NewGamePlus mixin - methods to be attached to Game prototype
 * Dependencies: showMessage (global), t (global - i18n), DOMRefs (global),
 *               GameState (from GameState.js)
 */
const NewGamePlusMixin = {
	/**
	 * Show victory screen when game is completed (boss defeated on final map)
	 */
	showVictoryScreen() {
		// Play victory music
		if (typeof MusicSystem !== 'undefined') {
			MusicSystem.playVictory();
		}

		// Batch 3 (v1.4.0): the victory panel only existed in a test page,
		// so clearing the game dead-ended in production. Build it here.
		if (!document.getElementById('victory-panel')) {
			const lang0 = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
			const L0 = (m) => m[lang0] || m['zh-TW'];
			const overlay = document.createElement('div');
			overlay.id = 'victory-overlay';
			overlay.className = 'batch1-modal-backdrop';
			overlay.style.display = 'none';
			overlay.innerHTML =
				'<div id="victory-panel" class="batch1-modal batch3-victory" role="dialog" aria-modal="true">' +
				'<h3 class="batch1-modal-title">👑 ' + L0({ 'zh-TW': '征服沙漠！通關完成', en: 'Desert Conquered — Game Clear!', fr: 'Désert conquis — Partie terminée !' }) + '</h3>' +
				'<div class="batch1-modal-body">' +
				'<div id="victory-stats"></div>' +
				((typeof Batch3 !== 'undefined' && Batch3.ngPlusHtml) ? Batch3.ngPlusHtml(this) : '') +
				'<h4>' + L0({ 'zh-TW': '選擇 1 件裝備帶入新周目', en: 'Choose 1 piece of gear to carry over', fr: 'Choisissez 1 équipement à emporter' }) + '</h4>' +
				'<div id="equipment-selection" class="batch3-carryover"></div>' +
				'</div>' +
				'<div class="batch1-modal-actions">' +
				'<button type="button" class="batch1-modal-btn" id="continue-endless">' + L0({ 'zh-TW': '繼續無盡探索', en: 'Continue Endless', fr: 'Continuer sans fin' }) + '</button>' +
				'<button type="button" class="batch1-modal-btn is-primary" id="start-new-game-plus">' + L0({ 'zh-TW': '開始新周目', en: 'Start New Game+', fr: 'Commencer le New Game+' }) + '</button>' +
				'</div></div>';
			document.body.appendChild(overlay);
			const endlessBtn = document.getElementById('continue-endless');
			if (endlessBtn) endlessBtn.onclick = () => {
				overlay.style.display = 'none';
				this.nextMap();
				if (typeof this.generateDirectionHints === 'function') this.generateDirectionHints();
			};
		}
		const victoryPanel = document.getElementById('victory-panel');
		const victoryOverlay = document.getElementById('victory-overlay');
		if (!victoryPanel || !victoryOverlay) {
			console.error('Victory panel elements not found');
			return;
		}

		// Get current playthrough count
		const playthroughs = parseInt(localStorage.getItem('egypt_playthroughs') || '0', 10);
		const newPlaythrough = playthroughs + 1;

		// Display victory stats
		const statsDiv = document.getElementById('victory-stats');
		if (statsDiv) {
			statsDiv.innerHTML = `
				<h3 style="color:#8b4513; margin:0 0 10px 0; text-align:center;" data-i18n="gameCompleteStats">${t('gameCompleteStats')}</h3>
				<div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:16px; color:#654321;">
					<div><strong data-i18n="finalLevel">${t('finalLevel')}:</strong></div>
					<div style="text-align:right;">${this.player.level}</div>
					<div><strong data-i18n="totalGold">${t('totalGold')}:</strong></div>
					<div style="text-align:right;">${this.player.gold}</div>
					<div><strong data-i18n="completedMaps">${t('completedMaps')}:</strong></div>
					<div style="text-align:right;">${this.difficulty}</div>
					<div><strong data-i18n="playthroughCount">${t('playthroughCount')}:</strong></div>
					<div style="text-align:right;">${newPlaythrough}</div>
				</div>
			`;
		}

		// Populate equipment selection
		const equipmentSelection = document.getElementById('equipment-selection');
		if (equipmentSelection) {
			equipmentSelection.innerHTML = '';

			// Collect all equipment (equipped + inventory)
			const allEquipment = [];
			
			// Add equipped items
			if (this.player.equipment.weapon) {
				allEquipment.push({ item: this.player.equipment.weapon, source: 'equipped', slot: 'weapon' });
			}
			if (this.player.equipment.armor) {
				allEquipment.push({ item: this.player.equipment.armor, source: 'equipped', slot: 'armor' });
			}
			if (this.player.equipment.amulet) {
				allEquipment.push({ item: this.player.equipment.amulet, source: 'equipped', slot: 'amulet' });
			}

			// Add inventory items
			this.player.inventory.forEach((item, index) => {
				if (item.slot) { // Only equipment items
					allEquipment.push({ item: item, source: 'inventory', index: index });
				}
			});

			if (allEquipment.length === 0) {
				equipmentSelection.innerHTML = `<p style="text-align:center; color:#654321; padding:20px;" data-i18n="noEquipmentToCarry">${t('noEquipmentToCarry')}</p>`;
			} else {
				// Add "skip" option
				const skipDiv = document.createElement('div');
				skipDiv.className = 'equipment-item-selection';
				skipDiv.innerHTML = `
					<input type="radio" name="carryover-equipment" id="carryover-none" value="none" checked>
					<label for="carryover-none" data-i18n="skipCarryOver">${t('skipCarryOver')}</label>
				`;
				equipmentSelection.appendChild(skipDiv);

				// Add click handler to skip option
				skipDiv.addEventListener('click', () => {
					document.getElementById('carryover-none').checked = true;
					document.querySelectorAll('.equipment-item-selection').forEach(el => el.classList.remove('selected'));
					skipDiv.classList.add('selected');
				});

				// Add each equipment item
				allEquipment.forEach((eq, idx) => {
					const itemDiv = document.createElement('div');
					itemDiv.className = 'equipment-item-selection';
					const itemHtml = this.formatItem(eq.item);
					const radioId = `carryover-${idx}`;
					
					itemDiv.innerHTML = `
						<input type="radio" name="carryover-equipment" id="${radioId}" value="${idx}">
						<label for="${radioId}">${itemHtml}</label>
					`;
					
					equipmentSelection.appendChild(itemDiv);

					// Add click handler
					itemDiv.addEventListener('click', () => {
						document.getElementById(radioId).checked = true;
						document.querySelectorAll('.equipment-item-selection').forEach(el => el.classList.remove('selected'));
						itemDiv.classList.add('selected');
					});
				});

				// Store equipment data for later retrieval
				this._carryoverEquipmentData = allEquipment;
			}
		}

		// Show the panels
		victoryOverlay.style.display = 'flex';
		victoryPanel.style.display = 'block';

		// Setup button handler
		const startButton = document.getElementById('start-new-game-plus');
		if (startButton) {
			startButton.onclick = () => {
				this.startNewGamePlus();
			};
		}

		// Update UI language
		if (typeof updateUILanguage === 'function') {
			updateUILanguage();
		}
	},

	/**
	 * Start new game+ with selected equipment
	 */
	startNewGamePlus() {
		// Get selected equipment
		const selectedRadio = document.querySelector('input[name="carryover-equipment"]:checked');
		let carryoverItem = null;

		if (selectedRadio && selectedRadio.value !== 'none') {
			const index = parseInt(selectedRadio.value, 10);
			if (this._carryoverEquipmentData && this._carryoverEquipmentData[index]) {
				// Clone the item to avoid reference issues
				const originalItem = this._carryoverEquipmentData[index].item;
				carryoverItem = JSON.parse(JSON.stringify(originalItem));
			}
		}

		// Save carryover equipment to localStorage
		if (carryoverItem) {
			localStorage.setItem('egypt_carryover_equipment', JSON.stringify(carryoverItem));
			showMessage(`✨ ${t('selectCarryOverEquipment')} ${this.formatItem(carryoverItem)}`);
		} else {
			localStorage.removeItem('egypt_carryover_equipment');
		}

		// Increment playthrough count
		const playthroughs = parseInt(localStorage.getItem('egypt_playthroughs') || '0', 10);
		localStorage.setItem('egypt_playthroughs', (playthroughs + 1).toString());

		// Hide victory panels
		const victoryPanel = document.getElementById('victory-panel');
		const victoryOverlay = document.getElementById('victory-overlay');
		if (victoryPanel) victoryPanel.style.display = 'none';
		if (victoryOverlay) victoryOverlay.style.display = 'none';

		// Show restart message
		showMessage(t('ngPlusStarting'));
		
		// Reload page to start fresh
		setTimeout(() => {
			window.location.reload();
		}, 500);
	},

	/**
	 * Apply carryover equipment at game start (called during Game initialization)
	 */
	applyCarryoverEquipment() {
		const carryoverData = localStorage.getItem('egypt_carryover_equipment');
		if (!carryoverData) return;

		try {
			const item = JSON.parse(carryoverData);
			if (typeof EquipmentSystem !== 'undefined') EquipmentSystem.migrateItem(item);
			this.player.inventory.push(item);
			
			showMessage(t('ngPlusCarryoverReward', { item: this.formatItem(item) }));
			
			// Clear the carryover data (one-time use)
			localStorage.removeItem('egypt_carryover_equipment');
			
			// Auto-save immediately after applying carryover equipment
			// This ensures the equipment is persisted in the save file
			if (typeof this.saveGame === 'function') {
				setTimeout(() => {
					this.saveGame();
					showMessage(t('ngPlusCarryoverSaved'));
				}, 100);
			}
		} catch (e) {
			console.error('Failed to apply carryover equipment:', e);
			localStorage.removeItem('egypt_carryover_equipment');
		}
	}
};

// Expose globally
window.NewGamePlusMixin = NewGamePlusMixin;
