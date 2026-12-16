// ===== Immersive Egyptian Adventure Events (V3) =====
// Multi-stage story events, stat/resource/class checks, karma & cross-step foreshadowing
// Native trilingual support: zh-TW, en, fr
// Dependencies: EventRegistry, generateItem, showMessage, DOMRefs, UIMixin (showStoryScene, showStoryOutcome)

(function () {
	'use strict';

	// Helper: pick localized string from { 'zh-TW', 'en', 'fr' }
	function L(map) {
		if (typeof map === 'string') return map;
		const lang = (typeof currentLanguage !== 'undefined' && currentLanguage) ? currentLanguage : 'zh-TW';
		return map[lang] || map['zh-TW'] || map['en'] || '';
	}

	// Helper: format template placeholders {key}
	function LF(map, params) {
		let str = L(map);
		if (!params) return str;
		Object.keys(params).forEach(k => {
			str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(params[k]));
		});
		return str;
	}

	// Shared UI text dictionary
	const UI_TEXT = {
		continueJourney: { 'zh-TW': '繼續沙漠旅程', 'en': 'Continue Journey', 'fr': 'Poursuivre le voyage' },
		nextAct: { 'zh-TW': '步入下一幕', 'en': 'Continue Deeper', 'fr': 'Poursuivre plus loin' },
		enterBattle: { 'zh-TW': '拔出武器迎戰！', 'en': 'Draw Weapon & Fight!', 'fr': 'Combattre !' },
		notEnoughGold: { 'zh-TW': '金幣不足', 'en': 'Not enough gold', 'fr': 'Or insuffisant' },
		notEnoughPotions: { 'zh-TW': '藥水不足', 'en': 'No potions left', 'fr': 'Aucune potion' },
		notEnoughStamina: { 'zh-TW': '體力不足', 'en': 'Not enough stamina', 'fr': 'Endurance insuffisante' },
		classMage: { 'zh-TW': '🔮 法師專屬', 'en': '🔮 Mage Exclusive', 'fr': '🔮 Exclusif Mage' },
		classWarrior: { 'zh-TW': '⚔️ 戰士專屬', 'en': '⚔️ Warrior Exclusive', 'fr': '⚔️ Exclusif Guerrier' },
		classArcher: { 'zh-TW': '🏹 弓箭手專屬', 'en': '🏹 Archer Exclusive', 'fr': '🏹 Exclusif Archer' },
		classDesertMage: { 'zh-TW': '🌪️ 沙漠法師專屬', 'en': '🌪️ Desert Mage', 'fr': '🌪️ Mage du Désert' },
		luckOdds: { 'zh-TW': '🍀 成功率 {pct}%（幸運加成）', 'en': '🍀 {pct}% Chance (Luck)', 'fr': '🍀 {pct}% de succès (Chance)' },
		highRisk: { 'zh-TW': '⚠️ 高風險・高回報', 'en': '⚠️ High Risk & Reward', 'fr': '⚠️ Haut risque & récompense' },
		karmaGoodTag: { 'zh-TW': '⚖️ 善業感應', 'en': '⚖️ Karma Resonance', 'fr': '⚖️ Résonance karmique' },
		foreshadowPlanted: { 'zh-TW': '🔮 命運的伏筆已埋下...', 'en': '🔮 A thread of fate was woven...', 'fr': '🔮 Un fil du destin vient de se tisser...' },
		karmaLabel: { 'zh-TW': '⚖️ 當前沙漠善惡聲望：{karma}（{rank}）', 'en': '⚖️ Desert Karma: {karma} ({rank})', 'fr': '⚖️ Karma du désert : {karma} ({rank})' },
		karmaRankBlessed: { 'zh-TW': '神明眷顧', 'en': 'Favored by the Gods', 'fr': 'Béni des Dieux' },
		karmaRankNeutral: { 'zh-TW': '命運未定', 'en': 'Balanced Soul', 'fr': 'Âme en équilibre' },
		karmaRankCursed: { 'zh-TW': '暗影纏身', 'en': 'Shadow-Touched', 'fr': 'Touché par les ombres' }
	};

	const AdventureSystem = {
		IMMERSIVE_IDS: ['sphinx_trial', 'pharaoh_sanctum', 'anubis_scales', 'phantom_caravan', 'nile_oracle'],

		/**
		 * Ensure persistent adventure state lives inside game.player (auto-saved by PersistenceMixin)
		 */
		ensureState(game) {
			if (!game || !game.player) return { karma: 0, flags: {}, pendingFollowups: [], completed: [] };
			if (!game.player.adventureState || typeof game.player.adventureState !== 'object') {
				game.player.adventureState = {
					karma: 0,
					flags: {},
					pendingFollowups: [],
					completed: []
				};
			}
			const st = game.player.adventureState;
			if (typeof st.karma !== 'number') st.karma = 0;
			if (!st.flags || typeof st.flags !== 'object') st.flags = {};
			if (!Array.isArray(st.pendingFollowups)) st.pendingFollowups = [];
			if (!Array.isArray(st.completed)) st.completed = [];
			return st;
		},

		markCompleted(game, eventId) {
			if (!eventId) return;
			const st = this.ensureState(game);
			if (!st.completed.includes(eventId)) {
				st.completed.push(eventId);
			}
		},

		isCompleted(game, eventId) {
			const st = this.ensureState(game);
			return st.completed.includes(eventId);
		},

		resetForNewMap(game) {
			const st = this.ensureState(game);
			st.completed = [];
		},

		addKarma(game, delta) {
			const st = this.ensureState(game);
			st.karma += delta;
			return st.karma;
		},

		getKarmaRank(karma) {
			if (karma >= 2) return L(UI_TEXT.karmaRankBlessed);
			if (karma <= -2) return L(UI_TEXT.karmaRankCursed);
			return L(UI_TEXT.karmaRankNeutral);
		},

		getKarmaStatusLine(game) {
			const st = this.ensureState(game);
			const sign = st.karma > 0 ? `+${st.karma}` : String(st.karma);
			return LF(UI_TEXT.karmaLabel, { karma: sign, rank: this.getKarmaRank(st.karma) });
		},

		/**
		 * Schedule a cross-step follow-up event to trigger after delaySteps steps
		 */
		scheduleFollowup(game, id, delaySteps, payload) {
			const st = this.ensureState(game);
			// Avoid stacking duplicate pending followups of the same id
			if (st.pendingFollowups.some(f => f.id === id)) return;
			const currentSteps = (typeof game.map_steps === 'number') ? game.map_steps : 0;
			st.pendingFollowups.push({
				id,
				triggerStep: currentSteps + delaySteps,
				payload: payload || {}
			});
		},

		/**
		 * Compute luck-scaled success percentage (clamped 15..95)
		 */
		calcLuckChance(game, basePct, perLuck = 6) {
			const p = game.player || {};
			const luck = (p.luck_combat || 0) + (p.luck_gold || 0);
			return Math.max(15, Math.min(95, Math.round(basePct + luck * perLuck)));
		},

		/**
		 * Safe helper to finish a story event cleanly and resume navigation or pending boss
		 */
		finishStory(game, startBattleType) {
			game.inStoryEvent = false;
			game.updateStatus();

			// Story ends in a battle: hand deferred branches to the battle queue
			// so they settle after victory instead of lingering indefinitely.
			if (startBattleType && Array.isArray(game._pendingStoryBranches) && game._pendingStoryBranches.length > 0) {
				game._pendingBattleBranches = (game._pendingBattleBranches || []).concat(game._pendingStoryBranches);
				game._pendingStoryBranches = null;
			}

			// Run branch events deferred while the story modal was open
			if (!startBattleType && Array.isArray(game._pendingStoryBranches) && game._pendingStoryBranches.length > 0
				&& typeof game.handleBranchEvents === 'function') {
				const pendingBranches = game._pendingStoryBranches;
				game._pendingStoryBranches = null;
				game.handleBranchEvents(pendingBranches, 'afterStory');
				game.updateStatus();
				if (game.inBattle || game.inStoryEvent) return;
			}

			if (startBattleType) {
				game.battle(startBattleType);
				return;
			}

			DOMRefs.enableMovement();

			// If reached map goal during this step, trigger map boss now
			if (!game.inBattle && !game.inPyramid && game.map_steps >= game.map_goal) {
				game.battle('boss');
				return;
			}

			if (!game.inBattle && !game.inShop && !game.currentDirections) {
				game.generateDirectionHints();
			}
		},

		/**
		 * Grant an item safely and return a formatted pill string
		 */
		grantItem(game, rarity) {
			const item = generateItem(rarity, game.difficulty || 1, !!game.inPyramid);
			game.player.inventory.push(item);
			const label = (typeof game.formatItem === 'function') ? game.formatItem(item) : item.name;
			return { item, label };
		},

		/**
		 * Called by NavigationMixin.moveStep() to trigger due cross-step follow-up events
		 * Returns true if a follow-up story event intercepted this step
		 */
		checkPendingFollowup(game) {
			if (!game || !game.player || game.inPyramid || game.inBattle || game.inShop || game.inStoryEvent) {
				return false;
			}
			// Don't interrupt the map-final boss tile
			if (game.map_steps >= game.map_goal) return false;

			const st = this.ensureState(game);
			if (!st.pendingFollowups.length) return false;

			const idx = st.pendingFollowups.findIndex(f => game.map_steps >= f.triggerStep);
			if (idx === -1) return false;

			const followup = st.pendingFollowups.splice(idx, 1)[0];
			const handler = FollowupHandlers[followup.id];
			if (typeof handler === 'function') {
				handler.call(game, followup.payload || {});
				return true;
			}
			return false;
		}
	};

	window.AdventureSystem = AdventureSystem;

	// =========================================================================
	// 5 MULTI-STAGE EGYPTIAN ADVENTURE EVENTS
	// =========================================================================

	const SPHINX_RIDDLES = [
		{
			question: {
				'zh-TW': '「清晨駕著黃金之舟升起，正午令萬物俯首，黃昏沉入冥界與巨蛇搏鬥，黎明卻再度重生。旅人啊，我是誰？」',
				'en': '"At dawn I sail my golden barque; at noon all bow before my gaze; at dusk I descend to battle the serpent of chaos, yet rise reborn each morn. Who am I?"',
				'fr': '« À l\'aube je navigue sur ma barque d\'or, à midi tout s\'incline sous mon regard, au crépuscule j\'affronte le serpent du chaos pour renaître au matin. Qui suis-je ? »'
			},
			clue: {
				'zh-TW': '石碑旁的聖書體微微發光——刻著「太陽神拉（Ra）的每日航行」。',
				'en': 'The hieroglyphs beside the plinth glow faintly — depicting the daily solar voyage of Ra.',
				'fr': 'Les hiéroglyphes s\'illuminent doucement : ils décrivent la course quotidienne du dieu solaire Rê.'
			},
			correct: 'ra',
			options: [
				{ id: 'ra', icon: '☀️', label: { 'zh-TW': '太陽神拉（太陽）', 'en': 'Ra, the Sun', 'fr': 'Rê, le Soleil' } },
				{ id: 'nile', icon: '🌊', label: { 'zh-TW': '尼羅河的洪水', 'en': 'The Flood of the Nile', 'fr': 'La crue du Nil' } },
				{ id: 'scarab', icon: '🪲', label: { 'zh-TW': '黃金聖甲蟲', 'en': 'The Golden Scarab', 'fr': 'Le Scarabée d\'or' } }
			]
		},
		{
			question: {
				'zh-TW': '「烈日下我寸步不離你左右，月黑時我卻銷聲匿跡；刀劍斬不斷我，風沙埋不了我。旅人啊，我是什麼？」',
				'en': '"Beneath the blazing sun I cling to your heels, yet in pitch darkness I vanish without a trace. No blade can sever me, no dune can bury me. What am I?"',
				'fr': '« Sous le soleil brûlant je ne te quitte jamais, mais dans la nuit noire je disparais sans trace. Nulle lame ne peut me trancher. Que suis-je ? »'
			},
			clue: {
				'zh-TW': '你瞥見腳下被烈日拉長的深色輪廓——古埃及人稱之為「舒特（Shut）」，靈魂之影。',
				'en': 'You glance at the dark silhouette stretched behind your boots — known in ancient Egypt as "Shut", the shadow.',
				'fr': 'Votre regard se pose sur la silhouette sombre étirée à vos pieds : le « Chout », l\'ombre de l\'âme.'
			},
			correct: 'shadow',
			options: [
				{ id: 'wind', icon: '💨', label: { 'zh-TW': '沙漠熱風', 'en': 'The Desert Wind', 'fr': 'Le vent du désert' } },
				{ id: 'shadow', icon: '👤', label: { 'zh-TW': '你的影子', 'en': 'Your Shadow', 'fr': 'Ton ombre' } },
				{ id: 'mirage', icon: '✨', label: { 'zh-TW': '海市蜃樓', 'en': 'A Desert Mirage', 'fr': 'Un mirage du désert' } }
			]
		},
		{
			question: {
				'zh-TW': '「我生於南方群山，流過枯竭黃沙卻孕育黑土與麥穗；法老以我為國脈，萬民因我而得生。旅人啊，呼喚我的名字吧。」',
				'en': '"Born in distant southern peaks, I cut through barren gold to birth fertile black earth and swaying grain. Pharaohs build kingdoms on my pulse. Speak my name."',
				'fr': '« Né des montagnes du sud, je traverse le sable stérile pour offrir la terre noire et les moissons. Les pharaons bâtissent leur empire sur mon souffle. Nomme-moi. »'
			},
			clue: {
				'zh-TW': '石座上的波浪紋樣泛著濕潤水氣——正是賜予埃及生命的母親之河。',
				'en': 'The rippling water-glyphs on the pedestal glisten with cool mist — the great lifeblood river of Egypt.',
				'fr': 'Les glyphes ondulants du piédestal brillent d\'une brume fraîche : le grand fleuve nourricier de l\'Égypte.'
			},
			correct: 'nile',
			options: [
				{ id: 'nile', icon: '🌊', label: { 'zh-TW': '尼羅河', 'en': 'The Nile River', 'fr': 'Le Nil' } },
				{ id: 'osiris', icon: '👑', label: { 'zh-TW': '歐西里斯權杖', 'en': 'The Crook of Osiris', 'fr': 'La crosse d\'Osiris' } },
				{ id: 'pyramid', icon: '🔺', label: { 'zh-TW': '吉薩金字塔', 'en': 'The Great Pyramid', 'fr': 'La Grande Pyramide' } }
			]
		}
	];

	const ImmersiveEvents = {
		// ---------------------------------------------------------------------
		// EVENT 1: The Sphinx's Riddle Trial (Multi-stage + Class Clue + Foreshadowing)
		// ---------------------------------------------------------------------
		sphinx_trial: {
			weight: 8,
			handler() {
				const game = this;
				const riddle = SPHINX_RIDDLES[Math.floor(Math.random() * SPHINX_RIDDLES.length)];
				const cls = game.player.selectedClass;
				const isArcane = (cls === 'mage' || cls === 'desert_mage');

				const renderAct1 = (revealedClue) => {
					const choices = riddle.options.map(opt => ({
						id: `ans_${opt.id}`,
						icon: opt.icon,
						label: L(opt.label)
					}));

					if (!revealedClue) {
						if (isArcane) {
							choices.push({
								id: 'inspect_glyphs',
								icon: '🔮',
								label: L({
									'zh-TW': '以奧術解讀石座上的聖書體',
									'en': 'Decipher the pedestal hieroglyphs with arcane sight',
									'fr': 'Déchiffrer les hiéroglyphes par magie'
								}),
								hint: L({
									'zh-TW': '免費獲得謎題提示，並額外獲得經驗值',
									'en': 'Reveals a clear clue at no cost + bonus XP',
									'fr': 'Révèle un indice gratuit + bonus d\'XP'
								}),
								tag: L(cls === 'desert_mage' ? UI_TEXT.classDesertMage : UI_TEXT.classMage),
								tagType: 'class'
							});
						} else {
							const canPayStamina = game.player.stamina >= 10;
							choices.push({
								id: 'inspect_glyphs',
								icon: '🔎',
								label: L({
									'zh-TW': '仔細觀察石碑紋飾尋找線索',
									'en': 'Study the weathered stone carvings for a clue',
									'fr': 'Examiner les gravures pour un indice'
								}),
								costText: L({ 'zh-TW': '⚡ -10 體力', 'en': '⚡ -10 Stamina', 'fr': '⚡ -10 Endurance' }),
								disabled: !canPayStamina,
								disabledReason: L(UI_TEXT.notEnoughStamina)
							});
						}
					}

					const baseNarrative = L({
						'zh-TW': '風沙散去，一座巨型石灰岩獅身人面像矗立在峽谷入口。牠雙眼燃起金芒，低沉的聲音在你腦海中迴盪：\n\n',
						'en': 'The sandstorm parts to reveal a towering limestone Sphinx guarding the canyon pass. Golden light ignites in its eyes as a resonant voice echoes in your mind:\n\n',
						'fr': 'Le sable s\'écarte devant un immense Sphinx de calcaire barrant le col. Une lueur d\'or s\'allume dans ses yeux et sa voix résonne dans votre esprit :\n\n'
					}) + L(riddle.question) + (revealedClue ? `\n\n💡 ${L(riddle.clue)}` : '');

					game.showStoryScene({
						icon: '🦁',
						badge: L({ 'zh-TW': '第一幕・獅身人面像試煉', 'en': 'ACT I • TRIAL OF THE SPHINX', 'fr': 'ACTE I • ÉPREUVE DU SPHINX' }),
						title: L({ 'zh-TW': '獅身人面像的謎語', 'en': 'Riddle of the Ancient Sphinx', 'fr': 'L\'Énigme du Sphinx' }),
						subtitle: L({ 'zh-TW': '唯有智慧之魂，能通過法老守衛之門', 'en': 'Only the wise may pass the guardian\'s gate', 'fr': 'Seule la sagesse ouvre la porte du gardien' }),
						narrative: baseNarrative,
						choices,
						onChoose(choiceId) {
							if (choiceId === 'inspect_glyphs') {
								if (!isArcane) {
									game.player.stamina = Math.max(0, game.player.stamina - 10);
								} else {
									game.addXP(25);
								}
								game.updateStatus();
								renderAct1(true);
								return;
							}

							const picked = choiceId.replace('ans_', '');
							if (picked === riddle.correct) {
								// Act 2: Choose Sphinx's Reward!
								renderAct2Correct();
							} else {
								// Wrong answer: Pay toll or fight!
								renderAct2Wrong();
							}
						}
					});
				};

				const renderAct2Correct = () => {
					const goldReward = 140 + Math.floor((game.difficulty || 1) * 45);
					game.showStoryScene({
						icon: '✨',
						badge: L({ 'zh-TW': '第二幕・智慧的獎賞', 'en': 'ACT II • REWARD OF WISDOM', 'fr': 'ACTE II • RÉCOMPENSE DE SAGESSE' }),
						title: L({ 'zh-TW': '石門轟然開啟', 'en': 'The Limestone Gate Parts', 'fr': 'La porte de pierre s\'ouvre' }),
						narrative: L({
							'zh-TW': '獅身人面像滿意地低鳴一聲，巨爪緩緩移開，露出一座灑滿星光的隱藏密壇。「回答正確，旅人。從三份古埃及恩賜之中，擇一帶走吧。」',
							'en': 'The Sphinx rumbles in approval and slides its massive paws aside, unveiling a starlit sanctum. "Well answered, traveler. Claim one gift of ancient wisdom."',
							'fr': 'Le Sphinx gronde avec satisfaction et écarte ses pattes géantes, révélant un sanctuaire étoilé. « Bonne réponse, voyageur. Choisis l\'un de mes présents. »'
						}),
						choices: [
							{
								id: 'treasure',
								icon: '👑',
								label: L({ 'zh-TW': '開啟法老貢品箱', 'en': 'Claim the Pharaoh\'s Tribute Chest', 'fr': 'Ouvrir le coffre du Pharaon' }),
								hint: L({ 'zh-TW': `獲得 ${goldReward} 金幣與一件稀有以上裝備`, 'en': `Gain ${goldReward} Gold + a Rare/Epic relic`, 'fr': `Gagne ${goldReward} Or + une relique Rare/Épique` })
							},
							{
								id: 'blessing',
								icon: '☥',
								label: L({ 'zh-TW': '接受托特智慧祝福', 'en': 'Receive the Blessing of Thoth', 'fr': 'Recevoir la bénédiction de Thot' }),
								hint: L({ 'zh-TW': '永久幸運 +1、恢復全部生命與體力、善惡聲望 +1', 'en': 'Permanent +1 Luck, Full HP/Stamina restore, Karma +1', 'fr': '+1 Chance permanente, PV/Endurance max, Karma +1' }),
								tag: L(UI_TEXT.karmaGoodTag),
								tagType: 'karma'
							},
							{
								id: 'omen',
								icon: '🧭',
								label: L({ 'zh-TW': '聆聽沙漠未來的神諭', 'en': 'Listen to the Sphinx\'s Desert Omen', 'fr': 'Écouter le présage du désert' }),
								hint: L({ 'zh-TW': '獲得好事件情報 +4 次、大量經驗值，並揭開數步後的隱藏寶庫伏筆', 'en': '+4 Good-event intel, big XP, and reveals a hidden vault steps ahead', 'fr': '+4 Indices de trésor, gros bonus d\'XP et un coffre caché plus loin' }),
								tag: L({ 'zh-TW': '🔮 觸發後續伏筆', 'en': '🔮 Plants Foreshadowing', 'fr': '🔮 Déclenche une suite' }),
								tagType: 'class'
							}
						],
						onChoose(rewardId) {
							const effects = [];
							let narrative = '';

							if (rewardId === 'treasure') {
								game.player.gold += goldReward;
								const rarity = Math.random() < 0.35 ? 'epic' : 'fine';
								const dropped = AdventureSystem.grantItem(game, rarity);
								effects.push({ text: `💰 +${goldReward}`, tone: 'gold' });
								effects.push({ text: `⚔️ ${dropped.label}`, tone: 'mystic' });
								narrative = L({
									'zh-TW': '你撬開雕金貢品箱，耀眼的寶石與古兵器映亮了整個密壇！',
									'en': 'You lift the gilded lid — gleaming coins and an ancient relic shimmer in the torchlight!',
									'fr': 'Vous soulevez le couvercle doré : pièces étincelantes et relique ancienne brillent dans la pénombre !'
								});
							} else if (rewardId === 'blessing') {
								game.player.luck_combat = (game.player.luck_combat || 0) + 1;
								game.player.luck_gold = (game.player.luck_gold || 0) + 1;
								game.player.hp = game.player.max_hp;
								game.player.stamina = game.player.max_stamina;
								AdventureSystem.addKarma(game, 1);
								effects.push({ text: L({ 'zh-TW': '🍀 戰鬥/金幣幸運 +1', 'en': '🍀 Combat & Gold Luck +1', 'fr': '🍀 Chance +1' }), tone: 'good' });
								effects.push({ text: L({ 'zh-TW': '❤️ 生命體力全滿', 'en': '❤️ Full HP & Stamina', 'fr': '❤️ PV & Endurance max' }), tone: 'good' });
								effects.push({ text: '⚖️ Karma +1', tone: 'mystic' });
								narrative = L({
									'zh-TW': '金藍色的智慧光流拂過你的額頭，所有疲憊一掃而空，你感到冥冥中的命運正偏向自己。',
									'en': 'A stream of golden-azure light washes across your brow. Every ache fades, and fortune bends gently toward your steps.',
									'fr': 'Une lumière bleu et or enveloppe votre front. Toute fatigue s\'efface et la fortune s\'incline en votre faveur.'
								});
							} else {
								game.player.banditInfo = (game.player.banditInfo || 0) + 4;
								const xp = 90 + Math.floor((game.difficulty || 1) * 35);
								game.addXP(xp);
								AdventureSystem.addKarma(game, 1);
								AdventureSystem.scheduleFollowup(game, 'followup_sphinx_omen', 4);
								effects.push({ text: L({ 'zh-TW': '🗺️ 好事件情報 +4', 'en': '🗺️ Treasure Intel +4', 'fr': '🗺️ Indices +4' }), tone: 'mystic' });
								effects.push({ text: `⭐ +${xp} XP`, tone: 'gold' });
								effects.push({ text: L(UI_TEXT.foreshadowPlanted), tone: 'mystic' });
								narrative = L({
									'zh-TW': '獅身人面像在你耳畔低語出沙丘深處的星象座標：「再前行數步，你將在雙月倒影下找到法老遺落的秘庫。」',
									'en': 'The Sphinx whispers star-coordinates hidden beneath the dunes: "Walk a few leagues onward, and a forgotten royal vault shall open beneath your feet."',
									'fr': 'Le Sphinx murmure des coordonnées célestes : « Quelques pas plus loin, un caveau royal oublié s\'ouvrira sous vos pieds. »'
								});
							}

							showMessage(`🦁 ${L({ 'zh-TW': '你成功解開獅身人面像的謎語並獲得恩賜！', 'en': 'You solved the Sphinx\'s riddle and claimed its gift!', 'fr': 'Vous avez résolu l\'énigme du Sphinx !' })}`);
							game.showStoryOutcome({
								icon: '🦁',
								badge: L({ 'zh-TW': '試煉完成', 'en': 'TRIAL COMPLETE', 'fr': 'ÉPREUVE RÉUSSIE' }),
								title: L({ 'zh-TW': '獅身人面像的認可', 'en': 'Favor of the Sphinx', 'fr': 'Faveur du Sphinx' }),
								narrative,
								effects,
								buttonLabel: L(UI_TEXT.continueJourney),
								onContinue: () => AdventureSystem.finishStory(game)
							});
						}
					});
				};

				const renderAct2Wrong = () => {
					const toll = 110;
					const canPay = game.player.gold >= toll;
					game.showStoryScene({
						icon: '⚡',
						badge: L({ 'zh-TW': '第二幕・答錯代價', 'en': 'ACT II • THE SPHINX\'S JUDGMENT', 'fr': 'ACTE II • JUGEMENT DU SPHINX' }),
						title: L({ 'zh-TW': '沙暴震怒！', 'en': 'The Guardian Frowns', 'fr': 'La colère du gardien' }),
						narrative: L({
							'zh-TW': '「錯誤的答案。」獅身人面像周身捲起灼熱沙塵，兩尊石像守衛緩緩甦醒。「留下通行貢金，或是以戰士之姿證明你的資格！」',
							'en': '"Incorrect." Scorching sand whips around the monument as a sandstone sentinel stirs to life. "Pay the ancient toll, or prove your worth in combat!"',
							'fr': '« Mauvaise réponse. » Le sable tourbillonne alors qu\'une sentinelle de pierre s\'éveille. « Paye le tribut, ou prouve ta valeur par les armes ! »'
						}),
						choices: [
							{
								id: 'pay_toll',
								icon: '💰',
								label: L({ 'zh-TW': `獻上 ${toll} 金幣平息守衛怒火`, 'en': `Offer ${toll} Gold to appease the guardian`, 'fr': `Offrir ${toll} Or pour apaiser le gardien` }),
								costText: `💰 -${toll}`,
								disabled: !canPay,
								disabledReason: L(UI_TEXT.notEnoughGold)
							},
							{
								id: 'fight',
								icon: '⚔️',
								label: L({ 'zh-TW': '迎戰甦醒的砂岩菁英守衛', 'en': 'Battle the Awakened Sandstone Elite', 'fr': 'Combattre la sentinelle d\'élite' }),
								hint: L({ 'zh-TW': '進入菁英戰鬥，勝出可奪取豐厚戰利品', 'en': 'Triggers an Elite battle with full combat loot', 'fr': 'Lance un combat Élite avec son butin' }),
								tag: L(UI_TEXT.highRisk),
								tagType: 'risk'
							}
						],
						onChoose(actId) {
							if (actId === 'pay_toll') {
								game.player.gold -= toll;
								showMessage(`🦁 ${L({ 'zh-TW': `你支付了 ${toll} 金幣通過獅身人面像峽谷。`, 'en': `You paid ${toll} Gold to pass the Sphinx's canyon.`, 'fr': `Vous avez payé ${toll} Or pour passer le Sphinx.` })}`);
								game.showStoryOutcome({
									icon: '🪙',
									title: L({ 'zh-TW': '和平離去', 'en': 'Safe Passage', 'fr': 'Passage accordé' }),
									narrative: L({
										'zh-TW': '金幣化作金粉融入石座，沙暴隨即停歇，峽谷為你讓開一條小徑。',
										'en': 'Your coins dissolve into golden dust upon the altar. The swirling sands calm, clearing the path ahead.',
										'fr': 'Vos pièces se changent en poudre d\'or sur l\'autel. Le vent se calme et le chemin s\'ouvre.'
									}),
									effects: [{ text: `💰 -${toll}`, tone: 'bad' }],
									buttonLabel: L(UI_TEXT.continueJourney),
									onContinue: () => AdventureSystem.finishStory(game)
								});
							} else {
								showMessage(`⚔️ ${L({ 'zh-TW': '獅身人面像的砂岩守衛朝你發動突襲！', 'en': 'The Sphinx\'s Sandstone Sentinel attacks!', 'fr': 'La sentinelle de grès du Sphinx vous attaque !' })}`);
								AdventureSystem.finishStory(game, 'elite');
							}
						}
					});
				};

				renderAct1(false);
			}
		},

		// ---------------------------------------------------------------------
		// EVENT 2: Pharaoh's Sealed Sanctum (Class Checks + Karma + Wrath/Blessing Followup)
		// ---------------------------------------------------------------------
		pharaoh_sanctum: {
			weight: 8,
			handler() {
				const game = this;
				const cls = game.player.selectedClass;
				const luckPct = AdventureSystem.calcLuckChance(game, 55, 7);

				const choices = [];

				// Class-exclusive master entry
				if (cls === 'warrior') {
					choices.push({
						id: 'class_breach',
						icon: '💪',
						label: L({ 'zh-TW': '以戰士神力直接推開封印石門', 'en': 'Heave the limestone seal open with Warrior might', 'fr': 'Forcer la porte de pierre par la force du Guerrier' }),
						hint: L({ 'zh-TW': '100% 安全開啟密室並獲得護盾', 'en': '100% success + gain temporary Shield', 'fr': '100% de succès + Bouclier temporaire' }),
						tag: L(UI_TEXT.classWarrior),
						tagType: 'class',
						costText: L({ 'zh-TW': '⚡ -8 體力', 'en': '⚡ -8 Stamina', 'fr': '⚡ -8 Endurance' }),
						disabled: game.player.stamina < 8,
						disabledReason: L(UI_TEXT.notEnoughStamina)
					});
				} else if (cls === 'mage' || cls === 'desert_mage') {
					choices.push({
						id: 'class_breach',
						icon: '🔮',
						label: L({ 'zh-TW': '解除王室咒印安全開啟密室', 'en': 'Unweave the royal curse seal with magic', 'fr': 'Dissiper le sceau maudit par la magie' }),
						hint: L({ 'zh-TW': '無需消耗體力，100% 成功並吸收古魔力經驗', 'en': 'Zero cost, 100% success + bonus arcane XP', 'fr': 'Gratuit, 100% de succès + XP bonus' }),
						tag: L(cls === 'desert_mage' ? UI_TEXT.classDesertMage : UI_TEXT.classMage),
						tagType: 'class'
					});
				} else if (cls === 'archer') {
					choices.push({
						id: 'class_breach',
						icon: '🏹',
						label: L({ 'zh-TW': '以鷹眼射斷門軸機關並解除毒箭陷阱', 'en': 'Snipe the stone counterweight & disarm dart traps', 'fr': 'Tirer sur le mécanisme et désarmer les pièges' }),
						hint: L({ 'zh-TW': '100% 安全開啟密室並額外找到古箭袋金幣', 'en': '100% success + bonus gold', 'fr': '100% de succès + or bonus' }),
						tag: L(UI_TEXT.classArcher),
						tagType: 'class'
					});
				}

				choices.push({
					id: 'careful_open',
					icon: '🗝️',
					label: L({ 'zh-TW': '小心撬開墓門縫隙潛入', 'en': 'Carefully pry open the sealed doorway', 'fr': 'Forcer prudemment l\'ouverture du sceau' }),
					hint: L({ 'zh-TW': '成功可進入主墓室；失敗會觸發落石陷阱', 'en': 'Enter the inner vault on success; falling debris on fail', 'fr': 'Accès au caveau en cas de succès ; piège en cas d\'échec' }),
					tag: LF(UI_TEXT.luckOdds, { pct: luckPct }),
					tagType: 'luck',
					costText: L({ 'zh-TW': '⚡ -12 體力', 'en': '⚡ -12 Stamina', 'fr': '⚡ -12 Endurance' }),
					disabled: game.player.stamina < 12,
					disabledReason: L(UI_TEXT.notEnoughStamina)
				});

				choices.push({
					id: 'respect_tomb',
					icon: '☥',
					label: L({ 'zh-TW': '向法老致敬後默禱離去', 'en': 'Bow in reverence and leave the tomb undisturbed', 'fr': 'S\'incliner avec respect et laisser la tombe intacte' }),
					hint: L({ 'zh-TW': '恢復生命與體力、善惡聲望 +2，並埋下「法老庇佑」伏筆', 'en': 'Heal HP/Stamina, Karma +2, plants Pharaoh\'s Blessing foreshadowing', 'fr': 'Soin PV/Endurance, Karma +2, présage de bénédiction' }),
					tag: L(UI_TEXT.karmaGoodTag),
					tagType: 'karma'
				});

				const enterAct2 = (entryBonusText) => {
					game.showStoryScene({
						icon: '⚱️',
						badge: L({ 'zh-TW': '第二幕・法老主墓室', 'en': 'ACT II • THE INNER SANCTUM', 'fr': 'ACTE II • LE SANCTUAIRE ROYAL' }),
						title: L({ 'zh-TW': '沉睡千年的黃金密室', 'en': 'The Gilded Royal Chamber', 'fr': 'La chambre dorée millénaire' }),
						narrative: (entryBonusText ? `${entryBonusText}\n\n` : '') + L({
							'zh-TW': '火把照亮滿牆壁畫：正中央擺著鑲嵌青金石的「黃金石棺」，左側祭壇放著「生命卡諾匹斯罐」，右側石壁則刻著失落的王朝銘文。你要帶走什麼？',
							'en': 'Torchlight dances across painted frescoes: a lapis-inlaid Golden Sarcophagus rests at the center, Canopic Elixirs line the left altar, and a lost royal chronicle covers the eastern wall.',
							'fr': 'Votre torche illumine les fresques : au centre repose un Sarcophage d\'or, à gauche des vases canopes sacrés, à droite une chronique royale oubliée.'
						}),
						choices: [
							{
								id: 'loot_sarcophagus',
								icon: '👑',
								label: L({ 'zh-TW': '撬開黃金石棺奪取法老陪葬品', 'en': 'Pry open the Golden Sarcophagus for royal treasure', 'fr': 'Piller le Sarcophage d\'or royal' }),
								hint: L({ 'zh-TW': '必得史詩/傳說裝備 + 大量金幣，但將惹怒法老亡靈（數步後觸發追獵）', 'en': 'Guaranteed Epic/Legendary gear + big gold, but awakens Pharaoh\'s Wrath later!', 'fr': 'Équipement Épique/Légendaire + beaucoup d\'or, mais éveille la colère du Pharaon !' }),
								tag: L(UI_TEXT.highRisk),
								tagType: 'risk'
							},
							{
								id: 'take_canopic',
								icon: '🧪',
								label: L({ 'zh-TW': '取走祭壇上的永生生命秘藥', 'en': 'Claim the Canopic Elixir of Vitality', 'fr': 'Prendre l\'élixir canope de vitalité' }),
								hint: L({ 'zh-TW': '永久最大生命 +15、藥水 +2，不會驚動石棺', 'en': 'Permanent +15 Max HP & +2 Potions without waking the dead', 'fr': '+15 PV max permanents & +2 Potions sans réveiller les morts' })
							},
							{
								id: 'copy_tablet',
								icon: '📜',
								label: L({ 'zh-TW': '拓印王朝銘文並重新封印墓門', 'en': 'Transcribe the Royal Tablet & reseal the chamber', 'fr': 'Copier la tablette royale et refermer le sceau' }),
								hint: L({ 'zh-TW': '大量經驗值 + 戰鬥幸運 +1 + 善惡聲望 +2（觸發善果伏筆）', 'en': 'Big XP + 1 Combat Luck + Karma +2 (plants blessing followup)', 'fr': 'Gros bonus d\'XP + 1 Chance combat + Karma +2' }),
								tag: L(UI_TEXT.karmaGoodTag),
								tagType: 'karma'
							}
						],
						onChoose(act2Choice) {
							const effects = [];
							let narrative = '';

							if (act2Choice === 'loot_sarcophagus') {
								const gold = 200 + Math.floor((game.difficulty || 1) * 65);
								game.player.gold += gold;
								const rarity = Math.random() < 0.3 ? 'legendary' : 'epic';
								const dropped = AdventureSystem.grantItem(game, rarity);
								AdventureSystem.addKarma(game, -2);
								AdventureSystem.scheduleFollowup(game, 'followup_pharaoh_wrath', 5);
								effects.push({ text: `💰 +${gold}`, tone: 'gold' });
								effects.push({ text: `⚔️ ${dropped.label}`, tone: 'mystic' });
								effects.push({ text: '⚖️ Karma -2', tone: 'bad' });
								effects.push({ text: L({ 'zh-TW': '💀 法老之怒伏筆已埋下', 'en': '💀 Pharaoh\'s Wrath Awakened', 'fr': '💀 Colère du Pharaon éveillée' }), tone: 'bad' });
								narrative = L({
									'zh-TW': '棺蓋轟然滑落！你迅速搜刮珍寶與神兵，卻聽見身後黑暗深處傳來一聲刺骨的咒詛低語……這場掠奪恐怕不會就此結束。',
									'en': 'The gilded lid slides off with a thunderous grind! You seize the priceless relic and gold, yet a chilling curse whispers from the shadows behind you...',
									'fr': 'Le couvercle doré glisse dans un grondement ! Vous saisissez le trésor, mais un murmure maudit résonne dans les ténèbres derrière vous...'
								});
							} else if (act2Choice === 'take_canopic') {
								game.player.max_hp += 15;
								game.player.hp = Math.min(game.player.max_hp, game.player.hp + 25);
								game.player.potions = (game.player.potions || 0) + 2;
								effects.push({ text: L({ 'zh-TW': '❤️ 最大生命 +15', 'en': '❤️ Max HP +15', 'fr': '❤️ PV max +15' }), tone: 'good' });
								effects.push({ text: L({ 'zh-TW': '🧪 藥水 +2', 'en': '🧪 Potions +2', 'fr': '🧪 Potions +2' }), tone: 'good' });
								narrative = L({
									'zh-TW': '你輕手輕腳取走盛滿金露的聖瓶。甘甜的古藥流過胸口，使你的體魄變得更加堅韌。',
									'en': 'Carefully lifting the alabaster jars, you drink a drop of golden nectar. Ancient vitality fortifies your body, and you pack two extra vials.',
									'fr': 'Vous prenez délicatement les vases d\'albâtre. Le nectar doré renforce votre corps et vous emportez deux fioles supplémentaires.'
								});
							} else {
								const xp = 110 + Math.floor((game.difficulty || 1) * 40);
								game.addXP(xp);
								game.player.luck_combat = (game.player.luck_combat || 0) + 1;
								AdventureSystem.addKarma(game, 2);
								AdventureSystem.scheduleFollowup(game, 'followup_pharaoh_blessing', 4);
								effects.push({ text: `⭐ +${xp} XP`, tone: 'gold' });
								effects.push({ text: L({ 'zh-TW': '🍀 戰鬥幸運 +1', 'en': '🍀 Combat Luck +1', 'fr': '🍀 Chance combat +1' }), tone: 'good' });
								effects.push({ text: '⚖️ Karma +2', tone: 'mystic' });
								effects.push({ text: L(UI_TEXT.foreshadowPlanted), tone: 'mystic' });
								narrative = L({
									'zh-TW': '你將失傳的戰術與星象記在羊皮紙上，臨走前仔細復原了墓門封印。一隻金色聖甲蟲在門楣上靜靜注視著你的背影。',
									'en': 'You copy the forgotten war lore onto parchment and respectfully reseal the sanctum. A golden scarab perched above the doorway gleams softly as you depart.',
									'fr': 'Vous recopiez la chronique oubliée et refermez le sceau avec respect. Un scarabée d\'or brille doucement au-dessus de l\'entrée à votre départ.'
								});
							}

							showMessage(`🏺 ${L({ 'zh-TW': '你結束了法老封印密室的探索。', 'en': 'You completed exploring the Pharaoh\'s Sealed Sanctum.', 'fr': 'Vous quittez le sanctuaire scellé du Pharaon.' })}`);
							game.showStoryOutcome({
								icon: '🏺',
								badge: L({ 'zh-TW': '密室探險結束', 'en': 'SANCTUM COMPLETE', 'fr': 'SANCTUAIRE TERMINÉ' }),
								title: L({ 'zh-TW': '古墓的迴響', 'en': 'Echoes of the Tomb', 'fr': 'Échos du tombeau' }),
								narrative,
								effects,
								buttonLabel: L(UI_TEXT.continueJourney),
								onContinue: () => AdventureSystem.finishStory(game)
							});
						}
					});
				};

				game.showStoryScene({
					icon: '🏛️',
					badge: L({ 'zh-TW': '第一幕・古墓探勘', 'en': 'ACT I • SEALED SANCTUM', 'fr': 'ACTE I • SANCTUAIRE SCELLÉ' }),
					title: L({ 'zh-TW': '法老的封印密室', 'en': 'The Pharaoh\'s Sealed Sanctum', 'fr': 'Le sanctuaire scellé du Pharaon' }),
					subtitle: L({ 'zh-TW': '沙丘裂縫之下，露出一道刻滿王名圈的巨石門', 'en': 'Beneath shifting dunes lies a doorway etched with royal cartouches', 'fr': 'Sous les dunes apparaît une porte gravée de cartouches royaux' }),
					narrative: L({
						'zh-TW': '烈風吹開沙層，露出半截黑曜石與石灰岩砌成的密室入口。門縫中飄出乾燥的沒藥與沉香氣息，顯然數千年來從未被盜墓賊染指。',
						'en': 'Desert gusts strip away the sand to reveal a limestone and obsidian vault entrance. The dry scent of myrrh drifts through the crack — untouched for millennia.',
						'fr': 'Le vent dévoile une entrée de calcaire et d\'obsidienne. Un parfum sec de myrrhe s\'en échappe : personne n\'y est entré depuis des millénaires.'
					}),
					statusHint: AdventureSystem.getKarmaStatusLine(game),
					choices,
					onChoose(choiceId) {
						if (choiceId === 'respect_tomb') {
							const healHp = Math.floor(game.player.max_hp * 0.35);
							const healStam = Math.floor(game.player.max_stamina * 0.4);
							game.player.hp = Math.min(game.player.max_hp, game.player.hp + healHp);
							game.player.stamina = Math.min(game.player.max_stamina, game.player.stamina + healStam);
							AdventureSystem.addKarma(game, 2);
							AdventureSystem.scheduleFollowup(game, 'followup_pharaoh_blessing', 4);
							showMessage(`☥ ${L({ 'zh-TW': '你向古墓致敬離去，獲得了神聖平靜。', 'en': 'You honored the Pharaoh\'s tomb and departed in peace.', 'fr': 'Vous avez honoré la tombe et poursuivi votre route en paix.' })}`);
							game.showStoryOutcome({
								icon: '☥',
								title: L({ 'zh-TW': '安息的回禮', 'en': 'Peace of the Ancients', 'fr': 'Paix des Anciens' }),
								narrative: L({
									'zh-TW': '你雙手合十向沉睡的法老致意，沒有驚擾這片聖地。一陣溫潤的沙漠暖風拂過全身，冥冥中似乎有守護之靈記住了你的敬意。',
									'en': 'You bow respectfully without disturbing the resting king. A warm, restorative breeze wraps around you — an ancient guardian remembers your reverence.',
									'fr': 'Vous vous inclinez sans troubler le repos royal. Une brise apaisante vous enveloppe : un esprit gardien se souviendra de votre respect.'
								}),
								effects: [
									{ text: `❤️ +${healHp} HP`, tone: 'good' },
									{ text: `⚡ +${healStam}`, tone: 'good' },
									{ text: '⚖️ Karma +2', tone: 'mystic' },
									{ text: L(UI_TEXT.foreshadowPlanted), tone: 'mystic' }
								],
								buttonLabel: L(UI_TEXT.continueJourney),
								onContinue: () => AdventureSystem.finishStory(game)
							});
							return;
						}

						if (choiceId === 'class_breach') {
							let bonus = '';
							if (cls === 'warrior') {
								game.player.stamina = Math.max(0, game.player.stamina - 8);
								game.player.shield = (game.player.shield || 0) + 25;
								bonus = L({ 'zh-TW': '💪 你以雄渾臂力轟開巨石門，熱血沸騰獲得 +25 護盾！', 'en': '💪 You heave the massive stone door aside, surging with +25 Shield!', 'fr': '💪 Vous ouvrez la porte de force et gagnez +25 Bouclier !' });
							} else if (cls === 'mage' || cls === 'desert_mage') {
								game.addXP(55);
								bonus = L({ 'zh-TW': '🔮 你精準拆解了門上的古埃及法陣，吸收 55 經驗值！', 'en': '🔮 You gracefully unravel the ancient ward, gaining +55 XP!', 'fr': '🔮 Vous dissipez le sceau ancien et gagnez +55 XP !' });
							} else {
								game.player.gold += 70;
								bonus = L({ 'zh-TW': '🏹 你一箭射斷機關鎖，還順手收走了 70 枚飾金箭羽！', 'en': '🏹 Your arrow snaps the trap counterweight, netting +70 Gold!', 'fr': '🏹 Votre flèche neutralise le piège et vous rapporte +70 Or !' });
							}
							game.updateStatus();
							enterAct2(bonus);
							return;
						}

						// careful_open (Luck-scaled roll)
						game.player.stamina = Math.max(0, game.player.stamina - 12);
						if (Math.random() * 100 < luckPct) {
							enterAct2(L({ 'zh-TW': '🗝️ 憑藉精準手法與好運，你順利撬開石門且未觸發任何機關！', 'en': '🗝️ With steady hands and good fortune, the seal slides open cleanly!', 'fr': '🗝️ Avec adresse et chance, le sceau cède sans déclencher de piège !' }));
						} else {
							const dmg = Math.max(10, Math.floor(game.player.max_hp * 0.14));
							game.player.hp = Math.max(1, game.player.hp - dmg);
							game.updateStatus();
							const noShieldNote = game.player.shield > 0 ? L({ 'zh-TW': '（謎題傷害無法被護盾抵擋）', 'en': ' (Puzzle damage bypasses shield)', 'fr': ' (Les dégâts d\'énigme ignorent le bouclier)' }) : '';
							enterAct2(L({
								'zh-TW': `💥 門楣突然鬆動！碎石擦傷了你（-${dmg} HP）${noShieldNote}，但入口總算被打開了。`,
								'en': `💥 Stone lintels shift! Falling rubble bruises you (-${dmg} HP)${noShieldNote}, yet the doorway opens.`,
								'fr': `💥 Des pierres chutent et vous blessent (-${dmg} PV)${noShieldNote}, mais le passage est enfin ouvert.`
							}));
						}
					}
				});
			}
		},

		// ---------------------------------------------------------------------
		// EVENT 3: Trial of Anubis's Scales (Karma-reactive + Sacrifice/Dark Pact)
		// ---------------------------------------------------------------------
		anubis_scales: {
			weight: 8,
			handler() {
				const game = this;
				const st = AdventureSystem.ensureState(game);
				const karma = st.karma;
				const canOfferGold = game.player.gold >= 100;
				const luckPct = AdventureSystem.calcLuckChance(game, 50 + karma * 10, 6);

				game.showStoryScene({
					icon: '⚖️',
					badge: L({ 'zh-TW': '神殿事件・阿努比斯的審判', 'en': 'TEMPLE EVENT • SCALES OF ANUBIS', 'fr': 'TEMPLE • BALANCE D\'ANUBIS' }),
					title: L({ 'zh-TW': '冥神阿努比斯的天秤', 'en': 'The Scales of Anubis', 'fr': 'La Balance d\'Anubis' }),
					subtitle: L({ 'zh-TW': '汝之心，是否輕於真理之羽？', 'en': 'Is your heart lighter than the Feather of Ma\'at?', 'fr': 'Votre cœur est-il plus léger que la plume de Maât ?' }),
					narrative: L({
						'zh-TW': '黑曜石神殿中火盆自燃，胡狼頭神祇阿努比斯的巨像托著黃金天秤。天秤一端靜靜放著發光的「瑪特真理之羽」，另一端等待著你的選擇……',
						'en': 'Braziers ignite inside an obsidian temple. A towering statue of jackal-headed Anubis holds golden scales: on one pan rests the glowing Feather of Ma\'at; the other awaits your soul.',
						'fr': 'Des braseros s\'allument dans un temple d\'obsidienne. La statue d\'Anubis tend une balance d\'or portant la plume lumineuse de Maât ; l\'autre plateau attend votre cœur.'
					}),
					statusHint: AdventureSystem.getKarmaStatusLine(game),
					choices: [
						{
							id: 'weigh_heart',
							icon: '🪶',
							label: L({ 'zh-TW': '坦然走上天秤接受靈魂秤重', 'en': 'Step forward and weigh your heart honestly', 'fr': 'Soumettre honnêtement votre cœur à la pesée' }),
							hint: karma >= 2
								? L({ 'zh-TW': '你的高潔善業讓天秤發出金光！必定獲得神聖獎賞', 'en': 'Your high Karma guarantees Anubis\'s Sacred Blessing!', 'fr': 'Votre haut Karma garantit la bénédiction sacrée !' })
								: L({ 'zh-TW': '善惡聲望與幸運值將決定審判結果', 'en': 'Outcome scales with your Desert Karma and Luck', 'fr': 'Le résultat dépend de votre Karma et de votre Chance' }),
							tag: karma >= 2 ? L(UI_TEXT.karmaGoodTag) : LF(UI_TEXT.luckOdds, { pct: luckPct }),
							tagType: karma >= 2 ? 'karma' : 'luck'
						},
						{
							id: 'offer_gold',
							icon: '🧪',
							label: L({ 'zh-TW': '獻上 100 金幣作為虔誠祭品', 'en': 'Offer 100 Gold upon the altar', 'fr': 'Offrir 100 Or sur l\'autel' }),
							hint: L({ 'zh-TW': '穩妥獲得 +45 護盾、+90 金幣、善惡聲望 +1', 'en': 'Safely gain +45 Shield, +90 Gold, and Karma +1', 'fr': '+45 Bouclier, +90 Or et Karma +1 garantis' }),
							costText: '💰 -100',
							disabled: !canOfferGold,
							disabledReason: L(UI_TEXT.notEnoughGold)
						},
						{
							id: 'dark_pact',
							icon: '💀',
							label: L({ 'zh-TW': '滴下鮮血，與冥界簽訂禁忌契約', 'en': 'Spill your blood for a Forbidden Underworld Pact', 'fr': 'Sceller un pacte interdit avec votre sang' }),
							hint: L({ 'zh-TW': '獻祭 25% 當前生命 -> 永久戰鬥幸運 +2 + 史詩裝備（日後將被追討代價）', 'en': 'Sacrifice 25% HP -> +2 Combat Luck & Epic gear (debt collected later!)', 'fr': 'Sacrifie 25% PV -> +2 Chance combat & objet Épique (dette future !)' }),
							tag: L(UI_TEXT.highRisk),
							tagType: 'risk'
						}
					],
					onChoose(choiceId) {
						const effects = [];
						let narrative = '';

						if (choiceId === 'offer_gold') {
							game.player.gold -= 100;
							game.player.shield = (game.player.shield || 0) + 45;
							game.player.gold += 90;
							AdventureSystem.addKarma(game, 1);
							effects.push({ text: '💰 -100', tone: 'bad' });
							effects.push({ text: L({ 'zh-TW': '🛡️ 護盾 +45', 'en': '🛡️ +45 Shield', 'fr': '🛡️ +45 Bouclier' }), tone: 'good' });
							effects.push({ text: '💰 +90', tone: 'gold' });
							effects.push({ text: '⚖️ Karma +1', tone: 'mystic' });
							narrative = L({
								'zh-TW': '聖火吞沒祭品金幣，化作一層沉穩的冥界金光護佑著你。神殿基座悄然滑出一袋古金幣。',
								'en': 'Sacred fire consumes your gold offering and wraps you in a golden ward. A pouch of ancient coins slides out from the obsidian base.',
								'fr': 'Le feu sacré absorbe votre offrande et vous enveloppe d\'une égide dorée. Une bourse ancienne glisse du piédestal.'
							});
						} else if (choiceId === 'dark_pact') {
							const hpCost = Math.max(10, Math.floor(game.player.hp * 0.25));
							game.player.hp = Math.max(1, game.player.hp - hpCost);
							game.player.luck_combat = (game.player.luck_combat || 0) + 2;
							const dropped = AdventureSystem.grantItem(game, 'epic');
							AdventureSystem.addKarma(game, -2);
							AdventureSystem.scheduleFollowup(game, 'followup_anubis_debt', 5);
							effects.push({ text: `💔 -${hpCost} HP`, tone: 'bad' });
							effects.push({ text: L({ 'zh-TW': '🍀 戰鬥幸運 +2', 'en': '🍀 Combat Luck +2', 'fr': '🍀 Chance combat +2' }), tone: 'good' });
							effects.push({ text: `⚔️ ${dropped.label}`, tone: 'mystic' });
							effects.push({ text: '⚖️ Karma -2', tone: 'bad' });
							effects.push({ text: L({ 'zh-TW': '🔮 冥界契約伏筆已埋下', 'en': '🔮 Underworld Debt Planted', 'fr': '🔮 Dette des Enfers scellée' }), tone: 'bad' });
							narrative = L({
								'zh-TW': '血珠墜入黑曜石碗，冥界寒氣直貫四肢！一件縈繞紫光的史詩遺物浮現於你掌心，而暗影深處傳來低語：「我們很快會再見……」',
								'en': 'Crimson drops hiss in the obsidian bowl. Freezing power surges through your veins as an Epic relic materializes — "We shall collect soon..."',
								'fr': 'Votre sang siffle dans la coupe d\'obsidienne. Une puissance glacée parcourt vos veines et une relique Épique apparaît : « Nous reviendrons recouvrer notre dû... »'
							});
						} else {
							// weigh_heart
							const passed = (karma >= 2) || (Math.random() * 100 < luckPct);
							if (passed) {
								const xp = 100 + Math.floor((game.difficulty || 1) * 35);
								game.addXP(xp);
								game.player.max_hp += 12;
								game.player.hp = game.player.max_hp;
								const dropped = AdventureSystem.grantItem(game, karma >= 2 ? 'epic' : 'fine');
								AdventureSystem.addKarma(game, 1);
								effects.push({ text: L({ 'zh-TW': '❤️ 最大生命 +12 並全滿', 'en': '❤️ +12 Max HP & Full Heal', 'fr': '❤️ +12 PV max & Soin complet' }), tone: 'good' });
								effects.push({ text: `⭐ +${xp} XP`, tone: 'gold' });
								effects.push({ text: `⚔️ ${dropped.label}`, tone: 'mystic' });
								narrative = L({
									'zh-TW': '黃金天秤微微上揚——你的心比真理之羽還要輕盈！阿努比斯降下慈悲之光，賜予你新生與神殿聖物。',
									'en': 'The golden pan rises gently — your heart is lighter than the Feather of Ma\'at! Anubis bathes you in radiant grace and bestows a sacred relic.',
									'fr': 'Le plateau s\'élève doucement : votre cœur est plus léger que la plume de Maât ! Anubis vous bénit et vous offre une relique sacrée.'
								});
							} else {
								const dmg = Math.max(12, Math.floor(game.player.max_hp * 0.16));
								game.player.hp = Math.max(1, game.player.hp - dmg);
								game.player.gold += 60;
								effects.push({ text: `💥 -${dmg} HP${game.player.shield > 0 ? ' (謎題傷害無法被護盾抵擋)' : ''}`, tone: 'bad' });
								effects.push({ text: '💰 +60', tone: 'gold' });
								narrative = L({
									'zh-TW': '天秤沉重地向下傾斜，你感到一陣靈魂震顫。幸好阿努比斯並未奪走你的性命，只留下少許試煉之金便將你送出神殿。',
									'en': 'The scales dip heavily, sending a jolt of spirit-chill through your chest. Yet Anubis spares you, leaving a modest pouch of trial gold as the doors close.',
									'fr': 'La balance penche lourdement et un frisson traverse votre âme. Anubis vous épargne toutefois et laisse un peu d\'or avant que les portes ne se referment.'
								});
							}
						}

						showMessage(`⚖️ ${L({ 'zh-TW': '你完成了阿努比斯天秤的審判。', 'en': 'You completed the Trial of Anubis\'s Scales.', 'fr': 'Vous avez passé l\'épreuve de la Balance d\'Anubis.' })}`);
						game.showStoryOutcome({
							icon: '⚖️',
							badge: L({ 'zh-TW': '審判落幕', 'en': 'JUDGMENT SEALED', 'fr': 'JUGEMENT RENDU' }),
							title: L({ 'zh-TW': '真理之羽的裁決', 'en': 'Verdict of Ma\'at', 'fr': 'Verdict de Maât' }),
							narrative,
							effects,
							buttonLabel: L(UI_TEXT.continueJourney),
							onContinue: () => AdventureSystem.finishStory(game)
						});
					}
				});
			}
		},

		// ---------------------------------------------------------------------
		// EVENT 4: Mirage of the Phantom Caravan (2-Act Trade + Grateful Caravan Followup)
		// ---------------------------------------------------------------------
		phantom_caravan: {
			weight: 8,
			handler() {
				const game = this;
				const canAidGuide = game.player.gold >= 80;
				const canBarter = game.player.gold >= 120;
				const luckPct = AdventureSystem.calcLuckChance(game, 52, 7);

				const openSpectralBazaar = () => {
					game.showStoryScene({
						icon: '🏮',
						badge: L({ 'zh-TW': '第二幕・幽影市集', 'en': 'ACT II • SPECTRAL BAZAAR', 'fr': 'ACTE II • BAZAR FANTÔME' }),
						title: L({ 'zh-TW': '挑選古商隊的珍奇商品', 'en': 'Choose from the Spectral Wares', 'fr': 'Choisissez parmi les merveilles' }),
						narrative: L({
							'zh-TW': '蒙面商長接過你的 120 金幣，掀開絲綢篷布。三件散發奇異微光的珍寶陳列在波斯地毯上——「只能帶走一件，旅人。」',
							'en': 'The veiled caravan master accepts your 120 Gold and sweeps back a silk curtain. Three glowing curios rest upon a woven rug — "Choose wisely, traveler."',
							'fr': 'Le maître caravanier accepte vos 120 Or et soulève un voile de soie. Trois trésors lumineux reposent sur un tapis : « Un seul choix, voyageur. »'
						}),
						choices: [
							{
								id: 'mystery_chest',
								icon: '🎁',
								label: L({ 'zh-TW': '封印的星紋寶匣', 'en': 'Sealed Starlight Relic Box', 'fr': 'Coffret stellaire scellé' }),
								hint: L({ 'zh-TW': '必定獲得史詩裝備（25% 機率開出傳說！）', 'en': 'Guaranteed Epic gear (25% chance for Legendary!)', 'fr': 'Objet Épique garanti (25% de chance Légendaire !)' })
							},
							{
								id: 'endurance_elixir',
								icon: '🏺',
								label: L({ 'zh-TW': '努比亞不朽聖露', 'en': 'Nubian Elixir of Endurance', 'fr': 'Élixir nubien d\'endurance' }),
								hint: L({ 'zh-TW': '永久最大生命 +20、最大體力 +10 並回滿生命', 'en': 'Permanent +20 Max HP, +10 Max Stamina & Full Heal', 'fr': '+20 PV max, +10 Endurance max & Soin complet' })
							},
							{
								id: 'stolen_map',
								icon: '🗺️',
								label: L({ 'zh-TW': '走私客的秘寶星圖', 'en': 'Smuggler\'s Star Chart', 'fr': 'Carte stellaire des contrebandiers' }),
								hint: L({ 'zh-TW': '好事件情報 +5 次', 'en': '+5 Good-Event Intel charges', 'fr': '+5 Indices de trésor' })
							}
						],
						onChoose(wareId) {
							const effects = [{ text: '💰 -120', tone: 'bad' }];
							let narrative = '';
							if (wareId === 'mystery_chest') {
								const rarity = Math.random() < 0.25 ? 'legendary' : 'epic';
								const dropped = AdventureSystem.grantItem(game, rarity);
								effects.push({ text: `⚔️ ${dropped.label}`, tone: 'mystic' });
								narrative = L({
									'zh-TW': '匣鎖一觸即開，璀璨光芒灑落沙地！當你抬頭道謝時，商隊已如輕煙般消散在暮色裡。',
									'en': 'The clasp snaps open in a burst of starlight! When you look up to thank the merchant, the entire caravan has melted into twilight mist.',
									'fr': 'Le fermoir s\'ouvre dans un éclat d\'étoiles ! Lorsque vous relevez la tête, la caravane s\'est déjà évaporée dans le crépuscule.'
								});
							} else if (wareId === 'endurance_elixir') {
								game.player.max_hp += 20;
								game.player.max_stamina += 10;
								game.player.hp = game.player.max_hp;
								game.player.stamina = game.player.max_stamina;
								effects.push({ text: L({ 'zh-TW': '❤️ 最大生命 +20', 'en': '❤️ Max HP +20', 'fr': '❤️ PV max +20' }), tone: 'good' });
								effects.push({ text: L({ 'zh-TW': '⚡ 最大體力 +10', 'en': '⚡ Max Stamina +10', 'fr': '⚡ Endurance max +10' }), tone: 'good' });
								narrative = L({
									'zh-TW': '你一飲而盡，溫暖辛香的古酒化作無盡精力。商隊駝鈴漸遠，留給你嶄新的體魄。',
									'en': 'You drain the spiced golden draught; boundless vigor courses through your limbs as the spectral camel bells fade into the night.',
									'fr': 'Vous buvez le breuvage épicé ; une vigueur nouvelle vous anime tandis que les clochettes s\'éloignent dans la nuit.'
								});
							} else {
								game.player.banditInfo = (game.player.banditInfo || 0) + 5;
								effects.push({ text: L({ 'zh-TW': '🗺️ 好事件情報 +5', 'en': '🗺️ Treasure Intel +5', 'fr': '🗺️ Indices +5' }), tone: 'gold' });
								narrative = L({
									'zh-TW': '羊皮星圖上標滿了隱藏綠洲與商路捷徑！接下來數步，沙漠對你而言將毫無秘密。',
									'en': 'The parchment chart reveals every hidden oasis and shortcut ahead — the desert holds no secrets from you now!',
									'fr': 'Le parchemin dévoile chaque oasis et raccourci à venir : le désert n\'a plus aucun secret pour vous !'
								});
							}
							showMessage(`🐪 ${L({ 'zh-TW': '你在幻影商隊完成了珍奇交易！', 'en': 'You completed a rare trade with the Phantom Caravan!', 'fr': 'Vous avez conclu un marché avec la caravane fantôme !' })}`);
							game.showStoryOutcome({
								icon: '🏮',
								title: L({ 'zh-TW': '蜃樓散盡', 'en': 'The Mirage Fades', 'fr': 'Le mirage s\'estompe' }),
								narrative,
								effects,
								buttonLabel: L(UI_TEXT.continueJourney),
								onContinue: () => AdventureSystem.finishStory(game)
							});
						}
					});
				};

				game.showStoryScene({
					icon: '🐪',
					badge: L({ 'zh-TW': '第一幕・暮色奇遇', 'en': 'ACT I • TWILIGHT MIRAGE', 'fr': 'ACTE I • MIRAGE CRÉPUSCULAIRE' }),
					title: L({ 'zh-TW': '幻影商隊的藍燈', 'en': 'Mirage of the Phantom Caravan', 'fr': 'Mirage de la caravane fantôme' }),
					subtitle: L({ 'zh-TW': '清脆駝鈴穿越寂靜黃沙，提著青藍燈籠的商隊緩緩停下', 'en': 'Silver camel bells ring across twilight dunes as blue lanterns halt beside you', 'fr': 'Des clochettes tintent sur les dunes tandis que des lanternes bleues s\'arrêtent' }),
					narrative: L({
						'zh-TW': '一支衣著古老的努比亞商隊出現在暮色中。領隊的年輕嚮導虛弱地咳嗽著，看起來正急需藥水；後方大帳則敞開著神秘市集，藍燈一路延伸向沙丘深處。',
						'en': 'An ancient Nubian caravan emerges from the dusk. Their young guide coughs weakly, desperate for medicine; behind him, a silk bazaar glimmers while a lone blue lantern beckons deeper into the dunes.',
						'fr': 'Une caravane nubienne surgit du crépuscule. Leur jeune guide tousse faiblement, à bout de forces ; derrière lui brille un bazar de soie tandis qu\'une lanterne bleue flotte vers les dunes.'
					}),
					choices: [
						{
							id: 'aid_guide',
							icon: '💚',
							label: L({ 'zh-TW': '花 80 金幣買藥材救治虛弱的商隊嚮導', 'en': 'Spend 80 Gold on medicine for the ailing guide', 'fr': 'Dépenser 80 Or en remèdes pour le guide affaibli' }),
							hint: L({ 'zh-TW': '立即獲得好事件情報 +3、善惡聲望 +2，且數步後商隊將重謝報恩！', 'en': 'Gain +3 Treasure Intel, Karma +2, and the grateful caravan returns with rich gifts later!', 'fr': '+3 Indices, Karma +2, et la caravane reviendra vous récompenser !' }),
							costText: '💰 -80',
							tag: L({ 'zh-TW': '🔮 觸發報恩伏筆', 'en': '🔮 Plants Reunion', 'fr': '🔮 Retrouvailles futures' }),
							tagType: 'karma',
							disabled: !canAidGuide,
							disabledReason: L(UI_TEXT.notEnoughGold)
						},
						{
							id: 'enter_bazaar',
							icon: '🪙',
							label: L({ 'zh-TW': '支付 120 金幣踏入幽影市集挑寶', 'en': 'Pay 120 Gold to browse the Spectral Bazaar', 'fr': 'Payer 120 Or pour entrer au bazar fantôme' }),
							hint: L({ 'zh-TW': '進入第二幕：從三件稀世珍品中任選一件', 'en': 'Act II: Choose 1 of 3 rare desert treasures', 'fr': 'Acte II : Choisissez 1 trésor parmi 3' }),
							costText: '💰 -120',
							disabled: !canBarter,
							disabledReason: L(UI_TEXT.notEnoughGold)
						},
						{
							id: 'follow_lantern',
							icon: '🕯️',
							label: L({ 'zh-TW': '獨自尾隨遠方的青藍燈籠一探究竟', 'en': 'Follow the drifting blue lantern into the dunes', 'fr': 'Suivre seul la lanterne bleue dans les dunes' }),
							hint: L({ 'zh-TW': '幸運檢定：找到商隊遺落財寶，或誤入沙漠幻獸埋伏', 'en': 'Luck check: find a hidden cache or trigger a monster ambush', 'fr': 'Test de chance : trésor caché ou embuscade' }),
							tag: LF(UI_TEXT.luckOdds, { pct: luckPct }),
							tagType: 'luck'
						}
					],
					onChoose(choiceId) {
						if (choiceId === 'enter_bazaar') {
							game.player.gold -= 120;
							game.updateStatus();
							openSpectralBazaar();
							return;
						}

						if (choiceId === 'aid_guide') {
							game.player.gold -= 80;
							game.player.banditInfo = (game.player.banditInfo || 0) + 3;
							AdventureSystem.addKarma(game, 2);
							AdventureSystem.scheduleFollowup(game, 'followup_grateful_caravan', 4);
							showMessage(`🐪 ${L({ 'zh-TW': '你救助了商隊嚮導，他發誓日後必定重謝！', 'en': 'You healed the caravan guide — he vows to repay you!', 'fr': 'Vous avez soigné le guide, qui jure de vous remercier !' })}`);
							game.showStoryOutcome({
								icon: '💚',
								title: L({ 'zh-TW': '沙漠中的善意', 'en': 'Kindness on the Sands', 'fr': 'Bonté dans le désert' }),
								narrative: L({
									'zh-TW': '年輕嚮導服下藥材後氣色迅速好轉，激動地將一張商路情報圖塞進你手裡：「恩人，我們趕往綠洲清點貨物後，幾步之內一定追上來報答您！」',
									'en': 'Color rushes back to the young guide\'s cheeks. He presses a brass compass into your hand: "Thank you, friend! Once we reach camp, we will catch up with a proper reward!"',
									'fr': 'Le jeune guide reprend vite des forces et glisse une boussole dans votre main : « Merci infiniment ! Nous vous rattraperons bientôt avec une digne récompense ! »'
								}),
								effects: [
									{ text: '💰 -80', tone: 'bad' },
									{ text: L({ 'zh-TW': '🗺️ 好事件情報 +3', 'en': '🗺️ Treasure Intel +3', 'fr': '🗺️ Indices +3' }), tone: 'mystic' },
									{ text: '⚖️ Karma +2', tone: 'good' },
									{ text: L(UI_TEXT.foreshadowPlanted), tone: 'mystic' }
								],
								buttonLabel: L(UI_TEXT.continueJourney),
								onContinue: () => AdventureSystem.finishStory(game)
							});
							return;
						}

						// follow_lantern
						if (Math.random() * 100 < luckPct) {
							const gold = 130 + Math.floor((game.difficulty || 1) * 40);
							game.player.gold += gold;
							const dropped = AdventureSystem.grantItem(game, 'fine');
							showMessage(`🕯️ ${L({ 'zh-TW': `青藍燈籠引領你找到了 ${gold} 金幣與秘寶！`, 'en': `The blue lantern led you to ${gold} Gold and a relic!`, 'fr': `La lanterne bleue vous a mené à ${gold} Or et une relique !` })}`);
							game.showStoryOutcome({
								icon: '✨',
								title: L({ 'zh-TW': '幽燈引路', 'en': 'Guided by Starlight', 'fr': 'Guidé par la lanterne' }),
								narrative: L({
									'zh-TW': '青藍燈火停在一塊半埋的巨石前隨即熄滅。你撥開細沙，竟挖出商隊昔日藏匿的補給箱！',
									'en': 'The blue flame halts beside a half-buried obelisk and winks out. Brushing away the sand, you uncover a forgotten caravan strongbox!',
									'fr': 'La flamme bleue s\'arrête près d\'un obélisque enfoui puis s\'éteint. Sous le sable, vous déterrez un coffre oublié !'
								}),
								effects: [
									{ text: `💰 +${gold}`, tone: 'gold' },
									{ text: `⚔️ ${dropped.label}`, tone: 'mystic' }
								],
								buttonLabel: L(UI_TEXT.continueJourney),
								onContinue: () => AdventureSystem.finishStory(game)
							});
						} else {
							showMessage(`👹 ${L({ 'zh-TW': '青藍燈籠竟是沙漠魔物設下的誘餌！', 'en': 'The blue lantern was a desert fiend\'s lure!', 'fr': 'La lanterne bleue était un piège !' })}`);
							game.showStoryOutcome({
								icon: '👹',
								title: L({ 'zh-TW': '幻光陷阱！', 'en': 'Phantom Ambush!', 'fr': 'Embuscade fantôme !' }),
								narrative: L({
									'zh-TW': '燈火猛地化作刺眼紅光——沙丘背後竄出一頭潛伏已久的沙漠魔物！',
									'en': 'The blue glow snaps crimson as a lurking desert beast leaps from behind the ridge!',
									'fr': 'La lueur vire au rouge vif tandis qu\'une bête du désert bondit derrière la dune !'
								}),
								effects: [{ text: L({ 'zh-TW': '⚔️ 遭遇突襲戰鬥', 'en': '⚔️ Combat Ambush', 'fr': '⚔️ Embuscade' }), tone: 'bad' }],
								buttonLabel: L(UI_TEXT.enterBattle),
								onContinue: () => AdventureSystem.finishStory(game, 'monster')
							});
						}
					}
				});
			}
		},

		// ---------------------------------------------------------------------
		// EVENT 5: Shrine of the Forgotten Nile Oracle (Prophecy + Guardian Duel)
		// ---------------------------------------------------------------------
		nile_oracle: {
			weight: 8,
			handler() {
				const game = this;
				const cls = game.player.selectedClass;
				const isMystic = (cls === 'mage' || cls === 'desert_mage' || cls === 'archer');
				const canOfferGold = game.player.gold >= 80;

				const openProphecyAct2 = (introText) => {
					game.showStoryScene({
						icon: '🌊',
						badge: L({ 'zh-TW': '第二幕・水鏡神諭', 'en': 'ACT II • ORACLE OF THE WATERS', 'fr': 'ACTE II • ORACLE DES EAUX' }),
						title: L({ 'zh-TW': '選擇你的尼羅河預言', 'en': 'Choose Your Nile Prophecy', 'fr': 'Choisissez votre prophétie du Nil' }),
						narrative: `${introText}\n\n` + L({
							'zh-TW': '碧藍水池泛起三道金色漣漪，蒙眼祭司輕聲吟唱：「河神願為你改寫一道命運——你渴望財富、戰魂，還是未知的奇蹟？」',
							'en': 'Three golden ripples bloom across the glowing spring. The blindfolded priestess chants: "The river spirit will bend one thread of fate — fortune, might, or destiny?"',
							'fr': 'Trois ondes dorées rident la source sacrée. La prêtresse murmure : « L\'esprit du fleuve pliera un fil du destin : fortune, puissance ou miracle ? »'
						}),
						choices: [
							{
								id: 'prophecy_fortune',
								icon: '💰',
								label: L({ 'zh-TW': '豐饒預言（金幣幸運 +2 與黃金恩賜）', 'en': 'Prophecy of Fortune (+2 Gold Luck & Gold)', 'fr': 'Prophétie de Fortune (+2 Chance Or & Or)' }),
								hint: L({ 'zh-TW': '大幅提升往後轉盤與戰利品的金幣收益', 'en': 'Permanently boosts future gold luck + instant payout', 'fr': 'Augmente durablement vos gains d\'or' })
							},
							{
								id: 'prophecy_war',
								icon: '⚔️',
								label: L({ 'zh-TW': '戰神預言（戰鬥幸運 +2、+40 護盾、經驗）', 'en': 'Prophecy of War (+2 Combat Luck, +40 Shield, XP)', 'fr': 'Prophétie de Guerre (+2 Chance combat, +40 Bouclier, XP)' }),
								hint: L({ 'zh-TW': '強化暴擊、閃避與事件檢定勝率', 'en': 'Boosts combat fortune & event check odds', 'fr': 'Améliore votre chance en combat et lors des épreuves' })
							},
							{
								id: 'prophecy_miracle',
								icon: '🔮',
								label: L({ 'zh-TW': '星辰奇蹟預言（隨機稀有/史詩裝 + 奇蹟伏筆）', 'en': 'Prophecy of Destiny (Rare/Epic Relic + Miracle Followup)', 'fr': 'Prophétie du Destin (Relique + Miracle futur)' }),
								hint: L({ 'zh-TW': '善惡聲望 +1，數步後神諭將在旅途中顯靈！', 'en': 'Karma +1, and the oracle\'s miracle manifests steps later!', 'fr': 'Karma +1 et le miracle se réalisera quelques pas plus loin !' }),
								tag: L({ 'zh-TW': '🔮 觸發神諭顯靈', 'en': '🔮 Plants Miracle', 'fr': '🔮 Miracle à venir' }),
								tagType: 'karma'
							}
						],
						onChoose(pId) {
							const effects = [];
							let narrative = '';
							if (pId === 'prophecy_fortune') {
								const bonusGold = 150 + Math.floor((game.difficulty || 1) * 40);
								game.player.luck_gold = (game.player.luck_gold || 0) + 2;
								game.player.gold += bonusGold;
								effects.push({ text: L({ 'zh-TW': '🍀 金幣幸運 +2', 'en': '🍀 Gold Luck +2', 'fr': '🍀 Chance Or +2' }), tone: 'gold' });
								effects.push({ text: `💰 +${bonusGold}`, tone: 'gold' });
								narrative = L({
									'zh-TW': '池底浮起無數金沙與古幣，祭司將水神印記點在你眉心：「願尼羅河的豐收永遠追隨你的腳步。」',
									'en': 'Golden silt shimmers up from the spring bed as the priestess marks your brow: "May the Nile\'s abundance follow every step."',
									'fr': 'Des paillettes d\'or remontent du bassin tandis que la prêtresse bénit votre front : « Que l\'abondance du Nil accompagne chacun de vos pas. »'
								});
							} else if (pId === 'prophecy_war') {
								const xp = 95 + Math.floor((game.difficulty || 1) * 30);
								game.player.luck_combat = (game.player.luck_combat || 0) + 2;
								game.player.shield = (game.player.shield || 0) + 40;
								game.addXP(xp);
								effects.push({ text: L({ 'zh-TW': '🍀 戰鬥幸運 +2', 'en': '🍀 Combat Luck +2', 'fr': '🍀 Chance combat +2' }), tone: 'good' });
								effects.push({ text: L({ 'zh-TW': '🛡️ 護盾 +40', 'en': '🛡️ +40 Shield', 'fr': '🛡️ +40 Bouclier' }), tone: 'good' });
								effects.push({ text: `⭐ +${xp} XP`, tone: 'gold' });
								narrative = L({
									'zh-TW': '水鏡映出荷魯斯展翅之影，一股銳不可當的戰意湧入你體內！',
									'en': 'The reflection of Horus\'s spread wings flashes across the water as fierce battle clarity fills your mind!',
									'fr': 'L\'ombre des ailes d\'Horus traverse le miroir d\'eau tandis qu\'une ardeur guerrière vous envahit !'
								});
							} else {
								const rarity = Math.random() < 0.4 ? 'epic' : 'fine';
								const dropped = AdventureSystem.grantItem(game, rarity);
								AdventureSystem.addKarma(game, 1);
								AdventureSystem.scheduleFollowup(game, 'followup_oracle_miracle', 5);
								effects.push({ text: `⚔️ ${dropped.label}`, tone: 'mystic' });
								effects.push({ text: '⚖️ Karma +1', tone: 'good' });
								effects.push({ text: L(UI_TEXT.foreshadowPlanted), tone: 'mystic' });
								narrative = L({
									'zh-TW': '祭司從泉水中捧出一件晶瑩遺物交給你：「星軌已經交會，再走幾步，你將見證奇蹟降臨。」',
									'en': 'The priestess lifts a gleaming relic from the crystal waters: "The stars have aligned — walk onward, and witness a miracle unfold."',
									'fr': 'La prêtresse tire une relique cristalline de l\'eau : « Les astres s\'alignent ; poursuivez votre route pour voir le miracle s\'accomplir. »'
								});
							}

							showMessage(`🌊 ${L({ 'zh-TW': '你領受了遺忘尼羅河神諭所的預言！', 'en': 'You received a prophecy at the Forgotten Nile Oracle!', 'fr': 'Vous avez reçu une prophétie à l\'Oracle du Nil !' })}`);
							game.showStoryOutcome({
								icon: '🌊',
								title: L({ 'zh-TW': '神諭已成', 'en': 'Prophecy Spoken', 'fr': 'Prophétie scellée' }),
								narrative,
								effects,
								buttonLabel: L(UI_TEXT.continueJourney),
								onContinue: () => AdventureSystem.finishStory(game)
							});
						}
					});
				};

				const act1Choices = [];
				if (isMystic) {
					const classTag = cls === 'archer'
						? UI_TEXT.classArcher
						: (cls === 'desert_mage' ? UI_TEXT.classDesertMage : UI_TEXT.classMage);
					act1Choices.push({
						id: 'mystic_commune',
						icon: '✨',
						label: L({ 'zh-TW': '以敏銳靈覺與聖泉共鳴，免費喚醒神諭', 'en': 'Attune your senses to the sacred spring for free', 'fr': 'Entrer en résonance gratuitement avec la source' }),
						hint: L({ 'zh-TW': '直接進入第二幕選擇預言，無需獻金', 'en': 'Unlocks Act II Prophecy at zero cost', 'fr': 'Débloque l\'Acte II gratuitement' }),
						tag: L(classTag),
						tagType: 'class'
					});
				} else if (cls === 'warrior') {
					act1Choices.push({
						id: 'warrior_challenge',
						icon: '⚔️',
						label: L({ 'zh-TW': '向泉畔石衛發起武者試煉', 'en': 'Challenge the Shrine Guardian as a Warrior', 'fr': 'Défier le gardien du sanctuaire en Guerrier' }),
						hint: L({ 'zh-TW': '先獲得一件稀有裝備與 +30 護盾，再迎戰菁英守衛！', 'en': 'Claim a Rare relic + 30 Shield immediately, then duel an Elite!', 'fr': 'Gagnez une relique Rare + 30 Bouclier puis affrontez un Élite !' }),
						tag: L(UI_TEXT.classWarrior),
						tagType: 'class'
					});
				}

				act1Choices.push({
					id: 'toss_gold',
					icon: '🪙',
					label: L({ 'zh-TW': '投入 80 金幣喚醒水鏡神諭', 'en': 'Toss 80 Gold into the pool to awaken the Oracle', 'fr': 'Jeter 80 Or dans le bassin pour éveiller l\'Oracle' }),
					hint: L({ 'zh-TW': '進入第二幕：三種強力預言任選其一', 'en': 'Act II: Choose 1 of 3 powerful blessings', 'fr': 'Acte II : Choisissez 1 bénédiction parmi 3' }),
					costText: '💰 -80',
					disabled: !canOfferGold,
					disabledReason: L(UI_TEXT.notEnoughGold)
				});

				act1Choices.push({
					id: 'drink_spring',
					icon: '💧',
					label: L({ 'zh-TW': '掬起清泉暢飲並稍作歇息', 'en': 'Drink from the pure spring and rest quietly', 'fr': 'Boire à la source pure et se reposer' }),
					hint: L({ 'zh-TW': '完全恢復生命與體力，並獲得 3 步「綠洲祝福」自動回復', 'en': 'Full HP & Stamina + 3 steps of Oasis Blessing regen', 'fr': 'PV & Endurance max + 3 pas de bénédiction d\'oasis' })
				});

				game.showStoryScene({
					icon: '⛲',
					badge: L({ 'zh-TW': '第一幕・秘境聖泉', 'en': 'ACT I • HIDDEN SHRINE', 'fr': 'ACTE I • SANCTUAIRE CACHÉ' }),
					title: L({ 'zh-TW': '遺忘的尼羅河神諭所', 'en': 'Shrine of the Forgotten Nile Oracle', 'fr': 'Sanctuaire de l\'Oracle du Nil oublié' }),
					subtitle: L({ 'zh-TW': '岩窟深處湧出散發螢光的碧藍地下泉', 'en': 'A luminous turquoise spring wells up inside a desert grotto', 'fr': 'Une source turquoise lumineuse jaillit dans une grotte du désert' }),
					narrative: L({
						'zh-TW': '穿過天然石拱，你意外踏入一座隱藏在沙海之下的地下神殿。清澈的尼羅河支流匯聚成一面發光水鏡，蒙眼女祭司正靜靜守候著有緣的旅人。',
						'en': 'Passing beneath a natural sandstone arch, you discover a sunken grotto where a subterranean tributary of the Nile forms a glowing mirror-pool tended by a blindfolded priestess.',
						'fr': 'Sous une arche de grès, vous découvrez une grotte où un affluent souterrain du Nil forme un miroir d\'eau veillé par une prêtresse aux yeux bandés.'
					}),
					choices: act1Choices,
					onChoose(choiceId) {
						if (choiceId === 'toss_gold') {
							game.player.gold -= 80;
							game.updateStatus();
							openProphecyAct2(L({
								'zh-TW': '🪙 金幣沉入水鏡，水面頓時化為璀璨星河！',
								'en': '🪙 Your coins sink into the glowing basin, turning the water into liquid starlight!',
								'fr': '🪙 Vos pièces sombrent dans le bassin et changent l\'eau en ciel étoilé !'
							}));
						} else if (choiceId === 'mystic_commune') {
							openProphecyAct2(L({
								'zh-TW': '✨ 祭司微微頷首：「原來是與風沙和星辰共鳴之人——神諭為你免費開啟！」',
								'en': '✨ The priestess inclines her head: "One attuned to the stars and winds — the oracle opens freely for you!"',
								'fr': '✨ La prêtresse s\'incline : « Une âme en harmonie avec les astres : l\'oracle s\'ouvre gratuitement à vous ! »'
							}));
						} else if (choiceId === 'warrior_challenge') {
							const dropped = AdventureSystem.grantItem(game, 'fine');
							game.player.shield = (game.player.shield || 0) + 30;
							showMessage(`⚔️ ${L({ 'zh-TW': `戰士試煉開始！你先獲得 ${dropped.label} 與 +30 護盾！`, 'en': `Warrior trial begins! Claimed ${dropped.label} & +30 Shield!`, 'fr': `Épreuve du Guerrier ! Reçu ${dropped.label} & +30 Bouclier !` })}`);
							game.showStoryOutcome({
								icon: '⚔️',
								title: L({ 'zh-TW': '神殿武者試煉', 'en': 'Trial of the Shrine Guardian', 'fr': 'Duel du gardien' }),
								narrative: L({
									'zh-TW': '祭司將一件神殿武備拋向你，同時喚醒了手持巨斧的水晶守衛！「以勝利證明你的榮耀吧！」',
									'en': 'The priestess tosses you a sacred relic as a crystalline guardian raises its halberd: "Prove your valor in combat!"',
									'fr': 'La prêtresse vous lance une relique sacrée tandis qu\'un gardien de cristal lève sa hallebarde : « Prouvez votre valeur ! »'
								}),
								effects: [
									{ text: `⚔️ ${dropped.label}`, tone: 'mystic' },
									{ text: L({ 'zh-TW': '🛡️ 護盾 +30', 'en': '🛡️ +30 Shield', 'fr': '🛡️ +30 Bouclier' }), tone: 'good' }
								],
								buttonLabel: L(UI_TEXT.enterBattle),
								onContinue: () => AdventureSystem.finishStory(game, 'elite')
							});
						} else {
							game.player.hp = game.player.max_hp;
							game.player.stamina = game.player.max_stamina;
							game.player.oasisBlessing = (game.player.oasisBlessing || 0) + 3;
							showMessage(`💧 ${L({ 'zh-TW': '你暢飲尼羅河聖泉，狀態全滿並獲得綠洲祝福！', 'en': 'You drank from the Nile spring — fully restored with Oasis Blessing!', 'fr': 'Vous buvez à la source du Nil : récupération complète et bénédiction !' })}`);
							game.showStoryOutcome({
								icon: '💧',
								title: L({ 'zh-TW': '聖泉甘露', 'en': 'Waters of Renewal', 'fr': 'Eaux de jouvence' }),
								narrative: L({
									'zh-TW': '清冽甘甜的泉水洗去了滿身黃沙與傷痛。你帶著水神的寧靜庇佑重返沙漠。',
									'en': 'Cool, crystal water washes away desert dust and exhaustion. You return to the sands wrapped in gentle river grace.',
									'fr': 'L\'eau fraîche efface toute fatigue et blessure. Vous reprenez la route sous la douce protection du fleuve.'
								}),
								effects: [
									{ text: L({ 'zh-TW': '❤️ 生命體力全滿', 'en': '❤️ Full HP & Stamina', 'fr': '❤️ PV & Endurance max' }), tone: 'good' },
									{ text: L({ 'zh-TW': '🌴 綠洲祝福 +3 步', 'en': '🌴 Oasis Blessing +3', 'fr': '🌴 Bénédiction d\'oasis +3' }), tone: 'mystic' }
								],
								buttonLabel: L(UI_TEXT.continueJourney),
								onContinue: () => AdventureSystem.finishStory(game)
							});
						}
					}
				});
			}
		}
	};

	// =========================================================================
	// CROSS-STEP FORESHADOWING / FOLLOW-UP HANDLERS
	// Triggered automatically several steps after earlier player decisions!
	// =========================================================================
	const FollowupHandlers = {
		followup_grateful_caravan() {
			const game = this;
			const gold = 180 + Math.floor((game.difficulty || 1) * 50);
			game.player.gold += gold;
			game.player.potions = (game.player.potions || 0) + 2;
			const dropped = AdventureSystem.grantItem(game, Math.random() < 0.45 ? 'epic' : 'fine');

			showMessage(`🐪 ${L({ 'zh-TW': '【命運迴響】曾被你救助的努比亞商隊追上來重謝你！', 'en': '[Fate Echo] The Nubian caravan you aided catches up with generous gifts!', 'fr': '[Écho du destin] La caravane nubienne que vous avez aidée vous rattrape !' })}`);
			game.showStoryOutcome({
				icon: '🐪',
				badge: L({ 'zh-TW': '命運迴響・善果重逢', 'en': 'FATE ECHO • GRATEFUL REUNION', 'fr': 'ÉCHO DU DESTIN • RETROUVAILLES' }),
				title: L({ 'zh-TW': '商隊的報恩重禮', 'en': 'The Caravan Repays Its Debt', 'fr': 'La reconnaissance de la caravane' }),
				narrative: L({
					'zh-TW': '熟悉的清脆駝鈴再次響起！先前受你贈藥所救的年輕嚮導興奮地躍下駱駝：「恩人，我們終於追上您了！這是商隊全體為您籌備的謝禮！」',
					'en': 'Familiar silver bells chime across the ridge! The young guide you healed leaps from his camel: "We found you at last! Our entire caravan gathered these gifts to thank you!"',
					'fr': 'Des clochettes familières tintent ! Le jeune guide que vous aviez soigné saute de son chameau : « Nous vous avons retrouvé ! Toute la caravane vous offre ces présents ! »'
				}),
				effects: [
					{ text: `💰 +${gold}`, tone: 'gold' },
					{ text: L({ 'zh-TW': '🧪 藥水 +2', 'en': '🧪 Potions +2', 'fr': '🧪 Potions +2' }), tone: 'good' },
					{ text: `⚔️ ${dropped.label}`, tone: 'mystic' }
				],
				buttonLabel: L(UI_TEXT.continueJourney),
				onContinue: () => AdventureSystem.finishStory(game)
			});
		},

		followup_pharaoh_blessing() {
			const game = this;
			game.player.max_hp += 15;
			game.player.hp = game.player.max_hp;
			game.player.stamina = game.player.max_stamina;
			const dropped = AdventureSystem.grantItem(game, 'epic');

			showMessage(`🪲 ${L({ 'zh-TW': '【命運迴響】因你敬重法老古墓，黃金聖甲蟲降下皇家庇佑！', 'en': '[Fate Echo] For honoring the Pharaoh\'s tomb, a Golden Scarab descends with a royal blessing!', 'fr': '[Écho du destin] Pour votre respect du tombeau, le Scarabée d\'or vous bénit !' })}`);
			game.showStoryOutcome({
				icon: '🪲',
				badge: L({ 'zh-TW': '命運迴響・法老庇佑', 'en': 'FATE ECHO • PHARAOH\'S BLESSING', 'fr': 'ÉCHO DU DESTIN • BÉNÉDICTION ROYALE' }),
				title: L({ 'zh-TW': '黃金聖甲蟲的恩賜', 'en': 'Gift of the Golden Scarab', 'fr': 'Don du Scarabée d\'or' }),
				narrative: L({
					'zh-TW': '一道金光自烈日垂落！先前你在法老密室前展現的敬意感動了王室守護靈，牠將一件王室史詩聖物輕放在你面前，並徹底治癒了你的傷勢。',
					'en': 'A shaft of golden sunlight parts the sky! Remembered for your reverence at the sealed sanctum, the Pharaoh\'s guardian spirit bestows an Epic relic and restores you completely.',
					'fr': 'Un rayon d\'or descend du ciel ! Touché par votre respect devant le sanctuaire, l\'esprit royal vous offre une relique Épique et vous soigne entièrement.'
				}),
				effects: [
					{ text: L({ 'zh-TW': '❤️ 最大生命 +15 並全滿', 'en': '❤️ +15 Max HP & Full Heal', 'fr': '❤️ +15 PV max & Soin complet' }), tone: 'good' },
					{ text: `⚔️ ${dropped.label}`, tone: 'mystic' }
				],
				buttonLabel: L(UI_TEXT.continueJourney),
				onContinue: () => AdventureSystem.finishStory(game)
			});
		},

		followup_pharaoh_wrath() {
			const game = this;
			const appeaseGold = 180;
			const canPay = game.player.gold >= appeaseGold;
			const luckPct = AdventureSystem.calcLuckChance(game, 45, 7);

			game.showStoryScene({
				icon: '💀',
				badge: L({ 'zh-TW': '命運迴響・法老之怒', 'en': 'FATE ECHO • PHARAOH\'S WRATH', 'fr': 'ÉCHO DU DESTIN • COLÈRE DU PHARAON' }),
				title: L({ 'zh-TW': '甦醒的守墓王衛追至！', 'en': 'The Pharaoh\'s Warden Tracks You Down!', 'fr': 'Le gardien du Pharaon vous rattrape !' }),
				narrative: L({
					'zh-TW': '黃沙驟然化作漆黑旋風！先前你撬開黃金石棺所驚醒的「法老守墓王衛」循著陪葬品氣息追了上來。「盜墓者……歸還黃金，或是葬身沙海！」',
					'en': 'Black sand erupts into a whirlwind! The Awakened Tomb Warden you disturbed at the Golden Sarcophagus has tracked your scent. "Tomb-robber... return the gold, or perish!"',
					'fr': 'Un tourbillon de sable noir surgit ! Le Gardien du Sarcophage d\'or a suivi votre trace. « Pilleur de tombes... rends l\'or ou péris ! »'
				}),
				choices: [
					{
						id: 'appease',
						icon: '🪙',
						label: L({ 'zh-TW': `奉還 ${appeaseGold} 金幣平息王靈怒火`, 'en': `Return ${appeaseGold} Gold to appease the wrath`, 'fr': `Rendre ${appeaseGold} Or pour apaiser la colère` }),
						hint: L({ 'zh-TW': '化解詛咒並恢復善惡聲望 +1', 'en': 'Lifts the curse and restores Karma +1', 'fr': 'Lève la malédiction et rend +1 Karma' }),
						costText: `💰 -${appeaseGold}`,
						disabled: !canPay,
						disabledReason: L(UI_TEXT.notEnoughGold)
					},
					{
						id: 'banish',
						icon: '✨',
						label: L({ 'zh-TW': '趁其凝形未穩，嘗試以聖印驅散亡靈', 'en': 'Attempt to banish the spirit before it fully manifests', 'fr': 'Tenter de bannir l\'esprit avant qu\'il ne se matérialise' }),
						tag: LF(UI_TEXT.luckOdds, { pct: luckPct }),
						tagType: 'luck'
					},
					{
						id: 'duel_warden',
						icon: '⚔️',
						label: L({ 'zh-TW': '正面迎戰法老守墓菁英！', 'en': 'Stand and battle the Pharaoh\'s Elite Warden!', 'fr': 'Affronter le gardien d\'élite du Pharaon !' }),
						tag: L(UI_TEXT.highRisk),
						tagType: 'risk'
					}
				],
				onChoose(cId) {
					if (cId === 'appease') {
						game.player.gold -= appeaseGold;
						AdventureSystem.addKarma(game, 1);
						showMessage(`⚖️ ${L({ 'zh-TW': `你歸還了 ${appeaseGold} 金幣，平息了法老王靈的追獵。`, 'en': `You returned ${appeaseGold} Gold and laid the Pharaoh's wrath to rest.`, 'fr': `Vous avez rendu ${appeaseGold} Or et apaisé l'esprit du Pharaon.` })}`);
						game.showStoryOutcome({
							icon: '☥',
							title: L({ 'zh-TW': '怨靈安息', 'en': 'Wrath Appeased', 'fr': 'Colère apaisée' }),
							narrative: L({
								'zh-TW': '金幣化作微光散入黑風，守墓王衛緩緩收起戰戟，化為一縷沙塵回歸地底。',
								'en': 'Your gold dissolves into the dark wind. The Warden lowers its halberd and crumbles peacefully back into desert sand.',
								'fr': 'Vos pièces se dissipent dans le vent sombre. Le gardien abaisse sa hallebarde et retourne paisiblement au sable.'
							}),
							effects: [
								{ text: `💰 -${appeaseGold}`, tone: 'bad' },
								{ text: '⚖️ Karma +1', tone: 'good' }
							],
							buttonLabel: L(UI_TEXT.continueJourney),
							onContinue: () => AdventureSystem.finishStory(game)
						});
					} else if (cId === 'banish' && Math.random() * 100 < luckPct) {
						const xp = 120;
						game.addXP(xp);
						showMessage(`✨ ${L({ 'zh-TW': '你成功驅散了法老守墓亡靈並獲得 120 經驗值！', 'en': 'You banished the Pharaoh\'s Warden and gained +120 XP!', 'fr': 'Vous avez banni le gardien du Pharaon (+120 XP) !' })}`);
						game.showStoryOutcome({
							icon: '✨',
							title: L({ 'zh-TW': '成功破咒！', 'en': 'Curse Shattered!', 'fr': 'Malédiction brisée !' }),
							narrative: L({
								'zh-TW': '你抓住黑沙旋風的核心一舉擊潰！王靈發出不甘的長嘯後灰飛煙滅。',
								'en': 'You strike the swirling core of the dark storm! With a hollow shriek, the spectral warden shatters into harmless dust.',
								'fr': 'Vous frappez le cœur du tourbillon sombre ! Dans un cri sourd, le gardien spectral se désintègre.'
							}),
							effects: [{ text: `⭐ +${xp} XP`, tone: 'gold' }],
							buttonLabel: L(UI_TEXT.continueJourney),
							onContinue: () => AdventureSystem.finishStory(game)
						});
					} else {
						showMessage(`⚔️ ${L({ 'zh-TW': '法老守墓王衛揮舞黑金戰戟襲來！', 'en': 'The Pharaoh\'s Elite Warden strikes!', 'fr': 'Le gardien d\'élite du Pharaon attaque !' })}`);
						AdventureSystem.finishStory(game, 'elite');
					}
				}
			});
		},

		followup_anubis_debt() {
			const game = this;
			const canPayDebt = game.player.gold >= 120;

			game.showStoryScene({
				icon: '🐺',
				badge: L({ 'zh-TW': '命運迴響・冥界契債', 'en': 'FATE ECHO • ANUBIS\'S DEBT', 'fr': 'ÉCHO DU DESTIN • DETTE D\'ANUBIS' }),
				title: L({ 'zh-TW': '暗影胡狼現身索債', 'en': 'The Shadow Jackal Collects', 'fr': 'Le Chacal d\'ombre réclame son dû' }),
				narrative: L({
					'zh-TW': '你先前與冥界簽訂的血契在手背發燙！一頭由紫黑砂礫凝聚的胡狼佇立於沙丘之上，靜靜等待你履行代價……',
					'en': 'The blood-pact you sealed at Anubis\'s Scales burns on your hand! A jackal woven of violet sand stands atop the dune, waiting for your payment...',
					'fr': 'Le pacte de sang brûle sur votre main ! Un chacal de sable violet se tient sur la dune, attendant votre paiement...'
				}),
				choices: [
					{
						id: 'pay_debt_gold',
						icon: '🧪',
						label: L({ 'zh-TW': '奉上 120 金幣淨化契約烙印', 'en': 'Pay 120 Gold to cleanse the pact mark', 'fr': 'Payer 120 Or pour purifier la marque' }),
						hint: L({ 'zh-TW': '安全解除血契，善惡聲望 +1', 'en': 'Cleanse the debt safely & Karma +1', 'fr': 'Efface la dette sans danger & Karma +1' }),
						costText: '💰 -120',
						disabled: !canPayDebt,
						disabledReason: L(UI_TEXT.notEnoughGold)
					},
					{
						id: 'pay_blood',
						icon: '🔥',
						label: L({ 'zh-TW': '承受冥火噬身，換取終極傳說寶物！', 'en': 'Endure the Underworld Flame for a Legendary chance!', 'fr': 'Endurer la flamme des Enfers pour un trésor Légendaire !' }),
						hint: L({ 'zh-TW': '失去 20% 生命，必得史詩以上（45% 傳說）裝備！', 'en': 'Lose 20% HP -> Epic/Legendary (45% Legendary) relic!', 'fr': 'Perd 20% PV -> relique Épique/Légendaire (45% Légendaire) !' }),
						tag: L(UI_TEXT.highRisk),
						tagType: 'risk'
					}
				],
				onChoose(cId) {
					const effects = [];
					let narrative = '';
					if (cId === 'pay_debt_gold') {
						game.player.gold -= 120;
						AdventureSystem.addKarma(game, 1);
						effects.push({ text: '💰 -120', tone: 'bad' });
						effects.push({ text: '⚖️ Karma +1', tone: 'good' });
						narrative = L({
							'zh-TW': '金幣化作金粉覆蓋手背上的紫黑咒紋，暗影胡狼點頭致意後消散於風中。',
							'en': 'The elixir quenches the burning sigil on your hand. The shadow jackal bows once and dissolves into the wind.',
							'fr': 'La potion apaise la marque brûlante. Le chacal d\'ombre s\'incline puis disparaît dans le vent.'
						});
					} else {
						const hpCost = Math.max(10, Math.floor(game.player.hp * 0.2));
						game.player.hp = Math.max(1, game.player.hp - hpCost);
						const rarity = Math.random() < 0.45 ? 'legendary' : 'epic';
						const dropped = AdventureSystem.grantItem(game, rarity);
						effects.push({ text: `💔 -${hpCost} HP`, tone: 'bad' });
						effects.push({ text: `⚔️ ${dropped.label}`, tone: 'mystic' });
						narrative = L({
							'zh-TW': '紫黑冥火灼燒著你的靈魂，卻在燼滅之際為你鍛造出一件散發神威的珍稀遺物！',
							'en': 'Violet underworld flame sears your spirit — and as the embers fade, a radiant relic materializes at your feet!',
							'fr': 'La flamme violette brûle votre âme, puis laisse apparaître une relique éclatante à vos pieds !'
						});
					}
					showMessage(`🐺 ${L({ 'zh-TW': '你了結了阿努比斯的冥界契債。', 'en': 'You settled your Underworld Debt with Anubis.', 'fr': 'Vous avez réglé votre dette envers Anubis.' })}`);
					game.showStoryOutcome({
						icon: '🐺',
						title: L({ 'zh-TW': '契債已清', 'en': 'Debt Fulfilled', 'fr': 'Dette acquittée' }),
						narrative,
						effects,
						buttonLabel: L(UI_TEXT.continueJourney),
						onContinue: () => AdventureSystem.finishStory(game)
					});
				}
			});
		},

		followup_sphinx_omen() {
			const game = this;
			const gold = 220 + Math.floor((game.difficulty || 1) * 60);
			game.player.gold += gold;
			const dropped = AdventureSystem.grantItem(game, Math.random() < 0.3 ? 'legendary' : 'epic');
			const xp = 80;
			game.addXP(xp);

			showMessage(`🦁 ${L({ 'zh-TW': '【命運迴響】獅身人面像的神諭應驗！你找到了法老秘庫！', 'en': '[Fate Echo] The Sphinx\'s omen came true! You unearthed the hidden royal vault!', 'fr': '[Écho du destin] Le présage du Sphinx s\'accomplit : vous découvrez le caveau royal !' })}`);
			game.showStoryOutcome({
				icon: '💎',
				badge: L({ 'zh-TW': '命運迴響・神諭成真', 'en': 'FATE ECHO • OMEN FULFILLED', 'fr': 'ÉCHO DU DESTIN • PRÉSAGE ACCOMPLI' }),
				title: L({ 'zh-TW': '雙月下的法老秘庫', 'en': 'The Hidden Vault of Twin Moons', 'fr': 'Le caveau caché des deux lunes' }),
				narrative: L({
					'zh-TW': '循著先前獅身人面像耳語的星象座標，你撥開一塊形似新月的巨岩——下方竟藏著一座滿載金幣與史詩兵器的王朝秘庫！',
					'en': 'Following the star-coordinates whispered by the Sphinx, you clear away a crescent stone to reveal a glittering royal cache!',
					'fr': 'En suivant les coordonnées célestes du Sphinx, vous dégagez une pierre en croissant et découvrez un trésor royal étincelant !'
				}),
				effects: [
					{ text: `💰 +${gold}`, tone: 'gold' },
					{ text: `⚔️ ${dropped.label}`, tone: 'mystic' },
					{ text: `⭐ +${xp} XP`, tone: 'gold' }
				],
				buttonLabel: L(UI_TEXT.continueJourney),
				onContinue: () => AdventureSystem.finishStory(game)
			});
		},

		followup_oracle_miracle() {
			const game = this;
			const gold = 160 + Math.floor((game.difficulty || 1) * 45);
			game.player.gold += gold;
			game.player.hp = game.player.max_hp;
			game.player.stamina = game.player.max_stamina;
			game.player.potions = (game.player.potions || 0) + 1;
			game.player.luck_combat = (game.player.luck_combat || 0) + 1;

			showMessage(`🌟 ${L({ 'zh-TW': '【命運迴響】尼羅河神諭顯靈！流星綠洲為你降下奇蹟！', 'en': '[Fate Echo] The Nile Oracle\'s prophecy manifests as a starlit miracle!', 'fr': '[Écho du destin] Le miracle prophétisé par l\'Oracle du Nil s\'accomplit !' })}`);
			game.showStoryOutcome({
				icon: '🌟',
				badge: L({ 'zh-TW': '命運迴響・神諭顯靈', 'en': 'FATE ECHO • MIRACLE MANIFEST', 'fr': 'ÉCHO DU DESTIN • MIRACLE ACCOMPLI' }),
				title: L({ 'zh-TW': '星河降臨的尼羅奇蹟', 'en': 'Miracle of the Starlit Nile', 'fr': 'Miracle du Nil étoilé' }),
				narrative: L({
					'zh-TW': '正如神諭祭司所預言——一道流星劃破沙漠天際，你腳邊的乾涸河床竟湧出微光甘泉與古金幣，星辰之力讓你的直覺更加銳利！',
					'en': 'Just as the blindfolded priestess foretold — a shooting star arcs overhead as a dry riverbed blooms with shimmering water, ancient gold, and sharpened fortune!',
					'fr': 'Comme l\'avait prédit la prêtresse, une étoile filante traverse le ciel tandis que le lit asséché dévoile source pure, or ancien et chance accrue !'
				}),
				effects: [
					{ text: `💰 +${gold}`, tone: 'gold' },
					{ text: L({ 'zh-TW': '🍀 戰鬥幸運 +1', 'en': '🍀 Combat Luck +1', 'fr': '🍀 Chance combat +1' }), tone: 'good' },
					{ text: L({ 'zh-TW': '🧪 藥水 +1 & 狀態全滿', 'en': '🧪 +1 Potion & Full Restore', 'fr': '🧪 +1 Potion & Soin max' }), tone: 'good' }
				],
				buttonLabel: L(UI_TEXT.continueJourney),
				onContinue: () => AdventureSystem.finishStory(game)
			});
		}
	};

	// Register all 5 immersive adventure events into the global EventRegistry
	if (typeof EventRegistry !== 'undefined') {
		EventRegistry.register(ImmersiveEvents);
	}
})();
