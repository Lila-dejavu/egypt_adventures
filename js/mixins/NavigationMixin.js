// ===== Navigation Module =====
// Handles navigation, direction hints, event dispatching, and map progression

/**
 * Navigation mixin - methods to be attached to Game prototype
 * Dependencies: showMessage (global), t (global - i18n), currentLanguage (global),
 *               chooseEvent (from data.js), BranchHandlers (from branchHandlers.js)
 */
const NavigationMixin = {
	/**
	 * Prepare direction event paths for 前/左/右 without printing preview hints.
	 * Used by the metro-line route map so each direction maps to an existing event.
	 */
	prepareDirectionEvents() {
		// Handle oasis blessing effect (auto-recovery)
		if (this.player.oasisBlessing && this.player.oasisBlessing > 0) {
			const healAmount = Math.floor(this.player.max_hp * 0.05);
			const staminaAmount = Math.floor(this.player.max_stamina * 0.05);
			this.player.hp = Math.min(this.player.max_hp, this.player.hp + healAmount);
			this.player.stamina = Math.min(this.player.max_stamina, this.player.stamina + staminaAmount);
			this.player.oasisBlessing--;
			showMessage(`🌴 綠洲祝福：自動恢復 ${healAmount} HP 和 ${staminaAmount} 體力（剩餘 ${this.player.oasisBlessing} 次）`);
		}

		// Pre-determine events and possible branches for each direction.
		// Exclude chain-story events already completed on this map, the immediate previous
		// non-combat event, and duplicate non-combat events across the 3 directions.
		const COMBAT_EVENTS = new Set(['monster', 'elite', 'mini_boss']);
		const excluded = new Set();
		if (!this.inPyramid) {
			if (typeof AdventureSystem !== 'undefined') {
				const advSt = AdventureSystem.ensureState(this);
				(advSt.completed || []).forEach(id => excluded.add(id));
			}
			if (this._lastNonCombatEvent && !COMBAT_EVENTS.has(this._lastNonCombatEvent)) {
				excluded.add(this._lastNonCombatEvent);
			}
		}

		const directions = {};
		['前', '左', '右'].forEach(dir => {
			const path = this.generateBranchPath(excluded);
			directions[dir] = path;
			if (!this.inPyramid && path && path.main && !COMBAT_EVENTS.has(path.main)) {
				excluded.add(path.main);
			}
		});

		// Caravan rest guarantee: ensure at least one caravan rest per map
		if (!this.inPyramid && !this.hasEncounteredCaravanRest) {
			const progressRatio = this.map_steps / (this.map_goal || 40);
			const dirKeys = Object.keys(directions);

			// If map progress > 60% and no caravan rest yet, force one direction to have it
			if (progressRatio >= 0.6) {
				const targetDir = dirKeys[Math.floor(Math.random() * dirKeys.length)];
				directions[targetDir].main = 'caravan_rest';
				directions[targetDir].branches = [];
				showMessage('🏪 你感覺前方不遠處有驛站的氣息...');
			} else if (progressRatio >= 0.3 && Math.random() < 0.4) {
				// After 30% progress, 40% chance to spawn caravan in one direction
				const targetDir = dirKeys[Math.floor(Math.random() * dirKeys.length)];
				directions[targetDir].main = 'caravan_rest';
			}
		}

		// Bandit info effect: increase good event probability
		if (this.player.banditInfo && this.player.banditInfo > 0) {
			const goodEvents = ['merchant', 'oasis', 'buried_treasure', 'ancient_shrine', 'caravan_rest', 'trading_post', 'desert_oasis'];
			const dirKeys = Object.keys(directions);
			const targetDir = dirKeys[Math.floor(Math.random() * dirKeys.length)];
			const goodEvent = goodEvents[Math.floor(Math.random() * goodEvents.length)];
			directions[targetDir].main = goodEvent;
			showMessage(`🗺️ 強盜情報：你感覺${targetDir}方似乎有好東西...（剩餘 ${this.player.banditInfo} 次）`);
			this.player.banditInfo--;
		}

		// Pyramid dungeon doesn't appear in first 10 steps
		if (!this.inPyramid && this.map_steps <= 10) {
			excluded.add('pyramid');
			Object.keys(directions).forEach(dir => {
				if (directions[dir].main === 'pyramid') {
					directions[dir] = this.generateBranchPath(excluded);
					if (directions[dir].main && !COMBAT_EVENTS.has(directions[dir].main)) {
						excluded.add(directions[dir].main);
					}
				}
			});
		}

		this.currentDirections = directions;
		return directions;
	},

	/**
	 * Generate direction hints with branch paths
	 */
	generateDirectionHints() {
		const directions = this.prepareDirectionEvents();

		// Hint key pools by event type (storing keys lets renderDirectionHints re-translate cleanly on language switch)
		const hintKeyPools = {
			'monster': ['hintBattle', 'hintDust', 'hintKilling', 'hintRoar', 'hintFootprints', 'hintMonster1', 'hintMonster2', 'hintMonster3', 'hintMonster4', 'hintMonster5', 'hintMonster6', 'hintMonster7', 'hintMonster8', 'hintMonster9', 'hintMonster10'],
			'elite': ['hintPowerful', 'hintGiantShadow', 'hintDeepRoar', 'hintDanger', 'hintElite1', 'hintElite2', 'hintElite3', 'hintElite4', 'hintElite5', 'hintElite6', 'hintElite7', 'hintElite8', 'hintElite9', 'hintElite10'],
			'mini_boss': ['hintTemple', 'hintTerror', 'hintFootsteps', 'hintHugeShadow', 'hintMiniBoss1', 'hintMiniBoss2', 'hintMiniBoss3', 'hintMiniBoss4', 'hintMiniBoss5', 'hintMiniBoss6', 'hintMiniBoss7', 'hintMiniBoss8', 'hintMiniBoss9', 'hintMiniBoss10'],
			'merchant': ['hintCaravanBells', 'hintTent', 'hintSpices', 'hintMerchantFlag', 'hintMerchant1', 'hintMerchant2', 'hintMerchant3', 'hintMerchant4', 'hintMerchant5', 'hintMerchant6', 'hintMerchant7', 'hintMerchant8', 'hintMerchant9', 'hintMerchant10'],
			'black_market': ['hintMysteryDeal', 'hintBlackTent', 'hintBlackMarket', 'hintMaskedMerchant', 'hintBlackMarket1', 'hintBlackMarket2', 'hintBlackMarket3', 'hintBlackMarket4', 'hintBlackMarket5', 'hintBlackMarket6', 'hintBlackMarket7', 'hintBlackMarket8', 'hintBlackMarket9', 'hintBlackMarket10'],
			'oasis': ['hintWater', 'hintGreen', 'hintMoist', 'hintPalms', 'hintFreshWater', 'hintOasis1', 'hintOasis2', 'hintOasis3', 'hintOasis4', 'hintOasis5', 'hintOasis6', 'hintOasis7', 'hintOasis8', 'hintOasis9', 'hintOasis10'],
			'sandstorm': ['hintSandstorm', 'hintStrongWind', 'hintWindSound', 'hintDarkSky', 'hintSandstorm1', 'hintSandstorm2', 'hintSandstorm3', 'hintSandstorm4', 'hintSandstorm5', 'hintSandstorm6', 'hintSandstorm7', 'hintSandstorm8', 'hintSandstorm9', 'hintSandstorm10'],
			'buried_treasure': ['hintStrangeMark', 'hintAncientSign', 'hintShining', 'hintTreasure', 'hintTreasure1', 'hintTreasure2', 'hintTreasure3', 'hintTreasure4', 'hintTreasure5', 'hintTreasure6', 'hintTreasure7', 'hintTreasure8', 'hintTreasure9', 'hintTreasure10'],
			'pyramid': ['hintPyramidTop', 'hintAncientTemple', 'hintStone', 'hintMystery', 'hintPyramid1', 'hintPyramid2', 'hintPyramid3', 'hintPyramid4', 'hintPyramid5', 'hintPyramid6', 'hintPyramid7', 'hintPyramid8', 'hintPyramid9', 'hintPyramid10'],
			'dead_traveler': ['hintDeadTraveler', 'hintAbandonedItems', 'hintOldBackpack', 'hintTragedy', 'hintDeadTraveler1', 'hintDeadTraveler2', 'hintDeadTraveler3', 'hintDeadTraveler4', 'hintDeadTraveler5', 'hintDeadTraveler6', 'hintDeadTraveler7', 'hintDeadTraveler8', 'hintDeadTraveler9', 'hintDeadTraveler10'],
			'ancient_shrine': ['hintShrine', 'hintStatue', 'hintHoly', 'hintRune', 'hintShrine1', 'hintShrine2', 'hintShrine3', 'hintShrine4', 'hintShrine5', 'hintShrine6', 'hintShrine7', 'hintShrine8', 'hintShrine9', 'hintShrine10'],
			'caravan_rest': ['hintCaravanRest', 'hintLaughter', 'hintCampfire', 'hintFood', 'hintCaravanRest1', 'hintCaravanRest2', 'hintCaravanRest3', 'hintCaravanRest4', 'hintCaravanRest5', 'hintCaravanRest6', 'hintCaravanRest7', 'hintCaravanRest8', 'hintCaravanRest9', 'hintCaravanRest10'],
			'lost_merchant': ['hintLostMerchant1', 'hintLostMerchant2', 'hintLostMerchant3'],
			'cursed_shrine': ['hintCursedShrine1', 'hintCursedShrine2', 'hintCursedShrine3'],
			'bandit_ambush': ['hintBanditAmbush1', 'hintBanditAmbush2', 'hintBanditAmbush3'],
			'ancient_puzzle': ['hintAncientPuzzle1', 'hintAncientPuzzle2', 'hintAncientPuzzle3'],
			'desert_oasis': ['hintDesertOasis1', 'hintDesertOasis2', 'hintDesertOasis3', 'hintDesertOasis4'],
			'sphinx_trial': ['hintSphinxTrial1', 'hintSphinxTrial2'],
			'pharaoh_sanctum': ['hintPharaohSanctum1', 'hintPharaohSanctum2'],
			'anubis_scales': ['hintAnubisScales1', 'hintAnubisScales2'],
			'phantom_caravan': ['hintPhantomCaravan1', 'hintPhantomCaravan2'],
			'nile_oracle': ['hintNileOracle1', 'hintNileOracle2'],
			'empty': ['hintEmpty1', 'hintEmpty2', 'hintEmpty3', 'hintEmpty4', 'hintEmpty5']
		};

		// Pick one hint key per direction and snapshot compass state
		const hasCompass = !!(this.player.compassEffect && this.player.compassEffect > 0);
		const chosenHintKeys = {};
		Object.keys(directions).forEach(dir => {
			const event = directions[dir].main;
			const pool = hintKeyPools[event] || hintKeyPools['empty'];
			chosenHintKeys[dir] = pool[Math.floor(Math.random() * pool.length)];
		});

		this._lastDirectionSnapshot = {
			directions,
			chosenHintKeys,
			hasCompass
		};

		// Consume compass effect ONCE per actual step (never on language switch!)
		if (hasCompass) {
			this.player.compassEffect--;
			if (this.player.compassEffect > 0) {
				showMessage(t('compassRemaining', { count: this.player.compassEffect }));
			} else {
				showMessage(t('compassExpired'));
			}
		}

		this.renderDirectionHints();
	},

	/**
	 * Render existing direction hints in the active language without mutating game state
	 */
	renderDirectionHints() {
		const snap = this._lastDirectionSnapshot;
		if (!snap || !snap.directions) return;

		const { directions, chosenHintKeys, hasCompass } = snap;
		const directionTexts = this.inPyramid ? {
			'前': t('pyramidDirFront'),
			'左': t('pyramidDirLeft'),
			'右': t('pyramidDirRight')
		} : {
			'前': t('dirFront'),
			'左': t('dirLeft'),
			'右': t('dirRight')
		};

		let message = this.inPyramid
			? `${t('pyramidPassage')}\n`
			: `${t('desertJourney')}\n`;

		Object.keys(directions).forEach(dir => {
			const eventPath = directions[dir];
			const event = eventPath.main;
			let hint = t(chosenHintKeys[dir] || 'hintEmpty1');
			// Strip trailing punctuation so we never produce double periods (。。 or ..)
			hint = String(hint || '').trim().replace(/[。.!！]+$/, '');

			let compassInfo = '';
			if (hasCompass) {
				const eventNameKey = `eventName_${event}`;
				const eventName = t(eventNameKey) !== eventNameKey ? t(eventNameKey) : event;
				compassInfo = ` 🧭[${eventName}]`;
			}

			let branchHint = '';
			if (eventPath.branches && eventPath.branches.length > 0) {
				branchHint = eventPath.branches.length > 1 ? ' ⭐' : ' ✨';
			}

			const endMark = currentLanguage === 'zh-TW' ? '。' : '.';
			message += `${directionTexts[dir]} ${hint}${compassInfo}${branchHint}${endMark}\n`;
		});

		message += `\n${t('chooseDirection')}`;
		showMessage(message);
	},

	/**
	 * Generate branch path with main event and possible branches
	 * @returns {Object} Path object with main event and branches array
	 */
	generateBranchPath(excludedSet) {
		const mainEvent = this.inPyramid ? this.choosePyramidEvent() : chooseEvent(excludedSet);
		const branches = [];

		// 30% chance to trigger branch
		if (Math.random() < 0.3) {
			const branchType = this.chooseBranchType(mainEvent);
			branches.push(branchType);
		}

		// 10% chance to trigger double branch
		if (Math.random() < 0.1 && branches.length > 0) {
			const secondBranch = this.chooseBranchType(mainEvent);
			if (secondBranch !== branches[0]) {
				branches.push(secondBranch);
			}
		}

		return { main: mainEvent, branches: branches };
	},

	/**
	 * Choose appropriate branch type based on main event
	 * @param {string} mainEvent - The main event type
	 * @returns {string} Branch type
	 */
	chooseBranchType(mainEvent) {
		const branchMap = {
			'monster': ['ambush', 'treasure_drop', 'ally_join', 'escape_route'],
			'elite': ['epic_loot', 'curse', 'power_surge', 'boss_insight'],
			'mini_boss': ['legendary_loot', 'god_blessing', 'ancient_power', 'hidden_passage'],
			'merchant': ['discount', 'rare_item', 'trade_quest', 'caravan_info'],
			'black_market': ['stolen_goods', 'black_contract', 'smuggler_route', 'forbidden_item'],
			'oasis': ['healing_spring', 'hidden_treasure', 'desert_guide', 'oasis_blessing'],
			'sandstorm': ['lost_items', 'shelter_find', 'storm_vision', 'sand_curse'],
			'pyramid': ['secret_chamber', 'pharaoh_curse', 'divine_trial', 'treasure_vault'],
			'ancient_shrine': ['god_trial', 'divine_gift', 'ancient_wisdom', 'curse_removal'],
			'buried_treasure': ['trap_avoid', 'double_loot', 'treasure_map', 'curse_item'],
			'dead_traveler': ['dying_wish', 'revenge_quest', 'inherited_skill', 'cursed_item'],
			'caravan_rest': ['trade_opportunity', 'rest_bonus', 'caravan_quest', 'guide_hire'],
			'empty': ['mirage', 'buried_cache', 'desert_spirit', 'quicksand']
		};

		const options = branchMap[mainEvent] || ['random_event'];

		// Prevent pyramid events within the pyramid
		if (this.inPyramid && mainEvent === 'pyramid') {
			return 'empty'; // Prevent pyramid events within the pyramid
		}

		return options[Math.floor(Math.random() * options.length)];
	},

	/**
	 * Handle player movement in a direction
	 * @param {string} direction - Direction chosen ('前', '左', '右')
	 */
	moveStep(direction) {
		// Phase 5+6 & Phase 7: Both desert & pyramid exploration use the 8x5 BoardMap grid
		if (typeof BoardMap !== 'undefined') {
			BoardMap.moveDirection(this, direction);
			return;
		}

		// If no direction hints exist, generate new ones
		if (!this.currentDirections) {
			this.generateDirectionHints();
			return; // Wait for player choice
		}

		// Get event path for chosen direction
		const eventPath = this.currentDirections[direction];

		const dirLabelMap = { '前': t('front'), '左': t('left'), '右': t('right') };
		const dirLabel = dirLabelMap[direction] || direction;

		if (this.inPyramid) {
			// Pyramid dungeon mode
			this.pyramidSteps += 1;
			showMessage(`${t('youChose')} ${dirLabel} ${t('direction')}🔺 ${t('pyramidExploration')}: ${this.pyramidSteps}/${this.pyramidMaxSteps} ${t('steps')}`);
		} else {
			// Normal map mode
			this.map_steps += 1;
			showMessage(`${t('youChose')} ${dirLabel} ${t('direction')} ${t('movedSteps')} ${this.map_steps}/${this.map_goal} ${t('steps')}`);
		}
		if (this.player) {
			this.player.stats = this.player.stats || { defeated: 0, elitesDefeated: 0, bossesDefeated: 0, maxCombo: 0, pyramidsCleared: 0, stepsTaken: 0, totalGoldEarned: 0 };
			this.player.stats.stepsTaken = (this.player.stats.stepsTaken || 0) + 1;
		}

		// Clear current direction mapping
		this.currentDirections = null;

		// Check if a cross-step foreshadowing follow-up event is due on this step
		const triggeredFollowup = (typeof AdventureSystem !== 'undefined' && AdventureSystem.checkPendingFollowup(this));

		// Guaranteed Bloodline Awakening Obelisk during early desert exploration:
		// Triggers at step 5+ once the player has a weapon, or guaranteed by step 7 even if unarmed.
		let triggeredBloodlineObelisk = false;
		if (!triggeredFollowup && !this.inPyramid && this.player && !this.player.bloodline && !this.player._bloodlineObeliskTriggered) {
			const hasWeapon = !!(this.player.equipment && this.player.equipment.weapon);
			if ((hasWeapon && this.map_steps >= 5) || this.map_steps >= 7) {
				this.player._bloodlineObeliskTriggered = true;
				if (typeof this.showBloodlineAwakeningModal === 'function') {
					triggeredBloodlineObelisk = true;
					const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
					const introMsg = lang === 'en'
						? '✨ A towering Ancient Obelisk rises from the dunes—divine bloodline runes resonate with you!'
						: (lang === 'fr'
							? '✨ Un obélisque antique surgit des dunes — des runes divines résonnent avec votre lignée !'
							: '✨ 沙漠深處升起一座古老方尖碑，碑文上的神聖血脈符文與你產生了強烈共鳴！');
					showMessage(introMsg);
					this.showBloodlineAwakeningModal({
						source: 'obelisk',
						boosted: false,
						onDone: () => {
							this.updateStatus();
							if (!this.inBattle && !this.inShop && !this.inStoryEvent) {
								this.generateDirectionHints();
							}
						}
					});
				}
			}
		}

		if (!triggeredFollowup && !triggeredBloodlineObelisk) {
			// Handle main event
			this.handleEvent(eventPath.main);

			// Handle branch events (skip if an immersive multi-stage modal opened)
			if (!this.inStoryEvent && eventPath.branches && eventPath.branches.length > 0) {
				this.handleBranchEvents(eventPath.branches);
			}
		}

		// Check if pyramid or normal map completed (only when not in battle or immersive story modal)
		if (!this.inBattle && !this.inStoryEvent) {
			if (this.inPyramid && this.pyramidSteps >= this.pyramidMaxSteps) {
				this.exitPyramid();
			} else if (!this.inPyramid && this.map_steps >= this.map_goal) {
				// Reached the final tile of the map: spawn a map Boss encounter
				// But skip if just triggered pyramid event (player needs to choose first)
				if (eventPath.main !== 'pyramid') {
					this.battle('boss');
				} else {
					// Mark that boss battle is pending after pyramid choice
					this.pendingBossBattle = true;
				}
			}
		}

		this.updateStatus();

		// If not in battle, shop, or immersive story modal, generate next direction hints
		if (!this.inBattle && !this.inShop && !this.inStoryEvent) {
			this.generateDirectionHints();
		}
	},

	/**
	 * Handle branch events
	 * @param {string[]} branches - Array of branch event types
	 */
	handleBranchEvents(branches) {
		const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
		const branchFallbackLabels = {
			trade_quest:       { 'zh-TW': '商隊委託線索', 'en': 'Caravan Trade Lead', 'fr': 'Piste marchande' },
			caravan_info:      { 'zh-TW': '商旅沙漠情報', 'en': 'Desert Caravan Rumor', 'fr': 'Rumeur de caravane' },
			stolen_goods:      { 'zh-TW': '遺落黑市貨物', 'en': 'Lost Smuggler Goods', 'fr': 'Marchandises égarées' },
			black_contract:    { 'zh-TW': '神秘暗巷契約', 'en': 'Shadowy Contract', 'fr': 'Contrat mystérieux' },
			smuggler_route:    { 'zh-TW': '走私者密道', 'en': 'Smuggler Shortcut', 'fr': 'Raccourci secret' },
			forbidden_item:    { 'zh-TW': '禁忌古物氣息', 'en': 'Forbidden Relic Aura', 'fr': 'Aura de relique' },
			lost_items:        { 'zh-TW': '沙暴吹散的行囊', 'en': 'Storm-Scattered Pack', 'fr': 'Sac dispersé' },
			shelter_find:      { 'zh-TW': '避風岩洞庇護', 'en': 'Sheltered Rock Alcove', 'fr': 'Abri rocheux' },
			storm_vision:      { 'zh-TW': '沙暴中的海市幻象', 'en': 'Vision in the Storm', 'fr': 'Vision dans la tempête' },
			sand_curse:        { 'zh-TW': '流沙低語', 'en': 'Whispers of the Sand', 'fr': 'Murmures du sable' },
			pharaoh_curse:     { 'zh-TW': '法老碑文警戒', 'en': 'Pharaoh\'s Warning', 'fr': 'Avertissement du pharaon' },
			treasure_vault:    { 'zh-TW': '隱秘石室痕跡', 'en': 'Hidden Vault Marks', 'fr': 'Traces d\'un caveau' },
			god_trial:         { 'zh-TW': '神殿試煉之風', 'en': 'Breeze of Divine Trial', 'fr': 'Souffle d\'épreuve' },
			divine_gift:       { 'zh-TW': '神明微光庇佑', 'en': 'Faint Divine Blessing', 'fr': 'Lueur divine' },
			ancient_wisdom:    { 'zh-TW': '古老象形啟示', 'en': 'Ancient Hieroglyph Insight', 'fr': 'Sagesse ancienne' },
			curse_removal:     { 'zh-TW': '淨化聖水微風', 'en': 'Purifying Breeze', 'fr': 'Brise purifiante' },
			trap_avoid:        { 'zh-TW': '識破流沙機關', 'en': 'Spotted Hidden Trap', 'fr': 'Piège évité' },
			treasure_map:      { 'zh-TW': '殘破藏寶圖碎片', 'en': 'Torn Treasure Map Scrap', 'fr': 'Fragment de carte' },
			dying_wish:        { 'zh-TW': '旅人遺留的筆記', 'en': 'Traveler\'s Final Note', 'fr': 'Carnet d\'un voyageur' },
			inherited_skill:   { 'zh-TW': '沙地求生心得', 'en': 'Desert Survival Insight', 'fr': 'Savoir-faire du désert' },
			trade_opportunity: { 'zh-TW': '順路易物良機', 'en': 'Passing Trade Opportunity', 'fr': 'Occasion d\'échange' },
			rest_bonus:        { 'zh-TW': '營火旁的片刻安寧', 'en': 'Campfire Restfulness', 'fr': 'Repos au coin du feu' },
			caravan_quest:     { 'zh-TW': '商隊護送傳聞', 'en': 'Caravan Escort Rumor', 'fr': 'Rumeur d\'escorte' },
			guide_hire:        { 'zh-TW': '老練嚮導指路', 'en': 'Veteran Guide\'s Advice', 'fr': 'Conseil d\'un guide' },
			mirage:            { 'zh-TW': '遠方海市蜃樓', 'en': 'Distant Mirage', 'fr': 'Mirage lointain' },
			buried_cache:      { 'zh-TW': '半埋的補給木箱', 'en': 'Half-Buried Supply Crate', 'fr': 'Caisse ensablée' },
			desert_spirit:     { 'zh-TW': '沙漠精靈的微笑', 'en': 'Desert Spirit\'s Glimpse', 'fr': 'Esprit du désert' },
			empty:             { 'zh-TW': '平靜的沙漠微風', 'en': 'Calm Desert Breeze', 'fr': 'Brise calme du désert' },
			random_event:      { 'zh-TW': '沙漠奇遇氣息', 'en': 'Desert Oddity', 'fr': 'Curiosité du désert' }
		};
		branches.forEach(branch => {
			// Use BranchHandlers dispatch table
			if (typeof BranchHandlers !== 'undefined' && BranchHandlers[branch]) {
				BranchHandlers[branch].call(this);
			} else {
				const entry = branchFallbackLabels[branch];
				const label = entry ? (entry[lang] || entry['en']) : (lang === 'zh-TW' ? '沙漠奇遇' : (lang === 'fr' ? 'Rencontre du désert' : 'Desert Encounter'));
				showMessage(`${t('branchSpecialEvent')}：${label}`);
			}
		});
	},

	/**
	 * Choose pyramid-specific event
	 * @returns {string} Event type
	 */
	choosePyramidEvent() {
		// Pyramid events: higher monster encounter rate
		const pyramidEvents = ['monster', 'elite', 'mini_boss', 'oasis', 'empty'];
		const pyramidWeights = [40, 30, 20, 10, 0]; // Adjusted weights, removed pyramid event
		const total = pyramidWeights.reduce((a, b) => a + b, 0);
		let r = Math.random() * total;
		for (let i = 0, acc = 0; i < pyramidWeights.length; i++) {
			acc += pyramidWeights[i];
			if (r < acc) return pyramidEvents[i];
		}
		return 'monster';
	},

	/**
	 * Advance to next map
	 */
	nextMap() {
		showMessage(t('desertCleared'));
		this.map_steps = 0;
		
		// 根據周目數調整難度增長
		// 從 localStorage 獲取已完成的周目數
		const playthroughs = parseInt(localStorage.getItem('egypt_playthroughs') || '0', 10);
		
		// 基礎難度增長：每張地圖 +1
		let difficultyIncrease = 1;
		
		// 周目加成：每個完成的周目增加額外難度
		// 第1周目（playthroughs=1）: 每張地圖 +1.3 難度
		// 第2周目（playthroughs=2）: 每張地圖 +1.6 難度
		// 第3周目（playthroughs=3）: 每張地圖 +2.0 難度
		// 第4周目+: 每張地圖 +2.5 難度
		if (playthroughs >= 1) {
			const ngBonus = Math.min(playthroughs * 0.3, 1.5); // 最多增加 1.5
			difficultyIncrease += ngBonus;
		}
		
		this.difficulty += difficultyIncrease;
		
		// 地圖目標步數也隨周目增加
		// 基礎：每張地圖 +5 步
		// 周目加成：每個周目額外 +2 步
		const goalIncrease = 5 + Math.min(playthroughs * 2, 10);
		this.map_goal += goalIncrease;
		
	// 顯示周目相關訊息
	if (playthroughs > 0) {
		showMessage(`⚡ 周目 ${playthroughs + 1} 難度提升：地圖難度 +${difficultyIncrease.toFixed(1)}，目標步數 +${goalIncrease}`);
	}
	
	// Reset caravan rest tracking and per-map chain-event completion for new map
	this.hasEncounteredCaravanRest = false;
	this._lastNonCombatEvent = null;
	if (this.player && !this.player.bloodline) {
		this.player._bloodlineObeliskTriggered = false;
	}
	if (typeof AdventureSystem !== 'undefined' && typeof AdventureSystem.resetForNewMap === 'function') {
		AdventureSystem.resetForNewMap(this);
	}
	// Rebase any pending cross-step adventure follow-ups for the new map's step counter
	if (this.player && this.player.adventureState && Array.isArray(this.player.adventureState.pendingFollowups)) {
		this.player.adventureState.pendingFollowups.forEach(f => {
			if (f.triggerStep > 4) f.triggerStep = 3;
		});
	}
	if (typeof BoardMap !== 'undefined') {
		BoardMap.reset(this);
	}
	this.updateStatus();
},	/**
	 * Handle event dispatch
	 * @param {string} event - Event type (snake_case)
	 */
	handleEvent(event) {
		// Combat events handled directly via battle()
		if (event === 'monster' || event === 'elite' || event === 'mini_boss') {
			this.battle(event);
			return;
		}

		// Remember last non-combat event to avoid back-to-back repeats
		this._lastNonCombatEvent = event;

		// Mark immersive multi-stage chain events as completed for this map (once per map)
		if (typeof AdventureSystem !== 'undefined' && Array.isArray(AdventureSystem.IMMERSIVE_IDS) && AdventureSystem.IMMERSIVE_IDS.includes(event)) {
			AdventureSystem.markCompleted(this, event);
		}

		// Special case: caravan_rest sets a flag
		if (event === 'caravan_rest') {
			this.hasEncounteredCaravanRest = true;
		}

		// Try EventRegistry first (new system)
		if (typeof EventRegistry !== 'undefined' && EventRegistry.triggerEvent(this, event)) {
			return;
		}

		// Fallback to Game class methods (for blackMarket, tradingPost, etc.)
		// Convert snake_case to camelCase for method lookup
		const methodName = event.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
		if (typeof this[methodName] === 'function') {
			this[methodName]();
			return;
		}

		showMessage(t('nothingHappened'));
	}
};
