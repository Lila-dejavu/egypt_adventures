// ===== onboarding.js - Batch 1 (v1.2.0): first-time guide, save prompt, confirm dialogs =====
// Dependencies: t/currentLanguage (i18n.js), showMessage (main.js, at call time)
(function () {
	'use strict';
	var SEEN_KEY = 'egypt_onboarding_seen_v1';

	var TEXT = {
		'zh-TW': {
			guideTitle: '🏺 埃及大冒險・玩法說明',
			guideBody:
				'<p><strong>目標：</strong>在沙漠地圖探索 <strong>40 格</strong>，抵達終點挑戰 BOSS；途中收集裝備、覺醒血脈，活著走完就是勝利。</p>' +
				'<ul>' +
				'<li><strong>移動：</strong>按「前／左／右」前進一格；按鈕上會提示那個方向的種類（⚔️戰鬥／💀菁英／🏪交易站／❓奇遇等），可以挑著走。選擇會影響後續劇情。</li>' +
				'<li><strong>戰鬥：</strong>按「旋轉」轉三格老虎機，第一格符號決定效果（攻擊／技能／防禦護盾／血脈／金幣／敵人攻擊），連續同符號有連擊加成。敵人每 3 回合攻擊一次，畫面會顯示下次攻擊的預估傷害；「逃離」按鈕會顯示成功率，「速度」可切換 x1／x2／x3。</li>' +
				'<li><strong>藥水：</strong>倒下時自動消耗一瓶、滿血復活，不需要自己使用。</li>' +
				'<li><strong>職業流派：</strong>開局不用選職業——裝備的武器決定流派（劍＝近戰、法杖＝法術、弓＝弓箭）；血脈覺醒時會確認流派，「法師專屬」等選項就是這樣來的。血脈覺醒時三張卡同品階，分強攻／守護／疾風三種型態，挑適合你打法的。</li>' +
				'<li><strong>數值：</strong>HP＝生命值、體力＝行動資源、護盾先吸收傷害；裝備旁的 ⚡ 數字是該裝備的戰力評分，越高越強。</li>' +
				'<li><strong>存檔：</strong>按「儲存」保存進度；下次打開頁面會先問你要不要繼續上次的冒險，不會直接消失。也能「匯出存檔」備份成 JSON 檔案、之後「匯入存檔」還原。</li>' +
				'<li><strong>目標與圖鑑：</strong>地圖上方會顯示目前目標與下一步提示；右上「📖 圖鑑」可看敵人／裝備／血脈收集與成就進度，跨周目保留。石碑謎題要親自作答，有些選擇會在幾步後回來找你（命運迴響）。</li>' +
				'</ul>',
			guideStart: '開始冒險',
			saveFoundTitle: '📂 偵測到上次的存檔',
			saveFoundBody: '要繼續上次的冒險，還是重新開始？選「新遊戲」不會立刻刪掉存檔，只有你之後按「儲存」覆寫或按「重開」刪除時才會消失。',
			saveInfo: function (i) { return '等級 Lv.' + i.level + '｜探索 ' + i.steps + '/' + i.goal + '｜金幣 ' + i.gold + '｜存檔時間 ' + i.time; },
			continueBtn: '繼續冒險',
			newGameBtn: '新遊戲',
			overwriteTitle: '⚠️ 覆寫存檔？',
			overwriteBody: '已經有一份存檔，儲存會覆蓋它，無法復原。',
			overwriteBtn: '覆寫儲存',
			cancelBtn: '取消',
			resetTitle: '🔄 重開／刪除存檔',
			resetBody: '「刪除存檔」只刪掉目前進度；「刪除並重新開始」會刪存檔並回到全新開局。周目紀錄與解鎖不會被刪掉。',
			deleteSaveBtn: '刪除存檔',
			deleteRestartBtn: '刪除並重新開始',
			saveDeleted: '🗑️ 存檔已刪除。',
			noSave: '目前沒有存檔。'
		},
		en: {
			guideTitle: '🏺 Egypt Adventures — How to Play',
			guideBody:
				'<p><strong>Goal:</strong> Explore <strong>40 steps</strong> across the desert map and defeat the BOSS at the end. Collect gear, awaken your bloodline, and survive the journey.</p>' +
				'<ul>' +
				'<li><strong>Move:</strong> Press Forward / Left / Right to advance one step; each button hints at what awaits that way (⚔️ Battle / 💀 Elite / 🏪 Trading Post / ❓ Event), so you can choose your path. Your choices affect later events.</li>' +
				'<li><strong>Battle:</strong> Press Spin — the first reel decides the effect (attack / skill / shield / bloodline / gold / enemy attack); repeating the same symbol builds a combo bonus. Enemies attack every 3 turns and the screen shows their next-hit estimate; the Flee button shows its success chance, and Speed toggles x1/x2/x3.</li>' +
				'<li><strong>Potions:</strong> When you fall, a potion is consumed automatically and revives you at full HP. You never use them manually.</li>' +
				'<li><strong>Class style:</strong> There is no class pick at the start — your equipped weapon decides your style (sword = melee, staff = arcane, bow = archery). Bloodline awakening confirms the style, which is where “Mage Exclusive” options come from. Bloodline awakening offers three same-rarity archetypes — Assault / Guardian / Swift — pick the one that fits your playstyle.</li>' +
				'<li><strong>Stats:</strong> HP is health, Stamina is an action resource, Shield absorbs damage first; the ⚡ number next to gear is its power score — higher is stronger.</li>' +
				'<li><strong>Saving:</strong> Press Save to store progress. Next time you open the page you will be asked whether to continue — your progress will not silently vanish. You can also Export Save as a JSON backup and Import it later.</li>' +
				'<li><strong>Objective & Codex:</strong> The panel above the map shows your current objective and next milestone. The 📖 Codex button (top right) tracks enemy/gear/bloodline collection and achievements across runs. Stele riddles must be answered by you, and some choices return a few steps later (Fate Echo).</li>' +
				'</ul>',
			guideStart: 'Start Adventure',
			saveFoundTitle: '📂 Previous Save Found',
			saveFoundBody: 'Continue your last adventure, or start over? Choosing New Game does not delete the save right away — it only disappears when you overwrite it with Save or delete it via Restart.',
			saveInfo: function (i) { return 'Level Lv.' + i.level + ' | Progress ' + i.steps + '/' + i.goal + ' | Gold ' + i.gold + ' | Saved ' + i.time; },
			continueBtn: 'Continue',
			newGameBtn: 'New Game',
			overwriteTitle: '⚠️ Overwrite Save?',
			overwriteBody: 'A save already exists. Saving will overwrite it and cannot be undone.',
			overwriteBtn: 'Overwrite',
			cancelBtn: 'Cancel',
			resetTitle: '🔄 Restart / Delete Save',
			resetBody: '“Delete Save” removes current progress only. “Delete & Restart” deletes the save and returns to a fresh start. Playthrough records and unlocks are kept.',
			deleteSaveBtn: 'Delete Save',
			deleteRestartBtn: 'Delete & Restart',
			saveDeleted: '🗑️ Save deleted.',
			noSave: 'There is no save yet.'
		},
		fr: {
			guideTitle: '🏺 Egypt Adventures — Comment jouer',
			guideBody:
				'<p><strong>Objectif :</strong> explorez <strong>40 cases</strong> dans le désert et battez le BOSS final. Récupérez de l’équipement, éveillez votre lignée et survivez au voyage.</p>' +
				'<ul>' +
				'<li><strong>Déplacement :</strong> Avant / Gauche / Droite avance d’une case ; chaque bouton indique ce qui attend dans cette direction (⚔️ Combat / 💀 Élite / 🏪 Comptoir / ❓ Événement). Vos choix influencent la suite.</li>' +
				'<li><strong>Combat :</strong> cliquez sur Tourner — le premier symbole décide de l’effet (attaque / compétence / bouclier / lignée / or / attaque ennemie) ; répéter le même symbole crée un bonus de combo. L’ennemi attaque tous les 3 tours avec une estimation des dégâts affichée ; le bouton Fuir montre sa chance de réussite, et Vitesse bascule x1/x2/x3.</li>' +
				'<li><strong>Potions :</strong> quand vous tombez, une potion est consommée automatiquement et vous ressuscite avec tous vos PV.</li>' +
				'<li><strong>Style de classe :</strong> aucun choix de classe au départ — votre arme décide du style (épée = mêlée, bâton = magie, arc = tir). L’éveil de lignée confirme ce style, d’où viennent les options « Exclusif Mage ». L’éveil propose trois archétypes de même rareté — Assaut / Gardien / Vif — choisissez selon votre style.</li>' +
				'<li><strong>Statistiques :</strong> PV = vie, Endurance = ressource d’action, Bouclier absorbe les dégâts en premier ; le nombre ⚡ près d’un équipement est sa puissance — plus il est élevé, mieux c’est.</li>' +
				'<li><strong>Sauvegarde :</strong> cliquez sur Sauvegarder. À la prochaine ouverture, on vous demandera si vous voulez continuer — votre progression ne disparaîtra pas en silence. Vous pouvez aussi exporter la sauvegarde en JSON et l’importer plus tard.</li>' +
				'<li><strong>Objectif & Codex :</strong> le panneau au-dessus de la carte montre l’objectif actuel et la prochaine étape. Le bouton 📖 Codex (en haut à droite) suit la collection d’ennemis/équipements/lignées et les succès entre les parties. Les énigmes de stèle se répondent vous-même, et certains choix reviennent quelques cases plus tard (Écho du destin).</li>' +
				'</ul>',
			guideStart: 'Commencer',
			saveFoundTitle: '📂 Sauvegarde précédente trouvée',
			saveFoundBody: 'Continuer votre dernière aventure ou recommencer ? Nouvelle partie ne supprime pas immédiatement la sauvegarde — elle ne disparaît que si vous l’écrasez ou la supprimez via Recommencer.',
			saveInfo: function (i) { return 'Niveau Nv.' + i.level + ' | Progression ' + i.steps + '/' + i.goal + ' | Or ' + i.gold + ' | Sauvegardé ' + i.time; },
			continueBtn: 'Continuer',
			newGameBtn: 'Nouvelle partie',
			overwriteTitle: '⚠️ Écraser la sauvegarde ?',
			overwriteBody: 'Une sauvegarde existe déjà. Sauvegarder l’écrasera définitivement.',
			overwriteBtn: 'Écraser',
			cancelBtn: 'Annuler',
			resetTitle: '🔄 Recommencer / Supprimer',
			resetBody: '« Supprimer » efface seulement la progression actuelle. « Supprimer et recommencer » efface la sauvegarde et repart de zéro. Les records et déblocages sont conservés.',
			deleteSaveBtn: 'Supprimer',
			deleteRestartBtn: 'Supprimer et recommencer',
			saveDeleted: '🗑️ Sauvegarde supprimée.',
			noSave: 'Aucune sauvegarde pour le moment.'
		}
	};

	function lang() {
		var l = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
		return TEXT[l] ? l : 'zh-TW';
	}
	function tx() { return TEXT[lang()]; }

	function closeModal() {
		var el = document.getElementById('batch1-modal-backdrop');
		if (el && el.parentNode) el.parentNode.removeChild(el);
		document.removeEventListener('keydown', onKey, true);
	}
	function onKey(e) {
		if (e.key === 'Escape') { e.preventDefault(); closeModal(); }
	}

	// buttons: [{label, primary, danger, focus, onClick}] — focus marks the safe default
	function showModal(title, bodyHtml, buttons) {
		closeModal();
		var backdrop = document.createElement('div');
		backdrop.id = 'batch1-modal-backdrop';
		backdrop.className = 'batch1-modal-backdrop';
		var btnHtml = buttons.map(function (b, i) {
			return '<button type="button" class="batch1-modal-btn' +
				(b.primary ? ' is-primary' : '') + (b.danger ? ' is-danger' : '') +
				'" data-idx="' + i + '">' + b.label + '</button>';
		}).join('');
		backdrop.innerHTML =
			'<div class="batch1-modal" role="dialog" aria-modal="true" aria-label="' + title.replace(/"/g, '') + '">' +
			'<h3 class="batch1-modal-title">' + title + '</h3>' +
			'<div class="batch1-modal-body">' + bodyHtml + '</div>' +
			'<div class="batch1-modal-actions">' + btnHtml + '</div></div>';
		document.body.appendChild(backdrop);
		document.addEventListener('keydown', onKey, true);
		backdrop.addEventListener('click', function (e) {
			if (e.target === backdrop) closeModal();
		});
		buttons.forEach(function (b, i) {
			var btn = backdrop.querySelector('[data-idx="' + i + '"]');
			if (!btn) return;
			btn.addEventListener('click', function () {
				closeModal();
				if (typeof b.onClick === 'function') b.onClick();
			});
			if (b.focus) setTimeout(function () { btn.focus(); }, 30);
		});
		return backdrop;
	}

	function saveInfoLine(game) {
		var info = (game && typeof game.getSaveInfo === 'function') ? game.getSaveInfo() : null;
		if (!info) return '';
		var time = info.timestamp ? new Date(info.timestamp).toLocaleString(lang()) : '—';
		return '<p class="batch1-save-info">' + tx().saveInfo({
			level: info.level != null ? info.level : '?',
			steps: info.steps != null ? info.steps : 0,
			goal: info.goal || 40,
			gold: info.gold != null ? info.gold : '?',
			time: time
		}) + '</p>';
	}

	function showGuide() {
		showModal(tx().guideTitle, tx().guideBody, [
			{ label: tx().guideStart, primary: true, focus: true, onClick: function () {
				try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) {}
			} }
		]);
	}

	function maybeShowOnboarding() {
		var seen = false;
		try { seen = localStorage.getItem(SEEN_KEY) === '1'; } catch (e) {}
		if (!seen) showGuide();
	}

	// On page load: if a save exists, ask continue vs new (never look vanished).
	// Returns true if the prompt was shown.
	function maybeShowSavePrompt(game, onContinue) {
		if (!game || typeof game.hasSaveGame !== 'function' || !game.hasSaveGame()) return false;
		var info = (typeof game.getSaveInfo === 'function') ? game.getSaveInfo() : null;
		if (!info || info.level == null) return false; // corrupted/legacy without level: leave to load flow
		showModal(tx().saveFoundTitle,
			saveInfoLine(game) + '<p>' + tx().saveFoundBody + '</p>',
			[
				{ label: tx().continueBtn, primary: true, focus: true, onClick: function () {
					if (typeof onContinue === 'function') onContinue();
				} },
				{ label: tx().newGameBtn, onClick: function () { maybeShowOnboarding(); } }
			]);
		return true;
	}

	function confirmOverwrite(game, onConfirm) {
		showModal(tx().overwriteTitle,
			saveInfoLine(game) + '<p>' + tx().overwriteBody + '</p>',
			[
				{ label: tx().cancelBtn, primary: true, focus: true },
				{ label: tx().overwriteBtn, danger: true, onClick: onConfirm }
			]);
	}

	function confirmReset(game) {
		if (!game || typeof game.hasSaveGame !== 'function' || !game.hasSaveGame()) {
			if (typeof showMessage === 'function') showMessage(tx().noSave);
			return;
		}
		showModal(tx().resetTitle,
			saveInfoLine(game) + '<p>' + tx().resetBody + '</p>',
			[
				{ label: tx().cancelBtn, primary: true, focus: true },
				{ label: tx().deleteSaveBtn, danger: true, onClick: function () {
					if (typeof game.clearSaveGame === 'function') game.clearSaveGame(true);
					if (typeof showMessage === 'function') showMessage(tx().saveDeleted);
				} },
				{ label: tx().deleteRestartBtn, danger: true, onClick: function () {
					if (typeof game.clearSaveGame === 'function') game.clearSaveGame(true);
					window.location.reload();
				} }
			]);
	}

	window.Batch1UI = {
		showGuide: showGuide,
		maybeShowOnboarding: maybeShowOnboarding,
		maybeShowSavePrompt: maybeShowSavePrompt,
		confirmOverwrite: confirmOverwrite,
		confirmReset: confirmReset,
		closeModal: closeModal
	};
})();
