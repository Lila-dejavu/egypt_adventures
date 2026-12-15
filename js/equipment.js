// ===== Equipment Module =====
// Handles equipment-related functionality: equip, unequip, format, set bonuses

/**
 * Equipment mixin - methods to be attached to Game prototype
 * Dependencies: showMessage (global), t (global - i18n),
 *               SET_BONUSES (from data.js)
 */
const EquipmentMixin = {
	/**
	 * Check for active set bonus (2-piece gives 50%, 3-piece gives 100% same affix, any rarity)
	 * @returns {Object|null} Set bonus object or null if no set is active
	 */
	getActiveSetBonus() {
		if (!this.player || !this.player.equipment) return null;
		const slots = ['weapon', 'armor', 'amulet'];
		const counts = {};
		const names = {};

		for (const slot of slots) {
			const it = this.player.equipment[slot];
			if (it && it.isPyramid && it.affix) {
				counts[it.affix] = (counts[it.affix] || 0) + 1;
				if (!names[it.affix] && it.affixName) names[it.affix] = it.affixName;
			}
		}

		let bestAffix = null;
		let bestCount = 0;
		for (const affix in counts) {
			if (counts[affix] >= 2 && counts[affix] > bestCount) {
				bestAffix = affix;
				bestCount = counts[affix];
			}
		}
		if (!bestAffix) return null;

		const setBonus = SET_BONUSES[bestAffix];
		if (!setBonus || !setBonus.effects) return null;

		const mult = bestCount >= 3 ? 1.0 : 0.5;
		const scaledEffects = {};
		for (const key in setBonus.effects) {
			if (!Object.prototype.hasOwnProperty.call(setBonus.effects, key)) continue;
			scaledEffects[key] = Math.max(1, Math.round(setBonus.effects[key] * mult));
		}

		return {
			...setBonus,
			effects: scaledEffects,
			affix: bestAffix,
			affixName: names[bestAffix] || '',
			pieces: bestCount
		};
	},

	/**
	 * Get set bonus attribute value
	 * @param {string} attrName - Attribute name to check
	 * @returns {number} Bonus value or 0
	 */
	getSetBonusValue(attrName) {
		const setBonus = this.getActiveSetBonus();
		if (!setBonus || !setBonus.effects) return 0;
		return Number(setBonus.effects[attrName]) || 0;
	},

	/**
	 * Get total attribute value across all equipped slots plus any active set bonus
	 * @param {string} attrName - Attribute key (e.g. 'atk', 'def', 'crit_rate', 'dodge_rate', 'skill_power', 'combo_rate')
	 * @returns {number}
	 */
	getTotalEquipAttr(attrName) {
		let total = 0;
		const eq = this.player && this.player.equipment;
		if (eq) {
			for (const slot of ['weapon', 'armor', 'amulet']) {
				const it = eq[slot];
				if (it && it[attrName]) total += Number(it[attrName]) || 0;
			}
		}
		total += this.getSetBonusValue(attrName);
		return total;
	},

	/**
	 * Format active set bonus effects into a concise localized string
	 * @param {Object} effects
	 * @returns {string}
	 */
	formatSetEffects(effects) {
		if (!effects) return '';
		const parts = [];
		if (effects.atk) parts.push(`${t('attrAtk')}+${effects.atk}`);
		if (effects.def) parts.push(`${t('attrDef')}+${effects.def}`);
		if (effects.max_hp_bonus) parts.push(`${t('attrHp')}+${effects.max_hp_bonus}`);
		if (effects.stamina_bonus) parts.push(`${t('attrStamina')}+${effects.stamina_bonus}`);
		if (effects.luck_combat) parts.push(`${t('attrCombatLuck')}+${effects.luck_combat}`);
		if (effects.luck_gold) parts.push(`${t('attrGoldLuck')}+${effects.luck_gold}`);
		if (effects.crit_rate) parts.push(`${t('attrCrit')}+${effects.crit_rate}%`);
		if (effects.combo_rate) parts.push(`${t('attrCombo')}+${effects.combo_rate}%`);
		if (effects.skill_power) parts.push(`${t('attrSkill')}+${effects.skill_power}%`);
		if (effects.dodge_rate) parts.push(`${t('attrDodge')}+${effects.dodge_rate}%`);
		return parts.join(' ');
	},

	/**
	 * Apply delta of stateful set-bonus attributes (max_hp, max_stamina, luck_gold, luck_combat)
	 * @private
	 */
	_syncSetStatefulBonuses(prevSet, nextSet) {
		const prevEff = (prevSet && prevSet.effects) || {};
		const nextEff = (nextSet && nextSet.effects) || {};

		const dHp = (nextEff.max_hp_bonus || 0) - (prevEff.max_hp_bonus || 0);
		if (dHp !== 0) {
			this.player.max_hp = Math.max(1, (this.player.max_hp || 100) + dHp);
			this.player.hp = dHp > 0
				? Math.min(this.player.max_hp, (this.player.hp || 0) + dHp)
				: Math.min(this.player.max_hp, this.player.hp || 0);
		}

		const dSta = (nextEff.stamina_bonus || 0) - (prevEff.stamina_bonus || 0);
		if (dSta !== 0) {
			this.player.max_stamina = Math.max(1, (this.player.max_stamina || 100) + dSta);
			this.player.stamina = dSta > 0
				? Math.min(this.player.max_stamina, (this.player.stamina || 0) + dSta)
				: Math.min(this.player.max_stamina, this.player.stamina || 0);
		}

		const dGoldLuck = (nextEff.luck_gold || 0) - (prevEff.luck_gold || 0);
		if (dGoldLuck !== 0) {
			this.player.luck_gold = Math.max(0, (this.player.luck_gold || 0) + dGoldLuck);
		}

		const dCombatLuck = (nextEff.luck_combat || 0) - (prevEff.luck_combat || 0);
		if (dCombatLuck !== 0) {
			this.player.luck_combat = Math.max(0, (this.player.luck_combat || 0) + dCombatLuck);
		}

		const changed = (!prevSet && nextSet)
			|| (prevSet && nextSet && (prevSet.affix !== nextSet.affix || prevSet.pieces !== nextSet.pieces));
		if (changed && nextSet) {
			const bonusTitle = typeof localizeTerm === 'function' ? localizeTerm(nextSet.name) : nextSet.name;
			const statsText = this.formatSetEffects(nextSet.effects);
			showMessage(`⚡ ${t('setBonus')} (${nextSet.pieces}/3)「${bonusTitle}」：${statsText}`);
		}
	},

	/**
	 * Resolve sliced sprite icon path for an equipment/item object (Phase 4)
	 * @param {Object} it
	 * @returns {string}
	 */
	getItemSpritePath(it) {
		if (!it) return 'images/sprites/item_09.png';
		if (it.slot === 'weapon') {
			if (typeof BattleStage !== 'undefined' && typeof BattleStage.resolveWeaponSpriteIndex === 'function') {
				const wIdx = BattleStage.resolveWeaponSpriteIndex(it);
				if (typeof wIdx === 'number') {
					const pad = wIdx < 10 ? ('0' + wIdx) : String(wIdx);
					return `images/sprites/weapon_${pad}.png`;
				}
			}
			return 'images/sprites/item_11.png';
		}
		if (it.slot === 'armor') {
			const highTier = it.rarity === 'epic' || it.rarity === 'legendary' || it.isPyramid;
			return highTier ? 'images/sprites/item_03.png' : 'images/sprites/item_12.png';
		}
		if (it.slot === 'amulet') {
			const n = it.name || '';
			if (n.includes('生命')) return 'images/sprites/item_02.png';
			if (n.includes('幸運')) return 'images/sprites/item_05.png';
			if (n.includes('荷魯斯')) return 'images/sprites/weapon_14.png';
			return 'images/sprites/item_01.png';
		}
		return 'images/sprites/item_09.png';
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

		const iconPath = this.getItemSpritePath(it);
		const iconHtml = `<img class="item-sprite-icon" src="${iconPath}" alt="">`;
		return `${iconHtml}<span style="color: ${color}; font-weight: bold;">${displayName}</span>${attr}`;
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
			const prevSet = this.getActiveSetBonus();
			// Check if slot already has equipment, unequip first
			const oldEquipment = this.player.equipment[it.slot];
			if (oldEquipment) {
				// Remove old equipment bonuses
				if (oldEquipment.luck_gold) {
					this.player.luck_gold = Math.max(0, this.player.luck_gold - (oldEquipment.luck_gold || 0));
				}
				if (oldEquipment.luck_combat) {
					this.player.luck_combat = Math.max(0, this.player.luck_combat - (oldEquipment.luck_combat || 0));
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
			if (it.luck_combat) {
				this.player.luck_combat += it.luck_combat;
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

			// Sync any set bonus transitions (2pc / 3pc)
			const nextSet = this.getActiveSetBonus();
			this._syncSetStatefulBonuses(prevSet, nextSet);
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

		const prevSet = this.getActiveSetBonus();
		const it = this.player.equipment[slot];
		this.player.inventory.push(it);
		this.player.equipment[slot] = null;
		showMessage(`${t('unequipped')} ${it.name}, ${t('addedToInventory')}.`);

		// Remove equipment bonuses
		if (it.luck_gold) {
			this.player.luck_gold = Math.max(0, this.player.luck_gold - (it.luck_gold || 0));
			showMessage(`${t('goldLuckRemaining')} -${it.luck_gold}（${t('remaining')} ${this.player.luck_gold}）。`);
		}
		if (it.luck_combat) {
			this.player.luck_combat = Math.max(0, this.player.luck_combat - (it.luck_combat || 0));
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

		const nextSet = this.getActiveSetBonus();
		this._syncSetStatefulBonuses(prevSet, nextSet);
		this.updateStatus();
	}
};
