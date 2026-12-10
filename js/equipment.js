// ===== Equipment Module =====
// Handles equipment-related functionality: equip, unequip, format, set bonuses

/**
 * Equipment mixin - methods to be attached to Game prototype
 * Dependencies: showMessage (global), t (global - i18n),
 *               SET_BONUSES (from data.js)
 */
const EquipmentMixin = {
	/**
	 * Check for active set bonus (requires weapon+armor+amulet with same affix and rarity)
	 * @returns {Object|null} Set bonus object or null if no set is active
	 */
	getActiveSetBonus() {
		const weapon = this.player.equipment.weapon;
		const armor = this.player.equipment.armor;
		const amulet = this.player.equipment.amulet;

		// Check if all slots have pyramid equipment
		if (!weapon || !armor || !amulet) return null;
		if (!weapon.isPyramid || !armor.isPyramid || !amulet.isPyramid) return null;

		// Check if affixes match
		if (weapon.affix !== armor.affix || weapon.affix !== amulet.affix) return null;

		// Check if rarities match (no mixing)
		if (weapon.rarity !== armor.rarity || weapon.rarity !== amulet.rarity) return null;

		// Return set bonus
		const setBonus = SET_BONUSES[weapon.affix];
		if (setBonus) {
			return { ...setBonus, affix: weapon.affix, affixName: weapon.affixName, rarity: weapon.rarity };
		}
		return null;
	},

	/**
	 * Get set bonus attribute value
	 * @param {string} attrName - Attribute name to check
	 * @returns {number} Bonus value or 0
	 */
	getSetBonusValue(attrName) {
		const setBonus = this.getActiveSetBonus();
		if (!setBonus || !setBonus.effects) return 0;
		return setBonus.effects[attrName] || 0;
	},

	/**
	 * Format item for display with rarity colors and attributes
	 * @param {Object} it - Item object
	 * @returns {string} Formatted HTML string
	 */
	formatItem(it) {
		if (!it) return '';

		const parts = [];
		if (it.atk) parts.push(`${t('attrAtk')}+${it.atk}`);
		if (it.def) parts.push(`${t('attrDef')}+${it.def}`);
		if (it.enhanceLevel) parts.unshift(`${t('attrEnhance')}+${it.enhanceLevel}`);
		if (it.luck_gold) parts.push(`${t('attrGoldLuck')}+${it.luck_gold}`);
		if (it.luck_combat) parts.push(`${t('attrCombatLuck')}+${it.luck_combat}`);
		if (it.max_hp_bonus) parts.push(`${t('attrHp')}+${it.max_hp_bonus}`);
		if (it.stamina_bonus) parts.push(`${t('attrStamina')}+${it.stamina_bonus}`);
		if (it.mana_bonus) parts.push(`${t('attrMana')}+${it.mana_bonus}`);
		if (it.crit_rate) parts.push(`${t('attrCrit')}+${it.crit_rate}%`);
		if (it.combo_rate) parts.push(`${t('attrCombo')}+${it.combo_rate}%`);
		if (it.skill_power) parts.push(`${t('attrSkill')}+${it.skill_power}%`);
		if (it.dodge_rate) parts.push(`${t('attrDodge')}+${it.dodge_rate}%`);

		const attr = parts.length ? ` (${parts.join(' ')})` : '';

		// Set color based on rarity
		let color = '#333'; // common
		if (it.rarity === 'legendary') color = '#e67e22';
		else if (it.rarity === 'epic') color = '#9b59b6';
		else if (it.rarity === 'excellent') color = '#2ecc71';
		else if (it.rarity === 'rare') color = '#3498db';

		// Display localized item name and pyramid affix
		const locName = (typeof localizeTerm === 'function') ? localizeTerm(it.name) : it.name;
		let displayName = locName;
		if (it.isPyramid && it.affixName) {
			const locAffix = (typeof localizeTerm === 'function') ? localizeTerm(it.affixName) : it.affixName;
			displayName = `<span style="color: ${it.affixColor};">${locAffix}</span>${locName}`;
		}

		return `<span style="color: ${color}; font-weight: bold;">${displayName}</span>${attr}`;
	},

	/**
	 * Build color-coded stat comparison pills against the currently equipped item in the same slot
	 * @param {Object} candidate - Inventory item to compare
	 * @returns {string} HTML string of green/red diff pills
	 */
	formatItemDiff(candidate) {
		if (!candidate || !candidate.slot) return '';
		const current = (this.player && this.player.equipment) ? this.player.equipment[candidate.slot] : null;
		const fields = [
			{ key: 'atk', label: t('attrAtk'), suffix: '' },
			{ key: 'def', label: t('attrDef'), suffix: '' },
			{ key: 'max_hp_bonus', label: t('attrHp'), suffix: '' },
			{ key: 'stamina_bonus', label: t('attrStamina'), suffix: '' },
			{ key: 'mana_bonus', label: t('attrMana'), suffix: '' },
			{ key: 'crit_rate', label: t('attrCrit'), suffix: '%' },
			{ key: 'dodge_rate', label: t('attrDodge'), suffix: '%' },
			{ key: 'combo_rate', label: t('attrCombo'), suffix: '%' },
			{ key: 'skill_power', label: t('attrSkill'), suffix: '%' },
			{ key: 'luck_combat', label: t('attrCombatLuck'), suffix: '' },
			{ key: 'luck_gold', label: t('attrGoldLuck'), suffix: '' }
		];
		const pills = [];
		for (const f of fields) {
			const nextVal = Number(candidate[f.key]) || 0;
			const curVal = current ? (Number(current[f.key]) || 0) : 0;
			const delta = nextVal - curVal;
			if (delta > 0) {
				pills.push(`<span class="equip-diff-pill is-up">+${delta}${f.suffix} ${f.label}</span>`);
			} else if (delta < 0) {
				pills.push(`<span class="equip-diff-pill is-down">${delta}${f.suffix} ${f.label}</span>`);
			}
		}
		if (!pills.length) {
			const sameLbl = (typeof currentLanguage !== 'undefined' && currentLanguage === 'en') ? 'Same stats'
				: (typeof currentLanguage !== 'undefined' && currentLanguage === 'fr') ? 'Identique'
				: '數值相同';
			return `<div class="equip-diff-row"><span class="equip-diff-pill is-same">${sameLbl}</span></div>`;
		}
		return `<div class="equip-diff-row">${pills.join('')}</div>`;
	},

	/**
	 * Equip item from inventory
	 * @param {number} index - Inventory index
	 */
	equipItem(index) {
		const it = this.player.inventory[index];
		if (!it) return;

		if (it.slot && this.player.equipment.hasOwnProperty(it.slot)) {
			// Check if slot already has equipment, unequip first
			const oldEquipment = this.player.equipment[it.slot];
			if (oldEquipment) {
				// Remove old equipment bonuses
				if (oldEquipment.luck_gold) {
					this.player.luck_gold = Math.max(0, this.player.luck_gold - (oldEquipment.luck_gold || 0));
				}
				if (oldEquipment.max_hp_bonus) {
					this.player.max_hp = Math.max(1, this.player.max_hp - oldEquipment.max_hp_bonus);
					this.player.hp = Math.min(this.player.max_hp, this.player.hp);
				}
				if (oldEquipment.stamina_bonus) {
					this.player.max_stamina = Math.max(1, this.player.max_stamina - oldEquipment.stamina_bonus);
					this.player.stamina = Math.min(this.player.max_stamina, this.player.stamina);
				}
				if (oldEquipment.mana_bonus) {
					this.player.max_mana = Math.max(0, (this.player.max_mana || 0) - oldEquipment.mana_bonus);
					this.player.mana = Math.min(this.player.max_mana, this.player.mana || 0);
				}
				// Return old equipment to inventory
				this.player.inventory.push(oldEquipment);
				showMessage(`${t('unequipped')} ${oldEquipment.name}, ${t('addedToInventory')}.`);
			}

			// Equip new item
			this.player.equipment[it.slot] = it;
			const slotLabel = t(it.slot) !== it.slot ? t(it.slot) : it.slot;
			showMessage(`${t('equipTo')} ${it.name} ${t('to')} ${slotLabel}`);

			// Apply new equipment bonuses
			if (it.luck_gold) {
				this.player.luck_gold += it.luck_gold;
				showMessage(`${t('gainedGoldLuck')} +${it.luck_gold}`);
			}
			if (it.max_hp_bonus) {
				this.player.max_hp += it.max_hp_bonus;
				this.player.hp = Math.min(this.player.max_hp, this.player.hp + it.max_hp_bonus);
				showMessage(`${t('maxHpBonus')} +${it.max_hp_bonus}`);
			}
			if (it.stamina_bonus) {
				this.player.max_stamina += it.stamina_bonus;
				this.player.stamina = Math.min(this.player.max_stamina, this.player.stamina + it.stamina_bonus);
				showMessage(`${t('maxStaminaBonus')} +${it.stamina_bonus}`);
			}
			if (it.mana_bonus) {
				this.player.max_mana = (this.player.max_mana || 0) + it.mana_bonus;
				this.player.mana = Math.min(this.player.max_mana, (this.player.mana || 0) + it.mana_bonus);
				showMessage(`${t('maxManaBonus')} +${it.mana_bonus}`);
			}

			// Remove new item from inventory
			this.player.inventory.splice(index, 1);
			this.updateStatus();
		} else {
			showMessage(t('cannotEquip'));
		}
	},

	/**
	 * Unequip item from slot
	 * @param {string} slot - Equipment slot ('weapon'|'armor'|'amulet')
	 */
	unequipItem(slot) {
		if (!this.player.equipment || !this.player.equipment[slot]) {
			showMessage(t('noEquipmentInSlot'));
			return;
		}

		const it = this.player.equipment[slot];
		this.player.inventory.push(it);
		this.player.equipment[slot] = null;
		showMessage(`${t('unequipped')} ${it.name}, ${t('addedToInventory')}.`);

		// Remove equipment bonuses
		if (it.luck_gold) {
			this.player.luck_gold = Math.max(0, this.player.luck_gold - (it.luck_gold || 0));
			showMessage(`${t('goldLuckRemaining')} -${it.luck_gold}（${t('remaining')} ${this.player.luck_gold}）。`);
		}
		if (it.max_hp_bonus) {
			this.player.max_hp = Math.max(1, this.player.max_hp - it.max_hp_bonus);
			this.player.hp = Math.min(this.player.max_hp, this.player.hp);
			showMessage(`${t('maxHpBonus')} -${it.max_hp_bonus}`);
		}
		if (it.stamina_bonus) {
			this.player.max_stamina = Math.max(1, this.player.max_stamina - it.stamina_bonus);
			this.player.stamina = Math.min(this.player.max_stamina, this.player.stamina);
			showMessage(`${t('maxStaminaBonus')} -${it.stamina_bonus}`);
		}
		if (it.mana_bonus) {
			this.player.max_mana = Math.max(0, (this.player.max_mana || 0) - it.mana_bonus);
			this.player.mana = Math.min(this.player.max_mana, this.player.mana || 0);
			showMessage(`${t('maxManaBonus')} -${it.mana_bonus}`);
		}

		this.updateStatus();
	}
};
