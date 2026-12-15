// Branch Event Handlers - All branch handlers called with Game instance as `this`
// Usage: BranchHandlers.branchName.call(gameInstance)

const BranchHandlers = {
    ambush() {
        showMessage(t('branchAmbush'));
        if (!this.inBattle) this.battle('monster');
    },

    treasure_drop() {
        const gold = Math.floor(50 * this.difficulty * (1 + Math.random()));
        this.player.gold += gold;
        showMessage(`${t('branchTreasureDrop')} 金幣 +${gold}（目前 ${this.player.gold}）`);
    },

    ally_join() {
        showMessage(t('branchAllyJoin'));
        this.tempAllyBonus = 0.2;
    },

    escape_route() {
        showMessage(t('branchEscapeRoute'));
        this.canEscape = true;
    },

    epic_loot() {
        const epicItem = generateItem('epic', this.difficulty);
        this.player.inventory.push(epicItem);
        const itemDesc = (typeof this.formatItem === 'function') ? this.formatItem(epicItem) : epicItem.name;
        showMessage(`${t('branchEpicLoot')} 獲得：${itemDesc}（已放入背包）`);
    },

    curse() {
        const prevMax = this.player.max_hp;
        this.player.max_hp = Math.max(1, Math.floor(this.player.max_hp * 0.9));
        this.player.hp = Math.min(this.player.hp, this.player.max_hp);
        const lost = prevMax - this.player.max_hp;
        showMessage(`${t('branchCurse')} 生命上限 -${lost}（目前 ${this.player.hp}/${this.player.max_hp}）`);
    },

    power_surge() {
        showMessage(t('branchPowerSurge'));
        this.powerSurge = 3;
    },

    boss_insight() {
        showMessage(t('branchBossInsight'));
        this.bossInsight = true;
    },

    legendary_loot() {
        const legendItem = generateItem('epic', this.difficulty + 2);
        this.player.inventory.push(legendItem);
        const goldGain = 200 * this.difficulty;
        this.player.gold += goldGain;
        const itemDesc = (typeof this.formatItem === 'function') ? this.formatItem(legendItem) : legendItem.name;
        showMessage(`${t('branchLegendaryLoot')} 獲得：${itemDesc}、金幣 +${goldGain}（目前 ${this.player.gold}）`);
    },

    god_blessing() {
        this.godBlessing = true;
        this.calculateStats();
        showMessage(`${t('branchGodBlessing')}（攻擊 ${this.player.atk}、防禦 ${this.player.def}）`);
    },

    ancient_power() {
        this.player.base_atk += 5;
        this.calculateStats();
        showMessage(`${t('branchAncientPower')} 基礎攻擊 +5（目前 ${this.player.base_atk}）`);
    },

    hidden_passage() {
        showMessage(t('branchHiddenPassage'));
        if (this.inPyramid) this.pyramidSteps += 3;
        else this.map_steps += 3;
    },

    discount() {
        showMessage(t('branchDiscount'));
        this.merchantDiscount = 0.8;
    },

    rare_item() {
        showMessage(t('branchRareItem'));
        // 商人事件會顯示額外稀有物品
    },

    healing_spring() {
        const before = this.player.hp;
        this.player.hp = this.player.max_hp;
        const healed = Math.max(0, this.player.hp - before);
        showMessage(`${t('branchHealingSpring')} 生命 +${healed}（目前 ${this.player.hp}/${this.player.max_hp}）`);
    },

    hidden_treasure() {
        const goldGain = 100 * this.difficulty;
        this.player.gold += goldGain;
        const treasure = generateItem('rare', this.difficulty);
        this.player.inventory.push(treasure);
        const itemDesc = (typeof this.formatItem === 'function') ? this.formatItem(treasure) : treasure.name;
        showMessage(`${t('branchHiddenTreasure')} 金幣 +${goldGain}（目前 ${this.player.gold}），獲得：${itemDesc}`);
    },

    desert_guide() {
        showMessage(t('branchDesertGuide'));
        this.hasGuide = 5;
    },

    oasis_blessing() {
        showMessage(t('branchOasisBlessing'));
        this.oasisBlessing = true;
    },

    secret_chamber() {
        const goldGain = 300 * this.difficulty;
        this.player.gold += goldGain;
        showMessage(`${t('branchSecretChamber')} 金幣 +${goldGain}（目前 ${this.player.gold}）`);
    },

    divine_trial() {
        showMessage(t('branchDivineTrial'));
        this.divineTrial = true;
    },

    double_loot() {
        const goldGain = 200 * this.difficulty;
        this.player.gold += goldGain;
        showMessage(`${t('branchDoubleLoot')} 金幣 +${goldGain}（目前 ${this.player.gold}）`);
    },

    curse_item() {
        const cursedItem = generateItem('epic', this.difficulty);
        cursedItem.name = '詛咒的' + cursedItem.name;
        cursedItem.cursed = true;
        this.player.inventory.push(cursedItem);
        const itemDesc = (typeof this.formatItem === 'function') ? this.formatItem(cursedItem) : cursedItem.name;
        showMessage(`${t('branchCurseItem')} 獲得：${itemDesc}`);
    },

    revenge_quest() {
        showMessage(t('branchRevengeQuest'));
        this.revengeQuest = true;
    },

    quicksand() {
        const before = this.player.gold;
        this.player.gold = Math.max(0, this.player.gold - 50 * this.difficulty);
        const lost = before - this.player.gold;
        showMessage(`${t('branchQuicksand')} 金幣 -${lost}（目前 ${this.player.gold}）`);
    }
};
