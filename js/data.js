// ===== 遊戲資料常數 =====

// Note: Event definitions moved to js/events/ modules (registry.js, travel.js, etc.)
// Events are now registered via EventRegistry.register() in each domain file

// Rarity / affix / pyramid-set authority: js/equipmentSystem.js (1.1.57)

// 敵人圖片 Mapping
const ENEMY_IMAGE_MAP = {
	monster: 'images/enemies/monster.png',
	elite: 'images/enemies/elite.png',
	mini_boss: 'images/enemies/mini_boss.png',
	boss: 'images/enemies/boss.png',
	default: 'images/enemies/monster.png'
};

// 裝備與掉落樣本（基礎屬性，品質會在生成時添加）
const ITEMS = [
	// 武器類 - 戰士（近戰武器）
	{ name: '青銅劍', slot: 'weapon', type: 'melee', atk: 3, templateId: 'melee_01', rank: 1, spriteKey: 'weapon_23', primaryStat: 'atk' },
	{ name: '鋼鐵劍', slot: 'weapon', type: 'melee', atk: 6, templateId: 'melee_02', rank: 2, spriteKey: 'weapon_00', primaryStat: 'atk' },
	{ name: '法老彎刀', slot: 'weapon', type: 'melee', atk: 8, templateId: 'melee_03', rank: 3, spriteKey: 'weapon_01', primaryStat: 'atk' },
	{ name: '聖甲蟲戰斧', slot: 'weapon', type: 'melee', atk: 10, templateId: 'melee_04', rank: 4, spriteKey: 'weapon_07', primaryStat: 'atk' },
	{ name: '荷魯斯之劍', slot: 'weapon', type: 'melee', atk: 12, templateId: 'melee_05', rank: 5, spriteKey: 'weapon_17', primaryStat: 'atk' },
	{ name: '阿努比斯之鎌', slot: 'weapon', type: 'melee', atk: 15, templateId: 'melee_06', rank: 6, spriteKey: 'weapon_16', primaryStat: 'atk' },
	{ name: '太陽神之矛', slot: 'weapon', type: 'melee', atk: 18, templateId: 'melee_07', rank: 7, spriteKey: 'weapon_03', primaryStat: 'atk' },
	
	// 武器類 - 法師（法杖）
	{ name: '學徒法杖', slot: 'weapon', type: 'staff', atk: 2, mana_bonus: 10, skill_power: 5, templateId: 'staff_01', rank: 1, spriteKey: 'weapon_21', primaryStat: 'atk' },
	{ name: '橡木法杖', slot: 'weapon', type: 'staff', atk: 4, mana_bonus: 15, skill_power: 8, templateId: 'staff_02', rank: 2, spriteKey: 'weapon_21', primaryStat: 'atk' },
	{ name: '水晶法杖', slot: 'weapon', type: 'staff', atk: 6, mana_bonus: 20, skill_power: 12, templateId: 'staff_03', rank: 3, spriteKey: 'weapon_05', primaryStat: 'atk' },
	{ name: '賢者法杖', slot: 'weapon', type: 'staff', atk: 8, mana_bonus: 25, skill_power: 15, templateId: 'staff_04', rank: 4, spriteKey: 'weapon_02', primaryStat: 'atk' },
	{ name: '托特的智慧杖', slot: 'weapon', type: 'staff', atk: 10, mana_bonus: 30, skill_power: 18, templateId: 'staff_05', rank: 5, spriteKey: 'weapon_02', primaryStat: 'atk' },
	{ name: '伊西斯的魔杖', slot: 'weapon', type: 'staff', atk: 12, mana_bonus: 35, skill_power: 22, templateId: 'staff_06', rank: 6, spriteKey: 'weapon_05', primaryStat: 'atk' },
	{ name: '星辰法杖', slot: 'weapon', type: 'staff', atk: 15, mana_bonus: 40, skill_power: 25, templateId: 'staff_07', rank: 7, spriteKey: 'weapon_22', primaryStat: 'atk' },
	
	// 武器類 - 弓箭手（弓）
	{ name: '短弓', slot: 'weapon', type: 'bow', atk: 3, crit_rate: 3, templateId: 'bow_01', rank: 1, spriteKey: 'weapon_18', primaryStat: 'atk' },
	{ name: '獵人之弓', slot: 'weapon', type: 'bow', atk: 6, crit_rate: 5, templateId: 'bow_02', rank: 2, spriteKey: 'weapon_18', primaryStat: 'atk' },
	{ name: '複合弓', slot: 'weapon', type: 'bow', atk: 8, crit_rate: 7, templateId: 'bow_03', rank: 3, spriteKey: 'weapon_19', primaryStat: 'atk' },
	{ name: '精靈長弓', slot: 'weapon', type: 'bow', atk: 10, crit_rate: 9, combo_rate: 5, templateId: 'bow_04', rank: 4, spriteKey: 'weapon_19', primaryStat: 'atk' },
	{ name: '神射手之弓', slot: 'weapon', type: 'bow', atk: 12, crit_rate: 11, combo_rate: 8, templateId: 'bow_05', rank: 5, spriteKey: 'weapon_19', primaryStat: 'atk' },
	{ name: '塞特的迅風弓', slot: 'weapon', type: 'bow', atk: 15, crit_rate: 13, combo_rate: 10, templateId: 'bow_06', rank: 6, spriteKey: 'weapon_20', primaryStat: 'atk' },
	{ name: '荷魯斯之翼弓', slot: 'weapon', type: 'bow', atk: 18, crit_rate: 15, combo_rate: 12, templateId: 'bow_07', rank: 7, spriteKey: 'weapon_20', primaryStat: 'atk' },

	// 防具類
	{ name: '皮甲', slot: 'armor', def: 2, templateId: 'armor_01', rank: 1, spriteKey: 'armor_00', primaryStat: 'def' },
	{ name: '鋼鐵鎧甲', slot: 'armor', def: 5, templateId: 'armor_02', rank: 2, spriteKey: 'armor_01', primaryStat: 'def' },
	{ name: '沙漠長袍', slot: 'armor', def: 3, mana_bonus: 18, skill_power: 10, templateId: 'armor_03', rank: 3, spriteKey: 'armor_02', primaryStat: 'mana_bonus' },
	{ name: '法老護胸', slot: 'armor', def: 7, templateId: 'armor_04', rank: 4, spriteKey: 'armor_03', primaryStat: 'def' },
	{ name: '聖甲蟲鎧甲', slot: 'armor', def: 9, templateId: 'armor_05', rank: 5, spriteKey: 'armor_04', primaryStat: 'def' },
	{ name: '黃金戰甲', slot: 'armor', def: 12, templateId: 'armor_06', rank: 6, spriteKey: 'armor_05', primaryStat: 'def' },
	{ name: '神殿守護甲', slot: 'armor', def: 15, templateId: 'armor_07', rank: 7, spriteKey: 'armor_06', primaryStat: 'def' },

	// 護符類
	{ name: '幸運護符', slot: 'amulet', luck_gold: 1, templateId: 'amulet_01', rank: 1, spriteKey: 'amulet_pendant_00', primaryStat: 'luck_gold' },
	{ name: '戰鬥護符', slot: 'amulet', luck_combat: 1, templateId: 'amulet_02', rank: 2, spriteKey: 'amulet_battle', primaryStat: 'luck_combat' },
	{ name: '聖甲蟲墜飾', slot: 'amulet', luck_gold: 2, templateId: 'amulet_03', rank: 3, spriteKey: 'amulet_pendant_02', primaryStat: 'luck_gold' },
	{ name: '荷魯斯之眼', slot: 'amulet', luck_combat: 2, templateId: 'amulet_04', rank: 4, spriteKey: 'amulet_pendant_03', primaryStat: 'luck_combat' },
	{ name: '生命之符', slot: 'amulet', max_hp_bonus: 20, templateId: 'amulet_05', rank: 5, spriteKey: 'amulet_pendant_04', primaryStat: 'max_hp_bonus' },
	{ name: '力量之符', slot: 'amulet', atk: 3, templateId: 'amulet_06', rank: 6, spriteKey: 'amulet_strength', primaryStat: 'atk' },
	{ name: '守護之符', slot: 'amulet', def: 3, templateId: 'amulet_07', rank: 7, spriteKey: 'amulet_guard', primaryStat: 'def' }
];

// 符號與權重
const SYMBOLS = ['⚔️','⚡️','🛡️','💫','💰','💀']; // 💀 骷髏：敵人主動攻擊（顯示用 slot_05.png，非 emoji）
const SYMBOL_WEIGHTS = {
	'⚔️': 6,
	'⚡️': 3,
	'🛡️': 3,
	'💫': 2,  // 血脈符號：觸發血脈特殊效果
	'💀': 2,  // 骷髏：敵人主動攻擊
	'🧪': 2,
	'⭐': 4,
	'💰': 2
};

// Note: chooseEvent() is now provided by EventRegistry in js/events/registry.js
// Note: pickWeightedSymbol, getSymbolHeight, getHighlightTop moved to js/core/Utils.js
