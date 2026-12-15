// Story Events - Narrative encounters with gods, strangers, and complex scenarios
// Called with Game instance as `this`
// Dependencies: Utils (from Utils.js)

const StoryEvents = {
    egyptian_god: {
        weight: 4,
        handler() {
            showMessage('遇到古埃及神祇，獲得祝福或詛咒（隨機）。');
            if (Math.random() < 0.5) {
                let g = 50;
                if (this.player.luck_gold > 0) {
                    const finalG = Math.floor(g * (1 + 0.1 * this.player.luck_gold));
                    this.player.gold += finalG;
                    showMessage(`獲得祝福：金幣 +${finalG}（含金幣幸運加成 x${this.player.luck_gold}）。`);
                    this.player.luck_gold = Math.max(0, this.player.luck_gold - 1);
                    showMessage(`金幣幸運 -1（剩餘 ${this.player.luck_gold}）。`);
                } else {
                    this.player.gold += g;
                    showMessage('獲得祝福：金幣 +50');
                }
            } else {
                this.player.hp = Math.max(1, this.player.hp - 15);
                showMessage(`受到神祇詛咒：HP -15（目前 ${this.player.hp}/${this.player.max_hp}）`);
            }
        }
    },

    mysterious_stranger: {
        weight: 4,
        handler() {
            showMessage('👤 一個神秘的陌生人從沙丘後出現...');
            const outcomes = [
                { type: 'gift', weight: 40 },
                { type: 'prophecy', weight: 35 },
                { type: 'curse', weight: 25 }
            ];
            const result = Utils.pickWeightedOutcome(outcomes);

            if (result.type === 'gift') {
                const giftType = Math.random();
                if (giftType < 0.4) {
                    const gold = 80 + Math.floor(Math.random() * 120);
                    this.player.gold += gold;
                    showMessage(`${t('strangerGiftGold')} ${gold} ${t('strangerDisappear')}`);
                } else if (giftType < 0.7) {
                    this.player.potions += 2;
                    showMessage(t('strangerGiftPotions'));
                } else {
                    const item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
                    const newItem = Object.assign({}, item, { rarity: 'rare' });
                    this.player.inventory.push(newItem);
                    showMessage(`${t('strangerGiftItem')} ${this.formatItem(newItem)} ${t('strangerSmoke')}`);
                }
            } else if (result.type === 'prophecy') {
                const mapMultiplier = Utils.getMapMultiplier(this.difficulty);
                showMessage(t('strangerProphecy'));
                const prophecies = [
                    { text: t('prophecyCombat'), buff: 'combat' },
                    { text: t('prophecyGold'), buff: 'gold' },
                    { text: t('prophecyDefense'), buff: 'defense' }
                ];
                const prophecy = prophecies[Math.floor(Math.random() * prophecies.length)];
                showMessage(prophecy.text);

                if (prophecy.buff === 'combat') {
                    const luckValue = Math.floor(3 * mapMultiplier);
                    this.player.luck_combat += luckValue;
                    showMessage(`${t('combatLuck')} +${luckValue}`);
                } else if (prophecy.buff === 'gold') {
                    const luckValue = Math.floor(3 * mapMultiplier);
                    this.player.luck_gold += luckValue;
                    showMessage(`${t('goldLuck')} +${luckValue}`);
                } else if (prophecy.buff === 'defense') {
                    const shieldValue = Math.floor(30 * mapMultiplier);
                    this.player.shield += shieldValue;
                    showMessage(`${t('gainShield')} +${shieldValue}`);
                }
            } else if (result.type === 'curse') {
                showMessage(t('strangerCurse'));
                const curseType = Math.random();
                if (curseType < 0.5) {
                    const goldLoss = Math.min(this.player.gold, 50 + Math.floor(Math.random() * 100));
                    this.player.gold -= goldLoss;
                    showMessage(`${t('curseGoldLoss')} -${goldLoss}！`);
                } else {
                    const damage = 20 + Math.floor(Math.random() * 20);
                    this.player.hp = Math.max(1, this.player.hp - damage);
                    showMessage(`${t('curseHpLoss')} -${damage} HP！`);
                }
            }
        }
    },

    lost_merchant: {
        weight: 4,
        handler() {
            showMessage('🐪 你遇到一支迷失的商隊！');
            showMessage('商隊領隊焦急地說：「我們在沙漠中迷路了，你能幫助我們找到出路嗎？」');

            const outcomes = [
                { type: 'help', weight: 60 },
                { type: 'trade', weight: 40 }
            ];
            const result = Utils.pickWeightedOutcome(outcomes);

            if (result.type === 'help') {
                showMessage('📍 你憑藉經驗，為商隊指出正確的方向！');
                showMessage('💡 提示：在沙漠中，向前方通常能找到更多機會...');

                const goldReward = Math.floor(150 * this.difficulty * (1 + Math.random() * 0.5));
                this.player.gold += goldReward;

                showMessage(`✨ 商隊感激不盡！獲得 ${goldReward} 金幣`);
            } else {
                showMessage('🛒 商隊願意與你進行特殊交易！');
                this.merchantDiscount = 0.8;
                showMessage('💰 商隊給你一張八折憑證：下次在商店或黑市購物時自動八折。');
            }
        }
    },

    cursed_shrine: {
        weight: 4,
        handler() {
            showMessage('⚠️ 你發現一座散發著不祥氣息的神殿！');
            showMessage('神殿內部傳來陣陣低語...這裡可能藏著寶藏，也可能充滿危險。');

            const outcomes = [
                { type: 'treasure', weight: 35 },
                { type: 'battle', weight: 30 },
                { type: 'curse', weight: 20 },
                { type: 'blessing', weight: 15 }
            ];
            const result = Utils.pickWeightedOutcome(outcomes);

            if (result.type === 'treasure') {
                showMessage('💎 你小心翼翼地探索神殿，找到了一個寶箱！');
                const goldReward = Math.floor(200 * this.difficulty * (1 + Math.random()));
                this.player.gold += goldReward;

                if (Math.random() < 0.7) {
                    const quality = Math.random() < 0.3 ? 'epic' : 'rare';
                    const item = generateItem(quality, this.difficulty);
                    this.player.inventory.push(item);
                    showMessage(`✨ 獲得 ${goldReward} 金幣 和 ${item.name}（${(typeof this._getRarityText === 'function') ? this._getRarityText(item.rarity) : item.rarity}）！`);
                } else {
                    showMessage(`✨ 獲得 ${goldReward} 金幣！`);
                }
            } else if (result.type === 'battle') {
                showMessage('⚔️ 神殿守護者甦醒了！準備戰鬥！');
                showMessage('💀 這是一個強大的精英敵人...');
                this.battle('elite');
            } else if (result.type === 'curse') {
                showMessage('🌑 你觸發了神殿的詛咒！');
                const curseEffects = [
                    { type: 'hp', desc: '生命力流失' },
                    { type: 'stamina', desc: '體力虛弱' },
                    { type: 'gold', desc: '財富流失' }
                ];
                const curse = curseEffects[Math.floor(Math.random() * curseEffects.length)];

                if (curse.type === 'hp') {
                    const hpLoss = Math.floor(this.player.max_hp * 0.2);
                    this.player.hp = Math.max(1, this.player.hp - hpLoss);
                    showMessage(`⚠️ ${curse.desc}！HP -${hpLoss}`);
                } else if (curse.type === 'stamina') {
                    const staminaLoss = Math.floor(this.player.max_stamina * 0.3);
                    this.player.stamina = Math.max(0, this.player.stamina - staminaLoss);
                    showMessage(`⚠️ ${curse.desc}！體力 -${staminaLoss}`);
                } else {
                    const goldLoss = Math.floor(this.player.gold * 0.15);
                    this.player.gold = Math.max(0, this.player.gold - goldLoss);
                    showMessage(`⚠️ ${curse.desc}！失去 ${goldLoss} 金幣`);
                }
                showMessage('💡 建議：前往綠洲或休息站恢復狀態...');
            } else {
                showMessage('✨ 神殿中傳來神秘的光芒...');
                showMessage('🌟 這是古老神祇的祝福！');

                const blessings = [
                    { type: 'stats', desc: '力量提升' },
                    { type: 'luck', desc: '幸運加持' },
                    { type: 'heal', desc: '完全治癒' }
                ];
                const blessing = blessings[Math.floor(Math.random() * blessings.length)];

                if (blessing.type === 'stats') {
                    const blessXp = 60;
                    this.addXP(blessXp);
                    showMessage(`⚡ ${blessing.desc}！經驗值 +${blessXp}`);
                } else if (blessing.type === 'luck') {
                    this.player.luck_combat += 2;
                    this.player.luck_gold += 2;
                    showMessage(`🍀 ${blessing.desc}！戰鬥幸運 +2，金幣幸運 +2`);
                } else {
                    this.player.hp = this.player.max_hp;
                    this.player.stamina = this.player.max_stamina;
                    const hpBonus = Math.floor(30 * Utils.getMapMultiplier(this.difficulty));
                    this.player.max_hp += hpBonus;
                    this.player.hp = this.player.max_hp;
                    showMessage(`💚 ${blessing.desc}！HP和體力完全恢復，最大HP +${hpBonus}`);
                }
            }
        }
    },

    bandit_ambush: {
        weight: 6,
        handler() {
            showMessage('⚔️ 一群沙漠強盜突然出現，包圍了你！');
            showMessage('💰 強盜頭目：「識相的話，留下一半金幣，否則別想活著離開！」');

            const hasGold = this.player.gold >= 100 * this.difficulty;

            if (!hasGold) {
                showMessage('強盜們發現你身無分文，憤怒地發動攻擊！');
                this.battle('elite');
                return;
            }

            const outcomes = [
                { type: 'negotiate', weight: 25 },
                { type: 'fight', weight: 40 },
                { type: 'escape', weight: 20 },
                { type: 'intimidate', weight: 15 }
            ];
            const result = Utils.pickWeightedOutcome(outcomes);

            if (result.type === 'negotiate') {
                const payment = Math.floor(this.player.gold * 0.4);
                this.player.gold -= payment;
                showMessage(`💰 你決定支付 ${payment} 金幣作為「通行費」...`);
                showMessage('🤝 強盜們拿到錢後滿意地離開了。');
                showMessage('📍 臨走前，強盜頭目指向一個方向：「那邊有個好地方，算是給你的情報。」');
                this.player.banditInfo = 2;
                showMessage('🗺️ 獲得「強盜情報」：接下來2次移動有更高機率遇到好事件！');
            } else if (result.type === 'fight') {
                showMessage('⚔️ 你決定與強盜戰鬥！');
                showMessage('💡 戰鬥提示：擊敗強盜可獲得他們搶奪的財寶！');
                this.player.banditsLoot = Math.floor(300 * this.difficulty * (1 + Math.random()));
                this.battle('elite');
            } else if (result.type === 'escape') {
                showMessage('💨 你趁強盜不注意，成功逃脫了！');
                const goldLoss = Math.floor(this.player.gold * 0.15);
                this.player.gold -= goldLoss;
                showMessage(`⚠️ 逃跑時掉落了 ${goldLoss} 金幣...`);
                showMessage('💡 提示：繼續向前方探索，尋找安全的地方。');
            } else {
                showMessage('😎 你展示了你的實力和裝備...');
                showMessage('💪 強盜們被你的氣勢震懾，不敢輕舉妄動！');

                if (Math.random() < 0.6) {
                    showMessage('🏃 強盜們嚇得落荒而逃！');
                    const foundGold = Math.floor(150 * this.difficulty * (1 + Math.random() * 0.5));
                    this.player.gold += foundGold;
                    showMessage(`✨ 你在強盜營地找到 ${foundGold} 金幣！`);
                } else {
                    showMessage('⚔️ 強盜頭目不服，向你發起挑戰！');
                    this.battle('elite');
                }
            }
        }
    },

    ancient_puzzle: {
        weight: 5,
        handler() {
            showMessage('🧩 你發現了一座古老的石碑，上面刻滿了象形文字...');
            showMessage('這似乎是某種謎題，破解它可能會獲得獎勵。');

            const puzzles = [
                {
                    question: '「太陽從何處升起？」',
                    answers: ['東方', '西方', '南方', '北方'],
                    correct: 0,
                    hint: '（前方通常代表東方，是太陽升起的方向）'
                },
                {
                    question: '「三個神祇守護金字塔，何者掌管冥界？」',
                    answers: ['拉（Ra）', '阿努比斯（Anubis）', '荷魯斯（Horus）', '伊西斯（Isis）'],
                    correct: 1,
                    hint: '（阿努比斯是死神和木乃伊之神）'
                },
                {
                    question: '「沙漠中最珍貴的資源是什麼？」',
                    answers: ['黃金', '寶石', '水源', '武器'],
                    correct: 2,
                    hint: '（綠洲是沙漠旅者的救命之地）'
                }
            ];

            const puzzle = puzzles[Math.floor(Math.random() * puzzles.length)];
            showMessage(`📜 石碑上的問題：${puzzle.question}`);
            showMessage(`💡 提示：${puzzle.hint}`);

            const luckBonus = this.player.luck_gold * 0.05;
            const successChance = 0.6 + luckBonus;
            const success = Math.random() < successChance;

            if (success) {
                showMessage(`✅ 你憑藉智慧破解了謎題！答案是：${puzzle.answers[puzzle.correct]}`);
                showMessage('🌟 石碑發出金色光芒，地面出現一個寶箱！');

                const goldReward = Math.floor(250 * this.difficulty * (1 + Math.random()));
                this.player.gold += goldReward;

                const quality = Math.random() < 0.4 ? 'epic' : 'excellent';
                const item = generateItem(quality, this.difficulty);
                this.player.inventory.push(item);

                this.player.luck_combat += 1;
                this.player.luck_gold += 1;

                showMessage(`🎁 獲得：${goldReward} 金幣、${item.name}（${(typeof this._getRarityText === 'function') ? this._getRarityText(item.rarity) : item.rarity}）`);
                showMessage('📚 智慧提升：戰鬥幸運 +1，金幣幸運 +1');
                showMessage('💡 解謎心得：保持探索精神，向不同方向前進會有不同發現！');
            } else {
                showMessage('❌ 謎題太過複雜，你無法解開...');
                showMessage('⚠️ 石碑發出紅光，觸發了防禦機制！');

                const trapDamage = Math.floor(20 + Math.random() * 20);
                this.player.hp = Math.max(1, this.player.hp - trapDamage);

                showMessage(`💥 陷阱造成 ${trapDamage} 點傷害！${this.player.shield > 0 ? '（謎題傷害無法被護盾抵擋）' : ''}`);
                showMessage('💡 建議：提升幸運值可以增加解謎成功率。');
            }
        }
    },

    cursed_tomb: {
        weight: 5,
        handler() {
            showMessage('⚰️ 你發現了一座被詛咒的古墓...');
            showMessage('💀 墓碑上寫著：「財富與死亡共存於此」');
            const choices = [
                { id: 'enter_tomb', label: '勇敢進入古墓（可能得寶、受傷或遇守衛）', weight: 40 },
                { id: 'leave_offering', label: '留下供品後離開（50金幣）', weight: 30 }
            ];
            this.showChoicePanel(
                '被詛咒的古墓',
                choices,
                (choiceId) => {
                    if (choiceId === 'enter_tomb') {
                        showMessage('🚪 你推開沉重的石門...');
                        const tombRoll = Math.random();
                        if (tombRoll < 0.3) {
                            showMessage('💎 你找到了法老王的寶藏室！');
                            const gold = 300 + Math.floor(Math.random() * 300);
                            this.player.gold += gold;
                            showMessage(`💰 獲得巨額金幣：${gold}！`);
                            
                            const itemCount = 2 + Math.floor(Math.random() * 2);
                            for (let i = 0; i < itemCount; i++) {
                                const rarity = Math.random() < 0.4 ? 'epic' : 'excellent';
                                const item = generateItem(rarity, this.difficulty);
                                this.player.inventory.push(item);
                                showMessage(`⚔️ 獲得：${this.formatItem(item)}！`);
                            }
                            showMessage('✨ 你成功避開了所有陷阱！', { skipBanner: true });
                        } else if (tombRoll < 0.6) {
                            showMessage('⚠️ 你觸發了古墓機關！');
                            const damage = 40 + Math.floor(Math.random() * 30);
                            this.player.hp = Math.max(1, this.player.hp - damage);
                            showMessage(`受到 ${damage} 點傷害！`);
                            
                            showMessage('但你還是找到了一些寶物...');
                            const gold = 150 + Math.floor(Math.random() * 200);
                            this.player.gold += gold;
                            showMessage(`💰 獲得 ${gold} 金幣。`);
                            
                            const item = generateItem('rare', this.difficulty);
                            this.player.inventory.push(item);
                            showMessage(`⚔️ 獲得：${this.formatItem(item)}`);
                        } else {
                            showMessage('👻 古墓守衛被喚醒了！');
                            showMessage('💀 不死生物向你襲來！');
                            this.battle('elite');
                            return;
                        }
                        this.updateStatus();
                        this.generateDirectionHints();
                    } else if (choiceId === 'leave_offering') {
                        if (this.player.gold >= 50) {
                            this.player.gold -= 50;
                            showMessage('🙏 你留下供品以示敬意（金幣 -50）...');
                            showMessage('✨ 亡靈接受了你的供奉！');
                            
                            
                            const xp = 80 + Math.floor(Math.random() * 80);
                            this.addXP(xp);
                            showMessage(`📖 從墓碑銘文中學到了知識：經驗值 +${xp}！`);
                            
                            if (Math.random() < 0.5) {
                                const item = generateItem('rare', this.difficulty);
                                this.player.inventory.push(item);
                                showMessage(`🎁 亡靈感激地回贈：${this.formatItem(item)}`);
                            }
                        } else {
                            showMessage('💸 你沒有足夠的金幣...');
                            showMessage('😔 你只能默默離開。');
                            const xp = 30;
                            this.addXP(xp);
                            showMessage('至少獲得了一些經驗。');
                        }
                        this.updateStatus();
                        this.generateDirectionHints();
                    }
                }
            );
        }
    },

    mystical_well: {
        weight: 4,
        handler() {
            showMessage('🌊 你發現了一口神秘的古井...');
            showMessage('💫 井水泛著奇異的光芒...');
            const choices = [
                { id: 'drink_water', label: '直接飲用井水', weight: 35 },
                { id: 'throw_coin', label: '投入金幣許願（100金幣）', weight: 30 },
                { id: 'investigate', label: '仔細調查古井', weight: 35 }
            ];
            this.showChoicePanel(
                '神秘古井',
                choices,
                (choiceId) => {
                    if (choiceId === 'drink_water') {
                        showMessage('💧 你捧起井水飲用...');
                        const waterEffect = Math.random();
                        if (waterEffect < 0.35) {
                            showMessage('✨ 這是生命之泉！');
                            this.player.hp = this.player.max_hp;
                            this.player.mana = this.player.max_mana;
                            this.player.stamina = this.player.max_stamina;
                            showMessage('💚 完全恢復了所有HP、魔力和體力！');
                            
                            this.player.max_hp += 25;
                            this.player.max_mana += 15;
                            this.player.max_stamina += 15;
                            showMessage('🌟 永久能力提升：最大HP +25，最大MP/體力 +15！');
                            
                        } else if (waterEffect < 0.65) {
                            showMessage('🔮 這是魔力之泉！');
                            this.player.mana = this.player.max_mana;
                            this.player.max_mana += 30;
                            showMessage('✨ 魔力完全恢復並永久提升 30 點！');
                            
                            
                            this.player.shield += 40;
                            showMessage('🛡️ 魔力護盾：獲得 40 點護盾！');
                        } else {
                            showMessage('😰 這是詛咒之泉！');
                            const damage = 35 + Math.floor(Math.random() * 30);
                            this.player.hp = Math.max(1, this.player.hp - damage);
                            this.player.max_hp = Math.max(60, this.player.max_hp - 15);
                            showMessage(`💔 受到 ${damage} 點傷害，最大HP -15！`);
                            
                            showMessage('但你從痛苦中獲得了力量...');
                            const painXp = 80;
                            this.addXP(painXp);
                            showMessage(`⚔️ 從痛苦中學到教訓：經驗值 +${painXp}！`);
                        }
                        this.updateStatus();
                        this.generateDirectionHints();
                    } else if (choiceId === 'throw_coin') {
                        if (this.player.gold >= 100) {
                            this.player.gold -= 100;
                            showMessage('🪙 你投入 100 金幣並許下心願...');
                            showMessage('✨ 古井回應了你的願望！');
                            
                            const wishResult = Math.random();
                            if (wishResult < 0.4) {
                                const goldReturn = 100 * (3 + Math.floor(Math.random() * 3));
                                this.player.gold += goldReturn;
                                showMessage(`💰 金幣如泉水般湧出：獲得 ${goldReturn} 金幣！`);
                                
                                this.player.luck_gold += 3;
                                showMessage('🍀 財運大增：金幣幸運 +3！');
                            } else if (wishResult < 0.7) {
                                showMessage('⚔️ 古井認可了你的誠意！');
                                const item = generateItem(Math.random() < 0.4 ? 'epic' : 'excellent', this.difficulty);
                                this.player.inventory.push(item);
                                showMessage(`從井底浮現了寶物：${this.formatItem(item)}！`);
                                
                                this.player.potions += 2;
                                showMessage('🧪 還獲得了 2 瓶神秘藥水！');
                            } else {
                                showMessage('🌟 古井賜予了全面的祝福！');
                                this.player.luck_combat += 2;
                                this.player.luck_gold += 2;
                                showMessage('🍀 幸運大幅提升：戰鬥/金幣幸運各 +2！');
                                
                                this.player.hp = Math.min(this.player.max_hp, this.player.hp + 60);
                                this.player.shield += 30;
                                showMessage('💚 恢復 60 HP 並獲得 30 點護盾！');
                            }
                        } else {
                            showMessage('💸 你沒有足夠的金幣...');
                            showMessage('但你虔誠的心意打動了古井。');
                            this.player.luck_gold += 1;
                            showMessage('🍀 金幣幸運 +1');
                        }
                        this.updateStatus();
                        this.generateDirectionHints();
                    } else if (choiceId === 'investigate') {
                        showMessage('🔍 你仔細調查古井的結構...');
                        const investigateRoll = Math.random();
                        if (investigateRoll < 0.4) {
                            showMessage('💡 你發現了古井的秘密機關！');
                            showMessage('🚪 一個隱藏的密室打開了！');
                            
                            const gold = 250 + Math.floor(Math.random() * 300);
                            this.player.gold += gold;
                            showMessage(`💰 密室中藏著大量金幣：${gold}！`);
                            
                            const itemCount = 2;
                            for (let i = 0; i < itemCount; i++) {
                                const item = generateItem(Math.random() < 0.3 ? 'epic' : 'excellent', this.difficulty);
                                this.player.inventory.push(item);
                                showMessage(`⚔️ 發現古代寶物：${this.formatItem(item)}！`);
                            }
                            
                            const xp = 120 + Math.floor(Math.random() * 100);
                            this.addXP(xp);
                            showMessage('📚 從密室銘文中學到了古代智慧！');
                        } else if (investigateRoll < 0.75) {
                            showMessage('📜 你在井邊發現了古老的卷軸...');
                            const xp = 100 + Math.floor(Math.random() * 100);
                            this.addXP(xp);
                            showMessage(`📖 從卷軸中學習：經驗值 +${xp}！`);
                            
                            
                            const gold = 150 + Math.floor(Math.random() * 150);
                            this.player.gold += gold;
                            showMessage(`💰 卷軸中夾著 ${gold} 金幣。`);
                        } else {
                            showMessage('⚠️ 調查時驚動了井底的守護者！');
                            showMessage('🐉 水元素守衛現身！');
                            this.battle('elite');
                            return;
                        }
                        this.updateStatus();
                        this.generateDirectionHints();
                    }
                }
            );
        }
    },

    ancient_battlefield: {
        weight: 4,
        handler() {
            showMessage('⚔️ 你來到了一片古代戰場遺跡...');
            showMessage('💀 地上散落著無數武器和盔甲的碎片...');
            const choices = [
                { id: 'scavenge_weapons', label: '搜尋可用的武器', weight: 35 },
                { id: 'honor_fallen', label: '祭奠戰死的英靈', weight: 30 },
                { id: 'study_tactics', label: '研究戰場布局', weight: 35 }
            ];
            this.showChoicePanel(
                '古代戰場',
                choices,
                (choiceId) => {
                    if (choiceId === 'scavenge_weapons') {
                        showMessage('🔍 你在戰場遺跡中仔細搜尋...');
                        const findRoll = Math.random();
                        if (findRoll < 0.4) {
                            showMessage('⚔️ 你找到了一件保存完好的傳奇武器！');
                            const weaponPool = (typeof ITEMS !== 'undefined') ? ITEMS.filter(it => it.slot === 'weapon') : [];
                            const baseW = weaponPool.length ? weaponPool[Math.floor(Math.random() * weaponPool.length)] : null;
                            const rarityW = Math.random() < 0.3 ? 'legendary' : 'epic';
                            const weapon = (baseW && typeof cloneItem === 'function')
                                ? cloneItem(baseW, rarityW)
                                : generateItem(rarityW, this.difficulty);
                            weapon.slot = 'weapon';
                            this.player.inventory.push(weapon);
                            showMessage(`獲得：${this.formatItem(weapon)}！`);
                            
                            showMessage('✨ 這把武器似乎蘊含著戰士的靈魂...');
                        } else if (findRoll < 0.75) {
                            showMessage('🛡️ 你找到了一些還能使用的裝備...');
                            const itemCount = 1 + Math.floor(Math.random() * 2);
                            for (let i = 0; i < itemCount; i++) {
                                const item = generateItem(Math.random() < 0.5 ? 'rare' : 'excellent', this.difficulty);
                                this.player.inventory.push(item);
                                showMessage(`獲得：${this.formatItem(item)}`);
                            }
                            
                            const gold = 100 + Math.floor(Math.random() * 150);
                            this.player.gold += gold;
                            showMessage(`💰 還找到了 ${gold} 金幣。`);
                        } else {
                            showMessage('⚠️ 你觸動了戰場上殘留的魔法！');
                            showMessage('👻 不死戰士被喚醒了！');
                            this.battle('elite');
                            return;
                        }
                        this.updateStatus();
                        this.generateDirectionHints();
                    } else if (choiceId === 'honor_fallen') {
                        showMessage('🙏 你為陣亡的戰士默哀...');
                        showMessage('✨ 英靈們感受到了你的敬意...');
                        
                        this.player.hp = Math.min(this.player.max_hp, this.player.hp + 50);
                        this.player.shield += 40;
                        showMessage('💚 英靈的祝福：恢復 50 HP，獲得 40 點護盾！');
                        
                        
                        const xp = 100 + Math.floor(Math.random() * 100);
                        this.addXP(xp);
                        showMessage(`📖 從英靈的記憶中學習：經驗值 +${xp}！`);
                        
                        if (Math.random() < 0.5) {
                            const item = generateItem(Math.random() < 0.4 ? 'epic' : 'excellent', this.difficulty);
                            this.player.inventory.push(item);
                            showMessage(`🎁 英靈贈予了遺物：${this.formatItem(item)}！`);
                        }
                        
                        showMessage('💫 你感到內心充滿了力量與勇氣。');
                        this.updateStatus();
                        this.generateDirectionHints();
                    } else if (choiceId === 'study_tactics') {
                        showMessage('📚 你仔細分析戰場的布局和戰術痕跡...');
                        showMessage('💡 從古代戰爭中學到了許多...');
                        
                        const xp = 150 + Math.floor(Math.random() * 150);
                        this.addXP(xp);
                        showMessage(`📖 戰術知識大增：經驗值 +${xp}！`);
                        
                        
                        this.player.luck_combat += 3;
                        showMessage('🍀 戰鬥幸運 +3！');
                        
                        this.player.shield += 30;
                        showMessage('🛡️ 依戰術布置好防線：護盾 +30！');
                        
                        if (Math.random() < 0.6) {
                            const gold = 150 + Math.floor(Math.random() * 200);
                            this.player.gold += gold;
                            showMessage(`💰 在戰術圖中發現了藏寶位置：獲得 ${gold} 金幣！`);
                        }
                        
                        this.updateStatus();
                        this.generateDirectionHints();
                    }
                }
            );
        }
    },

    star_gazing: {
        weight: 4,
        handler() {
            showMessage('🌌 夜幕降臨，星空璀璨...');
            showMessage('✨ 你決定在這裡仰望星空...');
            const choices = [
                { id: 'meditate', label: '在星空下冥想', weight: 35 },
                { id: 'read_stars', label: '嘗試占星預言', weight: 30 },
                { id: 'rest', label: '在星空下安眠', weight: 35 }
            ];
            this.showChoicePanel(
                '星空之夜',
                choices,
                (choiceId) => {
                    if (choiceId === 'meditate') {
                        showMessage('🧘 你在星空下進入深度冥想...');
                        showMessage('💫 宇宙的奧秘在你心中流淌...');
                        
                        const _manaBefore = this.player.mana || 0;
                        this.player.max_mana += 40;
                        this.player.max_hp += 30;
                        this.player.mana = this.player.max_mana;
                        showMessage(`🌟 永久提升：生命上限 +30（目前 ${this.player.hp}/${this.player.max_hp}），魔力上限 +40，魔力回復 ${this.player.mana - _manaBefore}（目前 ${this.player.mana}/${this.player.max_mana}）！`);
                        
                        
                        const xp = 120 + Math.floor(Math.random() * 120);
                        this.addXP(xp);
                        showMessage(`📖 頓悟！經驗值 +${xp}！`);
                        
                        showMessage('💭 你感到心靈無比寧靜，對世界有了新的理解。', { skipBanner: true });
                        this.updateStatus();
                        this.generateDirectionHints();
                    } else if (choiceId === 'read_stars') {
                        showMessage('🔮 你嘗試從星象中預知未來...');
                        const prophecy = Math.random();
                        if (prophecy < 0.35) {
                            showMessage('✨ 你看到了吉兆！');
                            showMessage('🌟 星辰預示著巨大的好運！');
                            
                            this.player.luck_combat += 4;
                            this.player.luck_gold += 4;
                            showMessage('🍀 大幅幸運提升：戰鬥/金幣幸運各 +4！');
                            
                            
                            const gold = 200 + Math.floor(Math.random() * 300);
                            this.player.gold += gold;
                            showMessage(`💰 流星雨帶來財富：獲得 ${gold} 金幣！`);
                        } else if (prophecy < 0.7) {
                            showMessage('💫 星象顯示未來將有挑戰...');
                            showMessage('但你已經做好了準備！');
                            
                            this.player.shield += 60;
                            showMessage('🛡️ 星光護盾：獲得 60 點護盾！');
                            
                            this.player.potions += 3;
                            showMessage('🧪 星辰指引你找到了 3 瓶藥水！');
                            
                            this.player.luck_combat += 2;
                            showMessage('🍀 戰鬥幸運 +2！');
                        } else {
                            showMessage('😰 你看到了不祥的凶兆...');
                            showMessage('恐懼侵蝕著你的心靈...');
                            
                            const damage = 30 + Math.floor(Math.random() * 25);
                            this.player.hp = Math.max(1, this.player.hp - damage);
                            showMessage(`💔 精神受創：受到 ${damage} 點傷害！`);
                            
                            showMessage('但知道危險反而能讓你更加警惕！');
                        }
                        this.updateStatus();
                        this.generateDirectionHints();
                    } else if (choiceId === 'rest') {
                        showMessage('😴 你在星空下安然入睡...');
                        showMessage('💤 做了一個美好的夢...');
                        
                        this.player.hp = this.player.max_hp;
                        this.player.mana = this.player.max_mana;
                        this.player.stamina = this.player.max_stamina;
                        showMessage('💚 完全恢復了所有HP、魔力和體力！');
                        
                        showMessage('🌙 在夢中，你獲得了啟示...');
                        const dreamReward = Math.random();
                        if (dreamReward < 0.4) {
                            const xp = 150 + Math.floor(Math.random() * 150);
                            this.addXP(xp);
                            showMessage(`📖 夢境中的智慧：經驗值 +${xp}！`);
                            
                        } else if (dreamReward < 0.7) {
                            const gold = 150 + Math.floor(Math.random() * 200);
                            this.player.gold += gold;
                            showMessage(`💰 夢中預見了寶藏位置：獲得 ${gold} 金幣！`);
                            
                            const item = generateItem(Math.random() < 0.5 ? 'excellent' : 'rare', this.difficulty);
                            this.player.inventory.push(item);
                            showMessage(`⚔️ 醒來時發現身邊出現了：${this.formatItem(item)}！`);
                        } else {
                            this.player.max_hp += 40;
                            this.player.max_stamina += 30;
                            this.player.max_mana += 30;
                            showMessage('🌟 美夢讓你身心煥然一新：所有上限永久提升！');
                            showMessage('最大HP +40，最大體力/魔力 +30！');
                        }
                        
                        showMessage('☀️ 第二天清晨，你神清氣爽地繼續旅程。');
                        this.updateStatus();
                        this.generateDirectionHints();
                    }
                }
            );
        }
    }
};

// Register with EventRegistry
EventRegistry.register(StoryEvents);
