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
        this.player.shield = (this.player.shield || 0) + 30;
        showMessage(`${t('branchAllyJoin')} 護盾 +30（目前 ${this.player.shield}）`);
    },

    escape_route() {
        const before = this.player.stamina;
        this.player.stamina = Math.min(this.player.max_stamina, this.player.stamina + 15);
        const actualGain = this.player.stamina - before;
        showMessage(`${t('branchEscapeRoute')} 體力 +${actualGain}（目前 ${this.player.stamina}/${this.player.max_stamina}）`);
    },

    epic_loot() {
        const epicItem = generateItem(Math.random() < 0.6? 'epic': 'rare', this.difficulty); // Batch 2: was guaranteed epic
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
        this.player.luck_combat += 2;
        showMessage(`${t('branchPowerSurge')} 戰鬥幸運 +2（目前 ${this.player.luck_combat}）`);
    },

    boss_insight() {
        const xp = 60 * this.difficulty;
        this.addXP(xp);
        showMessage(`${t('branchBossInsight')} 經驗值 +${xp}`);
    },

    legendary_loot() {
        const legendItem = generateItem('legendary', this.difficulty);
        this.player.inventory.push(legendItem);
        const goldGain = 200 * this.difficulty;
        this.player.gold += goldGain;
        const itemDesc = (typeof this.formatItem === 'function') ? this.formatItem(legendItem) : legendItem.name;
        showMessage(`${t('branchLegendaryLoot')} 獲得：${itemDesc}、金幣 +${goldGain}（目前 ${this.player.gold}）`);
    },

    god_blessing() {
        this.player.shield = (this.player.shield || 0) + 40;
        this.player.luck_combat += 1;
        showMessage(`${t('branchGodBlessing')} 護盾 +40、戰鬥幸運 +1`);
    },

    ancient_power() {
        const xp = 80 * this.difficulty;
        this.addXP(xp);
        showMessage(`${t('branchAncientPower')} 經驗值 +${xp}`);
    },

    hidden_passage() {
        const gold = 80 * this.difficulty;
        this.player.gold += gold;
        showMessage(`${t('branchHiddenPassage')} 金幣 +${gold}（目前 ${this.player.gold}）`);
    },

    discount() {
        showMessage(t('branchDiscount'));
        this.merchantDiscount = 0.8;
    },

    rare_item() {
        const item = generateItem('fine', this.difficulty);
        this.player.inventory.push(item);
        const itemDesc = (typeof this.formatItem === 'function') ? this.formatItem(item) : item.name;
        showMessage(`${t('branchRareItem')} 獲得：${itemDesc}（已放入背包）`);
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
        const treasure = generateItem('fine', this.difficulty);
        this.player.inventory.push(treasure);
        const itemDesc = (typeof this.formatItem === 'function') ? this.formatItem(treasure) : treasure.name;
        showMessage(`${t('branchHiddenTreasure')} 金幣 +${goldGain}（目前 ${this.player.gold}），獲得：${itemDesc}`);
    },

    desert_guide() {
        this.player.banditInfo = (this.player.banditInfo || 0) + 3;
        showMessage(`${t('branchDesertGuide')} 好事件情報 +3 次`);
    },

    oasis_blessing() {
        this.player.oasisBlessing = (this.player.oasisBlessing || 0) + 3;
        showMessage(`${t('branchOasisBlessing')} 綠洲祝福 3 次`);
    },

    secret_chamber() {
        const goldGain = 300 * this.difficulty;
        this.player.gold += goldGain;
        showMessage(`${t('branchSecretChamber')} 金幣 +${goldGain}（目前 ${this.player.gold}）`);
    },

    divine_trial() {
        const item = generateItem('rare', this.difficulty);
        this.player.inventory.push(item);
        const itemDesc = (typeof this.formatItem === 'function') ? this.formatItem(item) : item.name;
        showMessage(`${t('branchDivineTrial')} 獲得：${itemDesc}（已放入背包）`);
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
        const gold = 100 * this.difficulty;
        this.player.gold += gold;
        showMessage(`${t('branchRevengeQuest')} 金幣 +${gold}（目前 ${this.player.gold}）`);
    },

    quicksand() {
        const before = this.player.gold;
        this.player.gold = Math.max(0, this.player.gold - 50 * this.difficulty);
        const lost = before - this.player.gold;
        showMessage(`${t('branchQuicksand')} 金幣 -${lost}（目前 ${this.player.gold}）`);
    }
};
