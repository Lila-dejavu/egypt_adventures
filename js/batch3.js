// ===== batch3.js - Batch 3 (v1.4.0): answerable riddles, chained events,
// objective tracker, codex/achievements, save export/import, NG+ explanation =====
// Dependencies (all optional/guarded): showMessage, currentLanguage,
// EventRegistry, AdventureSystem, generateItem, localizeTerm, ENEMY_ROSTER,
// ITEMS, BLOODLINE_DATA. State lives in player.meta (saved with the run) and
// is mirrored to localStorage so codex/achievements survive across runs.
(function () {
	'use strict';
	var META_KEY = 'egypt_meta_v1';

	function lang() {
		var l = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
		return (l === 'en' || l === 'fr') ? l : 'zh-TW';
	}
	function L(map) {
		if (typeof map === 'string') return map;
		return map[lang()] || map['zh-TW'] || map.en || '';
	}
	function esc(s) {
		return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
			return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
		});
	}
	function msg(text) { if (typeof showMessage === 'function') showMessage(text); }

	// ---------- persistent meta (codex / achievements / riddle & chain stats) ----------
	function emptyMeta() {
		return { enemies: {}, gear: {}, bloodlines: {}, achievements: {},
			riddlesCorrect: 0, riddlesWrong: 0, chainsDone: [] };
	}
	function readGlobalMeta() {
		try {
			var raw = localStorage.getItem(META_KEY);
			if (!raw) return emptyMeta();
			var parsed = JSON.parse(raw);
			return Object.assign(emptyMeta(), parsed && typeof parsed === 'object' ? parsed : {});
		} catch (e) { return emptyMeta(); }
	}
	function mergeMeta(a, b) {
		var out = emptyMeta();
		['enemies', 'gear', 'bloodlines', 'achievements'].forEach(function (k) {
			out[k] = Object.assign({}, (a && a[k]) || {}, (b && b[k]) || {});
		});
		out.riddlesCorrect = Math.max((a && a.riddlesCorrect) || 0, (b && b.riddlesCorrect) || 0);
		out.riddlesWrong = Math.max((a && a.riddlesWrong) || 0, (b && b.riddlesWrong) || 0);
		var seen = {};
		[].concat((a && a.chainsDone) || [], (b && b.chainsDone) || []).forEach(function (id) {
			if (!seen[id]) { seen[id] = 1; out.chainsDone.push(id); }
		});
		return out;
	}
	function ensureMeta(game) {
		if (!game || !game.player) return emptyMeta();
		if (!game.player.meta || typeof game.player.meta !== 'object') game.player.meta = emptyMeta();
		// Merge in place: callers may hold a meta reference across nested
		// ensureMeta calls (achievement values), so identity must be stable.
		var merged = mergeMeta(game.player.meta, readGlobalMeta());
		Object.keys(merged).forEach(function (k) { game.player.meta[k] = merged[k]; });
		return game.player.meta;
	}
	function persistMeta(game) {
		var meta = ensureMeta(game);
		try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) {}
		return meta;
	}
	function scanGear(game) {
		if (!game || !game.player) return;
		var meta = ensureMeta(game);
		var items = [].concat(game.player.inventory || []);
		var eq = game.player.equipment || {};
		['weapon', 'armor', 'amulet'].forEach(function (s) { if (eq[s]) items.push(eq[s]); });
		items.forEach(function (item) {
			if (!item) return;
			var id = item.templateId || item.name;
			if (id) meta.gear[id] = 1;
		});
		var bl = game.player.bloodline || game.player.selectedBloodline;
		if (bl && bl.id) meta.bloodlines[bl.id] = 1;
	}
	function recordEnemy(game, rosterIndex) {
		if (rosterIndex == null || !game || !game.player) return;
		var meta = ensureMeta(game);
		meta.enemies[String(rosterIndex)] = 1;
		persistMeta(game);
		checkAchievements(game, true);
	}

	// ---------- achievements ----------
	var ACHIEVEMENTS = [
		{ id: 'first_steps', icon: '👣', goal: 10, name: { 'zh-TW': '踏出十步', en: 'Ten Steps In', fr: 'Dix premiers pas' },
			desc: { 'zh-TW': '累計探索 10 步', en: 'Explore 10 steps in total', fr: 'Explorer 10 cases au total' },
			value: function (g) { return (g.player.stats && g.player.stats.stepsTaken) || 0; } },
		{ id: 'halfway', icon: '🧭', goal: 20, name: { 'zh-TW': '沙漠中途', en: 'Halfway Across', fr: 'À mi-chemin' },
			desc: { 'zh-TW': '單張地圖探索達 20 格', en: 'Reach step 20 on one map', fr: 'Atteindre la case 20 sur une carte' },
			value: function (g) { return g.map_steps || 0; } },
		{ id: 'elite_hunter', icon: '💀', goal: 5, name: { 'zh-TW': '菁英獵手', en: 'Elite Hunter', fr: 'Chasseur d’élites' },
			desc: { 'zh-TW': '擊敗 5 名菁英', en: 'Defeat 5 elites', fr: 'Vaincre 5 élites' },
			value: function (g) { return (g.player.stats && g.player.stats.elitesDefeated) || 0; } },
		{ id: 'boss_slayer', icon: '👑', goal: 1, name: { 'zh-TW': '弒王者', en: 'Kingslayer', fr: 'Tueur de roi' },
			desc: { 'zh-TW': '擊敗 1 名頭目', en: 'Defeat 1 boss', fr: 'Vaincre 1 boss' },
			value: function (g) { return (g.player.stats && g.player.stats.bossesDefeated) || 0; } },
		{ id: 'combo10', icon: '🎰', goal: 10, name: { 'zh-TW': '連擊大師', en: 'Combo Master', fr: 'Maître du combo' },
			desc: { 'zh-TW': '最高連擊達 10', en: 'Reach a combo of 10', fr: 'Atteindre un combo de 10' },
			value: function (g) { return (g.player.stats && g.player.stats.maxCombo) || 0; } },
		{ id: 'rich', icon: '💰', goal: 3000, name: { 'zh-TW': '沙漠富商', en: 'Desert Magnate', fr: 'Magnat du désert' },
			desc: { 'zh-TW': '戰鬥累計獲得 3,000 金幣', en: 'Earn 3,000 gold from battles', fr: 'Gagner 3 000 or en combat' },
			value: function (g) { return (g.player.stats && g.player.stats.totalGoldEarned) || 0; } },
		{ id: 'riddle3', icon: '🧩', goal: 3, name: { 'zh-TW': '解謎者', en: 'Riddle Solver', fr: 'Résolveur d’énigmes' },
			desc: { 'zh-TW': '答對 3 道石碑謎題', en: 'Answer 3 stele riddles correctly', fr: 'Résoudre 3 énigmes de stèle' },
			value: function (g) { return ensureMeta(g).riddlesCorrect || 0; } },
		{ id: 'chain1', icon: '🔮', goal: 1, name: { 'zh-TW': '命運交織', en: 'Threads of Fate', fr: 'Fils du destin' },
			desc: { 'zh-TW': '完成 1 條連鎖事件的後續', en: 'Complete 1 chained-event follow-up', fr: 'Terminer 1 suite d’événement en chaîne' },
			value: function (g) { return ensureMeta(g).chainsDone.length; } },
		{ id: 'pyramid1', icon: '🔺', goal: 1, name: { 'zh-TW': '金字塔征服者', en: 'Pyramid Conqueror', fr: 'Conquérant de pyramide' },
			desc: { 'zh-TW': '通關 1 座金字塔', en: 'Clear 1 pyramid', fr: 'Terminer 1 pyramide' },
			value: function (g) { return (g.player.stats && g.player.stats.pyramidsCleared) || 0; } },
		{ id: 'codex8', icon: '📖', goal: 8, name: { 'zh-TW': '沙漠博物學家', en: 'Desert Naturalist', fr: 'Naturaliste du désert' },
			desc: { 'zh-TW': '圖鑑記錄 8 種敵人', en: 'Record 8 enemy kinds in the codex', fr: 'Enregistrer 8 types d’ennemis' },
			value: function (g) { return Object.keys(ensureMeta(g).enemies).length; } },
		{ id: 'collector10', icon: '⚔️', goal: 10, name: { 'zh-TW': '裝備收藏家', en: 'Gear Collector', fr: 'Collectionneur' },
			desc: { 'zh-TW': '圖鑑記錄 10 種裝備', en: 'Record 10 gear kinds in the codex', fr: 'Enregistrer 10 types d’équipement' },
			value: function (g) { scanGear(g); return Object.keys(ensureMeta(g).gear).length; } },
		{ id: 'ng1', icon: '♾️', goal: 1, name: { 'zh-TW': '輪迴旅人', en: 'Eternal Traveler', fr: 'Voyageur éternel' },
			desc: { 'zh-TW': '完成 1 個周目', en: 'Complete 1 full run (NG+)', fr: 'Terminer 1 partie complète (NG+)' },
			value: function () { return parseInt(localStorage.getItem('egypt_playthroughs') || '0', 10) || 0; } }
	];
	function checkAchievements(game, announce) {
		if (!game || !game.player) return [];
		scanGear(game);
		var meta = ensureMeta(game);
		var newly = [];
		ACHIEVEMENTS.forEach(function (ach) {
			if (meta.achievements[ach.id]) return;
			var v = 0;
			try { v = ach.value(game) || 0; } catch (e) {}
			if (v >= ach.goal) {
				meta.achievements[ach.id] = Date.now();
				newly.push(ach);
			}
		});
		if (newly.length) {
			persistMeta(game);
			if (announce) {
				newly.forEach(function (ach) {
					msg('🏅 ' + L({ 'zh-TW': '成就解鎖：', en: 'Achievement unlocked: ', fr: 'Succès débloqué : ' }) +
						ach.icon + ' ' + L(ach.name));
				});
			}
		}
		return newly;
	}

	// ---------- shared story finishing ----------
	function finish(game, battleType) {
		if (typeof AdventureSystem !== 'undefined' && AdventureSystem.finishStory) {
			AdventureSystem.finishStory(game, battleType);
			return;
		}
		game.inStoryEvent = false;
		if (battleType) { game.battle(battleType); return; }
		if (typeof DOMRefs !== 'undefined') DOMRefs.enableMovement();
		if (!game.inBattle && !game.inShop && !game.currentDirections) game.generateDirectionHints();
	}
	function outcome(game, cfg) {
		if (typeof game.showStoryOutcome === 'function') {
			game.showStoryOutcome({
				icon: cfg.icon, badge: cfg.badge, title: cfg.title,
				narrative: cfg.narrative, effects: cfg.effects || [],
				buttonLabel: cfg.buttonLabel || L({ 'zh-TW': '繼續旅程', en: 'Continue Journey', fr: 'Poursuivre le voyage' }),
				onContinue: function () { finish(game, cfg.battleType); }
			});
		} else {
			msg(cfg.title + ' — ' + cfg.narrative);
			finish(game, cfg.battleType);
		}
		if (typeof game.updateStatus === 'function') game.updateStatus();
	}
	function scene(game, cfg) {
		if (typeof game.showStoryScene === 'function') {
			game.showStoryScene(cfg);
		} else if (typeof game.showChoicePanel === 'function') {
			game.showChoicePanel(cfg.title, cfg.choices, cfg.onChoose,
				{ icon: cfg.icon, badge: cfg.badge, narrative: cfg.narrative });
		}
	}

	// ---------- answerable riddles (Batch 3) ----------
	// First three converted from the old auto-succeed ancient_puzzle event;
	// three new Egypt-themed ones. Simple factual questions, no wordplay.
	var RIDDLES = [
		{ q: { 'zh-TW': '「太陽從何處升起？」', en: '"From where does the sun rise?"', fr: '« D’où le soleil se lève-t-il ? »' },
		  options: [
			{ id: 'east', label: { 'zh-TW': '東方', en: 'The east', fr: 'L’est' } },
			{ id: 'west', label: { 'zh-TW': '西方', en: 'The west', fr: 'L’ouest' } },
			{ id: 'south', label: { 'zh-TW': '南方', en: 'The south', fr: 'Le sud' } },
			{ id: 'north', label: { 'zh-TW': '北方', en: 'The north', fr: 'Le nord' } } ],
		  correct: 'east',
		  explain: { 'zh-TW': '太陽神拉的金舟每日自東方升起，西方則是亡者之境。', en: 'Ra’s golden barque rises in the east each day; the west is the land of the dead.', fr: 'La barque d’or de Rê se lève à l’est ; l’ouest est le pays des morts.' } },
		{ q: { 'zh-TW': '「三個神祇守護金字塔，何者掌管冥界與木乃伊？」', en: '"Which god rules the underworld and mummification?"', fr: '« Quel dieu règne sur le monde des morts et la momification ? »' },
		  options: [
			{ id: 'ra', label: { 'zh-TW': '拉（Ra）', en: 'Ra', fr: 'Rê' } },
			{ id: 'anubis', label: { 'zh-TW': '阿努比斯（Anubis）', en: 'Anubis', fr: 'Anubis' } },
			{ id: 'horus', label: { 'zh-TW': '荷魯斯（Horus）', en: 'Horus', fr: 'Horus' } },
			{ id: 'isis', label: { 'zh-TW': '伊西斯（Isis）', en: 'Isis', fr: 'Isis' } } ],
		  correct: 'anubis',
		  explain: { 'zh-TW': '胡狼頭的阿努比斯是防腐與亡者守護之神。', en: 'Jackal-headed Anubis guards embalming and the dead.', fr: 'Anubis, à tête de chacal, garde l’embaumement et les morts.' } },
		{ q: { 'zh-TW': '「沙漠中最珍貴的資源是什麼？」', en: '"What is the most precious resource in the desert?"', fr: '« Quelle est la ressource la plus précieuse du désert ? »' },
		  options: [
			{ id: 'gold', label: { 'zh-TW': '黃金', en: 'Gold', fr: 'L’or' } },
			{ id: 'gems', label: { 'zh-TW': '寶石', en: 'Gems', fr: 'Les gemmes' } },
			{ id: 'water', label: { 'zh-TW': '水源', en: 'Water', fr: 'L’eau' } },
			{ id: 'weapons', label: { 'zh-TW': '武器', en: 'Weapons', fr: 'Les armes' } } ],
		  correct: 'water',
		  explain: { 'zh-TW': '綠洲是沙漠旅者的救命之地，水比黃金更珍貴。', en: 'An oasis saves a desert traveler’s life — water outvalues gold.', fr: 'Une oasis sauve le voyageur : l’eau vaut plus que l’or.' } },
		{ q: { 'zh-TW': '「亡者的心臟在天秤上要與什麼一樣輕，才能通過審判？」', en: '"Against what must a dead heart balance to pass judgment?"', fr: '« Contre quoi le cœur du défunt doit-il s’équilibrer au jugement ? »' },
		  options: [
			{ id: 'feather', label: { 'zh-TW': '瑪特的羽毛', en: 'The feather of Ma’at', fr: 'La plume de Maât' } },
			{ id: 'goldcoin', label: { 'zh-TW': '一枚金幣', en: 'A gold coin', fr: 'Une pièce d’or' } },
			{ id: 'stone', label: { 'zh-TW': '一塊石頭', en: 'A stone', fr: 'Une pierre' } },
			{ id: 'scarab', label: { 'zh-TW': '一隻聖甲蟲', en: 'A scarab beetle', fr: 'Un scarabée' } } ],
		  correct: 'feather',
		  explain: { 'zh-TW': '心臟與真理女神瑪特的羽毛等重，才算一生正直。', en: 'A heart as light as Ma’at’s feather of truth proves a righteous life.', fr: 'Un cœur aussi léger que la plume de Maât prouve une vie juste.' } },
		{ q: { 'zh-TW': '「聖甲蟲推著糞球滾過沙地，古埃及人聯想到什麼？」', en: '"The scarab rolls its ball across the sand. What did Egyptians see in it?"', fr: '« Le scarabée roule sa boule sur le sable. Qu’y voyaient les Égyptiens ? »' },
		  options: [
			{ id: 'sun', label: { 'zh-TW': '太陽在天空運行', en: 'The sun crossing the sky', fr: 'Le soleil traversant le ciel' } },
			{ id: 'moon', label: { 'zh-TW': '月亮的盈虧', en: 'The phases of the moon', fr: 'Les phases de la lune' } },
			{ id: 'nileflood', label: { 'zh-TW': '尼羅河氾濫', en: 'The Nile flood', fr: 'La crue du Nil' } },
			{ id: 'wind', label: { 'zh-TW': '沙漠的風向', en: 'The desert winds', fr: 'Les vents du désert' } } ],
		  correct: 'sun',
		  explain: { 'zh-TW': '聖甲蟲被視為推著太陽穿越天空的神聖象徵。', en: 'The scarab was seen as pushing the sun across the sky.', fr: 'Le scarabée était vu comme poussant le soleil dans le ciel.' } },
		{ q: { 'zh-TW': '「古埃及人用哪種植物做成紙莎草紙來書寫？」', en: '"Which plant did Egyptians turn into writing sheets?"', fr: '« Quelle plante servait à fabriquer les feuilles d’écriture ? »' },
		  options: [
			{ id: 'papyrus', label: { 'zh-TW': '紙莎草', en: 'Papyrus', fr: 'Le papyrus' } },
			{ id: 'lotus', label: { 'zh-TW': '蓮花', en: 'Lotus', fr: 'Le lotus' } },
			{ id: 'palm', label: { 'zh-TW': '棕櫚葉', en: 'Palm leaves', fr: 'Les feuilles de palmier' } },
			{ id: 'wheat', label: { 'zh-TW': '小麥', en: 'Wheat', fr: 'Le blé' } } ],
		  correct: 'papyrus',
		  explain: { 'zh-TW': '紙莎草莖壓平曬乾後，就是古代的「紙」。', en: 'Flattened, dried papyrus stems became the paper of the ancient world.', fr: 'Les tiges de papyrus pressées et séchées devenaient le papier antique.' } }
	];
	function shuffle(arr) {
		var a = arr.slice();
		for (var i = a.length - 1; i > 0; i--) {
			var j = Math.floor(Math.random() * (i + 1));
			var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
		}
		return a;
	}
	function startRiddle(game, forcedIndex) {
		var idx = (typeof forcedIndex === 'number' && RIDDLES[forcedIndex])
			? forcedIndex : Math.floor(Math.random() * RIDDLES.length);
		var riddle = RIDDLES[idx];
		var options = shuffle(riddle.options).map(function (o) {
			return { id: o.id, icon: '✦', label: L(o.label) };
		});
		msg('🧩 ' + L({ 'zh-TW': '你發現了一座刻滿象形文字的古老石碑，石碑向你提問……',
			en: 'You find an ancient stele covered in hieroglyphs — it poses you a question…',
			fr: 'Vous trouvez une stèle antique couverte de hiéroglyphes — elle vous pose une question…' }));
		scene(game, {
			icon: '🧩',
			badge: L({ 'zh-TW': '石碑謎題', en: 'STELE RIDDLE', fr: 'ÉNIGME DE LA STÈLE' }),
			title: L({ 'zh-TW': '古老石碑的提問', en: 'The Ancient Stele Asks', fr: 'La stèle antique demande' }),
			narrative: L(riddle.q) + '\n' + L({ 'zh-TW': '答對有寶箱，答錯會觸發石碑的防禦機關。',
				en: 'Answer well for a treasure chest; answer wrong and the stele’s trap springs.',
				fr: 'Bonne réponse : un coffre. Mauvaise réponse : le piège de la stèle se déclenche.' }),
			choices: options,
			onChoose: function (choiceId) { resolveRiddle(game, riddle, choiceId); }
		});
		return riddle;
	}
	function resolveRiddle(game, riddle, choiceId) {
		var meta = ensureMeta(game);
		var diff = game.difficulty || 1;
		if (choiceId === riddle.correct) {
			meta.riddlesCorrect = (meta.riddlesCorrect || 0) + 1;
			var gold = Math.floor(120 + 40 * diff);
			game.player.gold += gold;
			if (typeof game.addXP === 'function') game.addXP(40);
			game.player.luck_gold = (game.player.luck_gold || 0) + 1;
			var effects = [
				{ text: '💰 +' + gold, tone: 'gold' },
				{ text: '⭐ +40 XP', tone: 'gold' },
				{ text: L({ 'zh-TW': '🍀 金幣幸運 +1', en: '🍀 Gold Luck +1', fr: '🍀 Chance d’or +1' }), tone: 'good' }
			];
			if (typeof generateItem === 'function') {
				var item = generateItem(Math.random() < 0.15 ? 'epic' : 'rare', diff, !!game.inPyramid);
				game.player.inventory.push(item);
				effects.push({ text: '⚔️ ' + ((typeof game.formatItem === 'function') ? game.formatItem(item) : item.name), tone: 'mystic' });
			}
			persistMeta(game);
			checkAchievements(game, true);
			msg('✅ ' + L({ 'zh-TW': '答對了！石碑發出金色光芒，地面出現一個寶箱！',
				en: 'Correct! The stele glows gold and a chest rises from the sand!',
				fr: 'Correct ! La stèle brille d’or et un coffre émerge du sable !' }));
			outcome(game, {
				icon: '🧩',
				title: L({ 'zh-TW': '謎題破解！', en: 'Riddle Solved!', fr: 'Énigme résolue !' }),
				narrative: L(riddle.explain),
				effects: effects
			});
		} else {
			meta.riddlesWrong = (meta.riddlesWrong || 0) + 1;
			var dmg = 10 + Math.floor(Math.random() * 13);
			game.player.hp = Math.max(1, game.player.hp - dmg);
			if (typeof game.addXP === 'function') game.addXP(15);
			persistMeta(game);
			var correctLabel = '';
			riddle.options.forEach(function (o) { if (o.id === riddle.correct) correctLabel = L(o.label); });
			msg('❌ ' + L({ 'zh-TW': '答錯了！石碑發出紅光，觸發了防禦機關！',
				en: 'Wrong! The stele flares red and its trap springs!',
				fr: 'Faux ! La stèle s’embrase et son piège se déclenche !' }));
			outcome(game, {
				icon: '💥',
				title: L({ 'zh-TW': '機關觸發', en: 'Trap Sprung', fr: 'Piège déclenché' }),
				narrative: L({ 'zh-TW': '正確答案是「' + correctLabel + '」。', en: 'The correct answer was “' + correctLabel + '”.', fr: 'La bonne réponse était « ' + correctLabel + ' ».' }) +
					' ' + L(riddle.explain),
				effects: [
					{ text: '💥 -' + dmg + ' HP' + (game.player.shield > 0 ? L({ 'zh-TW': '（無法被護盾抵擋）', en: ' (bypasses shield)', fr: ' (ignore le bouclier)' }) : ''), tone: 'bad' },
					{ text: '⭐ +15 XP', tone: 'gold' }
				]
			});
		}
	}

	// ---------- chained events (Batch 3): 3 new two-stage chains ----------
	// Stage 1 choices are registered as normal events; stage 2 is scheduled
	// into player.batch3Pending (persisted inside the save's player copy) and
	// fired by checkChains() from BoardMap._resolveStepEvent. Flags also go
	// to player.adventureState.flags when available. Old saves: absent = none.
	function chainState(game) {
		if (!game.player.batch3Pending || !Array.isArray(game.player.batch3Pending)) game.player.batch3Pending = [];
		if (!game.player.batch3ChainSeen || typeof game.player.batch3ChainSeen !== 'object') game.player.batch3ChainSeen = {};
		return game.player.batch3Pending;
	}
	function scheduleChain(game, id, delaySteps, choice) {
		var pending = chainState(game);
		if (pending.some(function (f) { return f.id === id; })) return;
		pending.push({ id: id, triggerStep: (game.map_steps || 0) + delaySteps, choice: choice });
		try {
			if (typeof AdventureSystem !== 'undefined') {
				var st = AdventureSystem.ensureState(game);
				st.flags['batch3_' + id] = choice;
			}
		} catch (e) {}
		msg('🔮 ' + L({ 'zh-TW': '命運的伏筆已埋下……你的選擇將在之後回來找你。',
			en: 'A thread of fate was woven… your choice will return to you.',
			fr: 'Un fil du destin vient de se tisser… votre choix reviendra vous trouver.' }));
	}
	function chainAlreadySeen(game, id) {
		chainState(game);
		var key = id + '@' + (game.difficulty || 1);
		if (game.player.batch3ChainSeen[key]) return true;
		game.player.batch3ChainSeen[key] = 1;
		return false;
	}
	function genericChainFallback(game) {
		var gold = 40 + Math.floor(Math.random() * 40);
		game.player.gold += gold;
		msg('🏜️ ' + L({ 'zh-TW': '似曾相識的沙漠一角。你找到 ' + gold + ' 金幣，繼續前行。',
			en: 'A familiar stretch of desert. You find ' + gold + ' gold and move on.',
			fr: 'Un coin de désert familier. Vous trouvez ' + gold + ' or et continuez.' }));
		if (typeof game.updateStatus === 'function') game.updateStatus();
		if (!game.inBattle && !game.inShop && !game.currentDirections) game.generateDirectionHints();
	}

	var ChainEvents = {
		chain_wounded_scout: {
			weight: 5,
			handler() {
				var game = this;
				if (chainAlreadySeen(game, 'scout')) { genericChainFallback(game); return; }
				scene(game, {
					icon: '🧭',
					badge: L({ 'zh-TW': '連鎖事件・其一', en: 'CHAINED EVENT • PART I', fr: 'ÉVÉNEMENT EN CHAÎNE • I' }),
					title: L({ 'zh-TW': '受傷的斥候', en: 'The Wounded Scout', fr: 'L’éclaireur blessé' }),
					narrative: L({ 'zh-TW': '一名斥候倒在岩石陰影下，腿上纏著滲血的布條。「水……或者藥……我還要把地圖送回營地……」',
						en: 'A scout lies in a rock’s shadow, leg wrapped in a bloodied cloth. “Water… or medicine… I must get this map back to camp…”',
						fr: 'Un éclaireur gît à l’ombre d’un rocher, la jambe bandée de sang. « De l’eau… ou un remède… je dois rapporter cette carte au camp… »' }),
					choices: [
						{ id: 'potion', icon: '🧪', label: L({ 'zh-TW': '給他一瓶藥水', en: 'Give him a potion', fr: 'Lui donner une potion' }),
						  costText: '🧪 -1', disabled: !(game.player.potions > 0),
						  disabledReason: L({ 'zh-TW': '藥水不足', en: 'No potions', fr: 'Aucune potion' }) },
						{ id: 'gold', icon: '🪙', label: L({ 'zh-TW': '給他 60 金幣雇駱駝', en: 'Give 60 gold for a camel', fr: 'Donner 60 or pour un chameau' }),
						  costText: '💰 -60', disabled: game.player.gold < 60,
						  disabledReason: L({ 'zh-TW': '金幣不足', en: 'Not enough gold', fr: 'Or insuffisant' }) },
						{ id: 'leave', icon: '🚶', label: L({ 'zh-TW': '趕路要緊，轉身離開', en: 'Leave him — the road calls', fr: 'Le laisser et repartir' }) }
					],
					onChoose: function (choiceId) {
						if (choiceId === 'potion') game.player.potions -= 1;
						if (choiceId === 'gold') game.player.gold -= 60;
						scheduleChain(game, 'scout', 4, choiceId);
						outcome(game, {
							icon: '🧭',
							title: L({ 'zh-TW': '斥候的謝意', en: 'The Scout’s Thanks', fr: 'La gratitude de l’éclaireur' }),
							narrative: choiceId === 'leave'
								? L({ 'zh-TW': '你加快腳步離開，身後傳來微弱的呼喊，漸漸被風沙吞沒。', en: 'You hurry away; a faint cry behind you is swallowed by the wind.', fr: 'Vous vous éloignez vite ; un faible cri se perd dans le vent.' })
								: L({ 'zh-TW': '斥候掙扎著坐起，深深看了你一眼：「這份恩情，我記下了。」', en: 'The scout struggles upright and studies your face. “I will remember this kindness.”', fr: 'L’éclaireur se redresse et vous regarde : « Je me souviendrai de cette bonté. »' }),
							effects: choiceId === 'potion' ? [{ text: '🧪 -1', tone: 'bad' }]
								: choiceId === 'gold' ? [{ text: '💰 -60', tone: 'bad' }] : []
						});
					}
				});
			}
		},
		chain_sealed_jar: {
			weight: 5,
			handler() {
				var game = this;
				if (chainAlreadySeen(game, 'jar')) { genericChainFallback(game); return; }
				scene(game, {
					icon: '🏺',
					badge: L({ 'zh-TW': '連鎖事件・其一', en: 'CHAINED EVENT • PART I', fr: 'ÉVÉNEMENT EN CHAÎNE • I' }),
					title: L({ 'zh-TW': '封印的陶罐', en: 'The Sealed Jar', fr: 'La jarre scellée' }),
					narrative: L({ 'zh-TW': '半埋在沙中的陶罐封著蠟印，罐身刻著警告：「勿擾沉睡者。」罐內似乎有什麼在輕輕晃動。',
						en: 'A wax-sealed jar half-buried in sand bears a warning: “Do not disturb the sleeper.” Something shifts faintly inside.',
						fr: 'Une jarre scellée à la cire, à moitié enfouie, porte un avertissement : « Ne dérange pas le dormeur. » Quelque chose bouge à l’intérieur.' }),
					choices: [
						{ id: 'open', icon: '🔓', label: L({ 'zh-TW': '立刻撬開封印', en: 'Pry it open now', fr: 'L’ouvrir tout de suite' }),
						  tag: L({ 'zh-TW': '⚠️ 高風險・高回報', en: '⚠️ High Risk & Reward', fr: '⚠️ Haut risque & récompense' }), tagType: 'risk' },
						{ id: 'bury', icon: '🙏', label: L({ 'zh-TW': '埋回沙中並獻上供品', en: 'Rebury it with an offering', fr: 'La réenterrer avec une offrande' }),
						  costText: '💰 -40', disabled: game.player.gold < 40,
						  disabledReason: L({ 'zh-TW': '金幣不足', en: 'Not enough gold', fr: 'Or insuffisant' }) },
						{ id: 'carry', icon: '🎒', label: L({ 'zh-TW': '整罐帶走，之後再說', en: 'Carry the whole jar with you', fr: 'Emporter la jarre entière' }) }
					],
					onChoose: function (choiceId) {
						var effects = [];
						var narrative;
						if (choiceId === 'open') {
							var gold = 90;
							game.player.gold += gold;
							effects.push({ text: '💰 +' + gold, tone: 'gold' });
							if (Math.random() < 0.3) {
								var dmg = 15;
								game.player.hp = Math.max(1, game.player.hp - dmg);
								effects.push({ text: '💥 -' + dmg + ' HP', tone: 'bad' });
								narrative = L({ 'zh-TW': '罐中金幣噴湧而出，同時一股黑氣灼傷了你的手——沉睡者被驚醒了。', en: 'Gold spills out — and a wisp of black smoke sears your hand. The sleeper has woken.', fr: 'L’or jaillit — et une fumée noire vous brûle la main. Le dormeur s’est éveillé.' });
							} else {
								narrative = L({ 'zh-TW': '罐中滿是古金幣。但夜裡，你總覺得有什麼在跟著你。', en: 'The jar is full of ancient gold. Yet at night, you feel something following you.', fr: 'La jarre est pleine d’or ancien. Mais la nuit, vous sentez une présence vous suivre.' });
							}
						} else if (choiceId === 'bury') {
							game.player.gold -= 40;
							effects.push({ text: '💰 -40', tone: 'bad' });
							narrative = L({ 'zh-TW': '你將陶罐埋回原處，獻上供品，默默離開。沙丘在你身後恢復平靜。', en: 'You rebury the jar, leave an offering, and walk away. The dune settles behind you.', fr: 'Vous réenterrez la jarre, laissez une offrande et partez. La dune se referme derrière vous.' });
						} else {
							narrative = L({ 'zh-TW': '你把陶罐綁在背包旁。走路時，罐內偶爾傳來輕輕的敲擊聲。', en: 'You strap the jar to your pack. As you walk, something taps softly from inside.', fr: 'Vous attachez la jarre à votre sac. En marchant, quelque chose tape doucement à l’intérieur.' });
						}
						scheduleChain(game, 'jar', 4, choiceId);
						outcome(game, { icon: '🏺', title: L({ 'zh-TW': '陶罐的去向', en: 'The Jar’s Fate', fr: 'Le destin de la jarre' }),
							narrative: narrative, effects: effects });
					}
				});
			}
		},
		chain_star_tablet: {
			weight: 5,
			handler() {
				var game = this;
				if (chainAlreadySeen(game, 'tablet')) { genericChainFallback(game); return; }
				scene(game, {
					icon: '🌌',
					badge: L({ 'zh-TW': '連鎖事件・其一', en: 'CHAINED EVENT • PART I', fr: 'ÉVÉNEMENT EN CHAÎNE • I' }),
					title: L({ 'zh-TW': '星象石板', en: 'The Star Tablet', fr: 'La tablette des étoiles' }),
					narrative: L({ 'zh-TW': '一塊刻滿星象的石板斜插在沙中，中央鑲著一顆藍寶石，星圖似乎指向某個地點。',
						en: 'A tablet carved with star charts leans in the sand, a sapphire set at its center. The chart seems to point somewhere.',
						fr: 'Une tablette gravée de cartes célestes penche dans le sable, un saphir en son centre. La carte semble indiquer un lieu.' }),
					choices: [
						{ id: 'copy', icon: '📜', label: L({ 'zh-TW': '拓印星圖', en: 'Copy the star chart', fr: 'Copier la carte céleste' }) },
						{ id: 'gem', icon: '💎', label: L({ 'zh-TW': '撬下藍寶石', en: 'Pry out the sapphire', fr: 'Arracher le saphir' }),
						  tag: L({ 'zh-TW': '⚠️ 高風險・高回報', en: '⚠️ High Risk & Reward', fr: '⚠️ Haut risque & récompense' }), tagType: 'risk' },
						{ id: 'pray', icon: '🙏', label: L({ 'zh-TW': '在石板前祈禱', en: 'Pray before the tablet', fr: 'Prier devant la tablette' }) }
					],
					onChoose: function (choiceId) {
						var effects = [];
						var narrative;
						if (choiceId === 'copy') {
							if (typeof game.addXP === 'function') game.addXP(50);
							effects.push({ text: '⭐ +50 XP', tone: 'gold' });
							narrative = L({ 'zh-TW': '你仔細拓下星圖。某些星點的排列，看起來像一條路線。', en: 'You carefully copy the chart. Certain stars seem to form a route.', fr: 'Vous copiez soigneusement la carte. Certaines étoiles dessinent une route.' });
						} else if (choiceId === 'gem') {
							game.player.gold += 150;
							effects.push({ text: '💰 +150', tone: 'gold' });
							narrative = L({ 'zh-TW': '藍寶石應聲而落，價值不菲。但石板上的星光，瞬間熄滅了。', en: 'The sapphire comes free — worth a fortune. But the tablet’s starlight dies at once.', fr: 'Le saphir se détache — il vaut une fortune. Mais la lumière de la tablette s’éteint aussitôt.' });
						} else {
							game.player.hp = Math.min(game.player.max_hp, game.player.hp + 30);
							game.player.shield = (game.player.shield || 0) + 20;
							effects.push({ text: '❤️ +30 HP', tone: 'good' });
							effects.push({ text: L({ 'zh-TW': '🛡️ 護盾 +20', en: '🛡️ +20 Shield', fr: '🛡️ +20 Bouclier' }), tone: 'good' });
							narrative = L({ 'zh-TW': '星光灑落，傷口的疼痛漸漸平息。', en: 'Starlight washes over you and the pain fades.', fr: 'La lumière des étoiles vous enveloppe et la douleur s’apaise.' });
						}
						scheduleChain(game, 'tablet', 5, choiceId);
						outcome(game, { icon: '🌌', title: L({ 'zh-TW': '星象石板', en: 'The Star Tablet', fr: 'La tablette des étoiles' }),
							narrative: narrative, effects: effects });
					}
				});
			}
		}
	};

	var ChainFollowups = {
		scout: function (game, choice) {
			if (choice === 'leave') {
				scene(game, {
					icon: '🏹',
					badge: L({ 'zh-TW': '命運迴響・斥候的怨念', en: 'FATE ECHO • THE SCOUT’S GRUDGE', fr: 'ÉCHO DU DESTIN • RANCUNE' }),
					title: L({ 'zh-TW': '被拋下的斥候', en: 'The Abandoned Scout', fr: 'L’éclaireur abandonné' }),
					narrative: L({ 'zh-TW': '熟悉的身影帶著兩名盜賊攔住去路——是那名斥候，他活了下來，眼神冰冷。「當初你轉身就走，現在換我開價了：80 金幣，或者打一場。」',
						en: 'A familiar figure blocks the road with two thieves — the scout, alive, eyes cold. “You walked away. Now I set the price: 80 gold, or a fight.”',
						fr: 'Une silhouette familière bloque la route avec deux voleurs — l’éclaireur, vivant, le regard froid. « Tu es parti. À moi de fixer le prix : 80 or, ou un combat. »' }),
					choices: [
						{ id: 'pay', icon: '🪙', label: L({ 'zh-TW': '付 80 金幣了結', en: 'Pay 80 gold', fr: 'Payer 80 or' }),
						  costText: '💰 -80', disabled: game.player.gold < 80,
						  disabledReason: L({ 'zh-TW': '金幣不足', en: 'Not enough gold', fr: 'Or insuffisant' }) },
						{ id: 'fight', icon: '⚔️', label: L({ 'zh-TW': '迎戰菁英盜賊', en: 'Fight the elite thieves', fr: 'Affronter les voleurs d’élite' }) }
					],
					onChoose: function (c) {
						markChainDone(game, 'scout');
						if (c === 'pay') {
							game.player.gold -= 80;
							outcome(game, { icon: '🪙', title: L({ 'zh-TW': '恩怨兩清', en: 'Debt Settled', fr: 'Compte réglé' }),
								narrative: L({ 'zh-TW': '斥候收下金幣，頭也不回地離開。有些債，終究要還。', en: 'The scout takes the gold and leaves without a word. Some debts always come due.', fr: 'L’éclaireur prend l’or et part sans un mot. Certaines dettes se paient toujours.' }),
								effects: [{ text: '💰 -80', tone: 'bad' }] });
						} else {
							finish(game, 'elite');
						}
					}
				});
			} else {
				markChainDone(game, 'scout');
				var gold = 140;
				game.player.gold += gold;
				game.player.potions = (game.player.potions || 0) + 2;
				game.player.luck_combat = (game.player.luck_combat || 0) + 1;
				outcome(game, {
					icon: '🧭',
					badge: L({ 'zh-TW': '命運迴響・斥候報恩', en: 'FATE ECHO • THE SCOUT REPAYS', fr: 'ÉCHO DU DESTIN • RECONNAISSANCE' }),
					title: L({ 'zh-TW': '斥候的回報', en: 'The Scout Returns the Favor', fr: 'L’éclaireur rend la pareille' }),
					narrative: L({ 'zh-TW': '一隊巡邏騎兵停在你面前，領頭的正是那名斥候。「恩人，這是營地的心意，還有我標記的安全路線。」',
						en: 'A patrol reins in before you, led by the scout himself. “For you — gifts from camp, and my marked safe route.”',
						fr: 'Une patrouille s’arrête devant vous, menée par l’éclaireur. « Pour vous : des présents du camp, et ma route sûre. »' }),
					effects: [
						{ text: '💰 +' + gold, tone: 'gold' },
						{ text: L({ 'zh-TW': '🧪 藥水 +2', en: '🧪 Potions +2', fr: '🧪 Potions +2' }), tone: 'good' },
						{ text: L({ 'zh-TW': '🍀 戰鬥幸運 +1', en: '🍀 Combat Luck +1', fr: '🍀 Chance combat +1' }), tone: 'good' }
					]
				});
			}
		},
		jar: function (game, choice) {
			markChainDone(game, 'jar');
			if (choice === 'open') {
				scene(game, {
					icon: '👻',
					badge: L({ 'zh-TW': '命運迴響・沉睡者的索討', en: 'FATE ECHO • THE SLEEPER DEMANDS', fr: 'ÉCHO DU DESTIN • LE DORMEUR RÉCLAME' }),
					title: L({ 'zh-TW': '黑氣凝形', en: 'The Black Smoke Takes Form', fr: 'La fumée noire prend forme' }),
					narrative: L({ 'zh-TW': '夜幕下，黑氣在你面前凝成模糊的人形，伸出手：「還我安寧……以金幣，或以血。」',
						en: 'At dusk, black smoke gathers into a hazy figure, hand outstretched: “Return my rest… in gold, or in blood.”',
						fr: 'Au crépuscule, la fumée noire forme une silhouette floue, main tendue : « Rends-moi mon repos… en or, ou en sang. »' }),
					choices: [
						{ id: 'pay', icon: '🪙', label: L({ 'zh-TW': '奉上 100 金幣', en: 'Offer 100 gold', fr: 'Offrir 100 or' }),
						  costText: '💰 -100', disabled: game.player.gold < 100,
						  disabledReason: L({ 'zh-TW': '金幣不足', en: 'Not enough gold', fr: 'Or insuffisant' }) },
						{ id: 'blood', icon: '🩸', label: L({ 'zh-TW': '以血償還（-20 HP）', en: 'Pay in blood (-20 HP)', fr: 'Payer en sang (-20 PV)' }) }
					],
					onChoose: function (c) {
						var effects = [];
						if (c === 'pay') { game.player.gold -= 100; effects.push({ text: '💰 -100', tone: 'bad' }); }
						else { game.player.hp = Math.max(1, game.player.hp - 20); effects.push({ text: '💔 -20 HP', tone: 'bad' }); }
						outcome(game, { icon: '👻', title: L({ 'zh-TW': '沉睡者安息', en: 'The Sleeper Rests', fr: 'Le dormeur repose' }),
							narrative: L({ 'zh-TW': '黑氣緩緩散去，夜空重新變得清澈。', en: 'The smoke thins and the night sky clears.', fr: 'La fumée se dissipe et le ciel nocturne s’éclaircit.' }),
							effects: effects });
					}
				});
			} else if (choice === 'bury') {
				game.player.hp = game.player.max_hp;
				var effects = [{ text: L({ 'zh-TW': '❤️ 生命全滿', en: '❤️ Full HP', fr: '❤️ PV max' }), tone: 'good' }];
				if (typeof generateItem === 'function') {
					var item = generateItem('rare', game.difficulty || 1, !!game.inPyramid);
					game.player.inventory.push(item);
					effects.push({ text: '⚔️ ' + ((typeof game.formatItem === 'function') ? game.formatItem(item) : item.name), tone: 'mystic' });
				}
				outcome(game, {
					icon: '🏺',
					badge: L({ 'zh-TW': '命運迴響・敬意有報', en: 'FATE ECHO • REVERENCE REWARDED', fr: 'ÉCHO DU DESTIN • RESPECT RÉCOMPENSÉ' }),
					title: L({ 'zh-TW': '沙丘的回贈', en: 'The Dune Gives Back', fr: 'La dune rend la pareille' }),
					narrative: L({ 'zh-TW': '你再次經過那片沙丘時，一件被風沙磨亮的古代遺物靜靜躺在供品旁，傷口也奇蹟似地癒合了。',
						en: 'Passing that dune again, you find an ancient relic polished by the wind beside your offering — and your wounds have miraculously closed.',
						fr: 'En repassant près de cette dune, une relique polie par le vent gît près de votre offrande — et vos blessures se sont refermées.' }),
					effects: effects
				});
			} else {
				var gold = 180;
				game.player.gold += gold;
				game.player.luck_gold = (game.player.luck_gold || 0) + 1;
				outcome(game, {
					icon: '🪲',
					badge: L({ 'zh-TW': '命運迴響・罐中之客', en: 'FATE ECHO • THE JAR’S GUEST', fr: 'ÉCHO DU DESTIN • L’HÔTE DE LA JARRE' }),
					title: L({ 'zh-TW': '聖甲蟲破罐而出', en: 'A Scarab Hatches', fr: 'Un scarabée éclot' }),
					narrative: L({ 'zh-TW': '陶罐突然裂開，一隻金色聖甲蟲振翅飛起，繞著你轉了一圈後消失在陽光中——罐底藏著一層古金幣。',
						en: 'The jar cracks open and a golden scarab bursts out, circles you once, and vanishes into the sunlight — leaving a layer of ancient gold at the bottom.',
						fr: 'La jarre se fissure : un scarabée d’or s’envole, vous tourne autour et disparaît dans le soleil — laissant un fond d’or ancien.' }),
					effects: [
						{ text: '💰 +' + gold, tone: 'gold' },
						{ text: L({ 'zh-TW': '🍀 金幣幸運 +1', en: '🍀 Gold Luck +1', fr: '🍀 Chance d’or +1' }), tone: 'good' }
					]
				});
			}
		},
		tablet: function (game, choice) {
			markChainDone(game, 'tablet');
			if (choice === 'copy') {
				if (typeof game.addXP === 'function') game.addXP(100);
				var effects = [{ text: '⭐ +100 XP', tone: 'gold' }];
				if (typeof generateItem === 'function') {
					var item = generateItem('fine', game.difficulty || 1, !!game.inPyramid);
					game.player.inventory.push(item);
					effects.push({ text: '⚔️ ' + ((typeof game.formatItem === 'function') ? game.formatItem(item) : item.name), tone: 'mystic' });
				}
				outcome(game, {
					icon: '🌌',
					badge: L({ 'zh-TW': '命運迴響・星圖應驗', en: 'FATE ECHO • THE CHART PROVES TRUE', fr: 'ÉCHO DU DESTIN • LA CARTE DIT VRAI' }),
					title: L({ 'zh-TW': '星圖指向的藏寶點', en: 'Where the Stars Pointed', fr: 'Là où pointaient les étoiles' }),
					narrative: L({ 'zh-TW': '你拓下的星圖果然是一條路線——終點是一座半埋的古代補給站。',
						en: 'Your copied chart was indeed a route — ending at a half-buried ancient supply cache.',
						fr: 'Votre carte copiée était bien une route — menant à un ancien dépôt à moitié enfoui.' }),
					effects: effects
				});
			} else if (choice === 'gem') {
				var dmg = 18;
				game.player.hp = Math.max(1, game.player.hp - dmg);
				game.player.luck_gold = Math.max(0, (game.player.luck_gold || 0) - 1);
				outcome(game, {
					icon: '💎',
					badge: L({ 'zh-TW': '命運迴響・星光的詛咒', en: 'FATE ECHO • THE STARLIGHT CURSE', fr: 'ÉCHO DU DESTIN • MALÉDICTION' }),
					title: L({ 'zh-TW': '藍寶石的代價', en: 'The Sapphire’s Price', fr: 'Le prix du saphir' }),
					narrative: L({ 'zh-TW': '藍寶石在夜裡發出寒光，你連續幾晚噩夢不斷，精神與財運都被一點點啃食。',
						en: 'The sapphire glows cold at night; nightmares gnaw at your spirit and your fortune.',
						fr: 'Le saphir luit froidement la nuit ; les cauchemars rongent votre esprit et votre fortune.' }),
					effects: [
						{ text: '💔 -' + dmg + ' HP', tone: 'bad' },
						{ text: L({ 'zh-TW': '🍀 金幣幸運 -1', en: '🍀 Gold Luck -1', fr: '🍀 Chance d’or -1' }), tone: 'bad' }
					]
				});
			} else {
				game.player.shield = (game.player.shield || 0) + 50;
				game.player.luck_combat = (game.player.luck_combat || 0) + 1;
				outcome(game, {
					icon: '🌟',
					badge: L({ 'zh-TW': '命運迴響・星辰庇佑', en: 'FATE ECHO • STAR BLESSING', fr: 'ÉCHO DU DESTIN • BÉNÉDICTION DES ÉTOILES' }),
					title: L({ 'zh-TW': '流星的回應', en: 'The Meteor Answers', fr: 'Le météore répond' }),
					narrative: L({ 'zh-TW': '一顆流星劃過你祈禱的方向，星光凝成護盾環繞著你。',
						en: 'A meteor streaks along the line of your prayer, and starlight settles around you as a shield.',
						fr: 'Un météore suit la ligne de votre prière et la lumière des étoiles vous entoure d’un bouclier.' }),
					effects: [
						{ text: L({ 'zh-TW': '🛡️ 護盾 +50', en: '🛡️ +50 Shield', fr: '🛡️ +50 Bouclier' }), tone: 'good' },
						{ text: L({ 'zh-TW': '🍀 戰鬥幸運 +1', en: '🍀 Combat Luck +1', fr: '🍀 Chance combat +1' }), tone: 'good' }
					]
				});
			}
		}
	};
	function markChainDone(game, id) {
		var meta = ensureMeta(game);
		if (!meta.chainsDone.includes(id)) meta.chainsDone.push(id);
		persistMeta(game);
		checkAchievements(game, true);
	}
	function checkChains(game) {
		if (!game || !game.player || game.inPyramid || game.inBattle || game.inShop || game.inStoryEvent) return false;
		if (game.map_steps >= game.map_goal) return false;
		var pending = chainState(game);
		var idx = pending.findIndex(function (f) { return game.map_steps >= f.triggerStep; });
		if (idx === -1) return false;
		var followup = pending.splice(idx, 1)[0];
		var handler = ChainFollowups[followup.id];
		if (typeof handler === 'function') {
			handler(game, followup.choice);
			return true;
		}
		return false;
	}
	if (typeof EventRegistry !== 'undefined') EventRegistry.register(ChainEvents);

	// ---------- objective tracker ----------
	function updateObjective(game) {
		var el = document.getElementById('objective-panel');
		if (!el || !game) return;
		var steps = game.map_steps || 0;
		var goal = game.map_goal || 40;
		var text;
		if (game.inPyramid) {
			text = L({ 'zh-TW': '🎯 目標：深入金字塔 ' + (game.pyramidSteps || 0) + '/' + (game.pyramidMaxSteps || 8) + '，挑戰法老墓室',
				en: '🎯 Objective: Pyramid depths ' + (game.pyramidSteps || 0) + '/' + (game.pyramidMaxSteps || 8) + ' — reach the Pharaoh’s chamber',
				fr: '🎯 Objectif : profondeurs de la pyramide ' + (game.pyramidSteps || 0) + '/' + (game.pyramidMaxSteps || 8) + ' — atteindre la chambre du Pharaon' });
		} else {
			var milestone;
			if (steps < 5) milestone = L({ 'zh-TW': '下一步：約第 5 格覺醒血脈', en: 'Next: bloodline awakening around step 5', fr: 'Ensuite : éveil de lignée vers la case 5' });
			else if (!game.hasEncounteredCaravanRest && steps < 10) milestone = L({ 'zh-TW': '下一步：留意 🏪 交易站方向，補給裝備', en: 'Next: watch for a 🏪 Trading Post direction to resupply', fr: 'Ensuite : guettez un 🏪 Comptoir pour vous ravitailler' });
			else if (steps < 20) milestone = L({ 'zh-TW': '下一步：推進到 20 格，敵人會變強', en: 'Next: reach step 20 — enemies grow stronger', fr: 'Ensuite : case 20 — les ennemis se renforcent' });
			else if (steps < goal - 5) milestone = L({ 'zh-TW': '下一步：尋找 🔺 金字塔入口，備戰 BOSS', en: 'Next: find the 🔺 Pyramid entrance and prepare for the BOSS', fr: 'Ensuite : trouvez l’entrée 🔺 de la pyramide et préparez le BOSS' });
			else milestone = L({ 'zh-TW': '下一步：終點 BOSS 就在前方，補滿狀態！', en: 'Next: the final BOSS is near — top up first!', fr: 'Ensuite : le BOSS final approche — soignez-vous d’abord !' });
			text = L({ 'zh-TW': '🎯 目標：探索 ' + steps + '/' + goal + ' 格，抵達終點擊敗 BOSS',
				en: '🎯 Objective: explore ' + steps + '/' + goal + ' steps and defeat the final BOSS',
				fr: '🎯 Objectif : explorer ' + steps + '/' + goal + ' cases et vaincre le BOSS final' }) +
				'<span class="objective-next">' + milestone + '</span>';
		}
		el.innerHTML = text;
	}

	// ---------- codex & achievements modal ----------
	function tierLabel(tier) {
		var map = {
			monster: { 'zh-TW': '普通', en: 'Common foe', fr: 'Ennemi' },
			elite: { 'zh-TW': '菁英', en: 'Elite', fr: 'Élite' },
			mini_boss: { 'zh-TW': '小頭目', en: 'Mini-Boss', fr: 'Mini-boss' },
			boss: { 'zh-TW': 'BOSS', en: 'BOSS', fr: 'BOSS' }
		};
		return L(map[tier] || map.monster);
	}
	function showCodex(game) {
		scanGear(game);
		checkAchievements(game, false);
		var meta = ensureMeta(game);
		var prev = document.getElementById('batch3-codex-backdrop');
		if (prev && prev.parentNode) prev.parentNode.removeChild(prev);

		var achHtml = ACHIEVEMENTS.map(function (ach) {
			var v = 0;
			try { v = ach.value(game) || 0; } catch (e) {}
			var done = !!meta.achievements[ach.id];
			var pct = Math.min(100, Math.round((Math.min(v, ach.goal) / ach.goal) * 100));
			return '<div class="batch3-ach' + (done ? ' is-done' : '') + '">' +
				'<div class="batch3-ach-head"><span>' + ach.icon + ' ' + esc(L(ach.name)) + '</span>' +
				'<strong>' + Math.min(v, ach.goal) + '/' + ach.goal + (done ? ' ✅' : '') + '</strong></div>' +
				'<div class="batch3-ach-desc">' + esc(L(ach.desc)) + '</div>' +
				'<div class="batch3-bar"><div style="width:' + pct + '%"></div></div></div>';
		}).join('');

		var roster = (typeof ENEMY_ROSTER !== 'undefined') ? ENEMY_ROSTER : [];
		var enemyHtml = roster.map(function (e) {
			var seen = !!meta.enemies[String(e.idx)];
			var name = seen ? (e.name[lang()] || e.name['zh-TW']) : '？？？';
			return '<div class="batch3-cell' + (seen ? '' : ' is-unseen') + '"><strong>' + esc(name) + '</strong>' +
				'<span>' + esc(tierLabel(e.tier)) + '</span></div>';
		}).join('');

		var items = (typeof ITEMS !== 'undefined' && Array.isArray(ITEMS)) ? ITEMS : [];
		var gearHtml = items.map(function (it) {
			var seen = !!meta.gear[it.templateId || it.name];
			var name = seen ? ((typeof localizeTerm === 'function') ? localizeTerm(it.name) : it.name) : '？？？';
			var slot = L({ weapon: { 'zh-TW': '武器', en: 'Weapon', fr: 'Arme' },
				armor: { 'zh-TW': '防具', en: 'Armor', fr: 'Armure' },
				amulet: { 'zh-TW': '護符', en: 'Amulet', fr: 'Amulette' } }[it.slot] || { 'zh-TW': it.slot, en: it.slot, fr: it.slot });
			return '<div class="batch3-cell' + (seen ? '' : ' is-unseen') + '"><strong>' + esc(name) + '</strong>' +
				'<span>' + esc(slot) + '</span></div>';
		}).join('');

		var pools = (typeof BLOODLINE_DATA !== 'undefined' && BLOODLINE_DATA.pools) ? BLOODLINE_DATA.pools : {};
		var blList = [];
		Object.keys(pools).forEach(function (k) { blList = blList.concat(pools[k] || []); });
		var blHtml = blList.map(function (bl) {
			var seen = !!meta.bloodlines[bl.id];
			var name = seen ? ((bl.name_i18n && (bl.name_i18n[lang()] || bl.name_i18n['zh-TW'])) || bl.name) : '？？？';
			return '<div class="batch3-cell' + (seen ? '' : ' is-unseen') + '"><strong>' + esc(name) + '</strong>' +
				'<span>' + esc(bl.tier || '') + '</span></div>';
		}).join('');

		var backdrop = document.createElement('div');
		backdrop.id = 'batch3-codex-backdrop';
		backdrop.className = 'batch1-modal-backdrop';
		backdrop.innerHTML =
			'<div class="batch1-modal batch3-codex" role="dialog" aria-modal="true">' +
			'<h3 class="batch1-modal-title">📖 ' + esc(L({ 'zh-TW': '圖鑑與成就', en: 'Codex & Achievements', fr: 'Codex & Succès' })) + '</h3>' +
			'<div class="batch1-modal-body batch3-codex-body">' +
			'<h4>🏅 ' + esc(L({ 'zh-TW': '成就', en: 'Achievements', fr: 'Succès' })) +
				'（' + Object.keys(meta.achievements).length + '/' + ACHIEVEMENTS.length + '）</h4>' +
			'<div class="batch3-ach-list">' + achHtml + '</div>' +
			'<h4>👹 ' + esc(L({ 'zh-TW': '敵人圖鑑', en: 'Enemy Codex', fr: 'Codex des ennemis' })) +
				'（' + Object.keys(meta.enemies).length + '/' + roster.length + '）</h4>' +
			'<div class="batch3-grid">' + enemyHtml + '</div>' +
			'<h4>⚔️ ' + esc(L({ 'zh-TW': '裝備圖鑑', en: 'Gear Codex', fr: 'Codex d’équipement' })) +
				'（' + Object.keys(meta.gear).length + '/' + items.length + '）</h4>' +
			'<div class="batch3-grid">' + gearHtml + '</div>' +
			'<h4>💫 ' + esc(L({ 'zh-TW': '血脈圖鑑', en: 'Bloodline Codex', fr: 'Codex des lignées' })) +
				'（' + Object.keys(meta.bloodlines).length + '/' + blList.length + '）</h4>' +
			'<div class="batch3-grid">' + blHtml + '</div>' +
			'</div>' +
			'<div class="batch1-modal-actions"><button type="button" class="batch1-modal-btn is-primary" id="batch3-codex-close">' +
			esc(L({ 'zh-TW': '返回冒險', en: 'Back to Adventure', fr: 'Retour à l’aventure' })) + '</button></div></div>';
		document.body.appendChild(backdrop);
		function close() { if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop); }
		backdrop.addEventListener('click', function (e) { if (e.target === backdrop) close(); });
		var btn = document.getElementById('batch3-codex-close');
		if (btn) btn.addEventListener('click', close);
	}

	// ---------- save export / import (single slot + JSON backup) ----------
	// Multiple slots were rejected: the save is one atomic snapshot plus a
	// separate board-map storage key; slots would need migrating both and
	// risk desync. Export/import JSON gives backup/sharing with zero risk
	// to the existing format. Old saves load unchanged.
	function exportSave(game) {
		var raw = null;
		try { raw = localStorage.getItem(game.SAVE_KEY || 'egypt_adventures_save'); } catch (e) {}
		if (!raw) {
			msg(L({ 'zh-TW': '目前沒有存檔可匯出。先按「儲存」再匯出。',
				en: 'No save to export yet. Press Save first.',
				fr: 'Aucune sauvegarde à exporter. Sauvegardez d’abord.' }));
			return false;
		}
		var payload = {
			game: 'egypt_adventures',
			exportVersion: 1,
			exportedAt: new Date().toISOString(),
			save: JSON.parse(raw),
			meta: ensureMeta(game)
		};
		var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
		var url = URL.createObjectURL(blob);
		var a = document.createElement('a');
		a.href = url;
		a.download = 'egypt-adventures-save.json';
		document.body.appendChild(a);
		a.click();
		a.remove();
		setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
		msg('💾 ' + L({ 'zh-TW': '存檔已匯出為 JSON 檔案。', en: 'Save exported as a JSON file.', fr: 'Sauvegarde exportée en fichier JSON.' }));
		return true;
	}
	function importSaveData(game, payload) {
		var save = payload && payload.save ? payload.save : payload;
		if (!save || typeof game.validateSaveData !== 'function' || !game.validateSaveData(save)) {
			msg('⚠️ ' + L({ 'zh-TW': '匯入失敗：檔案不是有效的埃及大冒險存檔。',
				en: 'Import failed: not a valid Egypt Adventures save.',
				fr: 'Échec de l’import : sauvegarde Egypt Adventures invalide.' }));
			return false;
		}
		try {
			localStorage.setItem(game.SAVE_KEY || 'egypt_adventures_save', JSON.stringify(save));
			if (payload && payload.meta) {
				var merged = mergeMeta(readGlobalMeta(), payload.meta);
				localStorage.setItem(META_KEY, JSON.stringify(merged));
				if (game.player) game.player.meta = merged;
			}
		} catch (e) {
			msg('⚠️ ' + L({ 'zh-TW': '匯入失敗：無法寫入存檔。', en: 'Import failed: could not write the save.', fr: 'Échec de l’import : écriture impossible.' }));
			return false;
		}
		var data = (typeof game.loadGame === 'function') ? game.loadGame() : null;
		if (data) {
			if (typeof DOMRefs !== 'undefined') {
				if (game.inBattle) { DOMRefs.enableBattle(); DOMRefs.disableMovement(); }
				else { DOMRefs.disableBattle(); DOMRefs.enableMovement(); }
			}
			if (typeof BoardMap !== 'undefined' && BoardMap.syncMoveButtons) BoardMap.syncMoveButtons();
			updateObjective(game);
			msg('📂 ' + L({ 'zh-TW': '存檔匯入完成，已載入進度。', en: 'Save imported and loaded.', fr: 'Sauvegarde importée et chargée.' }));
			return true;
		}
		return false;
	}
	function importSaveFile(game, file) {
		if (!file) return;
		var reader = new FileReader();
		reader.onload = function () {
			var payload = null;
			try { payload = JSON.parse(String(reader.result || '')); } catch (e) {}
			if (!payload) {
				msg('⚠️ ' + L({ 'zh-TW': '匯入失敗：檔案不是有效的 JSON。', en: 'Import failed: not valid JSON.', fr: 'Échec de l’import : JSON invalide.' }));
				return;
			}
			// Confirm before overwriting the current slot (safe default = cancel)
			if (typeof Batch1UI !== 'undefined' && game.hasSaveGame && game.hasSaveGame()) {
				Batch1UI.confirmOverwrite(game, function () { importSaveData(game, payload); });
			} else {
				importSaveData(game, payload);
			}
		};
		reader.readAsText(file);
	}

	// ---------- NG+ explanation (truthful to code) ----------
	function ngPlusHtml(game) {
		var pts = parseInt(localStorage.getItem('egypt_playthroughs') || '0', 10) || 0;
		var nextPts = pts + 1;
		var enemyPct = nextPts * 20;
		var startDiff = nextPts <= 3 ? (1 + nextPts * 0.5) : (3 + (nextPts - 3) * 0.3);
		var lines = [
			L({ 'zh-TW': '✅ 保留：周目紀錄、戰績、圖鑑與成就；可從裝備中選 <strong>1 件</strong>帶入新周目背包。',
				en: '✅ Kept: playthrough records, stats, codex & achievements; choose <strong>1 piece of gear</strong> to carry into the new run’s bag.',
				fr: '✅ Conservé : records, bilan, codex & succès ; choisissez <strong>1 équipement</strong> à emporter dans la nouvelle partie.' }),
			L({ 'zh-TW': '🔄 重置：等級、金幣、藥水、血脈與其餘裝備回到全新開局。',
				en: '🔄 Reset: level, gold, potions, bloodline and all other gear start fresh.',
				fr: '🔄 Réinitialisé : niveau, or, potions, lignée et le reste de l’équipement repartent de zéro.' }),
			L({ 'zh-TW': '⚡ 難度：敵人生命與攻擊 +' + enemyPct + '%（每完成一周目 +20%）；開局地圖難度 Lv.' + startDiff.toFixed(1) + '、目標格數增加；獎勵也隨之提高。',
				en: '⚡ Difficulty: enemy HP & attack +' + enemyPct + '% (+20% per completed run); starting map Lv.' + startDiff.toFixed(1) + ' with a longer goal — rewards scale up too.',
				fr: '⚡ Difficulté : PV & attaque ennemis +' + enemyPct + '% (+20 % par partie finie) ; carte de départ Nv.' + startDiff.toFixed(1) + ', objectif plus long — récompenses accrues aussi.' }),
			L({ 'zh-TW': '🏜️ 解鎖：沙漠法師流派會在血脈覺醒時出現。通關條件：在難度 Lv.6 以上地圖的終點擊敗 BOSS。',
				en: '🏜️ Unlock: the Desert Mage style appears at bloodline awakening. Clear condition: defeat the BOSS at the end of a Lv.6+ map.',
				fr: '🏜️ Déblocage : le style Mage du désert apparaît à l’éveil de lignée. Condition : vaincre le BOSS au bout d’une carte Nv.6+.' })
		];
		return '<div class="batch3-ngplus"><strong>' +
			esc(L({ 'zh-TW': '♾️ 周目（New Game+）說明', en: '♾️ New Game+ — What Carries Over', fr: '♾️ New Game+ — Ce qui est conservé' })) +
			'</strong><ul>' + lines.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ul></div>';
	}

	// ---------- init / wiring ----------
	function init(game) {
		if (!game) return;
		ensureMeta(game);
		scanGear(game);
		checkAchievements(game, false);
		updateObjective(game);
		var codexBtn = document.getElementById('codex-btn');
		if (codexBtn && !codexBtn._batch3Bound) {
			codexBtn._batch3Bound = true;
			codexBtn.addEventListener('click', function () { showCodex(game); });
		}
		var exportBtn = document.getElementById('export-save-btn');
		if (exportBtn && !exportBtn._batch3Bound) {
			exportBtn._batch3Bound = true;
			exportBtn.addEventListener('click', function () { exportSave(game); });
		}
		var importBtn = document.getElementById('import-save-btn');
		var importInput = document.getElementById('import-save-input');
		if (importBtn && importInput && !importBtn._batch3Bound) {
			importBtn._batch3Bound = true;
			importBtn.addEventListener('click', function () { importInput.click(); });
			importInput.addEventListener('change', function () {
				importSaveFile(game, importInput.files && importInput.files[0]);
				importInput.value = '';
			});
		}
	}

	window.Batch3 = {
		init: init,
		ensureMeta: ensureMeta,
		persistMeta: persistMeta,
		scanGear: scanGear,
		recordEnemy: recordEnemy,
		checkAchievements: checkAchievements,
		ACHIEVEMENTS: ACHIEVEMENTS,
		RIDDLES: RIDDLES,
		startRiddle: startRiddle,
		resolveRiddle: resolveRiddle,
		checkChains: checkChains,
		scheduleChain: scheduleChain,
		updateObjective: updateObjective,
		showCodex: showCodex,
		exportSave: exportSave,
		importSaveData: importSaveData,
		ngPlusHtml: ngPlusHtml,
		mergeMeta: mergeMeta,
		emptyMeta: emptyMeta
	};
})();
