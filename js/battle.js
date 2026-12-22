// ===== Battle System Module =====
// Handles combat-related functionality: battle initiation, slot results, enemy AI, fleeing

/**
 * Battle mixin - methods to be attached to Game prototype
 * Dependencies: showMessage (global), MusicSystem (global), App (global),
 *               SYMBOLS, EquipmentSystem,
 *               genEnemyName (from enemyNames.js)
 */
const BattleMixin = {
	/**
	 * Calculate scaled value with match count, triple bonus, and combo multiplier
	 * @private
	 */
	_calcScaledValue(base, matchCount, tripleBonus, comboMultiplier) {
		let value = base * matchCount;
		value = Math.round(value * tripleBonus);
		return Math.max(1, Math.round(value * comboMultiplier));
	},

	/**
	 * Get weapon attribute safely
	 * @private
	 */
	_getWeaponAttr(attr) {
		return this.player.equipment.weapon ? (this.player.equipment.weapon[attr] || 0) : 0;
	},

	/**
	 * Get armor attribute safely
	 * @private
	 */
	_getArmorAttr(attr) {
		return this.player.equipment.armor ? (this.player.equipment.armor[attr] || 0) : 0;
	},

	/**
	 * Get total attribute across all equipped gear + active set bonus
	 * @private
	 */
	_getTotalAttr(attr) {
		if (typeof this.getTotalEquipAttr === 'function') {
			return this.getTotalEquipAttr(attr);
		}
		return this._getWeaponAttr(attr) + this._getArmorAttr(attr);
	},

	/**
	 * Calculate crit chance based on luck, equipment, set bonus, and bloodline
	 * @private
	 */
	_calcCritChance() {
		const totalCritRate = this._getTotalAttr('crit_rate');
		const blCrit = (this.player && typeof this.player.crit_chance === 'number') ? this.player.crit_chance : 0;
		return Math.min(0.90, 0.08 + 0.05 * this.player.luck_combat + totalCritRate / 100 + blCrit);
	},

	/**
	 * Calculate dodge chance based on luck, equipment, set bonus, and bloodline
	 * @private
	 */
	_calcDodgeChance() {
		const totalDodge = this._getTotalAttr('dodge_rate');
		const blDodge = (this.player && typeof this.player.evasion_pct === 'number') ? this.player.evasion_pct : 0;
		return Math.min(0.70, 0.03 + 0.02 * this.player.luck_combat + totalDodge / 100 + blDodge);
	},

	/**
	 * Add a debuff stack to a target (player or enemy).
	 * Supports converting legacy single-object debuffs into stack form.
	 * @param {Object} target - target object that contains `.debuffs`
	 * @param {string} name - debuff key
	 * @param {number} dmg - damage per turn for this stack
	 * @param {number} turns - remaining turns for this stack
	 * @param {string} source - origin label (e.g., 'bloodline' or 'boss')
	 * @param {number|null} maxStacks - maximum stacks allowed (null = unlimited)
	 */
	addDebuffStack(target, name, dmg, turns, source = 'unknown', maxStacks = null) {
		target.debuffs = target.debuffs || {};
		const cur = target.debuffs[name];
		// If there is no existing debuff, create a stacked container
		if (!cur) {
			target.debuffs[name] = { stacks: [{ dmg: dmg, turns: turns, source: source }], total: dmg };
			return;
		}
		// If legacy shape (single object with dmg/turns), convert to stack container
		if (!cur.stacks && (typeof cur.dmg === 'number')) {
			const existing = { dmg: cur.dmg, turns: cur.turns || turns, source: cur.source || 'legacy' };
			target.debuffs[name] = { stacks: [ existing ], total: existing.dmg };
		}
		const container = target.debuffs[name];
		// Enforce maxStacks if provided
		if (Array.isArray(container.stacks)) {
			if (maxStacks != null && container.stacks.length >= maxStacks) {
				// Do not add more stacks beyond the cap
				return;
			}
			container.stacks.push({ dmg: dmg, turns: turns, source: source });
			container.total = container.stacks.reduce((s, st) => s + (st.dmg || 0), 0);
		}
	},

	/**
	 * Initiate battle with enemy
	 * @param {string} type - Enemy type: 'monster', 'elite', or 'mini_boss'
	 */
	battle(type) {
		// Batch 1 (v1.2.0): early-game guard — first 3 desert steps cannot be
		// elite/mini-boss even if an event/branch forces it; first battle is
		// tutorial-grade (scaled below after base stats are computed).
		const _earlySteps = !this.inPyramid && (this.map_steps || 0) <= 3;
		if (_earlySteps && (type === 'elite' || type === 'mini_boss')) type = 'monster';
		const _isFirstBattle = _earlySteps && !(this.player && this.player.stats && (this.player.stats.defeated || 0) > 0);
		this._earlyBattleScale = _isFirstBattle ? { hp: 0.55, atk: 0.65 }
			: (_earlySteps ? { hp: 0.8, atk: 0.85 } : null);
		// Stop auto-spin and disable auto button when entering battle
		try { stopAutoSpinLoop(); } catch(e) {}
		const typeLabel = t(`enemyType_${type}`) !== `enemyType_${type}` ? t(`enemyType_${type}`) : type;
		const sep = (typeof currentLanguage !== 'undefined' && currentLanguage === 'zh-TW') ? '，' : ' — ';
		showMessage(`${t('encounterEnemy')} ${typeLabel}${sep}${t('enterBattle')}`);

		// If any shop/trading panels are open (caravan/trading post/black market), close them
		try {
			const tp = document.getElementById('trading-post-panel');
			if (tp && tp.parentNode) tp.parentNode.removeChild(tp);
			const bm = DOMRefs.blackmarketPanel;
			if (bm && bm.style) bm.style.display = 'none';
			this.inShop = false;

			// Close generic encounter/popup panels that might block battle UI
			const enc = document.getElementById('encounter-choice-panel');
			if (enc && enc.parentNode) enc.parentNode.removeChild(enc);
			const pyr = document.getElementById('pyramid-choice-panel');
			if (pyr && pyr.parentNode) pyr.parentNode.removeChild(pyr);
			const dbg = document.getElementById('debug-panel');
			if (dbg && dbg.parentNode) dbg.parentNode.removeChild(dbg);
		} catch(e) { /* non-fatal */ }

		// Drop branch queues left over from an earlier step/battle so they
		// cannot settle later without context. Branches for THIS battle are
		// queued after battle() returns, so they are not affected.
		this._pendingBattleBranches = null;
		this._pendingStoryBranches = null;

		// Set battle state and enemy attributes
		this.inBattle = true;

		// Switch to battle music
		if (typeof MusicSystem !== 'undefined') {
			MusicSystem.switchTrack('battle');
		}

		// Store enemy type (for displaying corresponding image)
		this.enemy.type = type;
		this.enemy.spriteIndex = null;
		this.enemy.rosterIndex = null;
		// Phase 3: pick a roster enemy (sprite + species name) based on exploration progress
		const rosterEntry = (typeof pickRosterEnemy === 'function') ? pickRosterEnemy(this, type) : null;
		// Generate enemy name with structured nameParts so language switching translates live
		const nameType = (type === 'boss') ? 'boss' : type;
		if (rosterEntry && typeof formatEnemyName === 'function') {
			this.enemy.rosterIndex = rosterEntry.idx;
			this.enemy.spriteIndex = rosterEntry.idx;
			this.enemy.nameParts = { type: nameType, rosterIndex: rosterEntry.idx };
			this.enemy.name = formatEnemyName(this.enemy.nameParts);
			if (typeof Batch3 !== 'undefined' && Batch3.recordEnemy) Batch3.recordEnemy(this, rosterEntry.idx);
		} else if (typeof genEnemyNameParts === 'function' && typeof formatEnemyName === 'function') {
			this.enemy.nameParts = genEnemyNameParts(nameType);
			this.enemy.name = formatEnemyName(this.enemy.nameParts);
		} else {
			this.enemy.name = genEnemyName(nameType);
		}
		showMessage(`${t('encounterEnemyName')}${this.enemy.name}`);

		// Disable movement buttons during battle
		DOMRefs.disableMovement();

	// Get battle constants from Config
	const B = Config.BATTLE;

	// Get playthrough multiplier for New Game+ scaling
	const playthroughs = parseInt(localStorage.getItem('egypt_playthroughs') || '0', 10);
	let ngPlusMultiplier = 1.0;
	if (playthroughs > 0) {
		// Each playthrough adds 20% more difficulty to enemies
		ngPlusMultiplier = 1.0 + (playthroughs * 0.2);
	}

	// Adjust enemy HP and attack based on type
	// Pyramid enemies scale with map difficulty, non-pyramid use normal multipliers
	let hpMultiplier = this.inPyramid
		? (B.HP_MULT.pyramid + this.difficulty * B.HP_SCALE_PER_DIFF)
		: B.HP_MULT.normal;
	let atkMultiplier = this.inPyramid
		? (B.ATK_MULT.pyramid + this.difficulty * B.ATK_SCALE_PER_DIFF)
		: B.ATK_MULT.normal;
	let strengthBonus = this.inPyramid
		? (B.STRENGTH_MULT.pyramid + this.difficulty * B.STRENGTH_SCALE_PER_DIFF)
		: B.STRENGTH_MULT.normal;

	// Apply New Game+ multiplier
	hpMultiplier *= ngPlusMultiplier;
	atkMultiplier *= ngPlusMultiplier;
	strengthBonus *= ngPlusMultiplier;

	// Increase enemy attack with map/pyramid progress so attack scales with player's progression
	// Use a modest per-step multiplier to avoid exploding values (e.g., +3% per step)
	const progressSteps = this.inPyramid ? (this.pyramidSteps || 0) : (this.map_steps || 0);
	if (progressSteps > 0) {
		atkMultiplier *= 1 + progressSteps * B.STEP_ATK_RAMP_PER_STEP;
		// Smooth HP ramp for normal-map non-boss enemies (boss base stats are tuned separately)
		if (!this.inPyramid && type !== 'boss') {
			hpMultiplier *= 1 + progressSteps * B.STEP_HP_RAMP_PER_STEP;
		}
	}
		// Get enemy type base stats from Config (support boss)
		const stats = type === 'boss' ? B.BOSS
			: type === 'elite' ? B.ELITE
			: type === 'mini_boss' ? B.MINI_BOSS
			: B.MONSTER;

		if (type === 'mini_boss' && this.inPyramid) {
			// Pyramid mini-boss difficulty reduced
			hpMultiplier *= B.MINI_BOSS_PYRAMID_REDUCTION;
			atkMultiplier *= B.MINI_BOSS_PYRAMID_REDUCTION;
			strengthBonus *= B.MINI_BOSS_PYRAMID_REDUCTION;
		}

		// Phase 3: per-species coefficient on top of the existing curve
		const speciesHpMul = (rosterEntry && rosterEntry.hpMul) || 1;
		const speciesAtkMul = (rosterEntry && rosterEntry.atkMul) || 1;
		this.enemy.max_hp = Math.floor((stats.hp + stats.hpPerDiff * this.difficulty) * hpMultiplier * speciesHpMul);
		this.enemy.baseAttack = Math.floor((stats.atk + stats.atkPerDiff * this.difficulty) * atkMultiplier * speciesAtkMul);
		this.enemy.strength = stats.strength * strengthBonus;
		// Batch 1 early scaling: first battle ~55% HP / 65% ATK of a normal
		// monster (e.g. mummy 242→133 HP, ATK 12→7); steps 2–3 at 80%/85%.
		if (this._earlyBattleScale) {
			this.enemy.max_hp = Math.max(30, Math.floor(this.enemy.max_hp * this._earlyBattleScale.hp));
			this.enemy.baseAttack = Math.max(3, Math.floor(this.enemy.baseAttack * this._earlyBattleScale.atk));
			this._earlyBattleScale = null;
		}

		if (this.inPyramid) {
			this.enemy.name += ` ${t('pyramidEnemyTag', { diff: this.difficulty })}`;
			showMessage(`${t('pyramidEnemyStrong')}${hpMultiplier.toFixed(1)} | ${t('attackX')}${atkMultiplier.toFixed(1)} | ${t('strengthX')}${strengthBonus.toFixed(1)}`);
		}

		this.enemy.hp = this.enemy.max_hp;
		this.enemy.turnsToAttack = 3;
		this.enemy.debuffs = {};
		this.enemy.buffs = {};
		this.consecutivePrimarySymbol = null;
		this.consecutivePrimaryCount = 0;
		this.updateStatus();
		if (typeof App !== 'undefined' && typeof App.setStoryHeadline === 'function') {
			const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
			const headline = lang === 'en' ? `⚔️ Encountered ${this.enemy.name} — Press Spin to fight!`
				: lang === 'fr' ? `⚔️ Combat contre ${this.enemy.name} — Cliquez sur Tourner !`
				: `⚔️ 遭遇敵人：${this.enemy.name} — 請點擊「旋轉」開始戰鬥！`;
			App.setStoryHeadline(headline);
		}
		if (typeof BattleStage !== 'undefined') {
			BattleStage.enterBattle(this);
		}

		// Bloodline: reset per-battle flags & apply battle-start effects (e.g., start shield)
		try{
			if(this.player) this.player._bloodline_revive_used = false;
			const bl = this.player && (this.player.bloodline || this.player.selectedBloodline);
			const blName = (typeof Bloodline !== 'undefined' && Bloodline.getName) ? Bloodline.getName(bl) : (bl && bl.name || '');
			const startShield = (bl && bl.flags && typeof bl.flags.onBattleStart_shield === 'number')
				? bl.flags.onBattleStart_shield
				: ((bl && bl.modifiers && typeof bl.modifiers.start_shield === 'number') ? bl.modifiers.start_shield : 0);
			if(startShield > 0){
				this.player.shield = (this.player.shield || 0) + startShield;
				const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
				const msg = lang === 'en' ? `🛡️ Bloodline [${blName}]: Battle-start Shield +${startShield}!`
					: lang === 'fr' ? `🛡️ Lignée [${blName}] : Bouclier initial +${startShield} !`
					: `🛡️ 血脈【${blName}】發動：開場獲得 +${startShield} 護盾！`;
				showMessage(msg);
				if (typeof BattleStage !== 'undefined') {
					BattleStage.playBuff({ label: `+${startShield} 🛡️`, color: '#5ac8fa' });
				}
				this.updateStatus();
			}
		}catch(e){ console.warn('Battle start bloodline handling failed', e); }

		// Phase 6: Wait for player action — do NOT auto-spin or deduct countdown before player acts
		App.enableBattleButtons();
		this.refreshFleeBtn();
	},

	/**
	 * Current flee success chance (shown on the flee button before clicking)
	 */
	fleeChance() {
		const B = Config.BATTLE;
		const luck = (this.player && this.player.luck_combat) || 0;
		return Math.min(B.FLEE_MAX_CHANCE, B.FLEE_BASE_CHANCE + B.FLEE_LUCK_BONUS * luck);
	},

	/** Refresh flee button label with the live success rate */
	refreshFleeBtn() {
		const btn = (typeof DOMRefs !== 'undefined') ? DOMRefs.fleeBtn : null;
		if (!btn) return;
		const pct = Math.round(this.fleeChance() * 100);
		btn.textContent = `${t('flee')} ${pct}%`;
		btn.title = t('fleeChanceHint', { pct });
	},

	/**
	 * Attempt to flee from battle
	 */
	attemptFlee() {
		if (!this.inBattle) {
			showMessage(t('notInBattle'));
			return;
		}

		// Cancel auto-spin
		stopAutoSpinLoop();

		const fleeChance = this.fleeChance();
		const fleePct = Math.round(fleeChance * 100);
		if (Math.random() < fleeChance) {
			this._pendingBattleBranches = null;
			showMessage(t('fleeSuccessRate', { pct: fleePct }));
			this.inBattle = false;
			if (typeof BattleStage !== 'undefined') {
				BattleStage.playFlee();
			}

			// Switch back to exploration music
			if (typeof MusicSystem !== 'undefined') {
				MusicSystem.switchTrack('exploration');
			}

			DOMRefs.disableBattle();

			// Stop auto-spin and disable auto button
			try { stopAutoSpinLoop(); } catch(e) {}
			if (DOMRefs.autoSpinBtn) DOMRefs.autoSpinBtn.disabled = true;

			DOMRefs.enableMovement();
			this.enemy.hp = 0;
			this.currentDirections = null;
			this.generateDirectionHints();
			this.updateStatus();
		} else {
			showMessage(t('fleeFailedRate', { pct: fleePct }));
			setTimeout(() => {
				if (this.inBattle && this.enemy.hp > 0) this.enemyAutoAttack();
			}, 300);
		}
	},

	/**
	 * Enemy auto-attack when turn counter reaches 0
	 */
	enemyAutoAttack() {
		// Calculate base attack with combo counter-attack bonus
		const raw = this.enemy.baseAttack;
		// Apply rage buff if active
		let rageMultiplier = 1.0;
		if (this.enemy.buffs && this.enemy.buffs.rage) {
			rageMultiplier = 1.0 + this.enemy.buffs.rage.attackBonus;
		}
		const extra = Math.max(0, this.consecutivePrimaryCount - 1) * 0.3; // 30% counter per combo
		const rawDmg = Math.floor(raw * rageMultiplier * (1 + extra));
		const totalDef = this._getTotalAttr('def');
		let dmg = totalDef > 0 ? Math.max(Math.ceil(rawDmg * 0.2), rawDmg - totalDef) : rawDmg;
		// Apply bloodline damage reduction (damage_taken_pct, negative value reduces incoming damage)
		const dmgTakenMod = (this.player && typeof this.player.damage_taken_pct === 'number') ? this.player.damage_taken_pct : 0;
		if (dmgTakenMod !== 0) {
			const mult = Math.max(0.25, 1 + dmgTakenMod);
			dmg = Math.max(1, Math.floor(dmg * mult));
		}

		if (Math.random() < this._calcDodgeChance()) {
			showMessage(t('dodgedAutoAttack', { luck: this.player.luck_combat }));
			if (typeof BattleStage !== 'undefined') {
				BattleStage.playEnemyAttack({ dodged: true, rage: rageMultiplier > 1 });
			}
			// Consume some combat luck after successful dodge
			if (this.player.luck_combat > 0) {
				this.player.luck_combat = Math.max(0, this.player.luck_combat - 1);
				showMessage(t('luckConsumed', { remaining: this.player.luck_combat }));
			}
		} else {
			const consumedShield = Math.min(this.player.shield, dmg);
			const mitigated = Math.max(0, dmg - this.player.shield);
			this.player.shield -= consumedShield;
			this.player.hp -= mitigated;
			showMessage(t('enemyAutoAttackDamageDetail', { damage: dmg, absorbed: consumedShield, actual: mitigated, shieldLeft: this.player.shield }));
			if (typeof BattleStage !== 'undefined') {
				BattleStage.playEnemyAttack({ dodged: false, damage: dmg, absorbed: consumedShield, actual: mitigated, rage: rageMultiplier > 1 });
			}
		}

		// Reset attack countdown
		this.enemy.turnsToAttack = 3;
		this.updateStatus();

		// Boss special: 屍毒蔓延 - chance to infect player with corpse poison
		try {
			if (this.enemy.type === 'boss') {
				const chance = 0.28; // 28% chance on enemy auto-attack
					if (Math.random() < chance) {
						// 有機會被戰鬥幸運閃避（會消耗一點幸運）
						if (Math.random() < this._calcDodgeChance()) {
							showMessage(t('battle_luck_evaded_corpse_poison'));
							if (this.player.luck_combat > 0) {
								this.player.luck_combat = Math.max(0, this.player.luck_combat - 1);
								showMessage(t('luckConsumed', { remaining: this.player.luck_combat }));
							}
						} else {
							// 每回合失血隨難度提高：基礎 60，難度每級額外 +20
							const perTick = Math.floor(Config.BATTLE.BOSS_POISON_BASE + this.difficulty * Config.BATTLE.BOSS_POISON_PER_DIFF);
							// Use addDebuffStack helper to allow stacking (boss stacks are unlimited)
							try {
								this.addDebuffStack(this.player, 'corpse_poison', perTick, 3, 'boss', null);
							} catch (e) {
								// Fallback to legacy assignment
								this.player.debuffs = this.player.debuffs || {};
								this.player.debuffs.corpse_poison = { turns: 3, dmg: perTick };
							}
							showMessage(t('corpse_poison_spread', { perTick }));
							// Update status to show effect
							this.updateStatus();
						}
					}
			}
		} catch(e) { console.error('Failed to apply boss corpse poison', e); }
	},

	/**
	 * Process slot machine results and apply effects
	 * @param {string[]} results - Array of 3 symbols from slot machine
	 */
	applySlotResults(results) {
		// Check if battle has ended, if so don't process results
		if (!this.inBattle) {
			return;
		}

		// Apply any active debuffs on player at the start of their turn (e.g., 屍毒)
		try { this._processDebuffs(); } catch(e) { console.error('Debuff processing failed', e); }
		if (!this.inBattle) { if (typeof this.updateStatus === 'function') this.updateStatus(); return; }
		// Apply any active debuffs on enemy (e.g., burn from bloodline)
		try { this._processEnemyDebuffs(); } catch(e) { console.error('Enemy debuff processing failed', e); }
		if (!this.inBattle) { if (typeof this.updateStatus === 'function') this.updateStatus(); return; }

		// Bloodline passive: per-turn HP regeneration
		try {
			const regen = (this.player && typeof this.player.hpRegenPerTurn === 'number') ? this.player.hpRegenPerTurn : 0;
			if (regen > 0 && this.player.hp < this.player.max_hp) {
				const healed = Math.min(regen, this.player.max_hp - this.player.hp);
				this.player.hp += healed;
				const bl = this.player.bloodline || this.player.selectedBloodline;
				const blName = (typeof Bloodline !== 'undefined' && Bloodline.getName) ? Bloodline.getName(bl) : (bl && bl.name || '');
				const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
				const msg = lang === 'en' ? `💚 Bloodline [${blName}]: Regenerated +${healed} HP`
					: lang === 'fr' ? `💚 Lignée [${blName}] : Régénéré +${healed} PV`
					: `💚 血脈【${blName}】：每回合回復 +${healed} HP`;
				showMessage(msg);
				if (typeof BattleStage !== 'undefined') BattleStage.playBuff({ label: `+${healed} HP`, color: '#4cd964' });
			}
		} catch(e) { console.warn('Bloodline hpRegen failed', e); }

		// Use leftmost slot (results[0]) as primary symbol, only count consecutive same symbols from left
		const primary = results[0];
		let matchCount = 1; // At least the first slot
		if (results[1] === primary) {
			matchCount = 2;
			if (results[2] === primary) {
				matchCount = 3;
			}
		}

		// Triple match gives extra bonus (equivalent to multiplied 2-slot effect)
		const tripleBonus = matchCount === 3 ? Config.BATTLE.TRIPLE_BONUS : 1;

		// Calculate current combo (including current slot) and display
		const previousCombo = (this.inBattle && this.consecutivePrimarySymbol === primary) ? this.consecutivePrimaryCount : 0;
		const effectiveCombo = previousCombo + 1;
		// Combo effect is now linear multiplier: 2x for 2, 3x for 3, 4x for 4
		const comboMultiplier = effectiveCombo;

		// Brief prompt showing primary symbol, match count and current combo
		const bonusMsg = matchCount === 3 ? '【三連加成 x2.5】' : '';
		showMessage(t('primary_symbol_msg', { primary, matchCount, bonusMsg, effectiveCombo, comboMultiplier }));

		this._processSymbolEffect(primary, matchCount, tripleBonus, comboMultiplier, effectiveCombo);

		// Battle related: track consecutive primary symbols (combo)
		if (this.inBattle) {
			if (this.consecutivePrimarySymbol === primary) {
				this.consecutivePrimaryCount += 1;
			} else {
				const comboKeepRate = Math.min(80, this._getTotalAttr('combo_rate'));
				if (this.consecutivePrimaryCount > 0 && comboKeepRate > 0 && (Math.random() * 100) < comboKeepRate) {
					this.consecutivePrimarySymbol = primary;
					this.consecutivePrimaryCount += 1;
					const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
					const keepMsg = lang === 'en' ? `⚡ Combo Retained! (${comboKeepRate}%)`
						: lang === 'fr' ? `⚡ Combo maintenu ! (${comboKeepRate}%)`
						: `⚡ 裝備連擊維持觸發（${comboKeepRate}%），連擊不斷！`;
					showMessage(keepMsg);
				} else {
					this.consecutivePrimarySymbol = primary;
					this.consecutivePrimaryCount = 1;
				}
			}
			if (this.player) {
				this.player.stats = this.player.stats || { defeated: 0, elitesDefeated: 0, bossesDefeated: 0, maxCombo: 0, pyramidsCleared: 0, stepsTaken: 0, totalGoldEarned: 0 };
				if (this.consecutivePrimaryCount > (this.player.stats.maxCombo || 0)) {
					this.player.stats.maxCombo = this.consecutivePrimaryCount;
				}
			}
			showMessage(t('current_consecutive_primary', { symbol: this.consecutivePrimarySymbol, count: this.consecutivePrimaryCount }));

			// Update status and messages first
			this.updateStatus();

			// Process enemy buffs (decrease turn counters)
			this._processEnemyBuffs();

			// Enemy turn countdown (if enemy is still alive)
			this.enemy.turnsToAttack -= 1;
			if (this.enemy.turnsToAttack <= 0 && this.enemy.hp > 0) {
				// Delay enemy attack to let slot effects display first
				setTimeout(() => {
					if (this.inBattle && this.enemy.hp > 0) this.enemyAutoAttack();
				}, 300);
			}

			// If enemy is defeated (or HP somehow became NaN), end battle cleanly
			if (!Number.isFinite(this.enemy.hp) || this.enemy.hp <= 0) {
				this.enemy.hp = 0;
				this._handleVictory();
			}
		}

		// Check player death
		this._checkPlayerDeath();

		this.updateStatus();

		// Check battle state again after updateStatus, ensure auto-spin stops correctly
		if (!this.inBattle && typeof stopAutoSpinLoop === 'function') {
			try {
				stopAutoSpinLoop();
				DOMRefs.disableBattle();
			} catch(e) {
				console.error('強制停止自動旋轉失敗:', e);
			}
		}
	},

	/**
	 * Process individual symbol effects
	 * @private
	 */
	_processSymbolEffect(primary, matchCount, tripleBonus, comboMultiplier, effectiveCombo) {
		switch (primary) {
			case '⚔️': {
				// 武器符號：普通攻擊（會依全身裝備、套裝與血脈提升傷害）
				let baseDmg = this._calcScaledValue(15, matchCount, tripleBonus, comboMultiplier);
				baseDmg += this._getTotalAttr('atk');
				const blAtkPct = (this.player && typeof this.player.attack_pct === 'number') ? this.player.attack_pct : 0;
				if (blAtkPct > 0) baseDmg = Math.floor(baseDmg * (1 + blAtkPct));
				const isCrit = Math.random() < this._calcCritChance();
				const finalDmg = isCrit ? Math.floor(baseDmg * 2.0) : baseDmg;
				// Apply possible temporary attack buff from temp_buffs
				let modifiedDmg = finalDmg;
				try{
					if(this.player && this.player.temp_buffs && this.player.temp_buffs.attack){
						const pct = this.player.temp_buffs.attack.pct || 0;
						modifiedDmg = Math.floor(modifiedDmg * (1 + pct));
					}
				}catch(e){}
				this.enemy.hp -= modifiedDmg;
				showMessage(t('normalAttack', { count: matchCount, crit: isCrit ? t('critical') : '', damage: modifiedDmg }));
				if (typeof BattleStage !== 'undefined') {
					BattleStage.playPlayerAttack({ damage: modifiedDmg, isCrit, matchCount });
				}

				// Bloodline: on-hit flags & modifiers
				try{
					const bl = this.player && (this.player.bloodline || this.player.selectedBloodline);
					// flags that apply status on hit (legacy: onHit_applyStatus in flags)
					if(bl && bl.flags && bl.flags.onHit_applyStatus){
						const f = bl.flags.onHit_applyStatus;
						const per = f.dmgPerTurn || f.perTurnPct ? Math.max(1, Math.floor((f.dmgPerTurn || 0) || (this.enemy.max_hp * (f.perTurnPct||0)))) : 0;
						if(per > 0){
							this.addDebuffStack(this.enemy, f.name || 'bleed', per, f.duration || 3, 'bloodline', 5);
						}
					}
					// flags that apply generic debuff (e.g., armor_down)
					if(bl && bl.flags && bl.flags.onHit_applyDebuff){
						const d = bl.flags.onHit_applyDebuff;
						this.enemy.debuffs = this.enemy.debuffs || {};
						this.enemy.debuffs[d.name] = Object.assign(this.enemy.debuffs[d.name]||{}, { turns: d.duration || 2, value: d.value });
					}
					// modifiers applied to player on hit (defined in modifiers and copied to player by applyBloodlineModifiers)
					if(this.player && typeof this.player.onHit_restore_mana_pct === 'number' && this.player.max_mana){
						const add = Math.max(1, Math.floor(this.player.max_mana * this.player.onHit_restore_mana_pct));
						this.player.mana = Math.min(this.player.max_mana, (this.player.mana || 0) + add);
						this.showMessage(`🔋 命中回復魔力 ${add}`);
					}
					if(this.player && typeof this.player.onHit_temp_attack_pct === 'number'){
						this.player.temp_buffs = this.player.temp_buffs || {};
						this.player.temp_buffs.attack = { pct: this.player.onHit_temp_attack_pct, turns: 2 };
						this.showMessage(`⚔ 獲得暫時攻擊提升 ${(this.player.onHit_temp_attack_pct*100).toFixed(0)}%（2 回合）`);
					}
					if(this.player && typeof this.player.onHit_temp_penetration_pct === 'number'){
						this.player.temp_buffs = this.player.temp_buffs || {};
						this.player.temp_buffs.penetration = { pct: this.player.onHit_temp_penetration_pct, turns: 2 };
					}
				}catch(e){ console.warn('onHit bloodline handlers failed', e); }
				break;
			}
			case '⚡️': {
				// 閃電符號：依裝備武器類型觸發對應技能（劍→武技、杖→法術、弓→箭技）
				const wType = this.player && this.player.equipment && this.player.equipment.weapon && this.player.equipment.weapon.type;
				const playerClass = wType === 'staff' ? 'mage'
					: wType === 'bow' ? 'archer'
					: wType === 'melee' ? 'warrior'
					: (this.player && this.player.selectedClass);
				const enemyHpBeforeSkill = this.enemy ? this.enemy.hp : 0;
				let skillTriggered = false;
				let skillDisplayCrit = false;
				
				// 法師：隨機觸發法術
				if (playerClass === 'mage' && window.MageSkills) {
					const availableSkills = Object.keys(MageSkills.SKILLS);
					const randomSkillId = availableSkills[Math.floor(Math.random() * availableSkills.length)];
					const result = MageSkills.useSkill(this, randomSkillId, matchCount, comboMultiplier);
					if (result) {
						const skillName = (MageSkills.SKILLS[randomSkillId] && MageSkills.SKILLS[randomSkillId].name) || randomSkillId;
						showMessage(`⚡️ 法師技能：${skillName}`);
						if(typeof result.damage === 'number'){
							showMessage(`造成 ${result.damage} 傷害`);
						} else {
							// Fallback: estimate damage based on weapon and base skill formula
							try{
								let est = this._calcScaledValue(20, matchCount, tripleBonus, comboMultiplier);
								est += this._getWeaponAttr('atk');
								const skillPower = this._getWeaponAttr('skill_power') || 0;
								est = Math.floor(est * (1 + skillPower / 100));
								const isCritEst = Math.random() < this._calcCritChance();
								const finalEst = isCritEst ? Math.floor(est * 2.0) : est;
								showMessage(`造成 約 ${finalEst} 傷害`);
							}catch(e){/* ignore fallback errors */}
						}
						skillTriggered = true;
					}
				}
				// 沙漠巫師：隨機觸發沙系法術
				else if (playerClass === 'desert_mage' && window.DesertMageSkills) {
					const skillList = window.DesertMageSkills.list.filter(s => !s.tags.includes('ultimate'));
					const randomSkill = skillList[Math.floor(Math.random() * skillList.length)];
					const result = DesertMageSkills.applySkill(this, randomSkill.id, matchCount, comboMultiplier);
					if (result) {
						showMessage(`⚡️ 沙漠巫師技能：${randomSkill.name}`);
						if(typeof result.damage === 'number'){
							showMessage(`造成 ${result.damage} 傷害`);
						} else {
							try{
								let est = this._calcScaledValue(20, matchCount, tripleBonus, comboMultiplier);
								est += this._getWeaponAttr('atk');
								const skillPower = this._getWeaponAttr('skill_power') || 0;
								est = Math.floor(est * (1 + skillPower / 100));
								const isCritEst = Math.random() < this._calcCritChance();
								const finalEst = isCritEst ? Math.floor(est * 2.0) : est;
								showMessage(`造成 約 ${finalEst} 傷害`);
							}catch(e){}
						}
						skillTriggered = true;
					}
				}
				// 武士：隨機觸發武技
				else if (playerClass === 'warrior' && window.WarriorSkills) {
					const availableSkills = Object.keys(WarriorSkills.SKILLS);
					const randomSkillId = availableSkills[Math.floor(Math.random() * availableSkills.length)];
					const result = WarriorSkills.useSkill(this, randomSkillId, matchCount, comboMultiplier);
					if (result) {
						const skillName = (WarriorSkills.SKILLS[randomSkillId] && WarriorSkills.SKILLS[randomSkillId].name) || randomSkillId;
						showMessage(`⚡️ 武士技能：${skillName}`);
						if(typeof result.damage === 'number'){
							showMessage(`造成 ${result.damage} 傷害`);
						} else {
							try{
								let est = this._calcScaledValue(20, matchCount, tripleBonus, comboMultiplier);
								est += this._getWeaponAttr('atk');
								const skillPower = this._getWeaponAttr('skill_power') || 0;
								est = Math.floor(est * (1 + skillPower / 100));
								const isCritEst = Math.random() < this._calcCritChance();
								const finalEst = isCritEst ? Math.floor(est * 2.0) : est;
								showMessage(`造成 約 ${finalEst} 傷害`);
							}catch(e){}
						}
						skillTriggered = true;
					}
				}
				// 弓箭手：隨機觸發箭技
				else if (playerClass === 'archer' && window.ArcherSkills) {
					const availableSkills = Object.keys(ArcherSkills.SKILLS);
					const randomSkillId = availableSkills[Math.floor(Math.random() * availableSkills.length)];
					const result = ArcherSkills.useSkill(this, randomSkillId, matchCount, comboMultiplier);
					if (result) {
						const skillName = (ArcherSkills.SKILLS[randomSkillId] && ArcherSkills.SKILLS[randomSkillId].name) || randomSkillId;
						showMessage(`⚡️ 弓箭手技能：${skillName}`);
						if(typeof result.damage === 'number'){
							showMessage(`造成 ${result.damage} 傷害`);
						} else {
							try{
								let est = this._calcScaledValue(20, matchCount, tripleBonus, comboMultiplier);
								est += this._getWeaponAttr('atk');
								const skillPower = this._getWeaponAttr('skill_power') || 0;
								est = Math.floor(est * (1 + skillPower / 100));
								const isCritEst = Math.random() < this._calcCritChance();
								const finalEst = isCritEst ? Math.floor(est * 2.0) : est;
								showMessage(`造成 約 ${finalEst} 傷害`);
							}catch(e){}
						}
						skillTriggered = true;
					}
				}
				
				// 如果技能未觸發（資源不足或無職業），使用基礎技能傷害
				if (!skillTriggered) {
					let baseDmg = this._calcScaledValue(20, matchCount, tripleBonus, comboMultiplier);
					// 技能也會受裝備、套裝與血脈加成影響
					baseDmg += this._getTotalAttr('atk');
					const skillPower = this._getTotalAttr('skill_power') || 0;
					const blSpellPct = (this.player && typeof this.player.spell_damage_pct === 'number') ? this.player.spell_damage_pct : 0;
					baseDmg = Math.floor(baseDmg * (1 + skillPower / 100 + blSpellPct));
					
					const isCrit = Math.random() < this._calcCritChance();
					const finalDmg = isCrit ? Math.floor(baseDmg * 2.0) : baseDmg;
					this.enemy.hp -= finalDmg;
					skillDisplayCrit = isCrit;
					showMessage(`⚡️ 技能攻擊造成 ${finalDmg} 傷害${isCrit ? ' (暴擊!)' : ''}`);
				} else {
					// Apply bloodline spell/attack amplification cleanly to triggered class skill damage
					const rawDealt = Math.max(0, Math.round(enemyHpBeforeSkill - (this.enemy ? this.enemy.hp : 0)));
					const blSkillPct = (playerClass === 'mage' || playerClass === 'desert_mage')
						? ((this.player && typeof this.player.spell_damage_pct === 'number') ? this.player.spell_damage_pct : 0)
						: ((this.player && typeof this.player.attack_pct === 'number') ? this.player.attack_pct : 0);
					if (rawDealt > 0 && blSkillPct > 0 && this.enemy && this.enemy.hp > 0) {
						const bonusDmg = Math.max(1, Math.floor(rawDealt * blSkillPct));
						this.enemy.hp -= bonusDmg;
						const bl = this.player.bloodline || this.player.selectedBloodline;
						const blName = (typeof Bloodline !== 'undefined' && Bloodline.getName) ? Bloodline.getName(bl) : (bl && bl.name || '');
						const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
						const msg = lang === 'en' ? `✨ Bloodline [${blName}] boosted skill by +${bonusDmg} damage!`
							: lang === 'fr' ? `✨ Lignée [${blName}] : +${bonusDmg} dégâts bonus !`
							: `✨ 血脈【${blName}】技能增幅：額外 +${bonusDmg} 傷害！`;
						showMessage(msg);
					}
				}
				if (typeof BattleStage !== 'undefined') {
					const dealt = Math.max(0, Math.round(enemyHpBeforeSkill - (this.enemy ? this.enemy.hp : 0)));
					BattleStage.playPlayerSkill({ damage: dealt, isCrit: skillDisplayCrit, playerClass });
				}
				break;
			}
			case '💫': {
				// 血脈符號：觸發血脈力量與專屬特效
				try {
					const bl = this.player && (this.player.bloodline || this.player.selectedBloodline);
					const blFlags = (bl && bl.flags) || {};
					let baseDmg = this._calcScaledValue(25, matchCount, tripleBonus, comboMultiplier);
					baseDmg += this._getTotalAttr('atk');
					const blPowerPct = Math.max(
						(this.player && typeof this.player.attack_pct === 'number') ? this.player.attack_pct : 0,
						(this.player && typeof this.player.spell_damage_pct === 'number') ? this.player.spell_damage_pct : 0
					);
					if (blPowerPct > 0) baseDmg = Math.floor(baseDmg * (1 + blPowerPct));
					if (this.player && this.player.temp_buffs && this.player.temp_buffs.attack && this.player.temp_buffs.attack.pct) {
						baseDmg = Math.floor(baseDmg * (1 + this.player.temp_buffs.attack.pct));
					}
					const guaranteedCrit = !!blFlags.onBloodline_guaranteedCrit;
					const isCrit = guaranteedCrit || (Math.random() < this._calcCritChance());
					const finalDmg = isCrit ? Math.floor(baseDmg * 2.0) : baseDmg;
					this.enemy.hp -= finalDmg;
					const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
					const critTag = isCrit
						? (guaranteedCrit
							? (lang === 'en' ? ' (Bloodline Crit!)' : lang === 'fr' ? ' (Critique garanti !)' : ' (血脈必暴!)')
							: (lang === 'en' ? ' (Crit!)' : lang === 'fr' ? ' (Critique !)' : ' (暴擊!)'))
						: '';
					const dmgMsg = lang === 'en'
						? `💫 Bloodline Power dealt ${finalDmg} damage${critTag}`
						: lang === 'fr'
						? `💫 Pouvoir de lignée : ${finalDmg} dégâts${critTag}`
						: `💫 血脈力量造成 ${finalDmg} 傷害${critTag}`;
					showMessage(dmgMsg);
					if (typeof BattleStage !== 'undefined') {
						BattleStage.playBloodline({ damage: finalDmg, isCrit });
					}
					if (typeof Bloodline !== 'undefined' && typeof Bloodline.applyOnBloodlineSymbol === 'function') {
						Bloodline.applyOnBloodlineSymbol(this, finalDmg);
					}
				} catch(e){
					console.error('Bloodline symbol handling failed', e);
				}
				break;
			}
			case '🛡️': {
				// Shield scales with progress, difficulty, playthroughs, and bloodline shield_bonus_pct
				const playthroughs = parseInt(localStorage.getItem('egypt_playthroughs') || '0', 10);
				const progressSteps = this.inPyramid ? (this.pyramidSteps || 0) : (this.map_steps || 0);
				const progressBonus = Math.floor(progressSteps * 0.5);
				const ngPlusBonus = playthroughs * 8;
				const baseShield = 20 + progressBonus + (this.difficulty * 2) + ngPlusBonus;
				const comboFactor = 1 + Math.max(0, effectiveCombo - 1) * 0.4;
				const blShieldPct = (this.player && typeof this.player.shield_bonus_pct === 'number') ? this.player.shield_bonus_pct : 0;
				let shieldGainRaw = Math.round(baseShield * matchCount * tripleBonus * comboFactor * (1 + blShieldPct));
				const maxHp = (this.player && this.player.max_hp) ? this.player.max_hp : 100;
				const cap = Math.max(8, Math.floor(maxHp * (0.20 + Math.max(0, blShieldPct) * 0.25)));
				const shieldGain = Math.min(shieldGainRaw, cap);
				this.player.shield += shieldGain;
				const shieldCapTotal = Math.floor(maxHp * Config.BATTLE.SHIELD_CAP_RATIO);
				showMessage(t('shieldGainDetail', { count: matchCount, combo: effectiveCombo, shield: shieldGain, total: this.player.shield, cap: shieldCapTotal }));
				if (typeof BattleStage !== 'undefined') {
					BattleStage.playDefend({ shield: shieldGain });
				}
				break;
			}
			case '🧪': {
				// Potion effect scales with map difficulty
				const baseHp = 90 + (this.difficulty * 10);
				const hpGain = this._calcScaledValue(baseHp, matchCount, tripleBonus, comboMultiplier);
				this.player.hp = Math.min(this.player.max_hp, this.player.hp + hpGain);
				const baseStamina = 30 + (this.difficulty * 8);
				const staminaGain = this._calcScaledValue(baseStamina, matchCount, tripleBonus, comboMultiplier);
				this.player.stamina = Math.min(this.player.max_stamina, this.player.stamina + staminaGain);
				showMessage(t('potionUse', { count: matchCount, combo: effectiveCombo, map: this.difficulty, hp: hpGain, stamina: staminaGain }));
				if (typeof BattleStage !== 'undefined') {
					BattleStage.playHeal({ hp: hpGain });
				}
				break;
			}
			case '⭐': {
				const luckGain = Math.round(matchCount * tripleBonus);
				this.player.luck_combat += luckGain;
				showMessage(t('luckGain', { luck: luckGain }));
				if (typeof BattleStage !== 'undefined') {
					BattleStage.playBuff({ label: `+${luckGain} ★`, color: '#ffe44d' });
				}
				break;
			}
			case '💀': {
				// Elite monster skill: Rage (triggered on skull symbol)
				if (this.enemy && this.enemy.type === 'elite') {
					// Initialize enemy buffs if needed
					this.enemy.buffs = this.enemy.buffs || {};
					// Apply Rage buff: 50% attack increase for 3 turns
					this.enemy.buffs.rage = { turns: 3, attackBonus: 0.5 };
					showMessage(t('eliteRageSkull'));
				}

				// Calculate damage based on enemy auto-attack formula
                const baseAttack = this.enemy.baseAttack || 10; // Default base attack if undefined
                // Apply rage buff if active
                let rageMultiplier = 1.0;
                if (this.enemy.buffs && this.enemy.buffs.rage) {
                	rageMultiplier = 1.0 + this.enemy.buffs.rage.attackBonus;
                }
                const comboBonus = Math.max(0, this.consecutivePrimaryCount - 1) * 0.3; // 30% per combo
                const rawAdjustedDmg = Math.floor(baseAttack * rageMultiplier * (1 + comboBonus) * matchCount * tripleBonus);
                const totalDef = this._getTotalAttr('def');
                let adjustedDmg = totalDef > 0 ? Math.max(Math.ceil(rawAdjustedDmg * 0.2), rawAdjustedDmg - totalDef) : rawAdjustedDmg;
                const dmgTakenMod = (this.player && typeof this.player.damage_taken_pct === 'number') ? this.player.damage_taken_pct : 0;
                if (dmgTakenMod !== 0) {
                    const mult = Math.max(0.25, 1 + dmgTakenMod);
                    adjustedDmg = Math.max(1, Math.floor(adjustedDmg * mult));
                }

                // Log calculation details for debugging
                console.log(`💀 Skull Symbol Damage: baseAttack=${baseAttack}, rageMultiplier=${rageMultiplier}, comboBonus=${comboBonus}, matchCount=${matchCount}, tripleBonus=${tripleBonus}, adjustedDmg=${adjustedDmg}`);

				if (Math.random() < this._calcDodgeChance()) {
					showMessage(t('dodgedSymbolAttack', { luck: this.player.luck_combat }));
					if (typeof BattleStage !== 'undefined') {
						BattleStage.playEnemyAttack({ dodged: true, rage: rageMultiplier > 1 });
					}
					if (this.player.luck_combat > 0) {
						this.player.luck_combat = Math.max(0, this.player.luck_combat - 1);
						showMessage(t('luckConsumed', { remaining: this.player.luck_combat }));
					}
				} else {
					const consumedShield = Math.min(this.player.shield, adjustedDmg);
					const mitigated = Math.max(0, adjustedDmg - this.player.shield);
					this.player.shield -= consumedShield;
					this.player.hp -= mitigated;
					showMessage(t('enemySymbolAttackDetail', { count: matchCount, raw: adjustedDmg, absorbed: consumedShield, actual: mitigated, shieldLeft: this.player.shield }));
					if (typeof BattleStage !== 'undefined') {
						BattleStage.playEnemyAttack({ dodged: false, damage: adjustedDmg, absorbed: consumedShield, actual: mitigated, rage: rageMultiplier > 1 });
					}
				}
				break;
			}
			case '💰': {
				// Gold scales with map progress, difficulty, and playthroughs
				const playthroughs = parseInt(localStorage.getItem('egypt_playthroughs') || '0', 10);
				// Batch 2 economy: gold symbol was the main inflation source
				// (base 80+5/step, full combo multiplier). Now 35+2/step with
				// diminishing combo (sqrt) so gold still feels good, not broken.
				const progressBonus = Math.floor(this.map_steps * 2); // +2 per map step
				const difficultyBonus = this.difficulty * 10; // +10 per difficulty level
				const ngPlusBonus = playthroughs * 25; // +25 per playthrough
				const baseGold = 35 + progressBonus + difficultyBonus + ngPlusBonus;
				const got = this._calcScaledValue(baseGold, matchCount, tripleBonus, Math.sqrt(comboMultiplier));
				this.player.gold += got;
				showMessage(t('goldGain', { gold: got, count: matchCount, combo: effectiveCombo }));
				if (typeof BattleStage !== 'undefined') {
					BattleStage.playBuff({ label: `+${got} G`, color: '#ffd147' });
				}
				break;
			}
			default: {
				showMessage(t('noSymbolEffect'));
				break;
			}
		}
	},

	/**
	 * Handle victory - rewards and battle end
	 * @private
	 */
	_handleVictory() {
		showMessage(t('victoryMessage'));
		if (typeof BattleStage !== 'undefined') {
			BattleStage.playVictory();
		}

		// Play victory music
		if (typeof MusicSystem !== 'undefined') {
			MusicSystem.playVictory();
		}

		// Check for bandit loot
		if (this.player.banditsLoot) {
			const banditGold = this.player.banditsLoot;
			this.player.gold += banditGold;
			showMessage(t('banditLootRecovered', { gold: banditGold }));
			this.player.banditsLoot = 0;
		}

	// Pyramid multiplier from Config
	const pyramidMultiplier = this.inPyramid ? Config.BATTLE.PYRAMID_XP_MULTIPLIER : 1;

	// New Game+ reward multiplier (increases gold and XP for higher playthroughs)
	const playthroughs = parseInt(localStorage.getItem('egypt_playthroughs') || '0', 10);
	let ngPlusRewardMultiplier = 1.0;
	if (playthroughs > 0) {
		// Each playthrough adds 30% more rewards
		ngPlusRewardMultiplier = 1.0 + (playthroughs * 0.3);
	}

	// Enemy type reward multiplier (elite x2, mini-boss x3)
	// Batch 2 fix: judge by enemy type, not strength — strength already
	// includes the x1.5 normal-map bonus, so elites were paid mini-boss
	// rewards (x3) and mini-bosses boss rewards (x5), inflating XP/gold.
	let enemyTypeMultiplier = 1;
	if (this.enemy.type === 'boss') {
		enemyTypeMultiplier = 5;
	} else if (this.enemy.type === 'mini_boss') {
		enemyTypeMultiplier = 3;
	} else if (this.enemy.type === 'elite') {
		enemyTypeMultiplier = 2;
	}

	// Gold reward based on difficulty with New Game+ bonus
	const baseReward = 20 * this.difficulty;
	const reward = Math.floor(baseReward * pyramidMultiplier * enemyTypeMultiplier * ngPlusRewardMultiplier);
	this.player.gold += reward;
	if (this.player) {
		this.player.stats = this.player.stats || { defeated: 0, elitesDefeated: 0, bossesDefeated: 0, maxCombo: 0, pyramidsCleared: 0, stepsTaken: 0, totalGoldEarned: 0 };
		this.player.stats.defeated = (this.player.stats.defeated || 0) + 1;
		this.player.stats.totalGoldEarned = (this.player.stats.totalGoldEarned || 0) + reward;
		if (this.enemy && this.enemy.type === 'elite') this.player.stats.elitesDefeated = (this.player.stats.elitesDefeated || 0) + 1;
		if (this.enemy && (this.enemy.type === 'mini_boss' || this.enemy.type === 'boss')) this.player.stats.bossesDefeated = (this.player.stats.bossesDefeated || 0) + 1;
	}

	let rewardMsg = `獲得金幣 ${reward}`;
	if (playthroughs > 0) {
		rewardMsg += ` [周目 ${playthroughs + 1}]`;
	}
	if (this.inPyramid) {
		rewardMsg = `🔺 金字塔獎勵 x${pyramidMultiplier}！獲得金幣 ${reward} (基礎 ${baseReward} x${pyramidMultiplier}`;
		if (enemyTypeMultiplier > 1) {
			rewardMsg += ` x${enemyTypeMultiplier}`;
		}
		if (ngPlusRewardMultiplier > 1) {
			rewardMsg += ` x${ngPlusRewardMultiplier.toFixed(1)}`;
		}
		rewardMsg += ')';
	} else if (enemyTypeMultiplier > 1 || ngPlusRewardMultiplier > 1) {
		let multipliers = [];
		if (enemyTypeMultiplier > 1) multipliers.push(`x${enemyTypeMultiplier}`);
		if (ngPlusRewardMultiplier > 1) multipliers.push(`x${ngPlusRewardMultiplier.toFixed(1)}`);
		rewardMsg += ` (基礎 ${baseReward} ${multipliers.join(' ')})`;
	}
	showMessage(rewardMsg);

	// XP calculation with New Game+ bonus
	const mapMultiplier = Math.pow(2, this.difficulty - 1);
	const baseXP = Math.floor(17 * this.difficulty * (this.enemy.strength || 1)); // Batch 2: 15->17 offsets reward-mult fix so leveling doesn't stall
	const xpGain = Math.floor(baseXP * mapMultiplier * pyramidMultiplier * enemyTypeMultiplier * ngPlusRewardMultiplier);
	if (this.inPyramid) {
		showMessage(`🔺 金字塔經驗值 x${pyramidMultiplier}！`);
	}
	if (playthroughs > 0) {
		showMessage(`🔄 周目獎勵加成 x${ngPlusRewardMultiplier.toFixed(1)}！`);
	}
	this.addXP(xpGain);
	this._mapSummary = this._mapSummary || { battlesWon: 0, goldEarned: 0, expEarned: 0, droppedItems: [] };
	this._mapSummary.battlesWon += 1;
	this._mapSummary.goldEarned += reward;
	this._mapSummary.expEarned += xpGain;
	// Drop mechanism
		this._handleLootDrop(pyramidMultiplier, enemyTypeMultiplier);

		// End battle
		// Bloodline: onKill effects (e.g., heal on kill)
		try{
			const bl = this.player && (this.player.bloodline || this.player.selectedBloodline);
			if(bl && bl.flags && typeof bl.flags.onKill_healPercent === 'number'){
				const pct = bl.flags.onKill_healPercent;
				const heal = Math.max(1, Math.floor((this.player.max_hp || 0) * pct));
				this.player.hp = Math.min(this.player.max_hp, (this.player.hp || 0) + heal);
				const blName = (typeof Bloodline !== 'undefined' && Bloodline.getName) ? Bloodline.getName(bl) : (bl.name || '');
				const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
				const msg = lang === 'en' ? `❤️ Bloodline [${blName}]: Kill healed +${heal} HP!`
					: lang === 'fr' ? `❤️ Lignée [${blName}] : +${heal} PV après victoire !`
					: `❤️ 血脈【${blName}】發動：擊殺回復 +${heal} HP！`;
				showMessage(msg);
			}
		}catch(e){ console.warn('onKill bloodline handling failed', e); }

		this._endBattle();
	},

	/**
	 * Return human-readable localized name for internal buff/debuff keys
	 * so raw snake_case identifiers never appear in game messages.
	 * @private
	 */
	_statusName(key) {
		const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
		const map = {
			attack:           { 'zh-TW': '攻擊提升', 'en': 'Attack Up', 'fr': 'Attaque +' },
			penetration:      { 'zh-TW': '穿透提升', 'en': 'Armor Pierce', 'fr': 'Perce-armure' },
			evasion:          { 'zh-TW': '閃避提升', 'en': 'Evasion Up', 'fr': 'Esquive +' },
			counter:          { 'zh-TW': '反擊姿態', 'en': 'Counter Stance', 'fr': 'Contre-attaque' },
			shield:           { 'zh-TW': '護盾增益', 'en': 'Shield Buff', 'fr': 'Bouclier' },
			regen:            { 'zh-TW': '持續回復', 'en': 'Regeneration', 'fr': 'Régénération' },
			stamina:          { 'zh-TW': '體力回復', 'en': 'Stamina Boost', 'fr': 'Endurance +' },
			mana:             { 'zh-TW': '魔力回復', 'en': 'Mana Boost', 'fr': 'Mana +' },
			burn:             { 'zh-TW': '灼燒', 'en': 'Burn', 'fr': 'Brûlure' },
			burn_mage:        { 'zh-TW': '烈焰灼燒', 'en': 'Flame Burn', 'fr': 'Brûlure de feu' },
			burn_mage_strong: { 'zh-TW': '強化灼燒', 'en': 'Intense Burn', 'fr': 'Brûlure intense' },
			burn_strong:      { 'zh-TW': '烈火灼燒', 'en': 'Strong Burn', 'fr': 'Brûlure forte' },
			scorch_mage:      { 'zh-TW': '焦炎灼燒', 'en': 'Scorch', 'fr': 'Calcination' },
			solar_burn:       { 'zh-TW': '太陽灼燒', 'en': 'Solar Burn', 'fr': 'Brûlure solaire' },
			desert_wrath_burn:{ 'zh-TW': '沙暴炎灼', 'en': 'Desert Wrath', 'fr': 'Colère du désert' },
			bleed:            { 'zh-TW': '流血', 'en': 'Bleed', 'fr': 'Saignement' },
			bleed_warrior:    { 'zh-TW': '裂傷流血', 'en': 'Laceration', 'fr': 'Saignement' },
			poison:           { 'zh-TW': '中毒', 'en': 'Poison', 'fr': 'Poison' },
			poison_archer:    { 'zh-TW': '毒箭劇毒', 'en': 'Venom', 'fr': 'Poison' },
			corpse_poison:    { 'zh-TW': '屍毒', 'en': 'Corpse Poison', 'fr': 'Poison macabre' },
			frozen:           { 'zh-TW': '冰凍', 'en': 'Frozen', 'fr': 'Gel' },
			shock_mage:       { 'zh-TW': '雷電震盪', 'en': 'Shock', 'fr': 'Choc électrique' },
			curse_mage:       { 'zh-TW': '虛弱詛咒', 'en': 'Curse', 'fr': 'Malédiction' },
			armor_break:      { 'zh-TW': '破甲', 'en': 'Armor Break', 'fr': 'Armure brisée' },
			armor_down:       { 'zh-TW': '防禦下降', 'en': 'Defense Down', 'fr': 'Défense -' },
			slow_archer:      { 'zh-TW': '冰凍減速', 'en': 'Frost Slow', 'fr': 'Ralentissement' },
			blind:            { 'zh-TW': '致盲', 'en': 'Blind', 'fr': 'Cécité' },
			quicksand_slow:   { 'zh-TW': '流沙減速', 'en': 'Quicksand Slow', 'fr': 'Sables mouvants' },
			rage:             { 'zh-TW': '狂怒', 'en': 'Rage', 'fr': 'Rage' }
		};
		const entry = map[key];
		if (entry) return entry[lang] || entry['en'];
		return lang === 'zh-TW' ? '特殊狀態' : (lang === 'fr' ? 'Effet spécial' : 'Special Effect');
	},

	/**
	 * Process active debuffs on player (called at start of player's turn)
	 * Applies damage-over-time effects and decrements counters
	 * @private
	 */
	_processDebuffs() {
		if (!this.player || !this.player.debuffs) return;
		const d = this.player.debuffs;
		// Corpse poison (supports stacked and legacy formats)
		if (d.corpse_poison) {
			const info = d.corpse_poison;
			if (info.stacks && Array.isArray(info.stacks)) {
				let total = 0;
				let minTurns = Infinity;
				for (const st of info.stacks) {
					if (st.turns > 0) {
						total += st.dmg || 0;
						minTurns = Math.min(minTurns, st.turns || 0);
					}
				}
				if (total > 0) {
					this.player.hp = Math.max(0, this.player.hp - total);
					showMessage(t('corpse_poison_tick_stacks', { total, stacks: info.stacks.length, turns: minTurns }));
				}
				// decrement and cleanup
				for (let i = info.stacks.length - 1; i >= 0; i--) {
					info.stacks[i].turns -= 1;
					if (info.stacks[i].turns <= 0) {
						info.stacks.splice(i, 1);
					}
				}
				if (info.stacks.length === 0) {
					delete d.corpse_poison;
					showMessage('🟢 屍毒已消失');
				}
				this._checkPlayerDeath();
			} else if (info.turns > 0) {
				// legacy single-object format
				const dotDmg = Number(info.dmg) || 0;
				if (dotDmg > 0) {
					this.player.hp = Math.max(0, (Number(this.player.hp) || 0) - dotDmg);
					showMessage(t('corpse_poison_tick_single', { dmg: dotDmg, turns: info.turns }));
				}
				info.turns -= 1;
				if (info.turns <= 0) {
					delete d.corpse_poison;
					showMessage('🟢 屍毒已消失');
				}
				this._checkPlayerDeath();
			}
		}

		// Process temporary player buffs (decrement turns and remove)
		try{
			if(this.player && this.player.temp_buffs){
				for(const key of Object.keys(this.player.temp_buffs)){
					const info = this.player.temp_buffs[key];
					if(info.turns > 0){
						info.turns -= 1;
						if(info.turns <= 0){
							delete this.player.temp_buffs[key];
							this.showMessage(`🔻 暫時增益「${this._statusName(key)}」已消失`);
						}
					}
				}
			}
		}catch(e){ console.warn('Temp buffs processing failed', e); }
	},

	/**
	 * Process active debuffs on enemy (called at start of player's turn)
	 * Applies damage-over-time effects and decrements counters
	 * @private
	 */
	_processEnemyDebuffs() {
		if (!this.enemy || !this.enemy.debuffs) return;
		const d = this.enemy.debuffs;
		// iterate over debuffs (support stacked and legacy formats)
		for (const key of Object.keys(d)) {
			const info = d[key];
			if (info.stacks && Array.isArray(info.stacks)) {
				let total = 0;
				let minTurns = Infinity;
				for (const st of info.stacks) {
					if (st.turns > 0) {
						total += Number(st.dmg) || 0;
						minTurns = Math.min(minTurns, st.turns || 0);
					}
				}
				if (total > 0) {
					this.enemy.hp = Math.max(0, (Number(this.enemy.hp) || 0) - total);
					showMessage(`🔥 敵人「${this._statusName(key)}」：受到 ${total} 點傷害（${info.stacks.length} 層，最短 ${minTurns} 回合）`);
				}
				// decrement and cleanup
				for (let i = info.stacks.length - 1; i >= 0; i--) {
					info.stacks[i].turns -= 1;
					if (info.stacks[i].turns <= 0) info.stacks.splice(i, 1);
				}
				if (!info.stacks.length) {
					delete d[key];
					showMessage(`🟢 敵人「${this._statusName(key)}」效果消失`);
				}
			} else if (info.turns > 0) {
				// legacy single-object format (supports non-damage debuffs like armor_break, slow_archer, blind, frozen)
				const dotDmg = Number(info.dmg) || 0;
				if (dotDmg > 0) {
					this.enemy.hp = Math.max(0, (Number(this.enemy.hp) || 0) - dotDmg);
					showMessage(`🔥 敵人「${this._statusName(key)}」：受到 ${dotDmg} 點傷害（剩餘 ${info.turns} 回合）`);
				}
				info.turns -= 1;
				if (info.turns <= 0) {
					delete d[key];
					showMessage(`🟢 敵人「${this._statusName(key)}」效果消失`);
				}
			}
		}
		// If enemy died from DoT (or HP somehow invalid), handle victory
		if (!Number.isFinite(this.enemy.hp) || this.enemy.hp <= 0) {
			this.enemy.hp = 0;
			// Sync UI while still in battle so the enemy HP display shows 0/max
			if (typeof this.updateStatus === 'function') this.updateStatus();
			this._handleVictory();
		}
	},

	/**
	 * Process active buffs on enemy (called each turn)
	 * Decrements turn counters and removes expired buffs
	 * @private
	 */
	_processEnemyBuffs() {
		if (!this.enemy || !this.enemy.buffs) return;
		const buffs = this.enemy.buffs;
		
		for (const key of Object.keys(buffs)) {
			const buff = buffs[key];
			if (buff.turns > 0) {
				buff.turns -= 1;
				if (buff.turns <= 0) {
					delete buffs[key];
					if (key === 'rage') {
						showMessage('🔥 菁英怪物的狂怒狀態消失了！');
					} else {
						showMessage(`🟢 敵人「${this._statusName(key)}」效果消失`);
					}
				}
			}
		}
	},

	/**
	 * Handle loot drops after victory
	 * @private
	 */
	_handleLootDrop(pyramidMultiplier, enemyTypeMultiplier) {
		const recordDrop = (item) => {
			if (!item || !item.name) return;
			this._mapSummary = this._mapSummary || { battlesWon: 0, goldEarned: 0, expEarned: 0, droppedItems: [] };
			this._mapSummary.droppedItems.push(item.name);
		};
		const ctx = {
			difficulty: this.difficulty || 1,
			mapSteps: this.inPyramid ? (this.normalMapSteps || 0) : (this.map_steps || 0),
			player: this.player, origin: this.inPyramid ? 'pyramid' : 'battle'
		};
		const drop = (weights, opts) => {
			const rarity = EquipmentSystem.pickRarity(weights);
			if (rarity === 'common' && !(opts && opts.allowCommon)) return null;
			let item = EquipmentSystem.generate(rarity, Object.assign({}, ctx, opts || {}));
			// Batch 2: avoid duplicate same-slot epic/legendary drops in a
			// short span (playtest got two epic staves back to back) — reroll
			// into a different slot instead of devaluing the rarity.
			if (item && (rarity === 'epic' || rarity === 'legendary') && this.player) {
				const last = this.player._lastEpicDrop;
				const stepNow = ctx.mapSteps || 0;
				if (last && last.slot === item.slot && stepNow - last.step <= 6 && !(opts && opts.slot)) {
					const others = ['weapon', 'armor', 'amulet'].filter(s2 => s2 !== item.slot);
					const altSlot = others[Math.floor(Math.random() * others.length)];
					item = EquipmentSystem.generate(rarity, Object.assign({}, ctx, opts || {}, { slot: altSlot }));
				}
				if (item) this.player._lastEpicDrop = { slot: item.slot, step: stepNow };
			}
			this.addItemToInventory(item); recordDrop(item);
			return item;
		};
		const W = EquipmentSystem.DROP_WEIGHTS;

		if (this.inPyramid) {
			const isToughPyramid = enemyTypeMultiplier >= 2;
			const isBoss = enemyTypeMultiplier >= 5;
			const dropCount = isToughPyramid ? 1 : (Math.random() < 0.75 ? 1 : 0);
			showMessage(dropCount > 0
				? `🔺 金字塔寶藏！掉落 ${dropCount} 件套裝裝備`
				: `🔺 金字塔寶藏...但這次沒有額外掉落`);
			for (let i = 0; i < dropCount; i++) {
				// Set drops target incomplete sets/slots (collection goal);
				// the pyramid boss guarantees the closest-to-complete set.
				drop(isToughPyramid ? W.pyramidTough : W.pyramid,
					{ isPyramid: true, bandBonus: 1, bossDrop: isBoss, allowCommon: true });
			}
			return;
		}
		if (enemyTypeMultiplier === 5) {
			const dropCount = 2 + Math.floor(Math.random() * 3);
			showMessage(`👑 終極頭目掉落 ${dropCount} 件裝備！`);
			for (let i = 0; i < dropCount; i++) drop(W.boss, { bandBonus: 1 });
		} else if (enemyTypeMultiplier === 3) {
			const dropCount = 1 + Math.floor(Math.random() * 2);
			showMessage(`💎 小頭目掉落 ${dropCount} 件裝備！`);
			for (let i = 0; i < dropCount; i++) drop(W.mini_boss, { allowCommon: true });
		} else if (enemyTypeMultiplier === 2) {
			if (Math.random() * 100 < 85) {
				const dropCount = 1 + Math.floor(Math.random() * 2);
				showMessage(`⚔️ 精英掉落 ${dropCount} 件裝備！`);
				for (let i = 0; i < dropCount; i++) drop(W.elite, { allowCommon: true });
			}
		} else {
			drop(W.normal);
		}
	},
	/**
	 * End battle and restore UI state
	 * @private
	 */
	_endBattle() {
		// Check if this was a boss battle that completed the game
		// Game is complete only when defeating boss on the 6th map (difficulty >= 6)
		const wasBossBattle = this.enemy.type === 'boss';
		const isGameComplete = wasBossBattle && !this.inPyramid && this.map_steps >= this.map_goal && this.difficulty >= 6;

		// Stop auto-spin
		try { stopAutoSpinLoop(); } catch(e) {}

		this.inBattle = false;

		// Switch back to exploration music (unless victory fanfare is playing, which auto-returns to exploration)
		if (typeof MusicSystem !== 'undefined' && !isGameComplete && MusicSystem.currentTrack !== 'victory') {
			MusicSystem.switchTrack('exploration');
		}

		// Disable battle buttons (including flee)
		DOMRefs.disableBattle();
		if (typeof App !== 'undefined' && typeof App.setStoryHeadline === 'function') {
			const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
			App.setStoryHeadline(lang === 'en' ? `🏆 Victory! Defeated ${this.enemy.name} — continue exploring.`
				: lang === 'fr' ? `🏆 Victoire ! ${this.enemy.name} vaincu — continuez l'exploration.`
				: `🏆 戰鬥勝利！擊敗了 ${this.enemy.name}，請繼續探索沙漠！`);
		}

		// Disable and reset auto-spin button
		if (DOMRefs.autoSpinBtn) {
			DOMRefs.autoSpinBtn.disabled = true;
			DOMRefs.autoSpinBtn.textContent = (typeof t === 'function') ? t('auto_spin_text_start') : '自動旋轉';
			DOMRefs.autoSpinBtn.style.background = '';
		}

		// Enable movement buttons
		DOMRefs.enableMovement();

		this.enemy.turnsToAttack = 3;

		// Run any deferred post-battle branch events (e.g. treasure_drop, epic_loot) AFTER victory
		if (Array.isArray(this._pendingBattleBranches) && this._pendingBattleBranches.length > 0) {
			const pendingBranches = this._pendingBattleBranches;
			this._pendingBattleBranches = null;
			if (typeof this.handleBranchEvents === 'function') {
				this.handleBranchEvents(pendingBranches, 'afterBattle');
			}
		}
		if (typeof this.updateStatus === 'function') this.updateStatus();
		if (typeof Batch3 !== 'undefined' && Batch3.checkAchievements) Batch3.checkAchievements(this, true);

		// Check if game is complete (boss defeated at map goal)
		if (isGameComplete) {
			// Show victory screen for game completion
			if (typeof this.showVictoryScreen === 'function') {
				// Delay slightly to let victory message show
				setTimeout(() => {
					this.showVictoryScreen();
				}, 1500);
			} else {
				console.error('showVictoryScreen method not found');
				// Fallback to normal map progression
				this.nextMap();
			}
			return;
		}

		// Check if pyramid or map goal reached after battle ends
		if (this.inPyramid && (wasBossBattle || this.pyramidSteps >= this.pyramidMaxSteps)) {
			this.exitPyramid();
		} else if (!this.inPyramid && this.map_steps >= this.map_goal) {
			if (typeof this.showMapCompleteModal === 'function') {
				this.showMapCompleteModal();
			} else {
				this.nextMap();
			}
		} else {
			// Batch 2: prepare next directions so category hints are fresh
			this.currentDirections = null;
			this.generateDirectionHints();
		}
	},

	/**
	 * Check if player died and handle resurrection or game over
	 * @private
	 */
	_checkPlayerDeath() {
		if (this.player.hp <= 0) {
			// Check Phoenix / onDeath_reviveOnce bloodline first (once per battle, saves potions!)
			const bl = this.player && (this.player.bloodline || this.player.selectedBloodline);
			if (bl && bl.flags && bl.flags.onDeath_reviveOnce && !this.player._bloodline_revive_used) {
				const hpPct = bl.flags.onDeath_reviveOnce.hpPct || 0.60;
				const heal = Math.max(1, Math.floor((this.player.max_hp || 100) * hpPct));
				this.player.hp = heal;
				this.player._bloodline_revive_used = true;
				const blName = (typeof Bloodline !== 'undefined' && Bloodline.getName) ? Bloodline.getName(bl) : (bl.name || '');
				const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
				const msg = lang === 'en' ? `🔥 Bloodline [${blName}]: Phoenix Rebirth! Revived with ${heal} HP (used for this battle).`
					: lang === 'fr' ? `🔥 Lignée [${blName}] : Renaissance du Phénix ! ${heal} PV restaurés.`
					: `🔥 血脈【${blName}】發動：免死復活並回復 ${heal} HP！（本場已觸發）`;
				showMessage(msg);
				if (typeof BattleStage !== 'undefined') {
					BattleStage.playRevive();
				}
				return;
			}
			if (this.player.potions > 0) {
				this.player.potions -= 1;
				this.player.hp = this.player.max_hp;
				this.player.stamina = this.player.max_stamina;
				const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
				const leftCount = this.player.potions;
				const reviveMsg = lang === 'en' ? `Your potion took effect! You are back at full health! (${leftCount} potion(s) left)`
					: lang === 'fr' ? `La potion a agi ! Vous voilà de retour avec tous vos points de vie ! (${leftCount} potion(s) restante(s))`
					: `藥水發揮作用，你滿血復活了！（藥水剩 ${leftCount} 瓶）`;
				showMessage(reviveMsg);
				if (typeof BattleStage !== 'undefined') {
					BattleStage.playRevive();
				}
				if (typeof this.updateStatus === 'function') {
					this.updateStatus();
				}
			} else {
				showMessage('你倒下了，遊戲結束。沒有藥水可用。請重新整理頁面以重玩。');
				if (typeof BattleStage !== 'undefined') {
					BattleStage.playDefeat();
				}
				try { stopAutoSpinLoop(); } catch(e) {}
				this.inBattle = false;
				this._pendingBattleBranches = null;
				this._pendingStoryBranches = null;
				if (typeof this.updateStatus === 'function') this.updateStatus();
				if (typeof MusicSystem !== 'undefined') {
					MusicSystem.switchTrack('exploration');
				}
				DOMRefs.disableBattle();
				if (DOMRefs.autoSpinBtn) {
					DOMRefs.autoSpinBtn.disabled = true;
					DOMRefs.autoSpinBtn.textContent = (typeof t === 'function') ? t('auto_spin_text_start') : '自動旋轉';
					DOMRefs.autoSpinBtn.style.background = '';
				}
				if (typeof this.showRunSummary === 'function') {
					setTimeout(() => this.showRunSummary('gameover'), 600);
				}
			}
		}
	}
};

// cloneItem and pickWeightedRarity are now in js/combat/EnemyGenerator.js
