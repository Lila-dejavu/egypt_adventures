// ===== Unified Multi-Language Engine (i18n.js) =====
// Loads clean locale files from locales/{zh-TW,en,fr}.json via locales/manifest.json
// Supports static key lookup t(key, params) and dynamic phrase/term localization localizeText(str)

const TRANSLATIONS = {
	'zh-TW': {
		title: 'Egypt Adventures',
		symbolGuide: '符號說明',
		attack: '攻擊',
		skill: '技能',
		defense: '防禦',
		bloodlinePower: '血脈力量',
		gold: '金幣',
		enemyAttack: '敵人主動攻擊',
		mana: '魔力',
		remainingSteps: '探索進度',
		musicOn: '音樂：開啟',
		musicOff: '音樂：關閉',
		runSummaryBtn: '戰績',
		helpBtn: '說明',
		helpBtnTitle: '玩法說明',
		codexBtn: '圖鑑',
		codexBtnTitle: '圖鑑與成就',
		exportSaveBtn: '匯出存檔',
		importSaveBtn: '匯入存檔',
		resetBtn: '重開',
		front: '前',
		left: '左',
		right: '右',
		spin: '旋轉',
		stop: '停止',
		autoSpin: '自動旋轉',
		auto_spin_text_start: '自動旋轉',
		auto_spin_text_stop: '停止自動',
		flee: '逃離',
		save: '儲存',
		load: '讀取',
		close: '關閉',
		submit: '送出',
		cancel: '取消',
		inputPlaceholder: '請輸入指令...',
		welcomeMessage: '迷途的旅人，請選擇前進的方向來決定你在沙漠中的命運吧！',
		equipmentAndInventory: '裝備與背包',
		empty: '空',
		equip: '裝備',
		unequip: '卸下',
		switch: '切換',
		choose: '選擇',
		select_button: '選擇',
		blackMarket: '黑市商人',
		blackMarketDesc: '黑市中可以以賭博方式購買裝備（普通～史詩），最多可購買兩件。請小心行事！',
		buy: '購買',
		purchased: '已購買',
		sellBtn: '賣出',
		enhanceBtn: '強化',
		leaveStation: '離開驛站',
		weapon: '武器',
		armor: '防具',
		amulet: '護符',
		inventory: '背包',
		inventoryEmpty: '背包是空的',
		none: '無',
		potions: '藥水',
		player: '玩家',
		enemy: '敵人',
		hp: '生命',
		stamina: '體力',
		xp: '經驗',
		shield: '護盾',
		combatLuck: '戰鬥幸運',
		goldLuck: '金幣幸運',
		bloodline: '血脈',
		equipped: '已裝備',
		notUnlocked: '未解鎖',
		price: '價格',
		tradingPostTitle: '沙漠驛站',
		tradingPostDesc: '這裡可以補給物資，也可以出售你不需要的裝備。',
		supplies: '補給物資',
		desertJourney: '沙漠之旅',
		attrAtk: '攻擊',
		attrDef: '防禦',
		attrHp: '生命上限',
		attrStamina: '體力',
		attrMana: '魔力',
		attrCrit: '暴擊',
		attrDodge: '閃避',
		attrCombo: '連擊',
		attrSkill: '技能',
		attrCombatLuck: '戰鬥幸運',
		attrGoldLuck: '金幣幸運',
		attrEnhance: '強化',
		luckCombat: '戰鬥幸運',
		luckGoldShort: '金幣幸運',
		victoryMessage: '戰鬥勝利！',
		gainedExp: '獲得經驗',
		levelUp: '升級！目前等級',
		hpStaminaRecovered: '，生命與體力已恢復。',
		fleeSuccess: '成功逃離。',
		fleeFailed: '逃離失敗！',
		battleSpeed: '速度',
		fleeChanceHint: '逃離成功率 {pct}%（戰鬥幸運越高越容易逃）',
		fleeSuccessRate: '成功逃離。（成功率 {pct}%）',
		fleeFailedRate: '逃離失敗！（成功率 {pct}%）敵人獲得一次攻擊機會！',
		shieldGainDetail: '防禦 x{count}（連擊 x{combo}）：護盾 +{shield}，目前護盾 {total}（上限 {cap}）。',
		enemyAutoAttackDamageDetail: '敵人自動攻擊 {damage} 傷害：護盾吸收 {absorbed}，生命 -{actual}，剩餘護盾 {shieldLeft}。',
		enemySymbolAttackDetail: '敵人攻擊 x{count}：原始傷害 {raw}，護盾吸收 {absorbed}，生命 -{actual}，剩餘護盾 {shieldLeft}。',
		noMatchingItems: '此分類沒有物品（其他分類可能有，請切換分類查看）'
	},
	'en': {
		title: 'Egypt Adventures',
		symbolGuide: 'Symbol Guide',
		attack: 'Attack',
		skill: 'Skill',
		defense: 'Defend',
		bloodlinePower: 'Bloodline Power',
		gold: 'Gold',
		enemyAttack: 'Enemy Attack',
		mana: 'Mana',
		remainingSteps: 'Progress',
		musicOn: 'Music ON',
		musicOff: 'Music OFF',
		runSummaryBtn: 'Stats',
		helpBtn: 'Help',
		helpBtnTitle: 'How to play',
		codexBtn: 'Codex',
		codexBtnTitle: 'Codex & Achievements',
		exportSaveBtn: 'Export Save',
		importSaveBtn: 'Import Save',
		resetBtn: 'Restart',
		front: 'Forward',
		left: 'Left',
		right: 'Right',
		spin: 'Spin',
		stop: 'Stop',
		autoSpin: 'Auto Spin',
		auto_spin_text_start: 'Auto spin',
		auto_spin_text_stop: 'Stop auto',
		flee: 'Flee',
		save: 'Save Game',
		load: 'Load Game',
		close: 'Close',
		submit: 'Submit',
		cancel: 'Cancel',
		inputPlaceholder: 'Enter value...',
		welcomeMessage: 'Welcome to the cursed desert. Spin the wheel of fate to survive.',
		equipmentAndInventory: 'Inventory & Equipment',
		empty: 'Empty',
		equip: 'Equip',
		unequip: 'Unequip',
		switch: 'Switch',
		choose: 'Choose',
		select_button: 'Select',
		blackMarket: 'Black Market',
		blackMarketDesc: 'Purchase equipment (Common to Epic) via gambling at the Black Market; you can buy up to two items. Proceed with caution!',
		buy: 'Buy',
		purchased: 'Purchased',
		sellBtn: 'Sell',
		enhanceBtn: 'Enhance',
		leaveStation: 'Leave',
		weapon: 'Weapon',
		armor: 'Armor',
		amulet: 'Amulet',
		inventory: 'Inventory',
		inventoryEmpty: 'Inventory is empty',
		none: 'None',
		potions: 'Potions',
		player: 'Player',
		enemy: 'Enemy',
		hp: 'HP',
		stamina: 'Stamina',
		xp: 'XP',
		shield: 'Shield',
		combatLuck: 'Combat luck',
		goldLuck: 'Gold luck',
		bloodline: 'Bloodline',
		equipped: 'Equipped',
		notUnlocked: 'Locked',
		price: 'Price',
		tradingPostTitle: 'Trading Post',
		tradingPostDesc: 'Buy and sell goods here.',
		supplies: 'Supplies',
		desertJourney: 'Desert Journey',
		attrAtk: 'Attack',
		attrDef: 'Defense',
		attrHp: 'Max HP',
		attrStamina: 'Stamina',
		attrMana: 'Mana',
		attrCrit: 'Crit',
		attrDodge: 'Dodge',
		attrCombo: 'Combo',
		attrSkill: 'Skill',
		attrCombatLuck: 'Combat Luck',
		attrGoldLuck: 'Gold Luck',
		attrEnhance: 'Enhance',
		luckCombat: 'Combat Luck',
		luckGoldShort: 'Gold Luck',
		victoryMessage: 'Victory!',
		gainedExp: 'Gained experience',
		levelUp: 'Level up! You are now level',
		hpStaminaRecovered: ', HP and stamina recovered.',
		fleeSuccess: 'Successfully fled.',
		fleeFailed: 'Failed to flee!',
		battleSpeed: 'Speed',
		fleeChanceHint: 'Flee chance {pct}% (higher combat luck helps)',
		fleeSuccessRate: 'Escaped. (chance {pct}%)',
		fleeFailedRate: 'Failed to escape! (chance {pct}%) The enemy gets a free attack!',
		shieldGainDetail: 'Defense x{count} (Combo x{combo}): Shield +{shield}, now {total} (cap {cap}).',
		enemyAutoAttackDamageDetail: 'Enemy auto-attack {damage} dmg: shield absorbed {absorbed}, HP -{actual}, shield left {shieldLeft}.',
		enemySymbolAttackDetail: 'Enemy attacks x{count}: {raw} raw dmg, shield absorbed {absorbed}, HP -{actual}, shield left {shieldLeft}.',
		noMatchingItems: 'No items in this category (check other categories)'
	},
	'fr': {
		title: 'Egypt Adventures',
		symbolGuide: 'Guide des Symboles',
		attack: 'Attaque',
		skill: 'Compétence',
		defense: 'Défense',
		bloodlinePower: 'Pouvoir de Lignée',
		gold: 'Or',
		enemyAttack: 'Attaque ennemie',
		mana: 'Mana',
		remainingSteps: 'Progression',
		musicOn: 'Musique: ON',
		musicOff: 'Musique: OFF',
		runSummaryBtn: 'Bilan',
		helpBtn: 'Aide',
		helpBtnTitle: 'Comment jouer',
		codexBtn: 'Codex',
		codexBtnTitle: 'Codex & Succès',
		exportSaveBtn: 'Exporter',
		importSaveBtn: 'Importer',
		resetBtn: 'Recommencer',
		front: 'Avant',
		left: 'Gauche',
		right: 'Droite',
		spin: 'Tourner',
		stop: 'Arrêter',
		autoSpin: 'Tour Auto',
		auto_spin_text_start: 'Tour auto',
		auto_spin_text_stop: 'Arrêter auto',
		flee: 'Fuir',
		save: 'Sauvegarder',
		load: 'Charger',
		close: 'Fermer',
		submit: 'Envoyer',
		cancel: 'Annuler',
		inputPlaceholder: 'Entrez une commande...',
		welcomeMessage: 'Voyageur égaré, choisissez votre chemin pour décider de votre destin dans le désert !',
		equipmentAndInventory: 'Équipement & Inventaire',
		empty: 'Vide',
		equip: 'Équiper',
		unequip: 'Enlever',
		switch: 'Changer',
		choose: 'Choisir',
		select_button: 'Choisir',
		blackMarket: 'Marché Noir',
		blackMarketDesc: 'Au marché noir, vous pouvez parier pour acheter de l\'équipement (Commun ~ Épique), jusqu\'à deux objets. Soyez prudent !',
		buy: 'Acheter',
		purchased: 'Acheté',
		sellBtn: 'Vendre',
		enhanceBtn: 'Améliorer',
		leaveStation: 'Quitter la Station',
		weapon: 'Arme',
		armor: 'Armure',
		amulet: 'Amulette',
		inventory: 'Inventaire',
		inventoryEmpty: 'L\'inventaire est vide',
		none: 'Aucun',
		potions: 'Potions',
		player: 'Joueur',
		enemy: 'Ennemi',
		hp: 'PV',
		stamina: 'Endurance',
		xp: 'XP',
		shield: 'Bouclier',
		combatLuck: 'Chance de Combat',
		goldLuck: 'Chance d\'Or',
		bloodline: 'Lignée',
		equipped: 'Équipé',
		notUnlocked: 'Verrouillé',
		price: 'Prix',
		tradingPostTitle: 'Station du Désert',
		tradingPostDesc: 'Ici vous pouvez vous réapprovisionner et vendre l\'équipement dont vous n\'avez pas besoin.',
		supplies: 'Fournitures',
		desertJourney: 'Voyage dans le désert',
		attrAtk: 'Attaque',
		attrDef: 'Défense',
		attrHp: 'PV max',
		attrStamina: 'Endurance',
		attrMana: 'Mana',
		attrCrit: 'Critique',
		attrDodge: 'Esquive',
		attrCombo: 'Combo',
		attrSkill: 'Compétence',
		attrCombatLuck: 'Chance de combat',
		attrGoldLuck: 'Chance d\'or',
		attrEnhance: 'Amélioration',
		luckCombat: 'Chance de combat',
		luckGoldShort: 'Chance d\'or',
		victoryMessage: 'Victoire !',
		gainedExp: 'Expérience gagnée',
		levelUp: 'Niveau supérieur ! Vous êtes maintenant niveau',
		hpStaminaRecovered: ', PV et endurance restaurés.',
		fleeSuccess: 'Fuite réussie.',
		fleeFailed: 'Échec de la fuite !',
		battleSpeed: 'Vitesse',
		fleeChanceHint: 'Chance de fuite {pct}% (la chance de combat aide)',
		fleeSuccessRate: 'Fuite réussie. (chance {pct}%)',
		fleeFailedRate: 'Échec de la fuite ! (chance {pct}%) L\'ennemi obtient une attaque gratuite !',
		shieldGainDetail: 'Défense x{count} (Combo x{combo}) : Bouclier +{shield}, total {total} (max {cap}).',
		enemyAutoAttackDamageDetail: 'Attaque auto ennemie {damage} dégâts : bouclier absorbe {absorbed}, PV -{actual}, bouclier restant {shieldLeft}.',
		enemySymbolAttackDetail: 'Attaque ennemie x{count} : {raw} dégâts bruts, bouclier absorbe {absorbed}, PV -{actual}, bouclier restant {shieldLeft}.',
		noMatchingItems: 'Aucun objet dans cette catégorie (voir les autres catégories)'
	}
};

// Dynamic phrase & term registries populated from locales/{en,fr}.json
const I18N_EXACT_PHRASES = { 'en': {}, 'fr': {} };
const I18N_TEMPLATE_RULES = { 'en': [], 'fr': [] };
const I18N_TERMS = { 'en': [], 'fr': [] };

// Active language (persisted in localStorage)
let currentLanguage = localStorage.getItem('gameLanguage') || 'zh-TW';
if (!TRANSLATIONS[currentLanguage]) currentLanguage = 'zh-TW';

/**
 * Compile `_phrases` and `_terms` from a locale JSON into fast exact + regex lookup tables
 */
function _registerDynamicLocaleData(lang, phrasesObj, termsObj) {
	if (phrasesObj && typeof phrasesObj === 'object') {
		if (!I18N_EXACT_PHRASES[lang]) I18N_EXACT_PHRASES[lang] = {};
		if (!I18N_TEMPLATE_RULES[lang]) I18N_TEMPLATE_RULES[lang] = [];
		const rules = [];
		for (const [src, dst] of Object.entries(phrasesObj)) {
			if (!src || !dst) continue;
			if (src.includes('{*}')) {
				// Escape regex metacharacters except our {*} wildcard placeholder
				const escaped = src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{\\\*\\\}/g, '(.+?)');
				rules.push({
					regex: new RegExp('^' + escaped + '$'),
					template: dst,
					srcLen: src.length
				});
			} else {
				I18N_EXACT_PHRASES[lang][src] = dst;
			}
		}
		// Longer patterns first so more specific templates match before shorter ones
		rules.sort((a, b) => b.srcLen - a.srcLen);
		I18N_TEMPLATE_RULES[lang] = rules;
	}

	if (termsObj && typeof termsObj === 'object') {
		// Longest terms first to avoid partial substring collisions
		const entries = Object.entries(termsObj).sort((a, b) => b[0].length - a[0].length);
		I18N_TERMS[lang] = entries;
	}
}

/**
 * Translate a static i18n key with optional {param} interpolation
 */
function t(key, params) {
	const langTable = TRANSLATIONS[currentLanguage] || TRANSLATIONS['zh-TW'];
	let text;
	if (langTable && langTable[key] !== undefined) {
		text = langTable[key];
	} else if (TRANSLATIONS['zh-TW'] && TRANSLATIONS['zh-TW'][key] !== undefined) {
		console.warn('[i18n] Missing translation for key:', key, 'in', currentLanguage);
		text = TRANSLATIONS['zh-TW'][key];
	} else if (TRANSLATIONS['en'] && TRANSLATIONS['en'][key] !== undefined) {
		console.warn('[i18n] Missing translation for key:', key, 'in', currentLanguage);
		text = TRANSLATIONS['en'][key];
	} else {
		console.warn('[i18n] Unknown translation key:', key);
		text = key; // never render a blank message
	}

	if (params && typeof params === 'object') {
		Object.keys(params).forEach(k => {
			text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), params[k]);
		});
	}
	return text;
}

/**
 * Translate a dynamic term (item name, pyramid affix, set bonus, etc.) for the current language
 */
function localizeTerm(str) {
	if (!str || currentLanguage === 'zh-TW') return str;
	let out = String(str);
	if (!/[\u4e00-\u9fff]/.test(out)) return out;
	const terms = I18N_TERMS[currentLanguage] && I18N_TERMS[currentLanguage].length
		? I18N_TERMS[currentLanguage]
		: I18N_TERMS['en'];
	if (terms) {
		for (const [src, dst] of terms) {
			if (out.includes(src)) {
				out = out.split(src).join(dst);
			}
		}
	}
	return out;
}

/**
 * Translate dynamic runtime messages / story choice labels seamlessly when in English or French
 */
function localizeText(str) {
	if (!str || currentLanguage === 'zh-TW') return str;
	const input = String(str);
	if (!/[\u4e00-\u9fff]/.test(input)) return input;

	const langsToTry = currentLanguage === 'fr' ? ['fr', 'en'] : ['en'];

	// Process multi-line messages line-by-line if needed
	if (input.includes('\n')) {
		return input.split('\n').map(line => localizeText(line)).join('\n');
	}

	// 1. Exact phrase match
	for (const lang of langsToTry) {
		const exact = I18N_EXACT_PHRASES[lang];
		if (exact && exact[input]) return exact[input];
	}

	// 2. Wildcard template match ({*})
	for (const lang of langsToTry) {
		const rules = I18N_TEMPLATE_RULES[lang];
		if (!rules) continue;
		for (const rule of rules) {
			const m = input.match(rule.regex);
			if (m) {
				let idx = 1;
				return rule.template.replace(/\{\*\}/g, () => localizeTerm(m[idx++] || ''));
			}
		}
	}

	// 3. Fallback: translate any known item/affix/set terms inside the text
	return localizeTerm(input);
}

/**
 * Switch active language and re-render static UI elements
 */
function changeLanguage(lang) {
	if (!TRANSLATIONS[lang]) return;
	currentLanguage = lang;
	localStorage.setItem('gameLanguage', lang);
	if (document.documentElement) {
		document.documentElement.lang = lang === 'zh-TW' ? 'zh-Hant' : lang;
	}
	updateUILanguage();
}

/**
 * Update all static UI elements, symbol guide, music label, and map progress display
 */
function updateUILanguage() {
	const titleEl = document.querySelector('h1');
	if (titleEl) titleEl.textContent = t('title');

	document.querySelectorAll('[data-i18n]').forEach(el => {
		const key = el.getAttribute('data-i18n');
		if (!key) return;
		let val = t(key);
		if (val === key) return;
		if (key === 'save' || key === 'load') {
			val = val.replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]+\s*/u, '');
		}
		el.textContent = val;
	});

	document.querySelectorAll('[data-i18n-title]').forEach(el => {
		const key = el.getAttribute('data-i18n-title');
		if (key) el.title = t(key);
	});

	document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
		const key = el.getAttribute('data-i18n-placeholder');
		if (key) el.placeholder = t(key);
	});

	document.querySelectorAll('[data-i18n-prefix]').forEach(el => {
		const key = el.getAttribute('data-i18n-prefix');
		const textNode = Array.from(el.childNodes).find(node => node.nodeType === 3);
		if (key && textNode) {
			textNode.textContent = t(key);
		}
	});

	// Keep Symbol Guide synced with actual slot symbols (Phase 3: egypt-slot-icons pixel sprites)
	const symbolList = document.querySelectorAll('#sidebar ul li');
	if (symbolList.length >= 6) {
		symbolList[0].innerHTML = `<img class="sidebar-slot-icon" src="images/sprites/slot_00.png" alt="⚔️"> - <span data-i18n="attack">${t('attack')}</span>`;
		symbolList[1].innerHTML = `<img class="sidebar-slot-icon" src="images/sprites/slot_01.png" alt="⚡️"> - <span data-i18n="skill">${t('skill')}</span>`;
		symbolList[2].innerHTML = `<img class="sidebar-slot-icon" src="images/sprites/slot_02.png" alt="🛡️"> - <span data-i18n="defense">${t('defense')}</span>`;
		symbolList[3].innerHTML = `<img class="sidebar-slot-icon is-bloodline" src="images/sprites/slot_03.png" alt="💫"> - <span data-i18n="bloodlinePower">${t('bloodlinePower')}</span>`;
		symbolList[4].innerHTML = `<img class="sidebar-slot-icon" src="images/sprites/slot_04.png" alt="💰"> - <span data-i18n="gold">${t('gold')}</span>`;
		symbolList[5].innerHTML = `<img class="sidebar-slot-icon" src="images/sprites/slot_05.png" alt=""> - <span data-i18n="enemyAttack">${t('enemyAttack')}</span>`;
	}

	// Keep auto-spin button synced with current auto-spin state
	const autoSpinBtn = document.getElementById('auto-spin-btn');
	if (autoSpinBtn && typeof isAutoSpinning === 'function') {
		autoSpinBtn.textContent = isAutoSpinning() ? t('auto_spin_text_stop') : t('auto_spin_text_start');
	}

	// Sync music button label
	if (typeof MusicSystem !== 'undefined' && typeof MusicSystem.updateUI === 'function') {
		MusicSystem.updateUI();
	}

	// Sync log toggle & summary header across zh-TW/en/fr
	if (typeof App !== 'undefined' && typeof App.updateLogToggleLabel === 'function') {
		App.updateLogToggleLabel();
	}

	// Re-translate already-displayed log messages + banner in the new language
	if (typeof App !== 'undefined' && typeof App.relocalizeMessages === 'function') {
		App.relocalizeMessages();
	}

	updateMapInfoText();
}

/**
 * Update map/pyramid step progress label & bar from the same single source of truth
 */
function updateMapInfoText() {
	const mapInfo = document.getElementById('map-info');
	if (!mapInfo) return;
	const prefixSpan = mapInfo.querySelector('[data-i18n-prefix="remainingSteps"]');
	if (prefixSpan) {
		prefixSpan.textContent = t('remainingSteps');
	}
	if (typeof BoardMap !== 'undefined' && typeof BoardMap.updateProgressUI === 'function') {
		BoardMap.updateProgressUI();
		return;
	}
	const stepsSpan = document.getElementById('map-steps');
	const fillEl = document.getElementById('board-progress-fill');
	if (window.game) {
		const inPyr = !!game.inPyramid;
		const maxSteps = inPyr ? (game.pyramidMaxSteps || 8) : (game.map_goal || 40);
		const steps = Math.max(0, Math.min(maxSteps, inPyr ? (game.pyramidSteps || 0) : (game.map_steps || 0)));
		const pct = maxSteps > 0 ? Math.max(0, Math.min(100, Math.round((steps / maxSteps) * 100))) : 0;
		const prefix = inPyr ? '🔺 ' : '';
		if (stepsSpan) stepsSpan.textContent = `${prefix}${steps}/${maxSteps}`;
		if (fillEl) fillEl.style.width = `${pct}%`;
	}
}

/**
 * Load zh-TW.json, en.json, fr.json from locales/manifest.json
 */
(function loadLocales() {
	window.i18nReady = (async function() {
		try {
			const scriptSrc = (document.currentScript && document.currentScript.src) || window.location.href;
			const scriptUrl = new URL(scriptSrc, window.location.href);
			const base = new URL('.', scriptUrl.href).href;
			const vParam = scriptUrl.searchParams.get('v') || '20261215-34';
			const fetchJson = async (relPath) => {
				const url = new URL(relPath, base);
				url.searchParams.set('v', vParam);
				for (let attempt = 0; attempt < 2; attempt++) {
					try {
						const r = await fetch(url.href, { cache: 'no-cache' });
						if (r.ok) return await r.json();
					} catch (e) { /* retry once */ }
				}
				return null;
			};

			let files = ['zh-TW.json', 'en.json', 'fr.json'];
			const manifest = await fetchJson('locales/manifest.json');
			if (manifest && Array.isArray(manifest.files) && manifest.files.length) {
				files = manifest.files;
			}

			const loads = await Promise.all(files.map(fname => fetchJson('locales/' + fname)));

			loads.forEach(json => {
				if (!json || typeof json !== 'object') return;
				const langKey = Object.keys(json).find(k => !k.startsWith('_'));
				if (!langKey) return;
				TRANSLATIONS[langKey] = Object.assign({}, TRANSLATIONS[langKey] || {}, json[langKey]);
				if (json._phrases || json._terms) {
					_registerDynamicLocaleData(langKey, json._phrases, json._terms);
				}
			});

			if (document.documentElement) {
				document.documentElement.lang = currentLanguage === 'zh-TW' ? 'zh-Hant' : currentLanguage;
			}
			updateUILanguage();
		} catch (e) {
			console.warn('loadLocales error', e);
		}
	})();
})();

function initI18n() {
	return window.i18nReady || Promise.resolve();
}

// Expose helpers globally
window.t = t;
window.localizeText = localizeText;
window.localizeTerm = localizeTerm;
window.changeLanguage = changeLanguage;
window.updateUILanguage = updateUILanguage;
window.updateMapInfoText = updateMapInfoText;
window.initI18n = initI18n;
