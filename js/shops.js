// ===== Shops Module =====
// Handles shop-related functionality: black market, trading post

/**
 * Shops mixin - methods to be attached to Game prototype
 * Dependencies: showMessage (global), t (global - i18n),
 *               EquipmentSystem,
 *               cloneItem (from EnemyGenerator.js), Utils (from Utils.js),
 *               Config (from Config.js), DOMRefs (from DOMRefs.js)
 */
const ShopsMixin = {
	/**
	 * Black market shop - gambling-style equipment purchases
	 */
	blackMarket() {
		this.inShop = true;
		showMessage(t('blackMarketMet'));

		const panel = DOMRefs.blackmarketPanel;
		const itemsDiv = DOMRefs.blackmarketItems;
		if (!panel || !itemsDiv) {
			this.inShop = false;
			showMessage(t('blackMarketError'));
			return;
		}

		// Generate random offerings using centralized config
		const offers = [];
		for (let i = 0; i < Config.SHOP.BLACK_MARKET_ITEMS_COUNT; i++) {
			const r = EquipmentSystem.pickRarity(EquipmentSystem.DROP_WEIGHTS.blackMarket);
			const o = EquipmentSystem.generate(r, {
				difficulty: this.difficulty || 1, mapSteps: this.map_steps || 0,
				player: this.player, origin: 'black_market' });
			// Blind price inside the valuation band (0.85x-1.75x); trading-post
			// sell is 0.75x valuation, so buy->sell can never profit.
			o.price = EquipmentSystem.blackMarketPrice(o);
			offers.push(o);
		}

		// Display panel
		itemsDiv.innerHTML = '';
		panel._purchased = 0;

		const game = this;

		const discount = (this.merchantDiscount && this.merchantDiscount < 1) ? this.merchantDiscount : 1;
		offers.forEach((it, idx) => {
			if (discount < 1) it.price = Math.max(1, Math.floor(it.price * discount));
			const el = document.createElement('div');
			el.innerHTML = `<div style="margin-bottom:6px;"><strong>${typeof localizeTerm === 'function' ? localizeTerm(it.name) : it.name}</strong> (?) <br/>`+
				`${t('price')}: ${it.price} ${t('gold')}${discount < 1 ? ' (-20%)' : ''} <button class="bm-buy" data-idx="${idx}">${t('buy')}</button></div>`;
			itemsDiv.appendChild(el);
		});
		if (discount < 1) this.merchantDiscount = 1;

		panel.style.display = 'block';

		// Bind purchase buttons
		Array.from(itemsDiv.querySelectorAll('.bm-buy')).forEach(b => {
			b.addEventListener('click', () => {
				const idx = parseInt(b.getAttribute('data-idx'));
				if (panel._purchased >= Config.SHOP.BLACK_MARKET_MAX_PURCHASES) {
					showMessage(t('blackMarketLimit'));
					return;
				}
				const offer = offers[idx];
				if (!offer) return;
				if (game.player.gold < offer.price) {
					showMessage(t('notEnoughGold'));
					return;
				}

				// Deduct gold and add to inventory (no stat changes until equipped)
				game.player.gold -= offer.price;
				const bought = Object.assign({}, offer); delete bought.price;
				game.addItemToInventory(bought);
				showMessage(t('purchasedItemMsg', { name: typeof localizeTerm === 'function' ? localizeTerm(offer.name) : offer.name, price: offer.price, gold: game.player.gold }));

				panel._purchased += 1;
				b.textContent = t('purchased');
				b.disabled = true;
				game.updateStatus();

				if (panel._purchased >= Config.SHOP.BLACK_MARKET_MAX_PURCHASES) {
					showMessage(`${t('blackMarketLimit')} ${t('blackMarketEnd')}`);
					Array.from(itemsDiv.querySelectorAll('.bm-buy')).forEach(bb => { bb.disabled = true; });
				}
			});
		});

		// Close button
		const close = DOMRefs.closeBlackmarketBtn;
		if (close && !close._bmBound) {
			close._bmBound = true;
			close.addEventListener('click', () => {
				panel.style.display = 'none';
				game.inShop = false;
				showMessage(t('leaveBlackMarket'));
				DOMRefs.enableMovement();
				game.generateDirectionHints();
			});
		}

		// Disable movement to prevent context switching
		DOMRefs.disableMovement();
		this.updateStatus();
	},

	/**
	 * Trading post - buy supplies and sell equipment
	 */
	tradingPost() {
		this.inShop = true;
		showMessage(t('tradingPostFound'));
		showMessage(t('tradingPostDesc'));

		// Disable movement buttons
		DOMRefs.disableMovement();

		const game = this;

		// Create trading post panel
		const panel = document.createElement('div');
		panel.id = 'trading-post-panel';
		panel.className = 'trading-post-panel';
		panel.style.cssText = `
			position: fixed;
			top: 50%;
			left: 50%;
			transform: translate(-50%, -50%);
			background: linear-gradient(180deg, #fff9e6, #ffe4b3);
			border: 3px solid #d4a855;
			border-radius: 8px;
			padding: 12px;
			box-shadow: 0 8px 24px rgba(0,0,0,0.3);
			z-index: 100;
			width: 90vw;
			max-width: 450px;
			max-height: 85vh;
			overflow-y: auto;
		`;

		const _fmtShop = (s) => (typeof App !== 'undefined' && typeof App.replaceVisibleEmojis === 'function')
			? App.replaceVisibleEmojis(s) : s;
		const discount = (this.merchantDiscount && this.merchantDiscount < 1) ? this.merchantDiscount : 1;
		const pPotion = Math.max(1, Math.floor(500 * discount));
		const pFood = Math.max(1, Math.floor(40 * discount));
		const pFull = Math.max(1, Math.floor(80 * discount));
		if (discount < 1) this.merchantDiscount = 1;

		panel.innerHTML = _fmtShop(`
			<h2 style="color: #8b4513; margin: 0 0 12px 0; text-align: center; font-size: 1.3em;">🏪 ${t('tradingPostTitle')}</h2>

			<div style="background: #fff; padding: 8px; border-radius: 6px; margin-bottom: 10px;">
				<h3 style="margin: 0; color: #d4a855; font-size: 1em;">💰 ${t('yourGold')}: <span id="tp-gold">${this.player.gold}</span></h3>
			</div>

			<div style="background: #fff; padding: 8px; border-radius: 6px; margin-bottom: 10px;">
				<h3 style="margin: 0 0 8px 0; color: #2ecc71; font-size: 1em;">🛒 ${t('supplies')}</h3>
				<div style="display: flex; flex-direction: column; gap: 6px;">
					<div style="display: flex; justify-content: space-between; align-items: center; padding: 6px; background: #f8f8f8; border-radius: 4px; font-size: 0.9em;">
						<span>🧪 ${t('potionItem')}</span>
						<button class="tp-buy-btn" data-item="potion" data-price="${pPotion}" style="padding: 5px 10px; background: #2ecc71; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 16px; white-space: nowrap; touch-action: manipulation;">${pPotion} ${t('gold')}</button>
					</div>
					<div style="display: flex; justify-content: space-between; align-items: center; padding: 6px; background: #f8f8f8; border-radius: 4px; font-size: 0.85em;">
						<span>🍖 ${t('foodItem')}</span>
						<button class="tp-buy-btn" data-item="food" data-price="${pFood}" style="padding: 5px 10px; background: #2ecc71; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 16px; white-space: nowrap; touch-action: manipulation;">${pFood} ${t('gold')}</button>
					</div>
					<div style="display: flex; justify-content: space-between; align-items: center; padding: 6px; background: #f8f8f8; border-radius: 4px; font-size: 0.85em;">
						<span>💊 ${t('fullHealItem')}</span>
						<button class="tp-buy-btn" data-item="fullheal" data-price="${pFull}" style="padding: 5px 10px; background: #2ecc71; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 16px; white-space: nowrap; touch-action: manipulation;">${pFull} ${t('gold')}</button>
					</div>
				</div>
			</div>

			<div style="background: #fff; padding: 8px; border-radius: 6px; margin-bottom: 10px;">
				<h3 style="margin: 0 0 8px 0; color: #e74c3c; font-size: 1em;">💼 ${t('equipmentManagement')}</h3>
				<div id="tp-inventory" style="max-height: 180px; overflow-y: auto;">
					<!-- Equipment list will be dynamically generated -->
				</div>
			</div>

			<div style="text-align: center; margin-top: 10px;">
				<button id="tp-close" style="padding: 8px 20px; background: #95a5a6; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 1em;">${t('leaveStation')}</button>
			</div>
		`);

		document.body.appendChild(panel);

		// Generate inventory list
		const updateInventory = () => {
			const invDiv = document.getElementById('tp-inventory');
			if (!invDiv) return;

			// Build complete list including equipped and inventory items
			const equippedSlots = ['weapon', 'armor', 'amulet'];
			const equippedItems = [];
			equippedSlots.forEach(slot => {
				if (game.player.equipment[slot]) {
					equippedItems.push({ item: game.player.equipment[slot], slot: slot, isEquipped: true });
				}
			});

			const inventoryItems = game.player.inventory.map((item, idx) => ({ item, idx, isEquipped: false }));
			const allItems = [...equippedItems, ...inventoryItems];

			if (allItems.length === 0) {
				invDiv.innerHTML = `<div style="text-align: center; color: #999; padding: 20px;">${t('inventoryEmpty')}</div>`;
				return;
			}

			let html = '';
			allItems.forEach((entry) => {
				const item = entry.item;
				const isEquipped = entry.isEquipped;

				const basePrice = EquipmentSystem.sellPrice(item);
				const rarityColor = EquipmentSystem.rarityColor(item.rarity);
				// Equipped indicator
				const equippedBadge = isEquipped ?
					`<span style="background: #27ae60; color: white; padding: 1px 5px; border-radius: 3px; font-size: 0.7em; margin-left: 5px;">${t('equipped')}</span>` : '';

				// Data attribute: use slot for equipped, idx for inventory
				const dataAttr = isEquipped ? `data-slot="${entry.slot}"` : `data-idx="${entry.idx}"`;
				const nextEnhanceCost = EquipmentSystem.enhanceCost(item.enhanceLevel || 0);
				const nextEnhanceTarget = (item.enhanceLevel || 0) + 1;
				const nextEnhanceRate = Math.round(EquipmentSystem.enhanceRate(nextEnhanceTarget) * 100);
				const rarityText = (typeof game._getRarityText === 'function') ? game._getRarityText(item.rarity) : item.rarity;

				html += `
					<div style="display: flex; justify-content: space-between; align-items: center; padding: 6px; background: ${isEquipped ? '#e8f6e8' : '#f8f8f8'}; border-radius: 4px; margin-bottom: 5px; border-left: 3px solid ${rarityColor};">
						<div style="flex: 1; min-width: 0;">
							<div style="font-weight: bold; font-size: 0.9em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${typeof localizeTerm === 'function' ? localizeTerm(item.name) : item.name}${item.enhanceLevel ? ' +' + item.enhanceLevel : ''}${equippedBadge}</div>
							<div style="font-size: 0.75em; color: #666;">${rarityText}${item.isPyramid ? ' 🔺' : ''}</div>
						</div>
						<div style="display:flex; gap:6px; align-items:center;">
							<button class="tp-enhance-btn" ${dataAttr} style="padding: 5px 10px; background: #f39c12; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 14px; white-space: nowrap; touch-action: manipulation;" title="${nextEnhanceRate}%">${t('enhanceBtn')} (${nextEnhanceCost}, ${nextEnhanceRate}%)</button>
							${isEquipped ? '' : `<button class="tp-sell-btn" data-idx="${entry.idx}" data-price="${basePrice}" style="padding: 5px 10px; background: #e74c3c; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 14px; white-space: nowrap; touch-action: manipulation;">${t('sellBtn')} ${basePrice}</button>`}
						</div>
					</div>
				`;
			});
			invDiv.innerHTML = _fmtShop(html);

			// Bind sell buttons
			Array.from(invDiv.querySelectorAll('.tp-sell-btn')).forEach(btn => {
				btn.addEventListener('click', () => {
					const idx = parseInt(btn.getAttribute('data-idx'));
					const price = parseInt(btn.getAttribute('data-price'));
					const item = game.player.inventory[idx];

					if (item) {
						game.player.inventory.splice(idx, 1);
						game.player.gold += price;
						showMessage(`${t('soldItem')} ${typeof localizeTerm === 'function' ? localizeTerm(item.name) : item.name}, ${t('obtainedGold')} ${price} ${t('gold')}.`);
						document.getElementById('tp-gold').textContent = game.player.gold;
						updateInventory();
						game.updateStatus();
					}
				});
			});

			// Bind enhance buttons
			Array.from(invDiv.querySelectorAll('.tp-enhance-btn')).forEach(btn => {
				btn.addEventListener('click', () => {
					const slot = btn.getAttribute('data-slot');
					const idx = btn.getAttribute('data-idx');
					let item;
					if (slot) {
						item = game.player.equipment[slot];
					} else {
						item = game.player.inventory[parseInt(idx)];
					}
					if (!item) return;

					const currentLevel = item.enhanceLevel || 0;
					const targetLevel = currentLevel + 1;
					const cost = EquipmentSystem.enhanceCost(currentLevel);
					if (game.player.gold < cost) {
						showMessage(`❌ ${t('notEnoughGold')}（${t('enhanceBtn')} ${cost} ${t('gold')}）`);
						return;
					}
					game.player.gold -= cost;
					document.getElementById('tp-gold').textContent = game.player.gold;
					const success = Math.random() < EquipmentSystem.enhanceRate(targetLevel);
					// Stateful stats before, so an equipped amulet's luck/hp delta
					// is synced to the player exactly once.
					const stateful = ['luck_gold','luck_combat','max_hp_bonus','stamina_bonus','mana_bonus'];
					const before = {}; stateful.forEach(k => { before[k] = Number(item[k]) || 0; });
					item.enhanceLevel = success ? targetLevel : Math.max(0, currentLevel - 1);
					EquipmentSystem.syncItemStats(item); // main stat only, no cross-slot stats
					if (slot && item._appliedStats) {
						stateful.forEach(k => {
							const d = (Number(item[k]) || 0) - before[k];
							if (!d) return;
							item._appliedStats[k] = (item._appliedStats[k] || 0) + d;
							if (k === 'luck_gold') game.player.luck_gold = Math.max(0, (game.player.luck_gold || 0) + d);
							if (k === 'luck_combat') game.player.luck_combat = Math.max(0, (game.player.luck_combat || 0) + d);
							if (k === 'max_hp_bonus') { game.player.max_hp = Math.max(1, (game.player.max_hp || 100) + d); game.player.hp = Math.min(game.player.max_hp, game.player.hp); }
							if (k === 'stamina_bonus') { game.player.max_stamina = Math.max(1, (game.player.max_stamina || 50) + d); game.player.stamina = Math.min(game.player.max_stamina, game.player.stamina); }
							if (k === 'mana_bonus') { game.player.max_mana = Math.max(0, (game.player.max_mana || 0) + d); game.player.mana = Math.min(game.player.max_mana, game.player.mana || 0); }
						});
					}
					showMessage(t(success ? 'enhanceSuccessMsg' : 'enhanceFailedMsg',
						{ name: typeof localizeTerm === 'function' ? localizeTerm(item.name) : item.name,
						  level: item.enhanceLevel, cost, gold: game.player.gold }));
					updateInventory();
					game.updateStatus();
				});
			});
		};

		updateInventory();

		// Bind purchase buttons
		Array.from(panel.querySelectorAll('.tp-buy-btn')).forEach(btn => {
			btn.addEventListener('click', () => {
				const item = btn.getAttribute('data-item');
				const price = parseInt(btn.getAttribute('data-price'));

				if (game.player.gold >= price) {
					game.player.gold -= price;

					if (item === 'potion') {
						game.player.potions += 1;
						showMessage(t('boughtSupplyMsg', { label: t('boughtPotion'), price, gold: game.player.gold }));
					} else if (item === 'food') {
						const mapMultiplier = Math.pow(2, game.difficulty - 1);
						const hpGain = Math.floor(30 * mapMultiplier);
						const staminaGain = Math.floor(15 * mapMultiplier);
						game.player.hp = Math.min(game.player.max_hp, game.player.hp + hpGain);
						game.player.stamina = Math.min(game.player.max_stamina, game.player.stamina + staminaGain);
						showMessage(t('boughtFoodMsg', { label: t('boughtFood'), hp: hpGain, stamina: staminaGain, price, gold: game.player.gold }));
					} else if (item === 'fullheal') {
						game.player.hp = game.player.max_hp;
						game.player.stamina = game.player.max_stamina;
						showMessage(t('boughtSupplyMsg', { label: t('fullRestore'), price, gold: game.player.gold }));
					}

					document.getElementById('tp-gold').textContent = game.player.gold;
					game.updateStatus();
				} else {
					showMessage(t('notEnoughGoldShop'));
				}
			});
		});

		// Close button
		const closeBtn = document.getElementById('tp-close');
		if (closeBtn) {
			closeBtn.addEventListener('click', () => {
				game.inShop = false;
				document.body.removeChild(panel);
				showMessage(t('leftStation'));
				DOMRefs.enableMovement();
				game.generateDirectionHints();
			});
		}
	}
};
