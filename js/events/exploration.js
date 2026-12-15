// Exploration Events - Discovery, loot, and exploration encounters
// Called with Game instance as `this`
// Dependencies: Utils (from Utils.js)

const ExplorationEvents = {
    buried_treasure: {
        weight: 6,
        handler() {
            showMessage(t('buriedTreasureFound'));
            const outcomes = [
                { type: 'jackpot', weight: 25, name: '滿載黃金' },
                { type: 'good', weight: 35, name: '不錯的收穫' },
                { type: 'poor', weight: 30, name: '少量金幣' },
                { type: 'nothing', weight: 10, name: '空罐或風化' }
            ];
            const result = Utils.pickWeightedOutcome(outcomes);

            if (result.type === 'jackpot') {
                const baseGold = 200 + Math.floor(Math.random() * 300);
                const finalGold = Math.floor(baseGold * (1 + 0.15 * this.player.luck_gold));
                this.player.gold += finalGold;
                showMessage(`${t('treasureJackpot')} ${finalGold} ${t('goldCoins')}`);
                if (this.player.luck_gold > 0) {
                    showMessage(`${t('goldLuckBonus')} +${Math.floor(baseGold * 0.15 * this.player.luck_gold)}）`);
                }
            } else if (result.type === 'good') {
                const baseGold = 80 + Math.floor(Math.random() * 120);
                const finalGold = Math.floor(baseGold * (1 + 0.15 * this.player.luck_gold));
                this.player.gold += finalGold;
                showMessage(`${t('treasureGood')} ${finalGold} ${t('goldCoins')}`);
            } else if (result.type === 'poor') {
                const gold = 20 + Math.floor(Math.random() * 40);
                this.player.gold += gold;
                showMessage(`${t('treasurePoor')} ${gold} ${t('goldCoins')}`);
            } else {
                const rnd = Math.random();
                if (rnd < 0.5) {
                    showMessage(t('treasureEmpty'));
                } else {
                    showMessage(t('treasureDecayed'));
                }
            }
        }
    },

    dead_traveler: {
        weight: 6,
        handler() {
            showMessage(t('deadTravelerFound'));
            const outcomes = [
                { type: 'equipment', weight: 40, name: '裝備' },
                { type: 'gold_and_item', weight: 20, name: '金幣與物品' },
                { type: 'gold', weight: 25, name: '金幣' },
                { type: 'nothing', weight: 15, name: '一無所獲' }
            ];
            const result = Utils.pickWeightedOutcome(outcomes);

            if (result.type === 'equipment') {
                const item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
                const rarities = ['common', 'rare', 'excellent', 'epic', 'legendary'];
                const rarityWeights = [70, 20, 6, 3, 1];
                let totalW = rarityWeights.reduce((s,w) => s + w, 0);
                let rr = Math.random() * totalW;
                let acc = 0;
                let rarity = 'common';
                for (let i = 0; i < rarities.length; i++) {
                    acc += rarityWeights[i];
                    if (rr < acc) { rarity = rarities[i]; break; }
                }
                const newItem = Object.assign({}, item, { rarity });
                this.addItemToInventory(newItem);
            } else if (result.type === 'gold_and_item') {
                const gold = 50 + Math.floor(Math.random() * 100);
                this.player.gold += gold;
                const item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
                const newItem = Object.assign({}, item, { rarity: 'common' });
                showMessage(`💰 你找到了 ${gold} 金幣。`);
                this.addItemToInventory(newItem);
            } else if (result.type === 'gold') {
                const gold = 30 + Math.floor(Math.random() * 70);
                this.player.gold += gold;
                showMessage(`💰 你在遺體旁找到了 ${gold} 金幣。`);
            } else {
                const rnd = Math.random();
                if (rnd < 0.4) {
                    showMessage('🕊️ 你為旅人默哀，但身上已經沒有任何有價值的東西了。');
                } else if (rnd < 0.7) {
                    showMessage('💨 遺體和裝備都已被風沙侵蝕，無法使用。');
                } else {
                    showMessage('🦂 遺體周圍有毒蠍的痕跡，你謹慎地離開了，什麼也沒拿。');
                    const damage = 5;
                    this.player.hp = Math.max(1, this.player.hp - damage);
                    showMessage(`（小心離開時受到輕傷 -${damage} HP）`);
                }
            }
        }
    },

    ancient_shrine: {
        weight: 5,
        handler() {
            showMessage('🛕 你發現了一座古老的神殿廢墟...');
            const outcomes = [
                { type: 'blessing', weight: 35 },
                { type: 'treasure', weight: 25 },
                { type: 'curse', weight: 20 },
                { type: 'trap', weight: 20 }
            ];
            const result = Utils.pickWeightedOutcome(outcomes);

            if (result.type === 'blessing') {
                const blessings = [
                    { type: 'hp', value: 30 },
                    { type: 'stamina', value: 20 },
                    { type: 'luck_combat', value: 2 },
                    { type: 'luck_gold', value: 2 }
                ];
                const blessing = blessings[Math.floor(Math.random() * blessings.length)];

                const mapMultiplier = Utils.getMapMultiplier(this.difficulty);
                if (blessing.type === 'hp') {
                    const hpValue = Math.floor(blessing.value * mapMultiplier);
                    this.player.max_hp += hpValue;
                    this.player.hp = Math.min(this.player.max_hp, this.player.hp + hpValue);
                    showMessage(`✨ 神殿的祝福降臨！最大HP +${hpValue}`);
                } else if (blessing.type === 'stamina') {
                    const staminaValue = Math.floor(blessing.value * mapMultiplier);
                    this.player.max_stamina += staminaValue;
                    this.player.stamina = Math.min(this.player.max_stamina, this.player.stamina + staminaValue);
                    showMessage(`${t('shrineBlessing')} +${staminaValue}`);
                } else if (blessing.type === 'luck_combat') {
                    const luckValue = Math.floor(blessing.value * mapMultiplier);
                    this.player.luck_combat += luckValue;
                    showMessage(`✨ 神殿的祝福降臨！戰鬥幸運 +${luckValue}`);
                } else if (blessing.type === 'luck_gold') {
                    const luckValue = Math.floor(blessing.value * mapMultiplier);
                    this.player.luck_gold += luckValue;
                    showMessage(`✨ 神殿的祝福降臨！金幣幸運 +${luckValue}`);
                }
            } else if (result.type === 'treasure') {
                const gold = 100 + Math.floor(Math.random() * 200);
                this.player.gold += gold;
                showMessage(`💎 你在神殿中找到了古老的寶藏！獲得 ${gold} 金幣。`);
            } else if (result.type === 'curse') {
                const curses = [
                    '你觸碰了詛咒的雕像，感到身體虛弱。',
                    '神殿的詛咒纏繞著你...',
                    '你不小心打擾了亡靈的安息。'
                ];
                showMessage(`⚠️ ${curses[Math.floor(Math.random() * curses.length)]}`);
                const damage = 15 + Math.floor(Math.random() * 15);
                this.player.hp = Math.max(1, this.player.hp - damage);
                showMessage(`受到詛咒傷害 -${damage} HP`);
            } else {
                showMessage('💥 你觸發了古老的陷阱！');
                const damage = 20 + Math.floor(Math.random() * 20);
                this.player.hp = Math.max(1, this.player.hp - damage);
                showMessage(`陷阱造成 ${damage} 點傷害！`);
            }
        }
    },

    ancient_ruins: {
        weight: 5,
        handler() {
            showMessage('🏛️ 你發現了一處古代遺跡...');
            const outcomes = [
                { type: 'artifact', weight: 25 },
                { type: 'inscription', weight: 30 },
                { type: 'trap', weight: 25 },
                { type: 'guardian', weight: 20 }
            ];
            const result = Utils.pickWeightedOutcome(outcomes);

            if (result.type === 'artifact') {
                const item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
                const rarityRoll = Math.random();
                let rarity = 'common';
                if (rarityRoll < 0.15) rarity = 'epic';
                else if (rarityRoll < 0.45) rarity = 'rare';
                const newItem = Object.assign({}, item, { rarity });
                this.addItemToInventory(newItem);
            } else if (result.type === 'inscription') {
                const mapMultiplier = Utils.getMapMultiplier(this.difficulty);
                const xp = Math.floor((40 + Math.floor(Math.random() * 60)) * mapMultiplier);
                this.addXP(xp);
                showMessage(`📜 你研究了遺跡上的銘文，獲得了古老的知識。經驗值 +${xp}`);
            } else if (result.type === 'trap') {
                showMessage('💥 你觸發了遺跡的守護機關！');
                const damage = 15 + Math.floor(Math.random() * 25);
                this.player.hp = Math.max(1, this.player.hp - damage);
                showMessage(`受到 ${damage} 點傷害！`);
            } else if (result.type === 'guardian') {
                showMessage('⚔️ 遺跡的守護者甦醒了！');
                showMessage('💀 一個強大的精英敵人向你發起攻擊！');
                this.battle('elite');
            }
        }
    },

    nomad_camp: {
        weight: 5,
        handler() {
            showMessage('⛺ 你遇到了一個遊牧民族的營地...');
            const outcomes = [
                { type: 'healing', weight: 35 },
                { type: 'trade_items', weight: 30 },
                { type: 'quest', weight: 25 },
                { type: 'hostile', weight: 10 }
            ];
            const result = Utils.pickWeightedOutcome(outcomes);

            if (result.type === 'healing') {
                const mapMultiplier = Utils.getMapMultiplier(this.difficulty);
                const hpGain = Math.floor(40 * mapMultiplier);
                const staminaGain = Math.floor(25 * mapMultiplier);
                showMessage('🏕️ 遊牧民熱情地接待了你，提供食物和休息。');
                this.player.hp = Math.min(this.player.max_hp, this.player.hp + hpGain);
                this.player.stamina = Math.min(this.player.max_stamina, this.player.stamina + staminaGain);
                showMessage(`HP +${hpGain}，體力 +${staminaGain}`);
            } else if (result.type === 'trade_items') {
                const item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
                const newItem = Object.assign({}, item, { rarity: 'common' });
                this.addItemToInventory(newItem);
            } else if (result.type === 'quest') {
                const mapMultiplier = Utils.getMapMultiplier(this.difficulty);
                const xp = Math.floor((30 + Math.floor(Math.random() * 40)) * mapMultiplier);
                const gold = 40 + Math.floor(Math.random() * 60);
                this.addXP(xp);
                this.player.gold += gold;
                showMessage('📖 遊牧民告訴你關於沙漠的古老傳說和秘密。');
                showMessage(`獲得 ${xp} 經驗值和 ${gold} 金幣。`);
            } else {
                showMessage('⚔️ 這個部落對外來者不友善！');
                this.battle('monster');
            }
        }
    }
};

// Register with EventRegistry
EventRegistry.register(ExplorationEvents);
