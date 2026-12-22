// ===== UI Module =====
// Handles UI-related functionality: status display, panels, dialogs

/**
 * UI mixin - methods to be attached to Game prototype
 * Dependencies: showMessage (global), t (global - i18n),
 *               SET_BONUSES, ENEMY_IMAGE_MAP (from data.js),
 *               DOMRefs (from DOMRefs.js)
 */
const UIMixin = {
	/**
	 * Inline sprite icon helper (Phase 4: replaces emoji with sliced PNGs)
	 */
	_spriteIcon(file, cls = 'ui-sprite-icon') {
		return `<img class="${cls}" src="images/sprites/${file}" alt="">`;
	},

	/**
	 * Resolve matching scenery/item illustration PNG for exploration & story event modals (Phase 4)
	 */
	_resolveEventScenery(title, badge, icon, explicit) {
		if (explicit) return explicit;
		const text = `${title || ''} ${badge || ''} ${icon || ''}`.toLowerCase();
		if (/金字塔|pyramid|pyramide|🔺/.test(text)) return 'images/sprites/scenery_00.png';
		if (/獅身|sphinx/.test(text)) return 'images/sprites/scenery_01.png';
		if (/方尖碑|obelisk|obélisque|血脈|bloodline|lignée/.test(text)) return 'images/sprites/scenery_02.png';
		if (/綠洲|oasis|泉水|尼羅河|nile|nil|棕櫚|🌴|💧/.test(text)) return 'images/sprites/scenery_06.png';
		if (/神殿|神廟|shrine|temple|祭壇|altar|autel|聖殿|sanctum|🛕/.test(text)) return 'images/sprites/scenery_04.png';
		if (/阿努比斯|anubis|雕像|statue|天平|scales/.test(text)) return 'images/sprites/scenery_11.png';
		if (/古墓|石棺|tomb|sarcophag|墓室/.test(text)) return 'images/sprites/scenery_10.png';
		if (/商隊|商人|驛站|caravan|merchant|marchand|黑市|帳篷|🏪|⛺/.test(text)) return 'images/sprites/scenery_07.png';
		if (/營火|休息|rest|campfire|🔥/.test(text)) return 'images/sprites/scenery_09.png';
		if (/寶箱|寶藏|treasure|trésor|chest|🎁|💎/.test(text)) return 'images/sprites/item_09.png';
		if (/謎題|puzzle|卷軸|oracle|預言|📜/.test(text)) return 'images/sprites/item_06.png';
		if (/強盜|bandit|伏擊|廢墟|遺址|ruin/.test(text)) return 'images/sprites/scenery_14.png';
		return 'images/sprites/scenery_13.png';
	},

	/**
	 * Update player and enemy status panels
	 */
	updateStatus() {
		// Shield cap: at most SHIELD_CAP_RATIO of max HP (see Config.BATTLE)
		if (this.player && typeof this.player.shield === 'number' && this.player.max_hp > 0) {
			const shieldCap = Math.floor(this.player.max_hp * Config.BATTLE.SHIELD_CAP_RATIO);
			if (this.player.shield > shieldCap) this.player.shield = shieldCap;
		}
		const playerStatusEl = DOMRefs.playerStatus;
		const enemyStatusEl = DOMRefs.enemyStatus;

		if (playerStatusEl) {
			// Calculate combo display text (during battle)
			let comboText = t('none');
			if (this.inBattle) {
				const sym = this.consecutivePrimarySymbol || '-';
				const count = this.consecutivePrimaryCount || 0;
				const mult = Math.max(1, count);
				const _cl = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
				// Batch 1: spell out combo instead of cryptic "x0 (x1)"
				comboText = count <= 0
					? (_cl === 'en' ? 'none yet (spin to start)' : _cl === 'fr' ? 'aucun (tournez pour commencer)' : '尚無（旋轉後開始累積）')
					: (_cl === 'en' ? `${sym} x${count} in a row (damage x${mult})`
						: _cl === 'fr' ? `${sym} x${count} d'affilée (dégâts x${mult})`
						: `${sym} 連續 ${count} 次（傷害 x${mult}）`);
			}

			const playerPct = Math.max(0, Math.min(100, Math.floor((this.player.hp / this.player.max_hp) * 100)));

			// Calculate XP progress
			const xpNeeded = this.xpForNext(this.player.level);
			const xpPct = this.player.level >= 99 ? 100 : Math.max(0, Math.min(100, Math.floor((this.player.xp / xpNeeded) * 100)));

			// Bloodline display (shown inside Gear & Bloodline loadout panel, live-translated)
			let bloodlineHtml = '';
			try {
				if (this.player && this.player.bloodline) {
					const blObj = this.player.bloodline;
					const bn = (typeof Bloodline !== 'undefined' && Bloodline.getName) ? Bloodline.getName(blObj) : (blObj.name || blObj.id || '');
					const desc = (typeof Bloodline !== 'undefined' && Bloodline.getDesc) ? Bloodline.getDesc(blObj) : (blObj.description || '');
					const tier = blObj.tier || 'common';
					const tierMap = {
						common: t('tier_common'),
						fine: t('tier_fine'),
						rare: t('tier_rare'),
						epic: t('tier_epic'),
						legendary: t('tier_legendary')
					};
					const tierText = tierMap[tier] || tier.toUpperCase();
					let liveStateTag = '';
					if (blObj.flags && blObj.flags.onDeath_reviveOnce && this.inBattle) {
						const used = !!this.player._bloodline_revive_used;
						const langNow = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
						const txt = used
							? (langNow === 'en' ? 'Revive Used' : langNow === 'fr' ? 'Résurrection utilisée' : '本場已復活')
							: (langNow === 'en' ? '🔥 Revive Ready' : langNow === 'fr' ? '🔥 Résurrection prête' : '🔥 復活就緒');
						liveStateTag = `<div class="small" style="margin-top:3px;font-weight:700;color:${used ? '#888' : '#d35400'};">${txt}</div>`;
					}
					bloodlineHtml = `<div class="combo-row bloodline-row"><span>${t('bloodline_awakened',{name:bn})}</span><span class="bloodline-tier tier-${tier}" style="margin-left:6px;font-size:10px;padding:2px 6px;">${tierText}</span></div>`;
					if (desc) {
						bloodlineHtml += `<div class="small" style="margin-top:4px;color:#555;line-height:1.35;">${desc}</div>`;
					}
					bloodlineHtml += liveStateTag;
				}
			} catch (e) { bloodlineHtml = ''; }

			// Check set bonus (2pc = 50%, 3pc = 100%, any rarity)
			const setBonus = this.getActiveSetBonus();
			let setBonusHtml = '';
			if (setBonus) {
				const bonusTitle = typeof localizeTerm === 'function' ? localizeTerm(setBonus.name) : setBonus.name;
				const statsSummary = (typeof this.formatSetEffects === 'function') ? this.formatSetEffects(setBonus.effects) : '';
				setBonusHtml = `<div class="set-bonus-badge">⚡ ${bonusTitle} (${setBonus.pieces}/3)${statsSummary ? `<div class="set-bonus-stats">${statsSummary}</div>` : ''}</div>`;
			}
			
			// Show active debuffs (e.g., 屍毒)
			let debuffHtml = '';
			if (this.player.debuffs && this.player.debuffs.corpse_poison) {
				const cp = this.player.debuffs.corpse_poison;
				if (cp.stacks && Array.isArray(cp.stacks)) {
					const total = cp.stacks.reduce((s, st) => s + (st.dmg || 0), 0);
					const minTurns = cp.stacks.reduce((m, st) => Math.min(m, st.turns || Infinity), Infinity) || 0;
					debuffHtml = `<div style="margin-top:6px;color:#b03030;font-weight:bold;">${t('corpsePoisonStacksUI', { stacks: cp.stacks.length, total, turns: minTurns })}</div>`;
				} else {
					const cpLegacy = cp;
					debuffHtml = `<div style="margin-top:6px;color:#b03030;font-weight:bold;">${t('corpsePoisonTurnsUI', { turns: cpLegacy.turns, dmg: cpLegacy.dmg })}</div>`;
				}
			}

			// Build player temporary buffs display (shown inside player status)
			let playerBuffHtml = '';
			try {
				if (this.player && this.player.temp_buffs) {
					const LABELS = { attack: t('buff_attack'), penetration: t('buff_penetration'), shield: t('buff_shield'), regen: t('buff_regen'), stamina: t('buff_stamina'), mana: t('buff_mana') };
					const buffs = [];
					for (const [key, val] of Object.entries(this.player.temp_buffs)) {
						if (!val) continue;
						const label = LABELS[key] || key;
						if (typeof val.value === 'number' && val.value) {
							buffs.push(`${label} +${val.value} (${val.turns}T)`);
						} else if (typeof val.pct === 'number' && val.pct) {
							buffs.push(`${label} +${Math.round(val.pct * 100)}% (${val.turns}T)`);
						}
					}
					if (buffs.length) {
						playerBuffHtml = `<div style="margin-top:6px;color:#2c7a2c;font-weight:bold;">✨ ${buffs.join(', ')}</div>`;
					}
				}
			} catch (e) { playerBuffHtml = ''; }

			// Compute active weapon combat style + live crit & dodge rates
			const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
			const uiLabel = (key) => {
				const d = {
					style_melee:  { 'zh-TW': '⚔️ 近戰', 'en': '⚔️ Melee', 'fr': '⚔️ Mêlée' },
					style_staff:  { 'zh-TW': '🪄 法術', 'en': '🪄 Arcane', 'fr': '🪄 Magie' },
					style_bow:    { 'zh-TW': '🏹 弓箭', 'en': '🏹 Archery', 'fr': '🏹 Arc' },
					style_none:   { 'zh-TW': '🧭 旅人', 'en': '🧭 Traveler', 'fr': '🧭 Voyageur' },
					critRate:     { 'zh-TW': '暴擊', 'en': 'Crit', 'fr': 'Crit.' },
					dodgeRate:    { 'zh-TW': '閃避', 'en': 'Dodge', 'fr': 'Esq.' },
					gearHeader:   { 'zh-TW': '裝備與血脈', 'en': 'Gear & Bloodline', 'fr': 'Équip. & Lignée' },
					bagCount:     { 'zh-TW': '背包', 'en': 'Bag', 'fr': 'Sac' },
					noBloodline:  { 'zh-TW': '尚未覺醒血脈（探索中可觸發）', 'en': 'No bloodline yet (awakens on the journey)', 'fr': 'Aucune lignée (s\'éveille en explorant)' },
					rageBadge:    { 'zh-TW': '🔥 狂怒', 'en': '🔥 RAGE', 'fr': '🔥 RAGE' }
				};
				return (d[key] && (d[key][lang] || d[key]['en'])) || key;
			};

			const wType = this.player.equipment && this.player.equipment.weapon && this.player.equipment.weapon.type;
			const styleBadge = wType === 'melee' ? uiLabel('style_melee')
				: wType === 'staff' ? uiLabel('style_staff')
				: wType === 'bow' ? uiLabel('style_bow')
				: uiLabel('style_none');

			const critPct = Math.round(((typeof this._calcCritChance === 'function')
				? this._calcCritChance()
				: Math.min(0.75, 0.08 + 0.05 * (this.player.luck_combat || 0))) * 100);
			const dodgePct = Math.round(((typeof this._calcDodgeChance === 'function')
				? this._calcDodgeChance()
				: Math.min(0.5, 0.03 + 0.02 * (this.player.luck_combat || 0))) * 100);

			const lowPotCls = (this.player.potions || 0) <= 1 ? ' is-low' : '';
			const potIcon = this._spriteIcon('item_07.png');
			const goldIcon = this._spriteIcon('item_15.png');
			const bagIcon = this._spriteIcon('item_09.png');
			const wepSlotIcon = this._spriteIcon('item_11.png');
			const armSlotIcon = this._spriteIcon('item_12.png');
			const amuSlotIcon = this._spriteIcon('item_01.png');

			const _fmtDisplay = (s) => (typeof App !== 'undefined' && typeof App.replaceVisibleEmojis === 'function')
				? App.replaceVisibleEmojis(s)
				: s;
			const comboDisplayHtml = _fmtDisplay(comboText);
			const setBonusDisplayHtml = _fmtDisplay(setBonusHtml);
			const playerBuffDisplayHtml = _fmtDisplay(playerBuffHtml || '');
			const styleBadgeHtml = _fmtDisplay(styleBadge);

			const potionDescText = (typeof App !== 'undefined' && typeof App.getPotionDescription === 'function')
				? App.getPotionDescription()
				: '藥水：倒下時自動消耗一瓶，滿血復活，平常不需要自己使用。';

			const langStatus = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
			const heroLvPrefix = langStatus === 'en' ? 'Hero Lv.' : (langStatus === 'fr' ? 'Héros Nv.' : '角色 Lv.');
			const manaRowHtml = (this.player.max_mana || 0) > 0
				? `<div>${t('mana') || '魔力'}: ${this.player.mana || 0}/${this.player.max_mana || 0}</div>`
				: '';

			// Sekhmet's Forge cube entry (1.1.60): fills the empty space under
			// the hero info instead of hiding inside the bag panel. The badge
			// lights up only when the bag actually holds fuse/inherit material.
			const forgeInv = Array.isArray(this.player.inventory) ? this.player.inventory : [];
			const rarityCounts = {};
			const inheritCounts = {};
			forgeInv.forEach(it => {
				if (!it) return;
				if (it.rarity) rarityCounts[it.rarity] = (rarityCounts[it.rarity] || 0) + 1;
				const slot = (typeof this._inferSlot === 'function') ? this._inferSlot(it) : it.slot;
				if (slot) {
					const key = slot === 'weapon' ? `weapon:${it.type || 'melee'}` : slot;
					inheritCounts[key] = (inheritCounts[key] || 0) + 1;
				}
			});
			const forgeReady = Object.values(rarityCounts).some(n => n >= 3)
				|| Object.values(inheritCounts).some(n => n >= 2);
			const forgeNow = Date.now();
			const forgeSpinDelay = (-(forgeNow % 9000) / 1000).toFixed(3);
			const forgeFloatDelay = (-(forgeNow % 3600) / 1000).toFixed(3);
			const forgeCta = this.inBattle ? t('forgeEntryBattle')
				: (forgeReady ? t('forgeEntryReady') : t('forgeEntryOpen'));
			const forgeEntryHtml = `
				<button class="forge-cube-entry${forgeReady && !this.inBattle ? ' is-ready' : ''}${this.inBattle ? ' is-disabled' : ''}" type="button" ${this.inBattle ? 'disabled' : ''} aria-label="${t('forgeName')} — ${t('forgeEntrySub')}">
					<span class="forge-cube-scene" aria-hidden="true">
						<span class="forge-pyramid" style="animation-delay:${forgeFloatDelay}s">
							<svg class="forge-pyramid-eye" viewBox="0 0 64 44" focusable="false" aria-hidden="true">
								<path d="M6 15 Q32 2 58 15" fill="none" stroke="#ffd86b" stroke-width="4" stroke-linecap="round"/>
								<path d="M6 21 Q32 7 58 21 Q32 35 6 21 Z" fill="rgba(13,6,2,.72)" stroke="#ffe9b0" stroke-width="3" stroke-linejoin="round"/>
								<circle cx="32" cy="21" r="7" fill="#ffd86b" stroke="#4a2403" stroke-width="2"/>
								<circle cx="32" cy="21" r="3" fill="#241204"/>
								<path d="M24 30 L22 41" fill="none" stroke="#ffd86b" stroke-width="3.5" stroke-linecap="round"/>
								<path d="M40 30 Q49 35 44 41 Q38 44 36 38" fill="none" stroke="#ffd86b" stroke-width="3.5" stroke-linecap="round"/>
							</svg>
							<span class="forge-pyramid-inner" style="animation-delay:${forgeSpinDelay}s">
								<span class="forge-pyramid-face forge-pyramid-front"></span>
								<span class="forge-pyramid-face forge-pyramid-right"></span>
								<span class="forge-pyramid-face forge-pyramid-back"></span>
								<span class="forge-pyramid-face forge-pyramid-left"></span>
								<span class="forge-pyramid-base"></span>
							</span>
						</span>
					</span>
					<span class="forge-cube-name">${t('forgeName')}</span>
					<span class="forge-cube-sub">${t('forgeEntrySub')}</span>
					<span class="forge-cube-cta">${forgeCta}</span>
				</button>`;

			playerStatusEl.innerHTML = `
				<div class="stat-label stat-header-row">
					<span>${heroLvPrefix}${this.player.level}</span>
					<span class="header-pills">
						<span class="potion-pill${lowPotCls}" data-potion-info="1" role="button" tabindex="0" title="${potionDescText}">${potIcon}×${this.player.potions || 0}</span>
						<span class="style-pill">${styleBadgeHtml}</span>
					</span>
				</div>
				<div class="hp-row">${t('hp')}: <span class="hp-text">${this.player.hp}/${this.player.max_hp}</span></div>
				<div class="hp-bar"><div class="hp-inner" style="width:${playerPct}%"></div></div>
				<div class="xp-row">${t('xp')}: <span class="xp-text">${this.player.xp}/${xpNeeded === Infinity ? 'MAX' : xpNeeded}</span></div>
				<div class="xp-bar"><div class="xp-inner" style="width:${xpPct}%"></div></div>
				<div class="stats-row">
					<div>${t('stamina')}: ${this.player.stamina}/${this.player.max_stamina}</div>
					${manaRowHtml}
					<div>${t('shield')}: ${this.player.shield}</div>
					<div class="potion-stat-item" data-potion-info="1" role="button" tabindex="0" title="${potionDescText}">${potIcon}${t('potions')}: ${this.player.potions}</div>
					<div>${goldIcon}${t('gold')}: ${this.player.gold}</div>
					<div>${t('luckCombat')}: ${this.player.luck_combat}</div>
					<div>${t('luckGoldShort')}: ${this.player.luck_gold}</div>
					<div>${uiLabel('critRate')}: ${critPct}%</div>
					<div>${uiLabel('dodgeRate')}: ${dodgePct}%</div>
				</div>
				${debuffHtml}
				${playerBuffDisplayHtml}
				<div class="combo-row ${(this.inBattle && (this.consecutivePrimaryCount||0) > 1) ? 'combo-active' : ''}">${t('attrCombo')}: ${comboDisplayHtml}</div>
				${forgeEntryHtml}
			`;
			const forgeEntryBtn = playerStatusEl.querySelector('.forge-cube-entry');
			if (forgeEntryBtn && !this.inBattle) {
				const gameRef = this;
				forgeEntryBtn.addEventListener('click', () => {
					if (typeof Forge !== 'undefined' && typeof Forge.open === 'function') {
						Forge.open(gameRef, { returnToBag: false });
					}
				});
			}

			// Right panel (#enemy-status repurposed as Gear & Bloodline Loadout)
			if (enemyStatusEl) {
				const invArr = Array.isArray(this.player.inventory) ? this.player.inventory : [];
				const bagLen = invArr.length;
				const hasInBag = (slot) => invArr.some(it => (typeof this._inferSlot === 'function' ? this._inferSlot(it) : it.slot) === slot);
				const renderEquipBtns = (slot, equipped) => {
					if (equipped) {
						return `<button class="unequip-btn" data-slot="${slot}">${t('unequip')}</button>`;
					}
					const noBag = !hasInBag(slot);
					return `<button class="open-equip-btn" data-slot="${slot}"${noBag ? ' disabled' : ''}>${t('equip')}</button>`
						+ `<button class="unequip-btn" data-slot="${slot}" disabled>${t('unequip')}</button>`;
				};
				enemyStatusEl.innerHTML = `
					<div class="stat-label stat-header-row">
						<span>${uiLabel('gearHeader')}</span>
						<span class="bag-pill">${bagIcon}${uiLabel('bagCount')}: ${bagLen}</span>
					</div>
					<div class="equip-row">
						<span class="equip-label">${wepSlotIcon}${t('weapon')}: ${this.player.equipment.weapon ? this.formatItem(this.player.equipment.weapon) : t('none')}</span>
						<div class="equip-buttons">${renderEquipBtns('weapon', this.player.equipment.weapon)}</div>
					</div>
					<div class="equip-row">
						<span class="equip-label">${armSlotIcon}${t('armor')}: ${this.player.equipment.armor ? this.formatItem(this.player.equipment.armor) : t('none')}</span>
						<div class="equip-buttons">${renderEquipBtns('armor', this.player.equipment.armor)}</div>
					</div>
					<div class="equip-row">
						<span class="equip-label">${amuSlotIcon}${t('amulet')}: ${this.player.equipment.amulet ? this.formatItem(this.player.equipment.amulet) : t('none')}</span>
						<div class="equip-buttons">${renderEquipBtns('amulet', this.player.equipment.amulet)}</div>
					</div>
					${setBonusDisplayHtml}
					<div class="loadout-bloodline">
						${_fmtDisplay(bloodlineHtml) || `<div class="bloodline-empty-hint">${uiLabel('noBloodline')}</div>`}
					</div>
				`;
			}
		}

		// Update compact battle-stage info: player resources on the left,
		// enemy information on the right (visible only during battle).
		const stagePlayerInfoEl = document.getElementById('battle-stage-player-info');
		const stageEnemyInfoEl = document.getElementById('battle-stage-enemy-info');
		if (stagePlayerInfoEl) {
			if (this.inBattle && this.enemy) {
				const stageLowPotCls = (this.player.potions || 0) <= 1 ? ' is-low' : '';
				const stagePotionDesc = (typeof App !== 'undefined' && typeof App.getPotionDescription === 'function')
					? App.getPotionDescription()
					: '藥水：倒下時自動消耗一瓶，滿血復活，平常不需要自己使用。';
				const stagePotionHtml = `<span class="stage-potion-pill${stageLowPotCls}" data-potion-info="1" role="button" tabindex="0" title="${stagePotionDesc}">${this._spriteIcon('item_07.png')} ${t('potions')} ×${this.player.potions || 0}</span>`;
				stagePlayerInfoEl.innerHTML = (typeof App !== 'undefined' && typeof App.replaceVisibleEmojis === 'function')
					? App.replaceVisibleEmojis(stagePotionHtml)
					: stagePotionHtml;
			} else {
				stagePlayerInfoEl.innerHTML = '';
			}
		}
		if (stageEnemyInfoEl) {
			if (this.inBattle && this.enemy) {
				let enemyTags = [];
				if (this.enemy.buffs && this.enemy.buffs.rage && this.enemy.buffs.rage.turns > 0) {
					const rageLabel = (typeof currentLanguage !== 'undefined' && currentLanguage === 'zh-TW') ? '🔥 狂怒' : '🔥 RAGE';
					enemyTags.push(`<span class="stage-tag stage-tag-rage">${rageLabel} (${this.enemy.buffs.rage.turns}T)</span>`);
				}
				try {
					if (this.enemy.debuffs) {
						const STATUS_LABELS = {
							burn: t('status_burn'),
							burn_mage: t('status_burn_mage'),
							burn_strong: t('status_burn_strong'),
							bleed: t('status_bleed'),
							bleed_warrior: t('status_bleed'),
							poison: t('status_poison'),
							poison_archer: t('status_poison'),
							frozen: t('status_frozen'),
							shock_mage: t('status_shock_mage'),
							curse_mage: t('status_curse_mage'),
							armor_break: (typeof currentLanguage !== 'undefined' && currentLanguage === 'zh-TW') ? '破甲' : 'Armor Break',
							slow_archer: (typeof currentLanguage !== 'undefined' && currentLanguage === 'zh-TW') ? '減速' : 'Slow',
							blind: (typeof currentLanguage !== 'undefined' && currentLanguage === 'zh-TW') ? '致盲' : 'Blind',
							quicksand_slow: (typeof currentLanguage !== 'undefined' && currentLanguage === 'zh-TW') ? '流沙減速' : 'Quicksand'
						};
						for (const key in this.enemy.debuffs) {
							if (!Object.prototype.hasOwnProperty.call(this.enemy.debuffs, key)) continue;
							const d = this.enemy.debuffs[key];
							if (!d) continue;
							const label = STATUS_LABELS[key] || (d.name || key);
							if (Array.isArray(d.stacks)) {
								const stacks = d.stacks.length;
								const minTurns = d.stacks.reduce((m, s) => Math.min(m, s.turns || Infinity), Infinity) || 0;
								enemyTags.push(`<span class="stage-tag">${label} x${stacks} (${minTurns}T)</span>`);
							} else {
								const turns = (typeof d.turns === 'number') ? d.turns : (typeof d.duration === 'number' ? d.duration : null);
								enemyTags.push(`<span class="stage-tag">${label}${turns !== null ? ` (${turns}T)` : ''}</span>`);
							}
						}
					}
				} catch (e) { console.warn('enemy debuff render failed', e); }

				const urgentCls = (this.enemy.turnsToAttack <= 1) ? ' is-urgent' : '';
				const _fmtStage = (s) => (typeof App !== 'undefined' && typeof App.replaceVisibleEmojis === 'function')
					? App.replaceVisibleEmojis(s)
					: s;
				const strVal = Number((this.enemy.strength || 1).toFixed(2));
				const langStage = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
				const strengthLabel = langStage === 'en' ? `Enemy Strength ×${strVal}`
					: langStage === 'fr' ? `Force ennemie ×${strVal}`
					: `敵人強度 ${strVal} 倍`;
				// Batch 2: next-attack damage estimate (after your defense,
				// before shield/dodge) so the countdown is actionable.
				const _rage = (this.enemy.buffs && this.enemy.buffs.rage) ? 1.5 : 1;
				const _rawAtk = Math.floor((this.enemy.baseAttack || 0) * _rage);
				const _def = (typeof this._getTotalAttr === 'function') ? this._getTotalAttr('def') : 0;
				const _estDmg = _def > 0 ? Math.max(Math.ceil(_rawAtk * 0.2), _rawAtk - _def) : _rawAtk;
				const estLabel = langStage === 'en' ? `Next hit ~${_estDmg}${_rage > 1 ? ' (Rage!)' : ''}`
					: langStage === 'fr' ? `Prochain coup ~${_estDmg}${_rage > 1 ? ' (Furie !)' : ''}`
					: `下次攻擊約 ${_estDmg} 傷${_rage > 1 ? '（狂怒中！）' : ''}`;
				stageEnemyInfoEl.innerHTML = _fmtStage(`
					<div class="stage-enemy-main">
						<span class="stage-enemy-name">${this.enemy.name || t('enemy')}</span>
						<span class="stage-enemy-hp">${t('hp')} ${Math.max(0, this.enemy.hp)}/${this.enemy.max_hp}</span>
					</div>
					<div class="stage-enemy-meta">
						<span>${strengthLabel}</span>
						<span class="stage-enemy-atk${urgentCls}">${t('attackIn')}: ${this.enemy.turnsToAttack}</span>
						<span class="stage-enemy-est">${estLabel}</span>
						${enemyTags.join('')}
					</div>
				`);
			} else {
				stageEnemyInfoEl.innerHTML = '';
			}
		}

		// Sync brief status summary to sidebar (as backup display)
		const summary = DOMRefs.statusSummary;
		if (summary) {
			summary.textContent = `HP:${this.player.hp}/${this.player.max_hp}  ${t('stamina')}:${this.player.stamina}/${this.player.max_stamina}  ${t('gold')}:${this.player.gold}  ${t('luckCombat')}:${this.player.luck_combat} ${t('goldLuck')}:${this.player.luck_gold}`;
		}


	// Update thin progress bar & 8x5 board display (Phase 5+6 & Phase 7)
	const mapEl = DOMRefs.mapSteps;
	const mapInfoEl = document.getElementById('map-info');
	const fillEl = document.getElementById('board-progress-fill');
	const diffBadgeEl = document.getElementById('map-diff-badge');
	if (mapInfoEl) mapInfoEl.classList.toggle('is-pyramid', !!this.inPyramid);
	if (typeof BoardMap !== 'undefined' && (BoardMap.state || BoardMap.pyramidState)) {
		BoardMap.render();
	} else {
		const cur = this.inPyramid ? Math.min(this.pyramidMaxSteps || 8, this.pyramidSteps || 0) : Math.min(this.map_goal || 40, this.map_steps || 0);
		const max = this.inPyramid ? Math.max(1, this.pyramidMaxSteps || 8) : Math.max(1, this.map_goal || 40);
		const pct = Math.max(0, Math.min(100, Math.round((cur / max) * 100)));
		if (mapEl) mapEl.textContent = `${cur}/${max}`;
		if (fillEl) fillEl.style.width = `${pct}%`;
		const langBadge = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
		const mapLvBadge = langBadge === 'en' ? 'Map Lv.' : (langBadge === 'fr' ? 'Carte Nv.' : '地圖 Lv.');
		if (diffBadgeEl) diffBadgeEl.textContent = `${mapLvBadge}${this.difficulty}`;
	}

	// Sync retro pixel battle stage (shows only during battle)
	if (typeof BattleStage !== 'undefined' && typeof BattleStage.syncState === 'function') {
		BattleStage.syncState(this);
	}
},

	/**
	 * Helper to get localized rarity text
	 * @param {string} rarity - Rarity key
	 * @returns {string} Localized rarity name
	 */
	_getRarityText(rarity) {
		return EquipmentSystem.rarityName(rarity,
			(typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW');
	},
	// Pyramid set collection progress (collection goal): distinct slots owned
	// per god set, missing slots named. Shown in bag + pyramid entrance.
	_formatSetProgress() {
		const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
		const title = lang === 'en' ? 'Pyramid set collection'
			: lang === 'fr' ? 'Collection des ensembles de la pyramide' : '金字塔套裝收集';
		const slotName = (k) => t(k) !== k ? t(k) : k;
		const rows = EquipmentSystem.setProgress(this.player).map(p => {
			const name = EquipmentSystem.setDisplayName(p.setId, lang);
			const missing = p.missing.length
				? ` (${lang === 'en' ? 'missing' : lang === 'fr' ? 'manque' : '缺'}: ${p.missing.map(slotName).join(lang === 'zh-TW' ? '、' : ', ')})`
				: ` ✓`;
			return `<div style="display:flex;justify-content:space-between;gap:8px;">
				<span style="color:${p.set.color};font-weight:bold;">${name}</span>
				<span>${p.count}/3${missing}</span></div>`;
		}).join('');
		return `<div style="background:#fff8e6;border:1px solid #d4a855;border-radius:6px;padding:8px;margin:8px 0;">
			<strong>🔺 ${title}</strong>${rows}</div>`;
	},

	/**
	 * Show equipment panel with optional slot filter
	 * @param {string|null} filterSlot - Filter by slot type ('weapon'|'armor'|'amulet') or null for all
	 */
	showEquipmentPanel(filterSlot = null) {
		const panel = DOMRefs.equipmentPanel;
		const content = DOMRefs.equipContent;
		if (!panel || !content) return;

		// List current equipment and inventory
		let html = `<div class="equip-section-head">${this._spriteIcon('item_12.png')}<strong>${t('equipped')}</strong></div>`;
		const noneText = t('none');
		const weapText = this.player.equipment.weapon ? this.formatItem(this.player.equipment.weapon) : noneText;
		const armText = this.player.equipment.armor ? this.formatItem(this.player.equipment.armor) : noneText;
		const amuText = this.player.equipment.amulet ? this.formatItem(this.player.equipment.amulet) : noneText;

		const inv = Array.isArray(this.player.inventory) ? this.player.inventory : [];
		const hasBagSlot = (slot) => inv.some(it => (typeof this._inferSlot === 'function' ? this._inferSlot(it) : it.slot) === slot);
		const renderInlineBtns = (slot, equipped) => {
			if (equipped) {
				return `<button class="unequip-inline" data-slot="${slot}">${t('unequip')}</button>`;
			}
			const noBag = !hasBagSlot(slot);
			return `<button class="unequip-inline" data-slot="${slot}" disabled>${t('unequip')}</button><button class="open-equip-inline" data-slot="${slot}"${noBag ? ' disabled' : ''}>${t('equip')}</button>`;
		};
		html += `<div class="equip-slot-line"><span class="equip-slot-text">${this._spriteIcon('item_11.png')}${t('weapon')}: ${weapText}</span><span class="equip-slot-actions">${renderInlineBtns('weapon', this.player.equipment.weapon)}</span></div>`;
		html += `<div class="equip-slot-line"><span class="equip-slot-text">${this._spriteIcon('item_12.png')}${t('armor')}: ${armText}</span><span class="equip-slot-actions">${renderInlineBtns('armor', this.player.equipment.armor)}</span></div>`;
		html += `<div class="equip-slot-line"><span class="equip-slot-text">${this._spriteIcon('item_01.png')}${t('amulet')}: ${amuText}</span><span class="equip-slot-actions">${renderInlineBtns('amulet', this.player.equipment.amulet)}</span></div>`;

		// Show set bonus (2pc = 50%, 3pc = 100%, any rarity)
		const setBonus = this.getActiveSetBonus();
		if (setBonus) {
			const bonusTitle = typeof localizeTerm === 'function' ? localizeTerm(setBonus.name) : setBonus.name;
			const statsSummary = (typeof this.formatSetEffects === 'function') ? this.formatSetEffects(setBonus.effects) : '';
			html += `<hr/><div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 10px; border-radius: 6px; color: white; margin: 8px 0;"><strong>⚡ ${t('setBonus')} (${setBonus.pieces}/3): ${bonusTitle}</strong><br/>${statsSummary}</div>`;
		}

		html += this._formatSetProgress();
		// Sekhmet's Forge entry lives under the hero info (1.1.60 rotating
		// cube); no duplicate button inside the bag panel.
		const bagPotionDesc = (typeof App !== 'undefined' && typeof App.getPotionDescription === 'function')
			? App.getPotionDescription()
			: '藥水：倒下時自動消耗一瓶，滿血復活，平常不需要自己使用。';
		html += `<hr/><div class="equip-section-head">${this._spriteIcon('item_09.png')}<strong>${t('inventory')}</strong> <span class="equip-bag-resources"><span data-potion-info="1" role="button" tabindex="0" title="${bagPotionDesc}">${this._spriteIcon('item_07.png')}×${this.player.potions || 0}</span> &nbsp;${this._spriteIcon('item_15.png')}${this.player.gold || 0}</span></div>`;
		let shown = 0;

		for (let i = 0; i < inv.length; i++) {
			const it = inv[i];
			const itemSlot = (typeof this._inferSlot === 'function') ? this._inferSlot(it) : it.slot;
			if (filterSlot && itemSlot !== filterSlot) continue;
			shown++;
			const disp = this.formatItem(it) || `${it.name}`;
			const rarityLbl = this._getRarityText(it.rarity);
			const diffHtml = (typeof this.formatItemDiff === 'function') ? this.formatItemDiff(it) : '';
			html += `
				<div class="equip-inv-item">
					<div class="equip-inv-top">
						<span>${shown}. ${disp} <small class="equip-rarity-tag">(${rarityLbl})</small></span>
						<button data-idx="${i}" class="equip-now">${t('equip')}</button>
					</div>
					${diffHtml}
				</div>
			`;
		}

		if (shown === 0) html += `<div>${t('noMatchingItems')}</div>`;
		content.innerHTML = (typeof App !== 'undefined' && typeof App.replaceVisibleEmojis === 'function')
			? App.replaceVisibleEmojis(html) : html;
		let backdrop = document.getElementById('equipment-modal-backdrop');
		if (!backdrop) {
			backdrop = document.createElement('div');
			backdrop.id = 'equipment-modal-backdrop';
			backdrop.className = 'egypt-modal-backdrop';
			backdrop.addEventListener('click', () => {
				panel.style.display = 'none';
				backdrop.style.display = 'none';
			});
			document.body.appendChild(backdrop);
		}
		if (panel.parentNode !== document.body) {
			document.body.appendChild(panel);
		}
		backdrop.style.display = 'block';
		panel.style.display = 'block';
		panel.style.position = 'fixed';
		panel.style.left = '50%';
		panel.style.top = '50%';
		panel.style.transform = 'translate(-50%, -50%)';
		panel.style.zIndex = '9500';

		const game = this;

		// Bind equip buttons immediately (no 50ms delay that can cause double-click races)
		Array.from(content.querySelectorAll('.equip-now')).forEach(b => {
			b.addEventListener('click', () => {
				const idx = parseInt(b.getAttribute('data-idx'));
				game.equipItem(idx);
				game.showEquipmentPanel(filterSlot);
			});
		});

		// Inline unequip/equip buttons
		Array.from(content.querySelectorAll('.unequip-inline')).forEach(b => {
			b.addEventListener('click', () => {
				const slot = b.getAttribute('data-slot');
				game.unequipItem(slot);
				game.showEquipmentPanel(filterSlot);
			});
		});

		Array.from(content.querySelectorAll('.open-equip-inline')).forEach(b => {
			b.addEventListener('click', () => {
				const slot = b.getAttribute('data-slot');
				game.showEquipmentPanel(slot);
			});
		});
	},

	/**
	 * Remove any active story/choice modal backdrop cleanly
	 */
	_closeStoryModal() {
		const existingBackdrop = document.getElementById('story-modal-backdrop');
		if (existingBackdrop && existingBackdrop.parentNode) {
			existingBackdrop.parentNode.removeChild(existingBackdrop);
		}
		const existingLegacy = document.getElementById('encounter-choice-panel');
		if (existingLegacy && existingLegacy.parentNode) {
			existingLegacy.parentNode.removeChild(existingLegacy);
		}
	},

	/**
	 * Show upgraded Ancient Egyptian Story / Choice Card dialog
	 * Backwards-compatible with legacy showChoicePanel(title, choices, callback)
	 * @param {string} title - Dialog title
	 * @param {Array} choices - Array of {id, label, icon?, hint?, costText?, tag?, tagType?, disabled?, disabledReason?}
	 * @param {Function} callback - Callback receiving chosen id
	 * @param {Object} [options] - Optional { icon, badge, subtitle, narrative, statusHint, keepOpenOnSelect }
	 */
	showChoicePanel(title, choices, callback, options = {}) {
		// Disable movement buttons while player decides.
		// Mark story state so branch events defer until the choice resolves
		// and movement stays locked (legacy panels used to skip this).
		this.inStoryEvent = true;
		DOMRefs.disableMovement();
		this._closeStoryModal();

		const loc = (txt) => (typeof localizeText === 'function' && typeof txt === 'string') ? localizeText(txt) : (txt || '');
		const locTitle = loc(title);
		const icon = options.icon || '🏜️';
		const badge = options.badge ? loc(options.badge) : '';
		const subtitle = options.subtitle ? loc(options.subtitle) : '';
		const narrative = options.narrative ? loc(options.narrative) : '';
		const statusHint = options.statusHint ? loc(options.statusHint) : '';

		const backdrop = document.createElement('div');
		backdrop.id = 'story-modal-backdrop';
		backdrop.className = 'story-modal-backdrop';

		const panel = document.createElement('div');
		panel.id = 'encounter-choice-panel';
		panel.className = 'story-card-panel';

		const choicesHtml = choices.map((choice, idx) => {
			const locLabel = loc(choice.label);
			const choiceIcon = choice.icon || ['✦', '❖', '◈', '☥'][idx % 4];
			const hintHtml = choice.hint ? `<div class="story-choice-hint">${loc(choice.hint)}</div>` : '';
			const tags = [];
			if (choice.tag) {
				const tType = choice.tagType || 'default';
				tags.push(`<span class="story-tag story-tag-${tType}">${loc(choice.tag)}</span>`);
			}
			if (choice.costText) {
				tags.push(`<span class="story-tag story-tag-cost">${loc(choice.costText)}</span>`);
			}
			if (choice.disabled && choice.disabledReason) {
				tags.push(`<span class="story-tag story-tag-locked">🔒 ${loc(choice.disabledReason)}</span>`);
			}
			const tagsHtml = tags.length ? `<div class="story-choice-tags">${tags.join('')}</div>` : '';
			const disabledAttr = choice.disabled ? 'disabled' : '';
			const disabledClass = choice.disabled ? ' is-disabled' : '';

			return `
				<button type="button" class="choice-btn story-choice-btn${disabledClass}" data-choice-id="${choice.id}" ${disabledAttr}>
					<span class="story-choice-icon">${choiceIcon}</span>
					<span class="story-choice-body">
						<span class="story-choice-label">${locLabel}</span>
						${hintHtml}
						${tagsHtml}
					</span>
				</button>
			`;
		}).join('');

		const scenerySrc = this._resolveEventScenery(locTitle, badge, icon, options.scenery);
		const _fmtStory = (s) => (typeof App !== 'undefined' && typeof App.replaceVisibleEmojis === 'function')
			? App.replaceVisibleEmojis(s)
			: s;
		panel.innerHTML = _fmtStory(`
			<div class="story-card-ornament">𓂀 ──── ☥ ──── 𓂀</div>
			${badge ? `<div class="story-card-badge">${badge}</div>` : ''}
			<div class="event-scenery-banner"><img class="event-scenery-img" src="${scenerySrc}" alt=""></div>
			<h2 class="story-card-title">${locTitle}</h2>
			${subtitle ? `<div class="story-card-subtitle">${subtitle}</div>` : ''}
			${narrative ? `<div class="story-card-narrative">${narrative.replace(/\n/g, '<br>')}</div>` : ''}
			${statusHint ? `<div class="story-card-status-hint">${statusHint}</div>` : ''}
			<div class="story-choice-list">
				${choicesHtml}
			</div>
		`);

		backdrop.appendChild(panel);
		document.body.appendChild(backdrop);
		panel.scrollTop = 0;

		// Bind choice button events
		const choiceBtns = panel.querySelectorAll('.story-choice-btn');
		choiceBtns.forEach(btn => {
			btn.addEventListener('click', () => {
				if (btn.disabled) return;
				const choiceId = btn.getAttribute('data-choice-id');
				if (!options.keepOpenOnSelect) {
					this._closeStoryModal();
					this.inStoryEvent = false;
					DOMRefs.enableMovement();
				}
				if (callback) {
					callback(choiceId);
				}
				// Settle branches deferred while this panel was open, unless the
				// choice started a battle / another story / a shop.
				if (!options.keepOpenOnSelect && !this.inBattle && !this.inStoryEvent && !this.inShop
					&& Array.isArray(this._pendingStoryBranches) && this._pendingStoryBranches.length > 0
					&& typeof this.handleBranchEvents === 'function') {
					const pendingBranches = this._pendingStoryBranches;
					this._pendingStoryBranches = null;
					this.handleBranchEvents(pendingBranches, 'afterStory');
					if (typeof this.updateStatus === 'function') this.updateStatus();
				}
			});
		});
	},

	/**
	 * Show an interactive multi-stage Egyptian story scene
	 * @param {Object} config - { icon, badge, title, subtitle, narrative, statusHint, choices, onChoose }
	 */
	showStoryScene(config) {
		this.inStoryEvent = true;
		this.showChoicePanel(
			config.title,
			config.choices,
			(choiceId) => {
				if (config.onChoose) {
					config.onChoose(choiceId);
				}
			},
			{
				icon: config.icon || '📜',
				badge: config.badge || '',
				subtitle: config.subtitle || '',
				narrative: config.narrative || '',
				statusHint: config.statusHint || '',
				keepOpenOnSelect: true
			}
		);
	},

	/**
	 * Show story outcome card inside the papyrus modal with reward/consequence pills
	 * @param {Object} config - { icon, badge, title, narrative, effects: [{text, tone}], buttonLabel, onContinue }
	 */
	showStoryOutcome(config) {
		if (typeof this.updateStatus === 'function') this.updateStatus();
		DOMRefs.disableMovement();
		this._closeStoryModal();

		const backdrop = document.createElement('div');
		backdrop.id = 'story-modal-backdrop';
		backdrop.className = 'story-modal-backdrop';

		const panel = document.createElement('div');
		panel.id = 'encounter-choice-panel';
		panel.className = 'story-card-panel story-outcome-panel';

		const loc = (txt) => (typeof localizeText === 'function' && typeof txt === 'string') ? localizeText(txt) : (txt || '');
		const effects = Array.isArray(config.effects) ? config.effects : [];
		const effectsHtml = effects.length ? `
			<div class="story-effect-pills">
				${effects.map(e => `<span class="story-effect-pill tone-${e.tone || 'neutral'}">${loc(e.text)}</span>`).join('')}
			</div>
		` : '';

		const defaultBtn = (typeof currentLanguage !== 'undefined' && currentLanguage === 'en')
			? 'Continue Journey'
			: ((typeof currentLanguage !== 'undefined' && currentLanguage === 'fr') ? 'Poursuivre le voyage' : '繼續旅程');
		const btnLabel = config.buttonLabel ? loc(config.buttonLabel) : defaultBtn;

		const outcomeScenery = this._resolveEventScenery(config.title, config.badge, config.icon, config.scenery);
		const _fmtOutcome = (s) => (typeof App !== 'undefined' && typeof App.replaceVisibleEmojis === 'function')
			? App.replaceVisibleEmojis(s)
			: s;
		panel.innerHTML = _fmtOutcome(`
			<div class="story-card-ornament">𓂀 ──── ☥ ──── 𓂀</div>
			${config.badge ? `<div class="story-card-badge">${loc(config.badge)}</div>` : ''}
			<div class="event-scenery-banner"><img class="event-scenery-img" src="${outcomeScenery}" alt=""></div>
			<h2 class="story-card-title">${loc(config.title || '')}</h2>
			<div class="story-card-narrative">${loc(config.narrative || '').replace(/\n/g, '<br>')}</div>
			${effectsHtml}
			<div class="story-outcome-actions">
				<button type="button" class="story-continue-btn">${btnLabel}</button>
			</div>
		`);

		backdrop.appendChild(panel);
		document.body.appendChild(backdrop);
		panel.scrollTop = 0;

		const btn = panel.querySelector('.story-continue-btn');
		btn.addEventListener('click', () => {
			this._closeStoryModal();
			if (config.onContinue) {
				config.onContinue();
			} else {
				this.inStoryEvent = false;
				DOMRefs.enableMovement();
				this.updateStatus();
				if (!this.inBattle && !this.inShop && !this.currentDirections) {
					this.generateDirectionHints();
				}
			}
			// Run branch events deferred while the story modal was open
			if (!this.inStoryEvent && !this.inBattle && Array.isArray(this._pendingStoryBranches)
				&& this._pendingStoryBranches.length > 0 && typeof this.handleBranchEvents === 'function') {
				const pendingBranches = this._pendingStoryBranches;
				this._pendingStoryBranches = null;
				this.handleBranchEvents(pendingBranches);
				this.updateStatus();
			}
		});
	},

	/**
	 * Show pyramid entrance choice dialog
	 */
	showPyramidChoice() {
		// Disable movement buttons
		DOMRefs.disableMovement();

		const game = this;

		// Create choice dialog
		const panel = document.createElement('div');
		panel.id = 'pyramid-choice-panel';
		panel.style.cssText = `
			position: fixed;
			top: 50%;
			left: 50%;
			transform: translate(-50%, -50%);
			background: linear-gradient(180deg, #fff9e6, #ffe4b3);
			border: 3px solid #d4a855;
			border-radius: 12px;
			padding: 24px;
			box-shadow: 0 8px 24px rgba(0,0,0,0.3);
			z-index: 100;
			min-width: 350px;
			text-align: center;
		`;

		const _fmtPyr = (x) => (typeof App !== 'undefined' && typeof App.replaceVisibleEmojis === 'function') ? App.replaceVisibleEmojis(x) : x;
		panel.innerHTML = _fmtPyr(`
			<div class="event-scenery-banner"><img class="event-scenery-img" src="images/sprites/scenery_00.png" alt=""></div>
			<h2 style="color: #8b4513; margin-top: 0;">${t('pyramidExploration')}</h2>
			<p style="font-size: 1.1em; line-height: 1.6;">
				${t('pyramidDanger')}
			</p>
			<div style="background: #fff; padding: 12px; border-radius: 6px; margin: 12px 0; border: 1px solid #ddd;">
				<strong>${t('pyramidInfo').split(':')[0]}:</strong><br>
				✦ 8 ${t('steps')}<br>
				✦ ${t('hp')} x${(3 + this.difficulty * 0.5).toFixed(1)}, ${t('attack')} x${(2.5 + this.difficulty * 0.3).toFixed(1)}<br>
				${(() => {
					// Compute dynamic multipliers shown to the player
					// Only show pyramid-specific bonus multipliers (not map multiplier)
					const pyramidMultiplier = (typeof Config !== 'undefined' && Config.BATTLE && Config.BATTLE.PYRAMID_XP_MULTIPLIER) ? Config.BATTLE.PYRAMID_XP_MULTIPLIER : 1;
					const playthroughs = parseInt(localStorage.getItem('egypt_playthroughs') || '0', 10) || 0;
					const ngPlusRewardMultiplier = playthroughs > 0 ? (1.0 + (playthroughs * 0.3)) : 1.0;
					// Display only pyramid bonus multipliers (excluding map multiplier which applies everywhere)
					const xpMult = (pyramidMultiplier * ngPlusRewardMultiplier);
					const goldMult = (pyramidMultiplier * ngPlusRewardMultiplier);
					return `✦ ${t('xp')} x${xpMult.toFixed(1)}<br>✦ ${t('gold')} x${goldMult.toFixed(1)}<br>`;
				})()}
			</div>
			${this._formatSetProgress()}
			<div style="display: flex; gap: 12px; justify-content: center; margin-top: 20px;">
				<button id="pyramid-enter-btn" style="
					padding: 12px 24px;
					font-size: 1.1em;
					background: linear-gradient(180deg, #e8b44c, #d4a02e);
					color: white;
					border: none;
					border-radius: 6px;
					cursor: pointer;
					font-weight: bold;
					box-shadow: 0 2px 6px rgba(0,0,0,0.2);
				">⚔️ ${t('enterPyramid').replace('⚡ ', '')}</button>
				<button id="pyramid-decline-btn" style="
					padding: 12px 24px;
					font-size: 1.1em;
					background: linear-gradient(180deg, #999, #777);
					color: white;
					border: none;
					border-radius: 6px;
					cursor: pointer;
					font-weight: bold;
					box-shadow: 0 2px 6px rgba(0,0,0,0.2);
				">🚶 ${t('close')}</button>
			</div>
		`);

		document.body.appendChild(panel);

		// Bind button events
		const enterBtn = document.getElementById('pyramid-enter-btn');
		if (enterBtn) {
			enterBtn.addEventListener('click', () => {
				game.enterPyramid();
				document.body.removeChild(panel);
				// Clear pending boss battle flag when entering pyramid
				game.pendingBossBattle = false;
			});
		}

		const declineBtn = document.getElementById('pyramid-decline-btn');
		if (declineBtn) {
			declineBtn.addEventListener('click', () => {
				showMessage(t('declinePyramid'));
				document.body.removeChild(panel);
				// Check if boss battle was pending (last step of map)
				if (game.pendingBossBattle) {
					game.pendingBossBattle = false;
					game.battle('boss');
				} else {
					DOMRefs.enableMovement();
				}
			});
		}
	},

	/**
	 * Show class / bloodline selection at game start
	 * @param {Array} avail - array of available class ids (e.g., ['mage','warrior'])
	 * @param {Function} callback - optional callback ({class, bloodline})
	 */
	showBloodlineStart(avail, callback) {
		const pts = parseInt(localStorage.getItem('egypt_playthroughs') || '0', 10) || 0;
		const CLASS_DEFS = {
			mage: { id: 'mage', name: t('class_mage'), desc: t('class_mage_desc'), unlock: 'normal', ngBonus: t('class_mage_bonus') },
			warrior: { id: 'warrior', name: t('class_warrior'), desc: t('class_warrior_desc'), unlock: 'normal', ngBonus: t('class_warrior_bonus') },
			archer: { id: 'archer', name: t('class_archer'), desc: t('class_archer_desc'), unlock: 'normal', ngBonus: t('class_archer_bonus') },
			desert_mage: { id: 'desert_mage', name: t('class_desert_mage'), desc: t('class_desert_mage_desc'), unlock: 'ngplus', ngBonus: t('class_desert_mage_bonus') }
		};

		// Build modal
		const panel = document.createElement('div');
		panel.id = 'bloodline-start-panel';
		panel.style.cssText = `position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.6);z-index:1000;`;

		const modeToggle = (pts > 0) ? `
			<div style="display:flex;gap:12px;margin-bottom:12px;align-items:center;justify-content:center;">
				<label><input type="radio" name="ngmode" value="normal" checked> ${t('modeNormal')}</label>
				<label><input type="radio" name="ngmode" value="ngplus"> ${t('modeNGPlus', { run: pts + 1 })}</label>
			</div>
		` : '';

		const _fmtCls = (x) => (typeof App !== 'undefined' && typeof App.replaceVisibleEmojis === 'function') ? App.replaceVisibleEmojis(x) : x;
		panel.innerHTML = _fmtCls(`
			<div style="background:#fff;padding:18px;border-radius:10px;min-width:280px;max-width:90vw;box-shadow:0 8px 30px rgba(0,0,0,0.3);overflow-x:hidden;">
				<h2 style="margin-top:0;font-size:1.3em;">🔰 ${t('choose_class_title')}</h2>
				${pts > 0 ? `<div class="small" style="margin-bottom:8px;color:#666;">${t('level_detection_ng', { pts })}</div>` : `<div class="small" style="margin-bottom:10px;color:#8b6914;">${t('ngplusBannerNote')}</div>`}
				${modeToggle}
				<div id="class-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;max-width:100%;"></div>
				<div style="text-align:center;margin-top:12px;"><button id="bloodline-start-close" style="padding:8px 16px">${t('cancel')}</button></div>
			</div>
		`);

		document.body.appendChild(panel);

		const grid = panel.querySelector('#class-grid');
		function renderGrid(mode){
			grid.innerHTML = '';
			const modeIsNG = (mode === 'ngplus');
			const unlockReq = { mage: 1, warrior: 2, archer: 3 };
			const all = Object.values(CLASS_DEFS);
			const candidates = all.filter(c => {
				if (c.unlock === 'ngplus' && !modeIsNG) return false;
				if (c.id === 'mage' || c.id === 'warrior' || c.id === 'archer') return true;
				if (c.id === 'desert_mage' && modeIsNG) return true;
				if (!modeIsNG && !avail.includes(c.id)) return false;
				return true;
			});
			candidates.forEach(c => {
				const card = document.createElement('div');
				const allowed = (c.unlock !== 'ngplus') || modeIsNG || pts >= 1;
				card.style.cssText = 'position:relative;display:flex;flex-direction:column;justify-content:space-between;width:100%;min-width:130px;padding:12px;border-radius:8px;border:1px solid #ddd;background:' + (allowed ? '#fff' : '#f7f5f0') + ';box-sizing:border-box;';

				const lockBadgeHtml = !allowed
					? `<span style="display:inline-block;background:rgba(90,70,40,0.85);color:#fff;padding:2px 7px;border-radius:10px;font-size:11px;font-weight:normal;">🔒 ${t('notUnlocked')}</span>`
					: '';

				card.innerHTML = _fmtCls(`
					<div>
						<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;">
							<span style="font-weight:700;font-size:0.95em;">${c.name}</span>
							${lockBadgeHtml}
						</div>
						<div class="small" style="margin:4px 0;color:#444;font-size:0.85em;line-height:1.35;">${c.desc}</div>
						<div style="font-size:11px;color:#666;line-height:1.25;margin-top:4px;">${c.ngBonus || ''}</div>
					</div>
					<div style="text-align:center;margin-top:10px"><button class="choose-class" data-class="${c.id}" style="padding:6px 12px;font-size:0.9em;"${allowed ? '' : ' disabled'}>${t('select_button')}</button></div>
				`);
				grid.appendChild(card);
			});
		};

		// Initial render
		renderGrid('normal');

		// Mode toggle listener
		if (pts > 0) {
			panel.querySelectorAll('input[name="ngmode"]').forEach(r => {
				r.addEventListener('change', (e) => {
					renderGrid(e.target.value);
				});
			});
		}

		// Choose handler
		panel.addEventListener('click', (ev) => {
			const btn = ev.target.closest('.choose-class');
			if (btn) {
				const cls = btn.getAttribute('data-class');
				// delegate to showBloodlineForClass which will open bloodline modal
				document.body.removeChild(panel);
				if (typeof this.showBloodlineForClass === 'function') {
					this.showBloodlineForClass(cls, (chosen) => {
						if (callback) callback(chosen);
					});
				} else {
					// Fallback: persist simple selection
					this.player.selectedClass = cls;
					if (typeof this.saveGame === 'function') this.saveGame();
					if (callback) callback({ class: cls });
				}
			}
		});

		// Close button
		const closeBtn = document.getElementById('bloodline-start-close');
		if (closeBtn) closeBtn.addEventListener('click', () => { document.body.removeChild(panel); DOMRefs.enableMovement(); });
	},

	/**
	 * Show bloodline selection for a chosen class
	 * Delegates to Bloodline.generateOptionsForClass if available
	 */
	showBloodlineForClass(cls, callback) {
		if (typeof Bloodline !== 'undefined' && typeof Bloodline.generateOptionsForClass === 'function') {
			const opts = Bloodline.generateOptionsForClass(cls);
			// reuse existing bloodline modal if available
			try {
				if (window.openLocalBloodlineModal) {
					window.openLocalBloodlineModal(cls);
					// openLocalBloodlineModal will call into save handlers in test harness
					if (callback) callback({ class: cls });
					return;
				}
			} catch (e) { /* ignore */ }
			// Otherwise show a minimal modal
			const panel = document.createElement('div');
			panel.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.6);z-index:1000;';
			const clsLabel = t(`class_${cls}`) !== `class_${cls}` ? t(`class_${cls}`) : cls;
			panel.innerHTML = `<div style="background:#fff;padding:16px;border-radius:8px;min-width:320px;">` +
				`<h3 style="margin:0 0 8px 0">${t('choose_bloodline', { cls: clsLabel })}</h3><div id="bloodline-opts" style="display:flex;gap:10px;flex-wrap:wrap;"></div><div style="text-align:center;margin-top:12px"><button id="bloodline-cancel">${t('cancel')}</button></div></div>`;
			document.body.appendChild(panel);
			const optsEl = panel.querySelector('#bloodline-opts');
			const TIER_LABELS = { common: t('tier_common'), fine: t('tier_fine'), rare: t('tier_rare'), epic: t('tier_epic'), legendary: t('tier_legendary') };
			opts.forEach(o => {
				const card = document.createElement('div');
				// apply tier class so CSS accent (border-left) and badge color show
				card.className = 'bloodline-card tier-' + (o.tier || 'common');
				card.style.cssText = 'width:160px;padding:10px;border-radius:6px;background:#fff;';
				const tierText = TIER_LABELS[o.tier] || (o.tier ? o.tier.toUpperCase() : '');
				card.innerHTML = `
					<div class='bloodline-header'>
						<span class='bloodline-star'>★</span>
						<div class='bloodline-name'>${(typeof Bloodline !== 'undefined' && Bloodline.getName) ? Bloodline.getName(o) : o.name}</div>
						<div style='margin-left:auto'><span class='bloodline-tier tier-${o.tier}'>${tierText}</span></div>
					</div>
					<div class="small" style='margin:8px 0'>${(typeof Bloodline !== 'undefined' && Bloodline.getDesc) ? Bloodline.getDesc(o) : o.description}</div>
					<div style="text-align:center;margin-top:8px"><button class="choose-bl">${t('select_button')}</button></div>`;
				card.querySelector('.choose-bl').addEventListener('click', () => {
					try { 
						this.player.selectedClass = cls;
						this.player.bloodline = o;
						if (typeof this.applyBloodlineModifiers === 'function') this.applyBloodlineModifiers(o);
						// apply class bonuses (e.g., mage mana pool)
						if (typeof this.applyClassBonuses === 'function') this.applyClassBonuses(cls);
						if (typeof this.saveGame === 'function') this.saveGame(); 
					} catch (e) {}
					document.body.removeChild(panel);
					if (callback) callback({ class: cls, bloodline: o });
				});
				optsEl.appendChild(card);
			});
			const cancel = panel.querySelector('#bloodline-cancel');
			if (cancel) cancel.addEventListener('click', () => { document.body.removeChild(panel); if (callback) callback(null); });
			return;
		}
		// Fallback: if no Bloodline generator, try test harness fallback
		if (typeof window.openLocalBloodlineModal === 'function') {
			try { window.openLocalBloodlineModal(cls); if (callback) callback({ class: cls }); return; } catch (e) { /* ignore */ }
		}
		// Final fallback: accept class immediately
		this.player.selectedClass = cls;
		if (typeof this.applyClassBonuses === 'function') this.applyClassBonuses(cls);
		if (typeof this.saveGame === 'function') this.saveGame();
		if (callback) callback({ class: cls });
	},

	/**
	 * Show Egyptian Adventure Run Summary / Stats Card Modal
	 * @param {'live'|'gameover'|'victory'} mode
	 */
	showRunSummary(mode = 'live') {
		const prev = document.getElementById('run-summary-backdrop');
		if (prev && prev.parentNode) prev.parentNode.removeChild(prev);

		const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
		const L = (key) => {
			const map = {
				title_live:     { 'zh-TW': '🏆 冒險戰績卡', 'en': '🏆 Adventure Summary', 'fr': '🏆 Bilan d\'aventure' },
				title_gameover: { 'zh-TW': '💀 旅途終點・冒險戰績', 'en': '💀 Journey Ended — Summary', 'fr': '💀 Fin du voyage — Bilan' },
				title_victory:  { 'zh-TW': '👑 征服沙漠・榮耀戰績', 'en': '👑 Desert Conquered — Summary', 'fr': '👑 Désert conquis — Bilan' },
				level:          { 'zh-TW': '角色等級', 'en': 'Hero Level', 'fr': 'Niveau' },
				mapDiff:        { 'zh-TW': '目前地圖', 'en': 'Map Tier', 'fr': 'Carte' },
				steps:          { 'zh-TW': '探索總步數', 'en': 'Total Steps', 'fr': 'Pas totaux' },
				defeated:       { 'zh-TW': '擊敗敵人', 'en': 'Enemies Defeated', 'fr': 'Ennemis vaincus' },
				bosses:         { 'zh-TW': '菁英 / 頭目', 'en': 'Elites / Bosses', 'fr': 'Élites / Boss' },
				maxCombo:       { 'zh-TW': '最高連擊', 'en': 'Best Combo', 'fr': 'Meilleur Combo' },
				pyramids:       { 'zh-TW': '通關金字塔', 'en': 'Pyramids Cleared', 'fr': 'Pyramides finies' },
				playthroughs:   { 'zh-TW': '完成周目數', 'en': 'Completed Runs', 'fr': 'Parties finies' },
				gold:           { 'zh-TW': '目前金幣', 'en': 'Current Gold', 'fr': 'Or actuel' },
				gearTitle:      { 'zh-TW': '🛡️ 目前裝備配置', 'en': '🛡️ Equipped Loadout', 'fr': '🛡️ Équipement actuel' },
				setActive:      { 'zh-TW': '套裝加成', 'en': 'Set Bonus', 'fr': 'Bonus d\'ensemble' },
				close:          { 'zh-TW': '返回冒險', 'en': 'Close', 'fr': 'Fermer' },
				restart:        { 'zh-TW': '🔄 重新開始冒險', 'en': '🔄 Start New Adventure', 'fr': '🔄 Nouvelle aventure' }
			};
			return (map[key] && (map[key][lang] || map[key]['en'])) || key;
		};

		const st = (this.player && this.player.stats) || {};
		const pts = parseInt(localStorage.getItem('egypt_playthroughs') || '0', 10) || 0;
		const setBonus = (typeof this.getActiveSetBonus === 'function') ? this.getActiveSetBonus() : null;
		const titleKey = mode === 'gameover' ? 'title_gameover' : (mode === 'victory' ? 'title_victory' : 'title_live');

		const backdrop = document.createElement('div');
		backdrop.id = 'run-summary-backdrop';
		const _fmtSummary = (s) => (typeof App !== 'undefined' && typeof App.replaceVisibleEmojis === 'function')
			? App.replaceVisibleEmojis(s)
			: s;
		backdrop.className = 'run-summary-backdrop';
		backdrop.innerHTML = _fmtSummary(`
			<div class="run-summary-card">
				<div class="run-summary-head">
					<h2>${L(titleKey)}</h2>
					<button type="button" class="run-summary-x" id="runSummaryCloseX" aria-label="Close">✕</button>
				</div>
				<div class="run-summary-grid">
					<div class="run-stat-tile"><span class="run-stat-lbl">${L('level')}</span><strong>Lv.${this.player.level}</strong></div>
					<div class="run-stat-tile"><span class="run-stat-lbl">${L('mapDiff')}</span><strong>Lv.${this.difficulty}</strong></div>
					<div class="run-stat-tile"><span class="run-stat-lbl">${L('steps')}</span><strong>${st.stepsTaken || 0}</strong></div>
					<div class="run-stat-tile"><span class="run-stat-lbl">${L('defeated')}</span><strong>${st.defeated || 0}</strong></div>
					<div class="run-stat-tile"><span class="run-stat-lbl">${L('bosses')}</span><strong>${st.elitesDefeated || 0} / ${st.bossesDefeated || 0}</strong></div>
					<div class="run-stat-tile"><span class="run-stat-lbl">${L('maxCombo')}</span><strong>x${st.maxCombo || 0}</strong></div>
					<div class="run-stat-tile"><span class="run-stat-lbl">${L('pyramids')}</span><strong>${st.pyramidsCleared || 0}</strong></div>
					<div class="run-stat-tile"><span class="run-stat-lbl">${L('playthroughs')}</span><strong>${pts}</strong></div>
				</div>
				<div class="run-summary-gear">
					<div class="run-summary-gear-title">${L('gearTitle')} (${L('gold')}: ${this.player.gold})</div>
					<div>${t('weapon')}: ${this.player.equipment.weapon ? this.formatItem(this.player.equipment.weapon) : t('none')}</div>
					<div>${t('armor')}: ${this.player.equipment.armor ? this.formatItem(this.player.equipment.armor) : t('none')}</div>
					<div>${t('amulet')}: ${this.player.equipment.amulet ? this.formatItem(this.player.equipment.amulet) : t('none')}</div>
					${setBonus ? `<div class="run-summary-set">⚡ ${L('setActive')}: ${typeof localizeTerm === 'function' ? localizeTerm(setBonus.name) : setBonus.name} (${setBonus.pieces}/3) — ${typeof this.formatSetEffects === 'function' ? this.formatSetEffects(setBonus.effects) : ''}</div>` : ''}
				</div>
				${(typeof Batch3 !== 'undefined' && Batch3.ngPlusHtml) ? Batch3.ngPlusHtml(this) : ''}
				<div class="run-summary-actions">
					${mode === 'gameover' ? `<button type="button" class="run-summary-btn primary" id="runSummaryRestartBtn">${L('restart')}</button>` : ''}
					<button type="button" class="run-summary-btn" id="runSummaryCloseBtn">${L('close')}</button>
				</div>
			</div>
		`);
		document.body.appendChild(backdrop);

		const close = () => { if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop); };
		backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
		document.getElementById('runSummaryCloseX').addEventListener('click', close);
		document.getElementById('runSummaryCloseBtn').addEventListener('click', close);
		const restartBtn = document.getElementById('runSummaryRestartBtn');
		if (restartBtn) {
			restartBtn.addEventListener('click', () => window.location.reload());
		}
	},

	/**
	 * Show Map Completion Victory Modal before advancing to next map (Phase 7)
	 */
	showMapCompleteModal() {
		const prev = document.getElementById('map-complete-backdrop');
		if (prev && prev.parentNode) prev.parentNode.removeChild(prev);

		const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
		const L = (m) => m[lang] || m['zh-TW'];
		const ms = this._mapSummary || { battlesWon: 0, goldEarned: 0, expEarned: 0, droppedItems: [] };
		const itemsList = (Array.isArray(ms.droppedItems) && ms.droppedItems.length > 0)
			? ms.droppedItems.join('、')
			: L({ 'zh-TW': '無', 'en': 'None', 'fr': 'Aucun' });

		const backdrop = document.createElement('div');
		backdrop.id = 'map-complete-backdrop';
		backdrop.className = 'run-summary-backdrop';
		const _fmtMap = (s) => (typeof App !== 'undefined' && typeof App.replaceVisibleEmojis === 'function')
			? App.replaceVisibleEmojis(s) : s;

		backdrop.innerHTML = _fmtMap(`
			<div class="run-summary-card">
				<div class="run-summary-head">
					<h2>👑 ${L({ 'zh-TW': '成功走出沙漠！', 'en': 'Desert Cleared!', 'fr': 'Désert traversé !' })}</h2>
				</div>
				<p style="margin:6px 0 12px; font-weight:bold; color:#8b4513;">
					${L({ 'zh-TW': '成功走出沙漠，進入下一張地圖，難度提升！', 'en': 'You escaped the desert! Advancing to the next map with higher difficulty!', 'fr': 'Vous avez quitté le désert ! Passage à la carte suivante, difficulté accrue !' })}
				</p>
				<div class="run-summary-grid">
					<div><span>${L({ 'zh-TW': '本圖步數', 'en': 'Map Steps', 'fr': 'Pas sur la carte' })}</span><strong>${this.map_steps || 40}/${this.map_goal || 40}</strong></div>
					<div><span>${L({ 'zh-TW': '戰鬥勝場', 'en': 'Battles Won', 'fr': 'Combats gagnés' })}</span><strong>${ms.battlesWon || 0}</strong></div>
					<div><span>${L({ 'zh-TW': '獲得金幣', 'en': 'Gold Earned', 'fr': 'Or gagné' })}</span><strong>+${ms.goldEarned || 0}</strong></div>
					<div><span>${L({ 'zh-TW': '獲得經驗', 'en': 'EXP Earned', 'fr': 'EXP gagnée' })}</span><strong>+${ms.expEarned || 0}</strong></div>
				</div>
				<div class="run-summary-gear" style="margin-top:10px;">
					<div class="run-summary-sub">🎁 ${L({ 'zh-TW': '掉落裝備清單', 'en': 'Dropped Gear', 'fr': 'Équipement obtenu' })}</div>
					<div style="font-size:0.9em; line-height:1.5;">${itemsList}</div>
				</div>
				<div style="margin-top:10px; padding:8px; background:#fff3cd; border:1px solid #e0c36a; border-radius:6px; font-size:0.88em; color:#6b4c00;">
					⚠️ ${L({ 'zh-TW': '護盾與暫時增益已重置', 'en': 'Shield and temporary buffs have been reset.', 'fr': 'Le bouclier et les bonus temporaires ont été réinitialisés.' })}
				</div>
				<div class="run-summary-actions" style="margin-top:14px;">
					<button id="mapCompleteNextBtn" class="run-summary-btn is-primary">${L({ 'zh-TW': '進入下一張地圖', 'en': 'Enter Next Map', 'fr': 'Carte suivante' })}</button>
				</div>
			</div>
		`);
		document.body.appendChild(backdrop);

		const nextBtn = document.getElementById('mapCompleteNextBtn');
		if (nextBtn) {
			nextBtn.addEventListener('click', () => {
				if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
				if (this.player) {
					this.player.shield = 0;
					this.player.temp_buffs = {};
				}
				this.godBlessing = false;
				this.divineTrial = false;
				this.revengeQuest = false;
				this.oasisBlessing = false;
				this.nextMap();
			});
		}
	},

	/**
	 * Show Egyptian Bloodline Awakening / Pyramid Ascension modal
	 * Weapon-driven with free style switching and cached rolls per style.
	 * @param {Object} options - { source: 'obelisk'|'pyramid', boosted: boolean, onDone: Function }
	 */
	showBloodlineAwakeningModal(options = {}) {
		if (typeof Bloodline === 'undefined' || typeof Bloodline.generateOptionsForClass !== 'function') {
			if (typeof options.onDone === 'function') options.onDone(null);
			return;
		}

		const prev = document.getElementById('bloodline-awaken-backdrop');
		if (prev && prev.parentNode) prev.parentNode.removeChild(prev);

		const source = options.source || 'obelisk';
		const boosted = !!options.boosted;
		const isPyramid = source === 'pyramid';
		const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
		const L = (m) => (m && (m[lang] || m['en'])) || '';

		const pts = parseInt(localStorage.getItem('egypt_playthroughs') || '0', 10) || 0;
		const weaponCls = (typeof Bloodline.getClassFromWeapon === 'function')
			? Bloodline.getClassFromWeapon(this.player)
			: null;
		const hasExisting = !!(this.player && this.player.bloodline);

		const styleList = [
			{ id: 'warrior', label: L({ 'zh-TW': '⚔️ 近戰', 'en': '⚔️ Melee', 'fr': '⚔️ Mêlée' }) },
			{ id: 'mage',    label: L({ 'zh-TW': '🪄 法術', 'en': '🪄 Arcane', 'fr': '🪄 Magie' }) },
			{ id: 'archer',  label: L({ 'zh-TW': '🏹 弓箭', 'en': '🏹 Archery', 'fr': '🏹 Arc' }) }
		];
		if (pts >= 1 || isPyramid) {
			styleList.push({
				id: 'desert_mage',
				label: L({ 'zh-TW': '🏜️ 沙漠巫師', 'en': '🏜️ Desert Mage', 'fr': '🏜️ Mage du désert' })
			});
		}

		const defaultCls = weaponCls
			|| (this.player && this.player.selectedClass && styleList.some(s => s.id === this.player.selectedClass) ? this.player.selectedClass : null)
			|| 'warrior';

		const TIER_LABELS = {
			common: t('tier_common'),
			fine: t('tier_fine'),
			rare: t('tier_rare'),
			epic: t('tier_epic'),
			legendary: t('tier_legendary')
		};

		const titleText = isPyramid
			? L({ 'zh-TW': '🔺 法老聖壇・血脈蛻變', 'en': '🔺 Pharaoh\'s Altar — Bloodline Ascension', 'fr': '🔺 Autel du Pharaon — Ascension de lignée' })
			: L({ 'zh-TW': '✨ 古神方尖碑・血脈覺醒', 'en': '✨ Ancient Obelisk — Bloodline Awakening', 'fr': '✨ Obélisque antique — Éveil de lignée' });

		const subtitleText = isPyramid
			? L({
				'zh-TW': '征服金字塔喚醒了更高階的古神之力！高品階血脈出現機率大幅提升，可依目前武器重塑血脈或保留原本血脈。',
				'en': 'Conquering the Pyramid awakened higher divine resonance! Boosted Rare/Epic/Legendary odds — reforge for your weapon or keep your current bloodline.',
				'fr': 'Conquérir la Pyramide éveille une résonance supérieure ! Chances accrues de rareté — reforgez selon votre arme ou gardez votre lignée.'
			})
			: (weaponCls
				? L({
					'zh-TW': '方尖碑感應到你手中的武器，喚醒了對應流派的古神血脈！你也可以先切換上方流派頁籤再挑選。',
					'en': 'The Obelisk resonates with your equipped weapon! You may also switch style tabs above before choosing.',
					'fr': 'L\'Obélisque résonne avec votre arme ! Vous pouvez aussi changer d\'onglet de style avant de choisir.'
				})
				: L({
					'zh-TW': '沙漠深處的古神方尖碑向你發出共鳴！請選擇一個戰鬥流派並覺醒專屬血脈。',
					'en': 'An ancient Obelisk in the dunes resonates with your spirit! Pick a combat style and awaken your bloodline.',
					'fr': 'Un obélisque antique résonne avec votre esprit ! Choisissez un style de combat et éveillez votre lignée.'
				}));

		const currentName = hasExisting
			? ((typeof Bloodline !== 'undefined' && Bloodline.getName) ? Bloodline.getName(this.player.bloodline) : this.player.bloodline.name)
			: '';
		const currentBadgeHtml = hasExisting
			? `<div class="bloodline-current-bar">
					<span>${L({ 'zh-TW': '目前血脈：', 'en': 'Current: ', 'fr': 'Actuelle : ' })}<strong>${currentName}</strong></span>
					<span class="bloodline-tier tier-${this.player.bloodline.tier || 'common'}">${TIER_LABELS[this.player.bloodline.tier] || ''}</span>
			   </div>`
			: '';

		const boostedPillHtml = boosted
			? `<span class="bloodline-boost-pill">⭐ ${L({ 'zh-TW': '金字塔高階機率 UP', 'en': 'Pyramid Boosted Odds', 'fr': 'Chances Pyramide +' })}</span>`
			: '';

		const skipLabel = hasExisting
			? L({ 'zh-TW': '保留現有血脈', 'en': 'Keep Current Bloodline', 'fr': 'Garder la lignée actuelle' })
			: L({ 'zh-TW': '暫不覺醒', 'en': 'Skip for Now', 'fr': 'Passer pour l\'instant' });

		// Lock movement while modal is open
		this.inStoryEvent = true;
		if (typeof DOMRefs !== 'undefined' && typeof DOMRefs.disableMovement === 'function') {
			DOMRefs.disableMovement();
		}

		// Cache rolls per style tab so switching tabs doesn't grant infinite rerolls
		const rolledByClass = {};
		const currentId = (this.player && this.player.bloodline && this.player.bloodline.id) || null;
		const getRolled = (cls) => {
			if (!rolledByClass[cls]) {
				rolledByClass[cls] = Bloodline.generateOptionsForClass(cls, { boosted, excludeId: currentId });
			}
			return rolledByClass[cls];
		};

		const backdrop = document.createElement('div');
		backdrop.id = 'bloodline-awaken-backdrop';
		backdrop.className = 'bloodline-awaken-backdrop';
		const _fmtBl = (s) => (typeof App !== 'undefined' && typeof App.replaceVisibleEmojis === 'function')
			? App.replaceVisibleEmojis(s)
			: s;
		backdrop.innerHTML = `
			<div class="bloodline-awaken-modal" role="dialog" aria-modal="true">
				<div class="bloodline-awaken-header">
					<h3 class="bloodline-awaken-title">${_fmtBl(titleText)}</h3>
					${_fmtBl(boostedPillHtml)}
				</div>
				<p class="bloodline-awaken-subtitle">${subtitleText}</p>
				${currentBadgeHtml}
				<div class="bloodline-style-tabs" id="bloodline-style-tabs"></div>
				<div class="bloodline-cards-grid" id="bloodline-cards-grid"></div>
				<div class="bloodline-awaken-footer">
					<button type="button" id="bloodline-awaken-skip" class="bloodline-skip-btn">${skipLabel}</button>
				</div>
			</div>
		`;
		document.body.appendChild(backdrop);

		let activeCls = defaultCls;
		const tabsEl = backdrop.querySelector('#bloodline-style-tabs');
		const gridEl = backdrop.querySelector('#bloodline-cards-grid');

		const finish = (result) => {
			if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
			this.inStoryEvent = false;
			if (!this.inBattle && !this.inShop && typeof DOMRefs !== 'undefined' && typeof DOMRefs.enableMovement === 'function') {
				DOMRefs.enableMovement();
			}
			if (typeof options.onDone === 'function') {
				options.onDone(result);
			}
		};

		const renderTabs = () => {
			tabsEl.innerHTML = '';
			styleList.forEach(s => {
				const btn = document.createElement('button');
				btn.type = 'button';
				btn.className = 'bloodline-style-tab' + (s.id === activeCls ? ' is-active' : '');
				const isWeaponMatch = weaponCls && weaponCls === s.id;
				btn.innerHTML = _fmtBl(s.label + (isWeaponMatch ? ' ⭐' : ''));
				btn.addEventListener('click', () => {
					if (activeCls === s.id) return;
					activeCls = s.id;
					renderTabs();
					renderCards();
				});
				tabsEl.appendChild(btn);
			});
		};

		const renderCards = () => {
			gridEl.innerHTML = '';
			const opts = getRolled(activeCls);
			const pickBtnLabel = L({ 'zh-TW': '覺醒此血脈', 'en': 'Awaken Bloodline', 'fr': 'Éveiller cette lignée' });
			const cardIcons = ['ico1_03.png', 'ui_10.png', 'ui_14.png'];
			opts.forEach((o, cardIdx) => {
				const tier = o.tier || 'common';
				const tierText = TIER_LABELS[tier] || tier.toUpperCase();
				const oName = (typeof Bloodline !== 'undefined' && Bloodline.getName) ? Bloodline.getName(o) : (o.name || '');
				const oDesc = (typeof Bloodline !== 'undefined' && Bloodline.getDesc) ? Bloodline.getDesc(o) : (o.description || '');
				const cardIcon = cardIcons[cardIdx % cardIcons.length];
				const card = document.createElement('div');
				card.className = `bloodline-card bloodline-awaken-card tier-${tier}`;
				card.innerHTML = `
					<div class="bloodline-header">
						<img class="bloodline-card-icon" src="images/sprites/${cardIcon}" alt="">
						<div class="bloodline-name">${oName}</div>
						<span class="bloodline-tier tier-${tier}" style="margin-left:auto;">${tierText}</span>
					</div>
					<div class="bloodline-awaken-desc">${_fmtBl(oDesc)}</div>
					<button type="button" class="bloodline-pick-btn">${pickBtnLabel}</button>
				`;
				card.querySelector('.bloodline-pick-btn').addEventListener('click', () => {
					try {
						this.player.selectedClass = activeCls;
						if (typeof this.applyClassBonuses === 'function') this.applyClassBonuses(activeCls);
						if (typeof this.applyBloodlineModifiers === 'function') this.applyBloodlineModifiers(o);
						else {
							this.player.bloodline = o;
							this.player.selectedBloodline = o;
						}
						this.player.bloodlineAwakened = true;
						const msg = L({
							'zh-TW': `✨ 血脈覺醒成功！獲得【${oName}】（${tierText}）— ${oDesc}`,
							'en': `✨ Bloodline Awakened: [${oName}] (${tierText}) — ${oDesc}`,
							'fr': `✨ Lignée éveillée : [${oName}] (${tierText}) — ${oDesc}`
						});
						showMessage(msg);
						this.updateStatus();
					} catch (e) { console.error('Bloodline selection failed', e); }
					finish({ class: activeCls, bloodline: o });
				});
				gridEl.appendChild(card);
			});
		};

		renderTabs();
		renderCards();

		const skipBtn = backdrop.querySelector('#bloodline-awaken-skip');
		if (skipBtn) {
			skipBtn.addEventListener('click', () => {
				if (hasExisting) {
					showMessage(L({
						'zh-TW': `🛡️ 你保留了原本的血脈【${this.player.bloodline.name}】。`,
						'en': `🛡️ You kept your current bloodline [${this.player.bloodline.name}].`,
						'fr': `🛡️ Vous conservez votre lignée [${this.player.bloodline.name}].`
					}));
				} else {
					showMessage(L({
						'zh-TW': '🏜️ 你暫時壓抑了血脈的共鳴，繼續前行。',
						'en': '🏜️ You quiet the ancient resonance for now and press onward.',
						'fr': '🏜️ Vous apaisez la résonance pour le moment et reprenez la route.'
					}));
				}
				finish(null);
			});
		}
	},

	/**
	 * Apply class-level bonuses when a class is selected
	 * e.g., set up mana pool for mage/desert_mage and default selected skill
	 */
	applyClassBonuses(cls){
		try{
			if(!this.player) return;
			if(cls === 'mage' || cls === 'desert_mage'){
				// initialize mana pool if not already set
				if(!this.player.max_mana || this.player.max_mana === 0){
					this.player.max_mana = 50;
					this.player.mana = this.player.max_mana;
				}
				// set default mage skill if none
				if(cls === 'mage' && !this.player.mage_selected_skill && window.MageSkills){
					this.player.mage_selected_skill = MageSkills.getDefaultSkillId();
				}
			} else {
				// non-mage: ensure numeric defaults without clobbering existing mana
				if(typeof this.player.max_mana !== 'number') this.player.max_mana = 0;
				if(typeof this.player.mana !== 'number') this.player.mana = 0;
			}
			this.updateStatus();
		}catch(e){ console.error('applyClassBonuses failed', e); }
	}
};
