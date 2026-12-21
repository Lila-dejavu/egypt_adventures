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
			const setId = it && (it.setId || (it.isPyramid ? it.affix : null));
			if (setId) {
				counts[setId] = (counts[setId] || 0) + 1;
				if (!names[setId]) names[setId] = EquipmentSystem.setDisplayName(setId, 'zh-TW');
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

		const setBonus = EquipmentSystem.SET_BY_ID[bestAffix] && { name: EquipmentSystem.SET_BY_ID[bestAffix].setName['zh-TW'], names: EquipmentSystem.SET_BY_ID[bestAffix].setName, effects: EquipmentSystem.SET_BY_ID[bestAffix].effects };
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
		if (it.spriteKey) return `images/sprites/${it.spriteKey}.png`;
		const n = it.name || '';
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
			const armorIcons = {
				'皮甲': 'images/sprites/armor_00.png',
				'鋼鐵鎧甲': 'images/sprites/armor_01.png',
				'沙漠長袍': 'images/sprites/armor_02.png',
				'法老護胸': 'images/sprites/armor_03.png',
				'聖甲蟲鎧甲': 'images/sprites/armor_04.png',
				'黃金戰甲': 'images/sprites/armor_05.png',
				'神殿守護甲': 'images/sprites/armor_06.png'
			};
			return armorIcons[n] || 'images/sprites/item_12.png';
		}
		if (it.slot === 'amulet') {
			const amuletIcons = {
				'幸運護符': 'images/sprites/amulet_pendant_00.png',
				'戰鬥護符': 'images/sprites/amulet_battle.png',
				'聖甲蟲墜飾': 'images/sprites/amulet_pendant_02.png',
				'荷魯斯之眼': 'images/sprites/amulet_pendant_03.png',
				'生命之符': 'images/sprites/amulet_pendant_04.png',
				'力量之符': 'images/sprites/amulet_strength.png',
				'守護之符': 'images/sprites/amulet_guard.png'
			};
			return amuletIcons[n] || 'images/sprites/item_01.png';
		}
		return 'images/sprites/item_09.png';
	},

	_inferSlot(it) {
		if (!it) return null;
		if (it.slot === 'weapon' || it.slot === 'armor' || it.slot === 'amulet') return it.slot;
		if (it.type === 'melee' || it.type === 'staff' || it.type === 'bow') return 'weapon';
		const n = String(it.name || '');
		if (/(甲|袍|護胸|盾|鎧)/.test(n)) return 'armor';
		if (/(護符|墜飾|之符|之眼)/.test(n)) return 'amulet';
		if (it.def && !it.atk && !it.luck_gold && !it.luck_combat) return 'armor';
		return 'weapon';
	},

	/**
	 * Format item for display with rarity colors and attributes
	 * @param {Object} it - Item object
	 * @returns {string} Formatted HTML string
	 */
	formatItem(it) {
		if (!it) return '';

		const parts = [];
		if (it.enhanceLevel) parts.push(`${t('attrEnhance')} +${it.enhanceLevel}`);
		if (it.atk) parts.push(`${t('attrAtk')} +${it.atk}`);
		if (it.def) parts.push(`${t('attrDef')} +${it.def}`);
		if (it.mana_bonus) parts.push(`${t('attrMana')} +${it.mana_bonus}`);
		if (it.max_hp_bonus) parts.push(`${t('attrHp')} +${it.max_hp_bonus}`);
		if (it.stamina_bonus) parts.push(`${t('attrStamina')} +${it.stamina_bonus}`);
		if (it.crit_rate) parts.push(`${t('attrCrit')} +${it.crit_rate}%`);
		if (it.combo_rate) parts.push(`${t('attrCombo')} +${it.combo_rate}%`);
		if (it.skill_power) parts.push(`${t('attrSkill')} +${it.skill_power}%`);
		if (it.dodge_rate) parts.push(`${t('attrDodge')} +${it.dodge_rate}%`);
		if (it.luck_combat) parts.push(`${t('attrCombatLuck')} +${it.luck_combat}`);
		if (it.luck_gold) parts.push(`${t('attrGoldLuck')} +${it.luck_gold}`);

		const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
		const sep = lang === 'zh-TW' ? '、' : ', ';
		const colon = lang === 'zh-TW' ? '：' : ': ';
		const attr = parts.length ? `${colon}${parts.join(sep)}` : '';

		const color = EquipmentSystem.rarityColor(it.rarity);
		const lang2 = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
		const displayName = EquipmentSystem.displayName(it, lang2,
			(typeof localizeTerm === 'function') ? localizeTerm : null);

		const iconPath = this.getItemSpritePath(it);
		const iconFallback = it.slot === 'armor' ? 'images/sprites/item_12.png'
			: it.slot === 'amulet' ? 'images/sprites/item_01.png'
			: 'images/sprites/item_11.png';
		const iconHtml = `<img class="item-sprite-icon" src="${iconPath}" alt="" onerror="this.onerror=null;this.src='${iconFallback}'">`;
		// Batch 1: label ⚡ as power score so the number is not a mystery
		const _powerLabel = lang2 === 'en' ? 'Power' : lang2 === 'fr' ? 'Puissance' : '戰力';
		const power = (typeof it.powerScore === 'number') ? ` <small class="item-power-score" title="${_powerLabel}">⚡${_powerLabel} ${Math.round(it.powerScore)}</small>` : '';
		return `${iconHtml}<span style="color: ${color}; font-weight: bold;">${displayName}</span>${power}${attr}`;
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
	 * Add an item to inventory ONLY (no stat changes, no stat messages).
	 * Displays: 「獲得{物品名}，已放入背包。」
	 * @param {Object} item - Item object to add
	 * @param {Object} [opts] - { silent?: boolean }
	 * @returns {Object|null}
	 */
	addItemToInventory(item, opts = {}) {
		if (!item || !this.player) return null;
		if (!Array.isArray(this.player.inventory)) this.player.inventory = [];
		// Ensure unequipped item never carries stale applied stat markers
		if (item._appliedStats) delete item._appliedStats;
		this.player.inventory.push(item);

		if (!opts.silent) {
			const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
			const locName = (typeof localizeTerm === 'function') ? localizeTerm(item.name) : (item.name || '');
			const fullName = EquipmentSystem.displayName(item, lang,
				(typeof localizeTerm === 'function') ? localizeTerm : null);
			const msg = lang === 'en' ? `Obtained ${fullName}, added to bag.`
				: lang === 'fr' ? `Obtenu : ${fullName}, ajouté au sac.`
				: `獲得${fullName}，已放入背包。`;
			showMessage(msg);
		}
		return item;
	},

	/**
	 * Remove applied stateful bonuses from an equipped item exactly once
	 * @private
	 */
	_removeEquippedItemBonuses(it, announce = true) {
		if (!it || !this.player) return;
		const applied = it._appliedStats || {
			luck_gold: Number(it.luck_gold) || 0,
			luck_combat: Number(it.luck_combat) || 0,
			max_hp_bonus: Number(it.max_hp_bonus) || 0,
			stamina_bonus: Number(it.stamina_bonus) || 0,
			mana_bonus: Number(it.mana_bonus) || 0
		};
		delete it._appliedStats;

		if (applied.luck_gold) {
			this.player.luck_gold = Math.max(0, (this.player.luck_gold || 0) - applied.luck_gold);
			if (announce) showMessage(`${t('goldLuckRemaining')} -${applied.luck_gold}（${t('remaining')} ${this.player.luck_gold}）。`);
		}
		if (applied.luck_combat) {
			this.player.luck_combat = Math.max(0, (this.player.luck_combat || 0) - applied.luck_combat);
		}
		if (applied.max_hp_bonus) {
			this.player.max_hp = Math.max(1, (this.player.max_hp || 100) - applied.max_hp_bonus);
			this.player.hp = Math.min(this.player.max_hp, this.player.hp);
			if (announce) showMessage(`${t('maxHpBonus')} -${applied.max_hp_bonus}`);
		}
		if (applied.stamina_bonus) {
			this.player.max_stamina = Math.max(1, (this.player.max_stamina || 50) - applied.stamina_bonus);
			this.player.stamina = Math.min(this.player.max_stamina, this.player.stamina);
			if (announce) showMessage(`${t('maxStaminaBonus')} -${applied.stamina_bonus}`);
		}
		if (applied.mana_bonus) {
			this.player.max_mana = Math.max(0, (this.player.max_mana || 0) - applied.mana_bonus);
			this.player.mana = Math.min(this.player.max_mana, this.player.mana || 0);
			if (announce) showMessage(`${t('maxManaBonus')} -${applied.mana_bonus}`);
		}
	},

	/**
	 * Apply stateful bonuses of an equipped item exactly once
	 * @private
	 */
	_applyEquippedItemBonuses(it) {
		if (!it || !this.player || it._appliedStats) return;
		const applied = {
			luck_gold: Number(it.luck_gold) || 0,
			luck_combat: Number(it.luck_combat) || 0,
			max_hp_bonus: Number(it.max_hp_bonus) || 0,
			stamina_bonus: Number(it.stamina_bonus) || 0,
			mana_bonus: Number(it.mana_bonus) || 0
		};
		it._appliedStats = applied;

		if (applied.luck_gold) {
			this.player.luck_gold = (this.player.luck_gold || 0) + applied.luck_gold;
			showMessage(`${t('gainedGoldLuck')} +${applied.luck_gold}`);
		}
		if (applied.luck_combat) {
			this.player.luck_combat = (this.player.luck_combat || 0) + applied.luck_combat;
		}
		if (applied.max_hp_bonus) {
			this.player.max_hp = (this.player.max_hp || 100) + applied.max_hp_bonus;
			this.player.hp = Math.min(this.player.max_hp, (this.player.hp || 0) + applied.max_hp_bonus);
			showMessage(`${t('maxHpBonus')} +${applied.max_hp_bonus}`);
		}
		if (applied.stamina_bonus) {
			this.player.max_stamina = (this.player.max_stamina || 50) + applied.stamina_bonus;
			this.player.stamina = Math.min(this.player.max_stamina, (this.player.stamina || 0) + applied.stamina_bonus);
			showMessage(`${t('maxStaminaBonus')} +${applied.stamina_bonus}`);
		}
		if (applied.mana_bonus) {
			this.player.max_mana = (this.player.max_mana || 0) + applied.mana_bonus;
			this.player.mana = Math.min(this.player.max_mana, (this.player.mana || 0) + applied.mana_bonus);
			showMessage(`${t('maxManaBonus')} +${applied.mana_bonus}`);
		}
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
			// Remove new item from inventory first so rapid double-clicks cannot re-equip the same item
			this.player.inventory.splice(index, 1);

			// Check if slot already has equipment, unequip first
			const oldEquipment = this.player.equipment[it.slot];
			if (oldEquipment) {
				this._removeEquippedItemBonuses(oldEquipment, false);
				this.player.inventory.push(oldEquipment);
				showMessage(`${t('unequipped')} ${oldEquipment.name}, ${t('addedToInventory')}.`);
			}

			// Equip new item and apply bonuses once
			this.player.equipment[it.slot] = it;
			const slotLabel = t(it.slot) !== it.slot ? t(it.slot) : it.slot;
			showMessage(`${t('equipTo')} ${it.name} ${t('to')} ${slotLabel}`);
			this._applyEquippedItemBonuses(it);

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
		this.player.equipment[slot] = null;
		this._removeEquippedItemBonuses(it, true);
		this.player.inventory.push(it);
		showMessage(`${t('unequipped')} ${it.name}, ${t('addedToInventory')}.`);

		const nextSet = this.getActiveSetBonus();
		this._syncSetStatefulBonuses(prevSet, nextSet);
		this.updateStatus();
	}
};
