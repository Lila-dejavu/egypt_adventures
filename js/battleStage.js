// ===== Retro Pixel Battle Stage (Tower-of-Destiny style) =====
// Lightweight canvas-based 16-bit pixel combat arena that appears only during battle.
// Self-contained: zero external image dependencies, crisp pixelated rendering,
// queued jump-attack / skill / shield / dodge / victory animations.

(function (global) {
    'use strict';

    const W = 320;
    const H = 160;
    const RENDER_SCALE = 3; // 960x480 backing buffer for crisp 2:1 desert stage & 128/256px sprites
    const GROUND_Y = 144;
    const PLAYER_HOME_X = 80;  // 1/4 canvas width
    const ENEMY_HOME_X = 240;  // 3/4 canvas width

    // ------------------------------------------------------------------
    // Final-Pack Sprite Registry (Phase 1: Battle Background, Hero & Enemies)
    // Auto-measures opaque bounds so feet sit directly on GROUND_Y & shadow.
    // ------------------------------------------------------------------
    const AI_SPRITE_MANIFEST = {
        bg_desert:     'images/backgrounds/battle_bg.png',
        bg_pyramid:    'images/backgrounds/dungeon_bg.png',
        hero_noweapon: 'images/sprites/hero_noweapon.png',
        hero_base:     'images/sprites/hero_base.png',
        hero_armor_00: 'images/sprites/hero_armor_00.png', // 皮甲
        hero_armor_01: 'images/sprites/hero_armor_01.png', // 鋼鐵鎧甲
        hero_armor_02: 'images/sprites/hero_armor_02.png', // 沙漠長袍
        hero_armor_03: 'images/sprites/hero_armor_03.png', // 法老護胸
        hero_armor_04: 'images/sprites/hero_armor_04.png', // 聖甲蟲鎧甲
        hero_armor_05: 'images/sprites/hero_armor_05.png', // 黃金戰甲
        hero_armor_06: 'images/sprites/hero_armor_06.png', // 神殿守護甲
        amulet_pendant_00: 'images/sprites/amulet_pendant_00.png', // 幸運
        amulet_pendant_01: 'images/sprites/amulet_pendant_01.png', // 戰鬥
        amulet_pendant_02: 'images/sprites/amulet_pendant_02.png', // 聖甲蟲
        amulet_pendant_03: 'images/sprites/amulet_pendant_03.png', // 荷魯斯之眼
        amulet_pendant_04: 'images/sprites/amulet_pendant_04.png', // 生命
        amulet_pendant_05: 'images/sprites/amulet_pendant_05.png', // 力量
        amulet_pendant_06: 'images/sprites/amulet_pendant_06.png', // 守護
        enemy_00:      'images/sprites/enemy_00.png', // 荷魯斯裁決者 (mini_boss)
        enemy_01:      'images/sprites/enemy_01.png?v=20261216-43', // 法老衛士
        enemy_02:      'images/sprites/enemy_02.png?v=20261216-43', // 木乃伊
        enemy_03:      'images/sprites/enemy_03.png', // 巨蠍
        enemy_04:      'images/sprites/enemy_04.png?v=20261216-42', // 眼鏡蛇
        enemy_05:      'images/sprites/enemy_05.png?v=20261216-43', // 骷髏將軍
        enemy_06:      'images/sprites/enemy_06.png?v=20261216-43', // 阿努比斯
        enemy_07:      'images/sprites/enemy_07.png?v=20261216-43', // 法老幽靈
        enemy_08:      'images/sprites/enemy_08.png?v=20261216-43', // 石像守衛
        enemy_09:      'images/sprites/enemy_09.png?v=20261216-43', // 盜墓賊首領
        enemy_10:      'images/sprites/enemy_10.png?v=20261216-43', // 火元素
        enemy_11:      'images/sprites/enemy_11.png', // 暗影祭司
        enemy_12:      'images/sprites/enemy_12.png?v=20261216-43', // 獅身獸
        enemy_13:      'images/sprites/enemy_13.png?v=20261216-43', // 鱷魚神
        enemy_14:      'images/sprites/enemy_14.png?v=20261216-43', // 暗影翼魔
        enemy_15:      'images/sprites/enemy_15.png?v=20261216-43', // 最終法老 (boss)
        weapon_00:     'images/sprites/weapon_00.png', // 短劍
        weapon_01:     'images/sprites/weapon_01.png', // 彎刀
        weapon_02:     'images/sprites/weapon_02.png', // 黃金權杖
        weapon_03:     'images/sprites/weapon_03.png', // 長矛
        weapon_04:     'images/sprites/weapon_04.png', // 弓箭
        weapon_05:     'images/sprites/weapon_05.png', // 法杖
        weapon_06:     'images/sprites/weapon_06.png', // 匕首
        weapon_07:     'images/sprites/weapon_07.png', // 戰斧
        weapon_08:     'images/sprites/weapon_08.png', // 雙刀
        weapon_09:     'images/sprites/weapon_09.png', // 火焰劍
        weapon_10:     'images/sprites/weapon_10.png', // 冰霜劍
        weapon_11:     'images/sprites/weapon_11.png', // 雷電劍
        weapon_12:     'images/sprites/weapon_12.png', // 聖甲蟲盾
        weapon_13:     'images/sprites/weapon_13.png', // 安卡法器
        weapon_14:     'images/sprites/weapon_14.png', // 荷魯斯之眼
        weapon_15:     'images/sprites/weapon_15.png', // 最終神劍
        weapon_16:     'images/sprites/weapon_16.png', // 阿努比斯之鎌
        weapon_17:     'images/sprites/weapon_17.png', // 荷魯斯之劍
        weapon_18:     'images/sprites/weapon_18.png', // 木短弓
        weapon_19:     'images/sprites/weapon_19.png', // 精靈長弓
        weapon_20:     'images/sprites/weapon_20.png', // 荷魯斯之翼弓
        weapon_21:     'images/sprites/weapon_21.png', // 學徒法杖
        weapon_22:     'images/sprites/weapon_22.png', // 星辰法杖
        weapon_23:     'images/sprites/weapon_23.png'  // 青銅劍
    };

    // Per-weapon right-hand overlay calibration table (128x128 weapon sprites)
    // Calibrated for hero target height = 64px (40% of 160px canvas) so grip sits cleanly on hand & never covers face
    const WEAPON_OFFSET = {
        0:  { dx: 23, dy: -33, scale: 0.27, rot: Math.PI, gripX: 94, gripY: 34 }, // 短劍
        1:  { dx: 23, dy: -33, scale: 0.28, rot: 0.08,    gripX: 30, gripY: 96 }, // 彎刀
        2:  { dx: 22, dy: -34, scale: 0.31, rot: 0.12,    gripX: 44, gripY: 82 }, // 黃金權杖（杖身穿過手掌）
        3:  { dx: 22, dy: -35, scale: 0.34, rot: 0.16,    gripX: 46, gripY: 82 }, // 長矛（矛桿穿過手掌）
        4:  { dx: 21, dy: -35, scale: 0.46, rot: 2.02,    gripX: 46, gripY: 46 }, // 弓箭
        5:  { dx: 22, dy: -34, scale: 0.32, rot: 0.14,    gripX: 42, gripY: 86 }, // 水晶法杖（粗杖身穿過手掌）
        6:  { dx: 23, dy: -33, scale: 0.25, rot: Math.PI, gripX: 82, gripY: 46 }, // 匕首
        7:  { dx: 22, dy: -35, scale: 0.31, rot: 0.06,    gripX: 38, gripY: 92 }, // 戰斧（斧柄穿過手掌）
        8:  { dx: 23, dy: -33, scale: 0.29, rot: 0.25,    gripX: 48, gripY: 96 }, // 雙刀
        9:  { dx: 23, dy: -33, scale: 0.33, rot: 0.06,    gripX: 28, gripY: 98 }, // 火焰劍
        10: { dx: 23, dy: -33, scale: 0.33, rot: 0.06,    gripX: 28, gripY: 98 }, // 冰霜劍
        11: { dx: 23, dy: -33, scale: 0.33, rot: 0.06,    gripX: 28, gripY: 98 }, // 雷電劍
        12: { dx: 22, dy: -32, scale: 0.27, rot: 0,       gripX: 64, gripY: 64 }, // 聖甲蟲盾
        13: { dx: 24, dy: -32, scale: 0.29, rot: 0.24,    gripX: 64, gripY: 96 }, // 安卡法器
        14: { dx: 24, dy: -37, scale: 0.24, rot: 0,       gripX: 64, gripY: 64 }, // 荷魯斯之眼
        15: { dx: 23, dy: -33, scale: 0.35, rot: 0.06,    gripX: 28, gripY: 98 }, // 最終神劍
        // 1.1.53 新增武器圖示（16-23）：先前缺偏移表，全部套用短劍的 180 度旋轉，
        // 造成短弓弓背朝自己、青銅劍刃朝自己等反向持握；以下逐把照圖示握把校準。
        16: { dx: 22, dy: -35, scale: 0.34, rot: 0.12,    gripX: 53, gripY: 77 }, // 阿努比斯之鎌（鎌柄穿過手掌）
        17: { dx: 22, dy: -35, scale: 0.30, rot: 2.95,    gripX: 92, gripY: 36 }, // 荷魯斯之劍（劍柄落在手掌）
        18: { dx: 23, dy: -34, scale: 0.40, rot: -0.62,   gripX: 80, gripY: 68 }, // 木短弓（弓背朝敵、弦朝自己）
        // 19/20 圖示弧面朝向與 18 相反（弦在弓身東南側），同角度旋轉會反著拿；
        // rot 加/減 PI 上下對調後弓背朝敵、弦朝自己，與 18 一致。19 的 grip 改指纏繩中心，
        // 舊值 (78,70) 落在弦上，握把不在手上。
        19: { dx: 23, dy: -34, scale: 0.42, rot: 2.54,    gripX: 58, gripY: 54 }, // 精靈長弓
        20: { dx: 23, dy: -34, scale: 0.38, rot: -0.58,   gripX: 60, gripY: 64 }, // 荷魯斯之翼弓
        21: { dx: 22, dy: -35, scale: 0.33, rot: 0.10,    gripX: 46, gripY: 84 }, // 學徒法杖（扭紋杖身穿過手掌）
        22: { dx: 23, dy: -35, scale: 0.32, rot: 0.10,    gripX: 46, gripY: 84 }, // 星辰法杖（藍杖身穿過手掌）
        23: { dx: 23, dy: -33, scale: 0.30, rot: 0.10,    gripX: 36, gripY: 92 }  // 青銅劍
    };

    function resolveWeaponSpriteIndex(weapon) {
        if (!weapon) return null;
        if (typeof weapon.spriteIndex === 'number' && weapon.spriteIndex >= 0 && weapon.spriteIndex <= 23) {
            return weapon.spriteIndex;
        }
        if (weapon.spriteKey) {
            const m = /^weapon_(\d+)$/.exec(weapon.spriteKey);
            if (m) return parseInt(m[1], 10);
        }
        const type = weapon.type;
        const name = weapon.name || '';

        // 圖跟裝備本體走，不再用稀有度覆寫成火焰/冰霜/雷電劍；
        // 稀有度由介面既有文字顏色與邊框表示。
        if (type === 'bow') {
            if (name.includes('荷魯斯') || name.includes('塞特')) return 20;
            if (name.includes('精靈') || name.includes('複合') || name.includes('神射手')) return 19;
            return 18;
        }
        if (type === 'staff') {
            if (name.includes('星辰')) return 22;
            if (name.includes('學徒') || name.includes('橡木')) return 21;
            if (name.includes('賢者') || name.includes('托特')) return 2;
            return 5; // 水晶 / 伊西斯
        }
        if (name.includes('鎌')) return 16;
        if (name.includes('荷魯斯之劍')) return 17;
        if (name.includes('彎刀')) return 1;
        if (name.includes('斧')) return 7;
        if (name.includes('矛')) return 3;
        if (name.includes('青銅')) return 23;
        return 0; // 鋼鐵劍與其他近戰
    }

    const ARMOR_SPRITE_INDEX = {
        '皮甲': 0, '鋼鐵鎧甲': 1, '沙漠長袍': 2, '法老護胸': 3,
        '聖甲蟲鎧甲': 4, '黃金戰甲': 5, '神殿守護甲': 6
    };
    const AMULET_PENDANT_INDEX = {
        '幸運護符': 0, '戰鬥護符': 1, '聖甲蟲墜飾': 2, '荷魯斯之眼': 3,
        '生命之符': 4, '力量之符': 5, '守護之符': 6
    };

    function resolveArmorSpriteIndex(armor) {
        if (!armor) return null;
        if (armor.spriteKey) { const m = /^armor_(\d+)$/.exec(armor.spriteKey); if (m) return parseInt(m[1], 10); }
        const idx = ARMOR_SPRITE_INDEX[armor.name || ''];
        return (typeof idx === 'number') ? idx : null;
    }

    function resolveAmuletPendantIndex(amulet) {
        if (!amulet) return null;
        if (amulet.spriteKey) { const m = /^amulet_pendant_(\d+)$/.exec(amulet.spriteKey); if (m) return parseInt(m[1], 10); }
        const idx = AMULET_PENDANT_INDEX[amulet.name || ''];
        return (typeof idx === 'number') ? idx : null;
    }

    const PHASE1_ENEMY_POOL = {
        mini_boss: [0],
        boss:      [15],
        elite:     [5, 8],
        monster:   [1, 2, 3, 4]
    };

    const AI_SPRITES = {};
    const AI_SPRITE_READY = {};
    const AI_SPRITE_BOUNDS = {};

    function measureSpriteBounds(key, img) {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (!w || !h) return;
        try {
            const c = document.createElement('canvas');
            c.width = w;
            c.height = h;
            const cctx = c.getContext('2d');
            cctx.drawImage(img, 0, 0);
            const data = cctx.getImageData(0, 0, w, h).data;
            let minY = h;
            let maxY = -1;
            for (let y = 0; y < h; y++) {
                const rowOff = y * w * 4;
                for (let x = 0; x < w; x++) {
                    if (data[rowOff + x * 4 + 3] > 10) {
                        if (y < minY) minY = y;
                        if (y > maxY) maxY = y;
                    }
                }
            }
            if (maxY >= minY) {
                const visH = maxY - minY + 1;
                const footStartY = Math.max(minY, maxY - Math.max(6, Math.round(visH * 0.12)));
                let footMinX = w;
                let footMaxX = -1;
                for (let y = footStartY; y <= maxY; y++) {
                    const rowOff = y * w * 4;
                    for (let x = 0; x < w; x++) {
                        if (data[rowOff + x * 4 + 3] > 10) {
                            if (x < footMinX) footMinX = x;
                            if (x > footMaxX) footMaxX = x;
                        }
                    }
                }
                const footOffsetX = (footMaxX >= footMinX)
                    ? (((footMinX + footMaxX) / 2) - (w / 2))
                    : 0;
                const footHalfW = (footMaxX >= footMinX)
                    ? ((footMaxX - footMinX + 1) / 2)
                    : (w * 0.35);
                AI_SPRITE_BOUNDS[key] = {
                    minY,
                    maxY,
                    visH,
                    bottomPad: h - 1 - maxY,
                    footOffsetX,
                    footHalfW
                };
                return;
            }
        } catch (e) {
            // Fallback if canvas pixel read is blocked
        }
        AI_SPRITE_BOUNDS[key] = { minY: 0, maxY: h - 1, visH: h, bottomPad: 0, footOffsetX: 0, footHalfW: w * 0.35 };
    }

    Object.keys(AI_SPRITE_MANIFEST).forEach((key) => {
        const img = new Image();
        img.onload = () => {
            AI_SPRITE_READY[key] = img.naturalWidth > 0;
            if (key !== 'bg_desert' && key !== 'bg_pyramid' && !key.startsWith('weapon_') && !key.startsWith('amulet_pendant_') && AI_SPRITE_READY[key]) {
                measureSpriteBounds(key, img);
            }
        };
        img.onerror = () => { AI_SPRITE_READY[key] = false; };
        img.src = AI_SPRITE_MANIFEST[key];
        AI_SPRITES[key] = img;
    });

    function getAiSprite(key) {
        return AI_SPRITE_READY[key] ? AI_SPRITES[key] : null;
    }

    function pickPhase1EnemyIndex(type) {
        const pool = PHASE1_ENEMY_POOL[type] || PHASE1_ENEMY_POOL.monster;
        return pool[Math.floor(Math.random() * pool.length)];
    }

    // ------------------------------------------------------------------
    // Pixel-art Sprite Definitions (ASCII grids -> crisp pixel sprites)
    // ------------------------------------------------------------------
    const PLAYER_PALETTES = {
        default: {
            '.': null,
            'k': '#23170d', // outline
            's': '#f2c394', // skin
            'S': '#d49a6a', // skin shade
            'h': '#f7ebd0', // turban / headwrap
            'H': '#d6be8d', // headwrap shade
            'g': '#f5c542', // gold trim
            't': '#2f6db5', // tunic blue
            'T': '#1f497d', // tunic shade
            'c': '#d94b38', // scarf / cape
            'b': '#6e4726', // boots / belt
            'w': '#e6f0fa', // weapon blade
            'W': '#9cb4cc', // blade shade
            'e': '#1a1a1a'  // eyes
        },
        warrior: {
            '.': null,
            'k': '#22140a',
            's': '#f2c394',
            'S': '#d49a6a',
            'h': '#e8b938', // golden helm
            'H': '#b88218',
            'g': '#fff199',
            't': '#c43a2b', // crimson armor
            'T': '#8a2217',
            'c': '#f5c542', // gold plume/cape
            'b': '#5c3a1e',
            'w': '#f2f7fc',
            'W': '#94adc4',
            'e': '#1a1a1a'
        },
        mage: {
            '.': null,
            'k': '#17152e',
            's': '#f2c394',
            'S': '#d49a6a',
            'h': '#2a4d9e', // lapis hood
            'H': '#1a316b',
            'g': '#ffd84d',
            't': '#3867c4', // robe
            'T': '#224285',
            'c': '#4ce0ff', // arcane glow
            'b': '#4a3520',
            'w': '#59ecff', // staff crystal
            'W': '#9e6b38', // staff wood
            'e': '#1a1a1a'
        },
        archer: {
            '.': null,
            'k': '#192114',
            's': '#f2c394',
            'S': '#d49a6a',
            'h': '#3a7d44', // ranger hood
            'H': '#24522b',
            'g': '#f2c94c',
            't': '#4d9658', // green cloak
            'T': '#2d6135',
            'c': '#c97b36', // quiver / sash
            'b': '#59391d',
            'w': '#d4944c', // bow wood
            'W': '#fff2cc', // bow string / tip
            'e': '#1a1a1a'
        },
        desert_mage: {
            '.': null,
            'k': '#21132b',
            's': '#e8b484',
            'S': '#c48d5c',
            'h': '#7b3fa1', // mystic violet veil
            'H': '#512470',
            'g': '#ffcf48',
            't': '#9452bd', // robe
            'T': '#5f2d80',
            'c': '#ff9f43', // sand aura
            'b': '#52341b',
            'w': '#ffbe42', // sun orb
            'W': '#8f5a2b',
            'e': '#1a1a1a'
        }
    };

    // 16x16 Hero Sprite (facing right)
    const SPRITE_HERO_MELEE = [
        '.....kkkkk......',
        '....khhhhhk.....',
        '...khhghhhhk....',
        '...kHsssssHk..w.',
        '...kksekeskk.ww.',
        '....ksssssk..ww.',
        '..cckggkggk.wW..',
        '.cckttttttkwW...',
        '.ckttTttTttgk...',
        '..kkttttttkb....',
        '...kbbbbbbk.....',
        '...kTTkkTTk.....',
        '...kTTkkTTk.....',
        '...kbbkkbbk.....',
        '..kbbk..kbbk....',
        '..kkk....kkk....'
    ];

    const SPRITE_HERO_CASTER = [
        '.....kkkkk....w.',
        '....khhhhhk..www',
        '...khhghhhhk..w.',
        '...kHsssssHk..W.',
        '...kksekeskk..W.',
        '....ksssssk...W.',
        '..cckggkggk...W.',
        '.cckttttttkk..W.',
        '.ckttTggTttkkW..',
        '..kktttttttkkW..',
        '...kTTggTTk..W..',
        '...kTTttTTk..W..',
        '...kTTTTTTk..W..',
        '...kbbkkbbk.....',
        '..kbbk..kbbk....',
        '..kkk....kkk....'
    ];

    const SPRITE_HERO_ARCHER = [
        '.....kkkkk......',
        '....khhhhhk.....',
        '...khhghhhhk.w..',
        '...kHsssssHk..w.',
        '...kksekeskk.W.w',
        '....ksssssk..W.w',
        '..cckggkggk..W.w',
        '.cckttttttkkWW.w',
        '.ckttTttTttk.W.w',
        '..kkttttttkk.W.w',
        '...kbbbbbbk...w.',
        '...kTTkkTTk..w..',
        '...kTTkkTTk.....',
        '...kbbkkbbk.....',
        '..kbbk..kbbk....',
        '..kkk....kkk....'
    ];

    // Enemy Sprites (facing left)
    const ENEMY_PALETTES = {
        monster: {
            '.': null,
            'k': '#211c17',
            'b': '#e8dec3', // mummy bandage
            'B': '#bfb18e', // bandage shade
            'd': '#7a6f57', // dark wrap
            'e': '#7cff4f', // eerie green eyes
            'g': '#d9a441', // gold band
            'c': '#a33b2e'  // accent cloth
        },
        elite: {
            '.': null,
            'k': '#17121c',
            'b': '#3b3347', // anubis black fur
            'B': '#251f2e',
            'g': '#f5c542', // pharaoh gold
            'G': '#b88618',
            'e': '#ff4757', // glowing red eyes
            'c': '#2ec4b6', // turquoise collar
            'w': '#e6f0fa', // spear tip
            'W': '#8c5a2b'  // spear shaft
        },
        mini_boss: {
            '.': null,
            'k': '#1a140a',
            'g': '#ffd147', // golden scarab carapace
            'G': '#c98a18',
            'd': '#8a5510',
            'c': '#20d9c0', // jade gem
            'C': '#138a7a',
            'e': '#ff3838', // crimson eyes
            'b': '#423322'  // legs
        },
        boss: {
            '.': null,
            'k': '#140c1c',
            'g': '#ffd747', // royal gold
            'G': '#b88316',
            'u': '#2855b8', // nemes blue stripe
            'U': '#173475',
            's': '#6e8c78', // cursed pharaoh skin
            'S': '#476150',
            'e': '#42f5ff', // glowing cyan eyes
            'r': '#d92647', // royal crimson cape
            'R': '#8c142b',
            'w': '#ff52e5'  // cursed energy
        }
    };

    // 16x16 Mummy Monster (facing left)
    const SPRITE_ENEMY_MONSTER = [
        '.....kkkkkk.....',
        '....kbbbbbbk....',
        '...kbbBbbbBbk...',
        '...kbekkbekbk...',
        '...kbbbbbbbbk...',
        '....kBddddBk....',
        '..kkkgbggbgkk...',
        '.kbbbBbbbbbbk...',
        'kbbk.kBbbbbBk...',
        'kkk..kbbBbbbk...',
        '.....kcccccck...',
        '....kbbBkkbbk...',
        '....kbbk..kBbk..',
        '....kBbk..kbbk..',
        '...kddk....kddk.',
        '...kkk......kkk.'
    ];

    // 18x18 Anubis Elite Warrior (facing left)
    const SPRITE_ENEMY_ELITE = [
        '......kk...kk.....',
        '..w...kbk..kbk....',
        '.www..kbbkkbbk....',
        '..W..kbbbbbbbbk...',
        '..W..kbeebbbBbk...',
        '..W...kbbbbBbk....',
        '..W....kggcggk....',
        '..W..kkggcccggk...',
        '..Wkkbbbbbbbbbbk..',
        '..W.kbbGggggGbbk..',
        '..W..kbbbbbbbbk...',
        '..W...kggggggk....',
        '..W...kbbkkbbk....',
        '..W...kbbkkbbk....',
        '......kBBkkBBk....',
        '.....kggk..kggk...',
        '.....kbbk..kbbk...',
        '.....kkk....kkk...'
    ];

    // 18x16 Golden Scarab / Sphinx Mini-Boss (facing left)
    const SPRITE_ENEMY_MINIBOSS = [
        '.....kkkkkkkk.....',
        '...kkggggggggkk...',
        '..kggGccccccGggk..',
        '.kggGccCCCCccGggk.',
        '.kgGggGggggGggGgk.',
        'kgeeggGggggGgggggk',
        'kgggggGddddGgggggk',
        'kGggggGggggGggggGk',
        '.kGggGggggggGggGk.',
        '..kddggggggggddk..',
        '.kbbkddddddddkbbk.',
        'kbbk.kbbkkbbk.kbbk',
        'kkk..kbbkkbbk..kkk',
        '....kbbk..kbbk....',
        '....kkk....kkk....',
        '..................'
    ];

    // 20x20 Cursed Pharaoh Boss (facing left)
    const SPRITE_ENEMY_BOSS = [
        '......kkkkkkkk......',
        '....kkggggggggkk....',
        '...kgguuuuuuuuggk...',
        '..kguugggggggguugk..',
        '..kgguuksssskuuggk..',
        '.kguugkseeseskguugk.',
        '.kgguuksssssskuuggk.',
        '.kguuukgSSSSgkuuugk.',
        '..kkggkggwwggkggkk..',
        '.w..krrggggggrrk....',
        'www.krrgGggGgrrrk...',
        '.w.krrrgGggGgrrrrk..',
        '.G.kRRrrgggggrrRRk..',
        '.G..kRRrgggggrRRk...',
        '.G...kRruuuurRRk....',
        '.G...kRruUUurRk.....',
        '.....krrk..krrk.....',
        '....kggk....kggk....',
        '....kGGk....kGGk....',
        '....kkkk....kkkk....'
    ];

    // ------------------------------------------------------------------
    // Sprite Cache (pre-rendered tiny offscreen canvases for blazing speed)
    // ------------------------------------------------------------------
    const spriteCache = new Map();

    function getSpriteCanvas(key, grid, palette) {
        if (spriteCache.has(key)) return spriteCache.get(key);
        const h = grid.length;
        const w = grid[0].length;
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const octx = off.getContext('2d');
        for (let y = 0; y < h; y++) {
            const row = grid[y];
            for (let x = 0; x < w; x++) {
                const ch = row[x];
                const col = palette[ch];
                if (col) {
                    octx.fillStyle = col;
                    octx.fillRect(x, y, 1, 1);
                }
            }
        }
        spriteCache.set(key, off);
        return off;
    }

    function getPlayerSprite(cls, armorSpriteIndex) {
        if (typeof armorSpriteIndex === 'number') {
            const armorKey = 'hero_armor_' + (armorSpriteIndex < 10 ? ('0' + armorSpriteIndex) : String(armorSpriteIndex));
            const armorImg = getAiSprite(armorKey);
            if (armorImg) return { img: armorImg, key: armorKey };
        }
        const base = getAiSprite('hero_base');
        if (base) return { img: base, key: 'hero_base' };
        const ai = getAiSprite('hero_noweapon');
        if (ai) return { img: ai, key: 'hero_noweapon' };
        const keyClass = PLAYER_PALETTES[cls] ? cls : 'default';
        const grid = (keyClass === 'mage' || keyClass === 'desert_mage')
            ? SPRITE_HERO_CASTER
            : (keyClass === 'archer' ? SPRITE_HERO_ARCHER : SPRITE_HERO_MELEE);
        return { img: getSpriteCanvas('player_' + keyClass, grid, PLAYER_PALETTES[keyClass]), key: null };
    }

    function getEnemySprite(type, spriteIndex) {
        if (typeof spriteIndex === 'number') {
            const idxStr = spriteIndex < 10 ? ('0' + spriteIndex) : String(spriteIndex);
            const key = 'enemy_' + idxStr;
            const ai = getAiSprite(key);
            if (ai) return { img: ai, key };
        }
        const t = ENEMY_PALETTES[type] ? type : 'monster';
        const grid = t === 'boss' ? SPRITE_ENEMY_BOSS
            : t === 'mini_boss' ? SPRITE_ENEMY_MINIBOSS
            : t === 'elite' ? SPRITE_ENEMY_ELITE
            : SPRITE_ENEMY_MONSTER;
        return { img: getSpriteCanvas('enemy_' + t, grid, ENEMY_PALETTES[t]), key: null };
    }

    // ------------------------------------------------------------------
    // Localization helper for concise in-canvas retro popups
    // ------------------------------------------------------------------
    function stageText(key) {
        const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
        const dict = {
            dodge: { 'zh-TW': '閃避!', 'en': 'DODGE!', 'fr': 'ESQUIVE!' },
            block: { 'zh-TW': '格擋!', 'en': 'BLOCK!', 'fr': 'PARÉ!' },
            crit:  { 'zh-TW': '暴擊!', 'en': 'CRIT!', 'fr': 'CRIT!' },
            win:   { 'zh-TW': '勝利!', 'en': 'VICTORY!', 'fr': 'VICTOIRE!' },
            flee:  { 'zh-TW': '撤退!', 'en': 'FLEE!', 'fr': 'FUITE!' },
            revive:{ 'zh-TW': '復活!', 'en': 'REVIVE!', 'fr': 'RÉSURRECTION!' },
            rage:  { 'zh-TW': '狂怒!', 'en': 'RAGE!', 'fr': 'RAGE!' },
            atkIn: { 'zh-TW': '攻:', 'en': 'ATK:', 'fr': 'ATQ:' }
        };
        return (dict[key] && (dict[key][lang] || dict[key]['en'])) || key;
    }

    // ------------------------------------------------------------------
    // BattleStage Controller
    // ------------------------------------------------------------------
    const BattleStage = {
        wrap: null,
        canvas: null,
        ctx: null,
        rafId: null,
        lastTs: 0,
        time: 0,
        active: false,
        hideTimer: null,

        // Game state snapshot (updated via sync)
        state: {
            inPyramid: false,
            playerClass: 'default',
            weaponSpriteIndex: null,
            armorSpriteIndex: null,
            amuletPendantIndex: null,
            playerHp: 100,
            playerMaxHp: 100,
            playerShield: 0,
            playerPotions: 0,
            enemyType: 'monster',
            enemySpriteIndex: null,
            enemyName: '',
            enemyHp: 100,
            enemyMaxHp: 100,
            enemyTurns: 3,
            enemyRage: false
        },

        // Animated entity transforms
        player: {
            x: PLAYER_HOME_X,
            y: GROUND_Y,
            scaleX: 1,
            scaleY: 1,
            flash: 0,
            flashColor: '#ffffff',
            alpha: 1,
            shieldTimer: 0,
            afterimages: []
        },
        enemy: {
            x: ENEMY_HOME_X,
            y: GROUND_Y,
            scaleX: 1,
            scaleY: 1,
            flash: 0,
            flashColor: '#ffffff',
            alpha: 1,
            dissolve: 0
        },

        // Visual effects
        shakeTime: 0,
        shakeMag: 0,
        slashes: [],
        projectiles: [],
        particles: [],
        popups: [],
        pillars: [],

        // Action queue so back-to-back events play crisply without overlap
        queue: [],
        currentAction: null,

        init() {
            if (this.canvas) return true;
            this.wrap = document.getElementById('battle-stage-wrap');
            this.canvas = document.getElementById('battle-stage-canvas');
            if (!this.wrap || !this.canvas) return false;
            this.canvas.width = W * RENDER_SCALE;
            this.canvas.height = H * RENDER_SCALE;
            this.ctx = this.canvas.getContext('2d');
            if (this.ctx) {
                this.ctx.imageSmoothingEnabled = false;
            }
            return true;
        },

        _resetEntities() {
            this.player.x = PLAYER_HOME_X;
            this.player.y = GROUND_Y;
            this.player.scaleX = 1;
            this.player.scaleY = 1;
            this.player.flash = 0;
            this.player.alpha = 1;
            this.player.shieldTimer = 0;
            this.player.afterimages = [];

            this.enemy.x = ENEMY_HOME_X;
            this.enemy.y = GROUND_Y;
            this.enemy.scaleX = 1;
            this.enemy.scaleY = 1;
            this.enemy.flash = 0;
            this.enemy.alpha = 1;
            this.enemy.dissolve = 0;

            this.slashes = [];
            this.projectiles = [];
            this.particles = [];
            this.popups = [];
            this.pillars = [];
            this.shakeTime = 0;
            this.shakeMag = 0;
        },

        _resolveHeroStyle(player) {
            const wType = player && player.equipment && player.equipment.weapon && player.equipment.weapon.type;
            if (wType === 'staff') return 'mage';
            if (wType === 'bow') return 'archer';
            if (wType === 'melee') return 'warrior';
            if (player && player.selectedClass) return player.selectedClass;
            return 'default';
        },

        _applySnapshot(game) {
            if (!game) return;
            const p = game.player || {};
            const e = game.enemy || {};
            this.state.inPyramid = !!game.inPyramid;
            this.state.playerClass = this._resolveHeroStyle(p);
            this.state.weaponSpriteIndex = resolveWeaponSpriteIndex(p && p.equipment && p.equipment.weapon);
            this.state.armorSpriteIndex = resolveArmorSpriteIndex(p && p.equipment && p.equipment.armor);
            this.state.amuletPendantIndex = resolveAmuletPendantIndex(p && p.equipment && p.equipment.amulet);
            this.state.playerHp = Math.max(0, Math.round(p.hp || 0));
            this.state.playerMaxHp = Math.max(1, Math.round(p.max_hp || 100));
            this.state.playerShield = Math.max(0, Math.round(p.shield || 0));
            this.state.playerPotions = Math.max(0, Math.round(p.potions || 0));
            this.state.enemyType = e.type || 'monster';
            if (typeof e.spriteIndex === 'number') {
                this.state.enemySpriteIndex = e.spriteIndex;
            } else if (this.state.enemySpriteIndex === null || !game.inBattle) {
                const picked = pickPhase1EnemyIndex(this.state.enemyType);
                this.state.enemySpriteIndex = picked;
                if (game.inBattle && game.enemy) game.enemy.spriteIndex = picked;
            }
            this.state.enemyName = e.name || '';
            this.state.enemyHp = Math.max(0, Math.round(e.hp || 0));
            this.state.enemyMaxHp = Math.max(1, Math.round(e.max_hp || 100));
            this.state.enemyTurns = (typeof e.turnsToAttack === 'number') ? Math.max(0, e.turnsToAttack) : 3;
            this.state.enemyRage = !!(e.buffs && e.buffs.rage && e.buffs.rage.turns > 0);
        },

        syncState(game) {
            if (!game) return;
            this._applySnapshot(game);

            // Auto-show if loaded mid-battle; auto-hide if not in battle and no outro playing
            if (game.inBattle && !this.active) {
                this.enterBattle(game);
            } else if (!game.inBattle && this.active && !this.hideTimer && !this.currentAction && this.queue.length === 0) {
                this.hideNow();
            }
        },

        enterBattle(game) {
            if (!this.init()) return;
            if (this.hideTimer) {
                clearTimeout(this.hideTimer);
                this.hideTimer = null;
            }
            this.active = true;
            this.queue = [];
            this.currentAction = null;
            this.state.enemySpriteIndex = null;
            this._resetEntities();
            if (game) {
                if (game.enemy && typeof game.enemy.spriteIndex !== 'number') {
                    game.enemy.spriteIndex = pickPhase1EnemyIndex(game.enemy.type || 'monster');
                }
                this._applySnapshot(game);
            }

            // Brief drop-in entrance for enemy
            this.enemy.x = W + 24;
            this.enqueue({
                type: 'entrance',
                duration: 0.34,
                update: (t) => {
                    const ease = 1 - Math.pow(1 - t, 3);
                    this.enemy.x = (W + 24) + (ENEMY_HOME_X - (W + 24)) * ease;
                    this.enemy.y = GROUND_Y - Math.sin(t * Math.PI) * 18;
                },
                onEnd: () => {
                    this.enemy.x = ENEMY_HOME_X;
                    this.enemy.y = GROUND_Y;
                    this._spawnDust(ENEMY_HOME_X, GROUND_Y, 6, '#e5c687');
                }
            });

            this.wrap.classList.add('is-active');
            document.body.classList.add('is-in-battle');
            this.wrap.setAttribute('aria-hidden', 'false');
            this._startLoop();
        },

        hideNow() {
            if (this.hideTimer) {
                clearTimeout(this.hideTimer);
                this.hideTimer = null;
            }
            this.active = false;
            this.queue = [];
            this.currentAction = null;
            if (this.wrap) {
                this.wrap.classList.remove('is-active');
                document.body.classList.remove('is-in-battle');
                this.wrap.setAttribute('aria-hidden', 'true');
            }
            this._stopLoop();
        },

        scheduleHide(delayMs) {
            if (this.hideTimer) clearTimeout(this.hideTimer);
            this.hideTimer = setTimeout(() => {
                this.hideTimer = null;
                // Only hide if game is not currently in battle
                if (global.game && global.game.inBattle) return;
                this.hideNow();
            }, delayMs);
        },

        enqueue(action) {
            if (!this.active) return;
            // Cap queue so ultra-fast auto-spin never builds a long backlog
            if (this.queue.length >= 4 && !action.important) {
                this.queue.shift();
            }
            this.queue.push(action);
        },

        // ------------------------------------------------------------------
        // Public Combat Animation Triggers
        // ------------------------------------------------------------------

        /** Player jump-attack (Tower of Destiny parabolic leap + slash) */
        playPlayerAttack(opts) {
            if (!this.active) return;
            const damage = (opts && opts.damage) || 0;
            const isCrit = !!(opts && opts.isCrit);
            let impacted = false;

            this.enqueue({
                type: 'player_attack',
                duration: 0.48,
                update: (t) => {
                    const targetX = ENEMY_HOME_X - 42;
                    if (t < 0.14) {
                        // Anticipation crouch
                        const p = t / 0.14;
                        this.player.x = PLAYER_HOME_X - 4 * p;
                        this.player.y = GROUND_Y;
                        this.player.scaleY = 1 - 0.16 * p;
                        this.player.scaleX = 1 + 0.12 * p;
                    } else if (t < 0.50) {
                        // High parabolic leap forward
                        const p = (t - 0.14) / 0.36;
                        this.player.x = (PLAYER_HOME_X - 4) + (targetX - (PLAYER_HOME_X - 4)) * p;
                        this.player.y = GROUND_Y - Math.sin(p * Math.PI) * 42;
                        this.player.scaleX = 1;
                        this.player.scaleY = 1;
                    } else {
                        if (!impacted) {
                            impacted = true;
                            this._triggerEnemyHit(damage, isCrit, isCrit ? '#ffe44d' : '#ffffff');
                            this.slashes.push({
                                x: ENEMY_HOME_X - 10,
                                y: GROUND_Y - 38,
                                color: isCrit ? '#ffe44d' : '#aef0ff',
                                life: 0.20,
                                maxLife: 0.20,
                                big: isCrit
                            });
                        }
                        // Spring back to home stance
                        const p = (t - 0.50) / 0.50;
                        const ease = 1 - Math.pow(1 - p, 2);
                        this.player.x = targetX + (PLAYER_HOME_X - targetX) * ease;
                        this.player.y = GROUND_Y - Math.sin(p * Math.PI) * 20;
                    }
                },
                onEnd: () => {
                    this.player.x = PLAYER_HOME_X;
                    this.player.y = GROUND_Y;
                    this.player.scaleX = 1;
                    this.player.scaleY = 1;
                }
            });
        },

        /** Player skill attack (hop + projectile/beam to enemy) */
        playPlayerSkill(opts) {
            if (!this.active) return;
            const damage = (opts && opts.damage) || 0;
            const isCrit = !!(opts && opts.isCrit);
            const cls = (opts && opts.playerClass) || this.state.playerClass;
            const projColor = cls === 'mage' ? '#52e3ff'
                : cls === 'desert_mage' ? '#ff9f43'
                : cls === 'archer' ? '#7dff72'
                : cls === 'warrior' ? '#ff5c4d'
                : '#ffe04d';
            let fired = false;
            let impacted = false;

            this.enqueue({
                type: 'player_skill',
                duration: 0.50,
                update: (t) => {
                    if (t < 0.28) {
                        const p = t / 0.28;
                        this.player.y = GROUND_Y - Math.sin(p * Math.PI) * 14;
                        this.player.x = PLAYER_HOME_X + Math.sin(p * Math.PI) * 10;
                        if (Math.random() < 0.45) {
                            this._spawnSparks(this.player.x + 16, this.player.y - 38, 1, projColor);
                        }
                    } else {
                        this.player.x = PLAYER_HOME_X;
                        this.player.y = GROUND_Y;
                        if (!fired) {
                            fired = true;
                            this.projectiles.push({
                                x: PLAYER_HOME_X + 26,
                                y: GROUND_Y - 40,
                                tx: ENEMY_HOME_X - 16,
                                ty: GROUND_Y - 40,
                                color: projColor,
                                kind: cls === 'archer' ? 'arrow' : 'orb',
                                t: 0,
                                duration: 0.20
                            });
                        }
                        if (t >= 0.66 && !impacted) {
                            impacted = true;
                            this._triggerEnemyHit(damage, isCrit, projColor);
                            this._spawnSparks(ENEMY_HOME_X, GROUND_Y - 40, 12, projColor);
                        }
                    }
                },
                onEnd: () => {
                    this.player.x = PLAYER_HOME_X;
                    this.player.y = GROUND_Y;
                }
            });
        },

        /** Bloodline burst (solar/celestial pillar descending on enemy) */
        playBloodline(opts) {
            if (!this.active) return;
            const damage = (opts && opts.damage) || 0;
            const isCrit = !!(opts && opts.isCrit);
            let struck = false;

            this.enqueue({
                type: 'bloodline',
                duration: 0.56,
                update: (t) => {
                    this.player.y = GROUND_Y - Math.sin(Math.min(1, t * 2) * Math.PI) * 18;
                    if (t >= 0.24 && !struck) {
                        struck = true;
                        this.pillars.push({
                            x: ENEMY_HOME_X,
                            color: '#ffd84d',
                            core: '#ffffff',
                            life: 0.34,
                            maxLife: 0.34
                        });
                        this._triggerEnemyHit(damage, isCrit, '#ffd84d');
                        this._spawnSparks(ENEMY_HOME_X, GROUND_Y - 44, 16, '#ffd84d');
                    }
                },
                onEnd: () => {
                    this.player.y = GROUND_Y;
                }
            });
        },

        /** Player shield / defense */
        playDefend(opts) {
            if (!this.active) return;
            const shield = (opts && opts.shield) || 0;
            let popped = false;

            this.enqueue({
                type: 'defend',
                duration: 0.38,
                update: (t) => {
                    this.player.shieldTimer = 0.55;
                    this.player.y = GROUND_Y - Math.sin(t * Math.PI) * 6;
                    if (!popped) {
                        popped = true;
                        this._spawnSparks(PLAYER_HOME_X + 18, GROUND_Y - 38, 8, '#6bd4ff');
                        if (shield > 0) {
                            this._spawnPopup(PLAYER_HOME_X, GROUND_Y - 82, `+${shield}`, '#6bd4ff', false);
                        }
                    }
                },
                onEnd: () => {
                    this.player.y = GROUND_Y;
                }
            });
        },

        /** Potion heal */
        playHeal(opts) {
            if (!this.active) return;
            const hp = (opts && opts.hp) || 0;
            let popped = false;

            this.enqueue({
                type: 'heal',
                duration: 0.36,
                update: (t) => {
                    this.player.y = GROUND_Y - Math.sin(t * Math.PI) * 8;
                    if (!popped) {
                        popped = true;
                        this._spawnSparks(PLAYER_HOME_X, GROUND_Y - 38, 10, '#62f582');
                        if (hp > 0) {
                            this._spawnPopup(PLAYER_HOME_X, GROUND_Y - 82, `+${hp} HP`, '#62f582', false);
                        }
                    }
                },
                onEnd: () => {
                    this.player.y = GROUND_Y;
                }
            });
        },

        /** Luck / Gold popup */
        playBuff(opts) {
            if (!this.active) return;
            const label = (opts && opts.label) || '+1';
            const color = (opts && opts.color) || '#ffd84d';
            let popped = false;

            this.enqueue({
                type: 'buff',
                duration: 0.30,
                update: (t) => {
                    this.player.y = GROUND_Y - Math.sin(t * Math.PI) * 7;
                    if (!popped) {
                        popped = true;
                        this._spawnSparks(PLAYER_HOME_X, GROUND_Y - 38, 7, color);
                        this._spawnPopup(PLAYER_HOME_X, GROUND_Y - 82, label, color, false);
                    }
                },
                onEnd: () => {
                    this.player.y = GROUND_Y;
                }
            });
        },

        /**
         * Enemy leap-attack!
         * If dodged === true: player leaps backward with cyan afterimage trails + DODGE! popup.
         * If dodged === false: player blocks or flashes red & recoils with damage popup.
         */
        playEnemyAttack(opts) {
            if (!this.active) return;
            const dodged = !!(opts && opts.dodged);
            const actual = (opts && opts.actual) || 0;
            const absorbed = (opts && opts.absorbed) || 0;
            const isRage = !!(opts && opts.rage);
            let resolved = false;

            this.enqueue({
                type: 'enemy_attack',
                duration: 0.54,
                update: (t) => {
                    const targetX = PLAYER_HOME_X + 40;
                    if (t < 0.14) {
                        const p = t / 0.14;
                        this.enemy.x = ENEMY_HOME_X + 5 * p;
                        this.enemy.scaleY = 1 - 0.14 * p;
                        if (isRage && p < 0.2) {
                            this._spawnPopup(ENEMY_HOME_X, GROUND_Y - 84, stageText('rage'), '#ff5252', true);
                        }
                    } else if (t < 0.48) {
                        const p = (t - 0.14) / 0.34;
                        this.enemy.x = (ENEMY_HOME_X + 5) + (targetX - (ENEMY_HOME_X + 5)) * p;
                        this.enemy.y = GROUND_Y - Math.sin(p * Math.PI) * 38;
                        this.enemy.scaleY = 1;

                        // If dodging, start player's nimble backflip/back-hop right as enemy closes in!
                        if (dodged && p > 0.45) {
                            const dp = (p - 0.45) / 0.55;
                            this.player.x = PLAYER_HOME_X - Math.sin(dp * Math.PI * 0.5) * 34;
                            this.player.y = GROUND_Y - Math.sin(dp * Math.PI) * 26;
                            if (Math.random() < 0.6) {
                                this.player.afterimages.push({
                                    x: this.player.x,
                                    y: this.player.y,
                                    life: 0.22,
                                    maxLife: 0.22
                                });
                            }
                        }
                    } else {
                        if (!resolved) {
                            resolved = true;
                            if (dodged) {
                                this._spawnPopup(PLAYER_HOME_X - 18, GROUND_Y - 82, stageText('dodge'), '#4cf7ff', true);
                                this._spawnDust(PLAYER_HOME_X - 28, GROUND_Y, 6, '#a5f3fc');
                            } else if (actual <= 0 && absorbed > 0) {
                                this.player.shieldTimer = 0.45;
                                this._spawnSparks(PLAYER_HOME_X + 14, GROUND_Y - 38, 10, '#6bd4ff');
                                this._spawnPopup(PLAYER_HOME_X, GROUND_Y - 82, stageText('block'), '#6bd4ff', true);
                                this._shake(0.14, 2);
                            } else {
                                this.player.flash = 0.24;
                                this.player.flashColor = '#ff3b3b';
                                this.slashes.push({
                                    x: PLAYER_HOME_X + 10,
                                    y: GROUND_Y - 38,
                                    color: '#ff4d4d',
                                    life: 0.20,
                                    maxLife: 0.20,
                                    big: false
                                });
                                this._spawnSparks(PLAYER_HOME_X, GROUND_Y - 38, 10, '#ff5959');
                                const label = actual > 0 ? `-${actual}` : `-${absorbed}`;
                                this._spawnPopup(PLAYER_HOME_X, GROUND_Y - 82, label, '#ff5959', actual >= 30);
                                this._shake(0.20, 4);
                            }
                        }
                        const p = (t - 0.48) / 0.52;
                        const ease = 1 - Math.pow(1 - p, 2);
                        this.enemy.x = targetX + (ENEMY_HOME_X - targetX) * ease;
                        this.enemy.y = GROUND_Y - Math.sin(p * Math.PI) * 16;

                        if (dodged) {
                            // Player hops cleanly back to home spot
                            this.player.x = (PLAYER_HOME_X - 34) + 34 * ease;
                            this.player.y = GROUND_Y - Math.sin(p * Math.PI) * 10;
                        } else if (actual > 0) {
                            // Recoil and recover
                            this.player.x = PLAYER_HOME_X - Math.sin(p * Math.PI) * 10;
                        }
                    }
                },
                onEnd: () => {
                    this.enemy.x = ENEMY_HOME_X;
                    this.enemy.y = GROUND_Y;
                    this.enemy.scaleY = 1;
                    this.player.x = PLAYER_HOME_X;
                    this.player.y = GROUND_Y;
                }
            });
        },

        /** Enemy defeated + player victory hops -> smooth collapse */
        playVictory() {
            if (!this.active) return;
            this.state.enemyHp = 0;
            let burst = false;

            this.enqueue({
                type: 'victory',
                important: true,
                duration: 0.95,
                update: (t) => {
                    if (!burst) {
                        burst = true;
                        this.state.enemyHp = 0;
                        this._spawnSparks(ENEMY_HOME_X, GROUND_Y - 40, 18, '#ffd84d');
                        this._spawnPopup(W / 2, 64, stageText('win'), '#ffe44d', true);
                    }
                    // Enemy collapses, dissolves, and fades out completely
                    this.enemy.scaleY = Math.max(0.12, 1 - t * 1.15);
                    this.enemy.alpha = Math.max(0, 1 - t * 1.75);
                    this.enemy.y = GROUND_Y + t * 14;
                    // Player does two happy victory hops
                    const hops = Math.abs(Math.sin(t * Math.PI * 3));
                    this.player.y = GROUND_Y - hops * 18;
                },
                onEnd: () => {
                    this.player.y = GROUND_Y;
                    this.enemy.alpha = 0;
                    this.enemy.scaleY = 0.12;
                    this.scheduleHide(380);
                }
            });
        },

        /** Player flees left with dust puffs -> hide */
        playFlee() {
            if (!this.active) return;
            let popped = false;

            this.enqueue({
                type: 'flee',
                important: true,
                duration: 0.45,
                update: (t) => {
                    if (!popped) {
                        popped = true;
                        this._spawnPopup(PLAYER_HOME_X, GROUND_Y - 82, stageText('flee'), '#ffe89e', false);
                        this._spawnDust(PLAYER_HOME_X, GROUND_Y, 8, '#f0d8a8');
                    }
                    this.player.x = PLAYER_HOME_X - t * 110;
                    this.player.y = GROUND_Y - Math.abs(Math.sin(t * Math.PI * 3)) * 10;
                    this.player.alpha = Math.max(0, 1 - t * 1.2);
                },
                onEnd: () => {
                    this.scheduleHide(120);
                }
            });
        },

        /** Player auto-revive with potion */
        playRevive() {
            if (!this.active) return;
            let popped = false;
            this.enqueue({
                type: 'revive',
                important: true,
                duration: 0.50,
                update: (t) => {
                    if (!popped) {
                        popped = true;
                        this.pillars.push({
                            x: PLAYER_HOME_X,
                            color: '#62f582',
                            core: '#ffffff',
                            life: 0.40,
                            maxLife: 0.40
                        });
                        this._spawnPopup(PLAYER_HOME_X, GROUND_Y - 84, stageText('revive'), '#62f582', true);
                    }
                    this.player.y = GROUND_Y - Math.sin(t * Math.PI) * 16;
                },
                onEnd: () => {
                    this.player.y = GROUND_Y;
                }
            });
        },

        /** Player defeated (game over) */
        playDefeat() {
            if (!this.active) return;
            this.enqueue({
                type: 'defeat',
                important: true,
                duration: 0.70,
                update: (t) => {
                    this.player.alpha = Math.max(0.2, 1 - t * 0.9);
                    this.player.y = GROUND_Y + t * 8;
                },
                onEnd: () => {
                    this.scheduleHide(400);
                }
            });
        },

        // ------------------------------------------------------------------
        // Internal VFX Helpers
        // ------------------------------------------------------------------
        _triggerEnemyHit(damage, isCrit, sparkColor) {
            this.enemy.flash = 0.22;
            this.enemy.flashColor = isCrit ? '#ffe44d' : '#ff4757';
            this.enemy.x = ENEMY_HOME_X + (isCrit ? 12 : 7);
            this._spawnSparks(ENEMY_HOME_X, GROUND_Y - 40, isCrit ? 16 : 9, sparkColor);
            if (damage > 0) {
                const txt = isCrit ? `${stageText('crit')} -${damage}` : `-${damage}`;
                this._spawnPopup(ENEMY_HOME_X, GROUND_Y - 84, txt, isCrit ? '#ffe44d' : '#ffffff', isCrit);
            }
            this._shake(isCrit ? 0.24 : 0.13, isCrit ? 5 : 2.5);
        },

        _shake(duration, magnitude) {
            this.shakeTime = Math.max(this.shakeTime, duration);
            this.shakeMag = Math.max(this.shakeMag, magnitude);
        },

        _spawnSparks(x, y, count, color) {
            for (let i = 0; i < count; i++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 28 + Math.random() * 68;
                this.particles.push({
                    x, y,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd - 20,
                    size: Math.random() < 0.45 ? 3 : 2,
                    color,
                    gravity: 160,
                    life: 0.28 + Math.random() * 0.22,
                    maxLife: 0.50
                });
            }
        },

        _spawnDust(x, y, count, color) {
            for (let i = 0; i < count; i++) {
                this.particles.push({
                    x: x + (Math.random() - 0.5) * 16,
                    y: y - 2,
                    vx: (Math.random() - 0.5) * 34,
                    vy: -10 - Math.random() * 24,
                    size: 3,
                    color,
                    gravity: 40,
                    life: 0.30 + Math.random() * 0.15,
                    maxLife: 0.45
                });
            }
        },

        _spawnPopup(x, y, text, color, big) {
            this.popups.push({
                x, y,
                text,
                color,
                big: !!big,
                life: 0.85,
                maxLife: 0.85
            });
        },

        // ------------------------------------------------------------------
        // Main Loop
        // ------------------------------------------------------------------
        _startLoop() {
            if (this.rafId) return;
            this.lastTs = performance.now();
            const tick = (now) => {
                if (!this.active) {
                    this.rafId = null;
                    return;
                }
                const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
                this.lastTs = now;
                this._update(dt);
                this._render();
                this.rafId = requestAnimationFrame(tick);
            };
            this.rafId = requestAnimationFrame(tick);
        },

        _stopLoop() {
            if (this.rafId) {
                cancelAnimationFrame(this.rafId);
                this.rafId = null;
            }
        },

        _update(dt) {
            this.time += dt;

            // Advance active queued action
            if (!this.currentAction && this.queue.length > 0) {
                this.currentAction = this.queue.shift();
                this.currentAction.elapsed = 0;
            }
            if (this.currentAction) {
                this.currentAction.elapsed += dt;
                const t = Math.min(1, this.currentAction.elapsed / this.currentAction.duration);
                if (typeof this.currentAction.update === 'function') {
                    this.currentAction.update(t);
                }
                if (t >= 1) {
                    const done = this.currentAction;
                    this.currentAction = null;
                    if (typeof done.onEnd === 'function') done.onEnd();
                }
            } else {
                // Smoothly settle enemy knockback back to home x
                this.enemy.x += (ENEMY_HOME_X - this.enemy.x) * Math.min(1, dt * 12);
                this.player.x += (PLAYER_HOME_X - this.player.x) * Math.min(1, dt * 12);
            }

            // Decay entity flashes / shield
            if (this.player.flash > 0) this.player.flash = Math.max(0, this.player.flash - dt);
            if (this.enemy.flash > 0) this.enemy.flash = Math.max(0, this.enemy.flash - dt);
            if (this.player.shieldTimer > 0) this.player.shieldTimer = Math.max(0, this.player.shieldTimer - dt);
            if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

            // Afterimages
            for (let i = this.player.afterimages.length - 1; i >= 0; i--) {
                this.player.afterimages[i].life -= dt;
                if (this.player.afterimages[i].life <= 0) this.player.afterimages.splice(i, 1);
            }

            // Projectiles
            for (let i = this.projectiles.length - 1; i >= 0; i--) {
                const pr = this.projectiles[i];
                pr.t += dt / pr.duration;
                if (pr.t >= 1) {
                    this.projectiles.splice(i, 1);
                }
            }

            // Slashes
            for (let i = this.slashes.length - 1; i >= 0; i--) {
                this.slashes[i].life -= dt;
                if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
            }

            // Pillars
            for (let i = this.pillars.length - 1; i >= 0; i--) {
                this.pillars[i].life -= dt;
                if (this.pillars[i].life <= 0) this.pillars.splice(i, 1);
            }

            // Particles
            for (let i = this.particles.length - 1; i >= 0; i--) {
                const pt = this.particles[i];
                pt.x += pt.vx * dt;
                pt.y += pt.vy * dt;
                pt.vy += pt.gravity * dt;
                pt.life -= dt;
                if (pt.life <= 0) this.particles.splice(i, 1);
            }

            // Floating popups
            for (let i = this.popups.length - 1; i >= 0; i--) {
                const po = this.popups[i];
                po.y -= 22 * dt;
                po.life -= dt;
                if (po.life <= 0) this.popups.splice(i, 1);
            }
        },

        // ------------------------------------------------------------------
        // Retro Pixel Rendering
        // ------------------------------------------------------------------
        _render() {
            const ctx = this.ctx;
            if (!ctx) return;
            ctx.save();
            ctx.scale(RENDER_SCALE, RENDER_SCALE);
            ctx.imageSmoothingEnabled = false;

            // Camera shake
            if (this.shakeTime > 0) {
                const sx = Math.round((Math.random() - 0.5) * 2 * this.shakeMag);
                const sy = Math.round((Math.random() - 0.5) * 2 * this.shakeMag);
                ctx.translate(sx, sy);
            }

            // 1. Background
            if (this.state.inPyramid) {
                this._drawPyramidBg(ctx);
            } else {
                this._drawDesertBg(ctx);
            }

            // Resolve player & enemy sprites/bounds before drawing shadows so shadows align dead-center under feet
            // Phase 4 proportions: Hero = 70-75% of normal enemy, Mini-Boss/Boss = 1.4-1.6x Hero, shared GROUND_Y & scaled shadows
            const pEntry = getPlayerSprite(this.state.playerClass, this.state.armorSpriteIndex);
            const pSprite = pEntry.img;
            const pIsAi = (pSprite instanceof HTMLImageElement);
            const pBounds = pEntry.key ? AI_SPRITE_BOUNDS[pEntry.key] : null;
            const pTargetH = Math.round(H * 0.40); // 64px hero height
            const pScale = pIsAi
                ? (pTargetH / ((pBounds && pBounds.visH) || pSprite.naturalHeight || 256))
                : 1.6;
            const pBottomPad = (pIsAi && pBounds) ? (pBounds.bottomPad * pScale) : 0;

            const eEntry = getEnemySprite(this.state.enemyType, this.state.enemySpriteIndex);
            const eSprite = eEntry.img;
            const eIsAi = (eSprite instanceof HTMLImageElement);
            const eBounds = eEntry.key ? AI_SPRITE_BOUNDS[eEntry.key] : null;
            const enemyTier = this.state.enemyType || 'monster';
            const eRatio = enemyTier === 'boss' ? 1.58
                : enemyTier === 'mini_boss' ? 1.48
                : enemyTier === 'elite' ? 1.40
                : 1.36; // hero = 64/87 ≈ 73.5% of normal enemy
            const eTargetH = Math.round(pTargetH * eRatio);
            const eScale = eIsAi
                ? (eTargetH / ((eBounds && eBounds.visH) || eSprite.naturalHeight || 128))
                : (enemyTier === 'boss' ? 2.5 : enemyTier === 'mini_boss' ? 2.3 : 2.1);
            const eBottomPad = (eIsAi && eBounds) ? (eBounds.bottomPad * eScale) : 0;

            // 2. Ground shadows (semi-transparent black ovals dead-center under feet, scale with entity size & jump height)
            const pShadowX = this.player.x + (pIsAi && pBounds ? pBounds.footOffsetX * pScale : 0);
            const pShadowRx = (pIsAi && pBounds) ? Math.max(14, Math.round(pBounds.footHalfW * pScale * 1.02)) : 18;
            const pShadowRy = Math.max(3, Math.round(pTargetH * 0.055));
            this._drawShadow(ctx, pShadowX, Math.max(0, GROUND_Y - this.player.y), pShadowRx, pShadowRy, this.player.alpha);

            const eShadowX = this.enemy.x + (eIsAi && eBounds ? eBounds.footOffsetX * eScale : 0);
            const eShadowRx = (eIsAi && eBounds) ? Math.max(16, Math.round(eBounds.footHalfW * eScale * 1.02)) : 24;
            const eShadowRy = Math.max(3.5, Math.round(eTargetH * 0.055));
            this._drawShadow(ctx, eShadowX, Math.max(0, GROUND_Y - this.enemy.y), eShadowRx, eShadowRy, this.enemy.alpha);

            // 3. Light pillars behind entities
            for (const pil of this.pillars) {
                const ratio = pil.life / pil.maxLife;
                const pw = Math.round(24 * ratio) + 6;
                ctx.save();
                ctx.globalAlpha = Math.min(0.85, ratio * 1.1);
                ctx.fillStyle = pil.color;
                ctx.fillRect(Math.round(pil.x - pw / 2), 0, pw, GROUND_Y + 4);
                ctx.fillStyle = pil.core;
                ctx.fillRect(Math.round(pil.x - pw / 4), 0, Math.max(2, Math.round(pw / 2)), GROUND_Y + 4);
                ctx.restore();
            }

            // 4. Player dodge afterimages
            for (const ai of this.player.afterimages) {
                ctx.save();
                ctx.globalAlpha = (ai.life / ai.maxLife) * 0.45;
                this._drawSprite(ctx, pSprite, ai.x, ai.y + pBottomPad, pScale, 1, 1, '#52e3ff', false);
                ctx.restore();
            }

            // 5. Player sprite (with subtle idle breathing bob when grounded)
            const pIdleBob = (!this.currentAction) ? Math.round(Math.sin(this.time * 4.5) * 1.2) : 0;
            ctx.save();
            ctx.globalAlpha = this.player.alpha;
            this._drawSprite(
                ctx, pSprite,
                this.player.x, this.player.y + pBottomPad + pIdleBob,
                pScale, this.player.scaleX, this.player.scaleY,
                this.player.flash > 0 ? this.player.flashColor : null,
                false
            );
            ctx.restore();

            // 5a. Equipped amulet pendant on hero's chest (small, above armor)
            if (typeof this.state.amuletPendantIndex === 'number') {
                const pIdx = this.state.amuletPendantIndex;
                const pendant = getAiSprite('amulet_pendant_' + (pIdx < 10 ? ('0' + pIdx) : String(pIdx)));
                if (pendant) {
                    ctx.save();
                    ctx.globalAlpha = this.player.alpha;
                    ctx.imageSmoothingEnabled = true;
                    ctx.imageSmoothingQuality = 'high';
                    // 20px (was 17) + dark halo: gold pendants (e.g. luck) were
                    // swallowed by gold/pharaoh armor at the old size with no outline.
                    const pendSize = 20;
                    const pendX = Math.round(this.player.x + 3 - pendSize / 2);
                    const pendY = Math.round(this.player.y - 38 + pIdleBob);
                    ctx.shadowColor = 'rgba(43, 24, 4, 0.9)';
                    ctx.shadowBlur = 3;
                    ctx.drawImage(pendant, pendX, pendY, pendSize, pendSize);
                    ctx.shadowBlur = 0;
                    ctx.drawImage(pendant, pendX, pendY, pendSize, pendSize);
                    ctx.restore();
                }
            }

            // 5b. Equipped weapon overlay on hero's right hand
            this._drawWeapon(
                ctx,
                this.player.x,
                this.player.y + pIdleBob,
                this.player.scaleX,
                this.player.scaleY,
                this.player.alpha,
                this.player.flash > 0 ? this.player.flashColor : null
            );

            // Active shield barrier shimmer: curved arc in front of the hero.
            // (Previously two straight vertical bars at hand height, which read
            // as a stray blue line next to the hand rather than a shield.)
            if (this.player.shieldTimer > 0 || this.state.playerShield > 0) {
                const pulse = this.player.shieldTimer > 0 ? 0.72 : (0.30 + Math.sin(this.time * 4) * 0.08);
                ctx.save();
                ctx.globalAlpha = pulse;
                const cx = this.player.x + 8;
                const cy = this.player.y - 34 + pIdleBob;
                // faint filled sector so the barrier reads as a surface
                ctx.fillStyle = '#6bd4ff';
                ctx.globalAlpha = pulse * 0.16;
                ctx.beginPath();
                ctx.ellipse(cx, cy, 30, 38, 0, -1.15, 1.15);
                ctx.closePath();
                ctx.fill();
                // bright rim
                ctx.globalAlpha = pulse;
                ctx.strokeStyle = '#6bd4ff';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.ellipse(cx, cy, 30, 38, 0, -1.15, 1.15);
                ctx.stroke();
                ctx.strokeStyle = '#dff7ff';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.ellipse(cx, cy, 27, 35, 0, -1.05, 1.05);
                ctx.stroke();
                ctx.restore();
            }

            // 6. Enemy sprite (with idle bob & rage aura)
            const eIdleBob = (!this.currentAction) ? Math.round(Math.sin(this.time * 3.8 + 1.4) * 1.4) : 0;
            if (this.state.enemyRage && this.enemy.alpha > 0.1) {
                ctx.save();
                ctx.globalAlpha = 0.35 + Math.sin(this.time * 12) * 0.15;
                ctx.fillStyle = '#ff4757';
                ctx.fillRect(Math.round(this.enemy.x - 36), Math.round(this.enemy.y - 82), 72, 82);
                ctx.restore();
            }
            ctx.save();
            ctx.globalAlpha = this.enemy.alpha;
            this._drawSprite(
                ctx, eSprite,
                this.enemy.x, this.enemy.y + eBottomPad + eIdleBob,
                eScale, this.enemy.scaleX, this.enemy.scaleY,
                this.enemy.flash > 0 ? this.enemy.flashColor : null,
                false
            );
            ctx.restore();

            // 7. Projectiles
            for (const pr of this.projectiles) {
                const px = Math.round(pr.x + (pr.tx - pr.x) * pr.t);
                const py = Math.round(pr.y + (pr.ty - pr.y) * pr.t - Math.sin(pr.t * Math.PI) * 10);
                if (pr.kind === 'arrow') {
                    ctx.fillStyle = '#5c3a1e';
                    ctx.fillRect(px - 8, py, 12, 2);
                    ctx.fillStyle = pr.color;
                    ctx.fillRect(px + 2, py - 1, 4, 4);
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(px - 10, py - 1, 3, 4);
                } else {
                    ctx.fillStyle = pr.color;
                    ctx.fillRect(px - 5, py - 5, 10, 10);
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(px - 2, py - 2, 4, 4);
                    // Trail pixels
                    ctx.globalAlpha = 0.55;
                    ctx.fillStyle = pr.color;
                    ctx.fillRect(px - 11, py - 3, 5, 6);
                    ctx.globalAlpha = 1;
                }
            }

            // 8. Pixel Slash Arcs
            for (const sl of this.slashes) {
                const r = sl.life / sl.maxLife;
                ctx.save();
                ctx.globalAlpha = r;
                ctx.fillStyle = sl.color;
                const sz = sl.big ? 1.4 : 1;
                const cx = Math.round(sl.x);
                const cy = Math.round(sl.y);
                for (let k = -4; k <= 4; k++) {
                    const ox = Math.round(k * 3 * sz);
                    const oy = Math.round(k * 3 * sz - (16 - k * k) * 0.45 * sz);
                    ctx.fillRect(cx + ox, cy + oy, Math.round(4 * sz), Math.round(3 * sz));
                }
                ctx.restore();
            }

            // 9. Particles
            for (const pt of this.particles) {
                ctx.save();
                ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
                ctx.fillStyle = pt.color;
                ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
                ctx.restore();
            }

            // 10. Top Mini Retro HUD (HP bars + Enemy Attack Countdown)
            this._drawMiniHud(ctx);

            // 11. Floating Retro Damage / Dodge Popups
            for (const po of this.popups) {
                ctx.save();
                ctx.globalAlpha = Math.min(1, (po.life / po.maxLife) * 1.6);
                ctx.font = po.big ? 'bold 12px monospace' : 'bold 10px monospace';
                ctx.textAlign = 'center';
                ctx.fillStyle = '#1b1108';
                ctx.fillText(po.text, Math.round(po.x) + 1, Math.round(po.y) + 1);
                ctx.fillText(po.text, Math.round(po.x) - 1, Math.round(po.y));
                ctx.fillStyle = po.color;
                ctx.fillText(po.text, Math.round(po.x), Math.round(po.y));
                ctx.restore();
            }

            ctx.restore();
        },

        _drawDesertBg(ctx) {
            const bg = getAiSprite('bg_desert');
            if (bg) {
                ctx.save();
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(bg, 0, 0, W, H);
                ctx.restore();
                return;
            }
            // Layered retro sunset sky bands
            ctx.fillStyle = '#3c2c5e';
            ctx.fillRect(0, 0, W, 18);
            ctx.fillStyle = '#75416b';
            ctx.fillRect(0, 18, W, 16);
            ctx.fillStyle = '#c46a4d';
            ctx.fillRect(0, 34, W, 18);
            ctx.fillStyle = '#eba459';
            ctx.fillRect(0, 52, W, 20);
            ctx.fillStyle = '#f5cf7d';
            ctx.fillRect(0, 72, W, 12);

            // Pixel twinkling stars in upper sky
            ctx.fillStyle = '#fff5cc';
            const stars = [[26, 8], [74, 14], [142, 6], [218, 12], [286, 9], [188, 22]];
            for (let i = 0; i < stars.length; i++) {
                if (Math.sin(this.time * 3 + i * 1.7) > -0.3) {
                    ctx.fillRect(stars[i][0], stars[i][1], 2, 2);
                }
            }

            // Glowing Egyptian sun disc
            ctx.fillStyle = '#ffe580';
            ctx.fillRect(150, 34, 20, 20);
            ctx.fillStyle = '#fff7cc';
            ctx.fillRect(154, 38, 12, 12);

            // Distant pixel pyramids (with sunlit & shaded faces)
            this._drawPyramidSilhouette(ctx, 118, 78, 52, '#d49a4c', '#a87032');
            this._drawPyramidSilhouette(ctx, 205, 78, 38, '#c98e44', '#9c662b');
            this._drawPyramidSilhouette(ctx, 48, 78, 26, '#c78c42', '#996329');

            // Sand arena floor
            ctx.fillStyle = '#e0b467';
            ctx.fillRect(0, 78, W, 18);
            ctx.fillStyle = '#c99749';
            ctx.fillRect(0, 96, W, H - 96);

            // Subtle sandstone floor tile accents
            ctx.fillStyle = '#b58038';
            ctx.fillRect(0, 95, W, 2);
            for (let x = 8; x < W; x += 24) {
                ctx.fillRect(x, 100, 12, 2);
                ctx.fillRect(x + 12, 106, 8, 2);
            }
        },

        _drawPyramidBg(ctx) {
            const bg = getAiSprite('bg_pyramid');
            if (bg) {
                ctx.save();
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                // Cover-crop 1920x1280 (3:2) to 320x160 (2:1) keeping ceiling sunbeams, torches, sarcophagus & floor intact
                const sw = bg.naturalWidth || 1920;
                const sh = bg.naturalHeight || 1280;
                const targetH = Math.round(sw * (H / W));
                const sy = Math.max(0, Math.round((sh - targetH) * 0.42));
                ctx.drawImage(bg, 0, sy, sw, Math.min(sh - sy, targetH), 0, 0, W, H);
                ctx.restore();
                return;
            }
            // Deep torchlit tomb chamber
            ctx.fillStyle = '#241a12';
            ctx.fillRect(0, 0, W, 80);

            // Stone masonry courses
            ctx.fillStyle = '#332418';
            for (let y = 14; y < 78; y += 16) {
                ctx.fillRect(0, y, W, 14);
                ctx.fillStyle = '#261b12';
                const off = (y % 32 === 0) ? 0 : 16;
                for (let x = off; x < W; x += 32) {
                    ctx.fillRect(x, y, 2, 14);
                }
                ctx.fillStyle = '#332418';
            }

            // Carved stone pillars
            const pillars = [24, 152, 282];
            for (const px of pillars) {
                ctx.fillStyle = '#4a3522';
                ctx.fillRect(px, 12, 14, 68);
                ctx.fillStyle = '#5e452d';
                ctx.fillRect(px + 2, 12, 4, 68);
                ctx.fillStyle = '#b8860b';
                ctx.fillRect(px - 2, 12, 18, 4);
                ctx.fillRect(px - 2, 74, 18, 4);
            }

            // Flickering wall torches
            const torches = [88, 224];
            const flick = Math.floor(this.time * 10) % 2;
            for (const tx of torches) {
                // Warm glow halo
                ctx.save();
                ctx.globalAlpha = 0.20 + flick * 0.06;
                ctx.fillStyle = '#ff9f43';
                ctx.fillRect(tx - 12, 24, 28, 28);
                ctx.restore();
                // Sconce
                ctx.fillStyle = '#7a5733';
                ctx.fillRect(tx, 40, 4, 10);
                // Flame
                ctx.fillStyle = '#ff6b2b';
                ctx.fillRect(tx - 1, 32 - flick, 6, 8 + flick);
                ctx.fillStyle = '#ffe45e';
                ctx.fillRect(tx, 34, 4, 5);
            }

            // Temple floor
            ctx.fillStyle = '#634930';
            ctx.fillRect(0, 78, W, 18);
            ctx.fillStyle = '#473320';
            ctx.fillRect(0, 96, W, H - 96);
            ctx.fillStyle = '#8c6b43';
            ctx.fillRect(0, 78, W, 2);
            for (let x = 0; x < W; x += 20) {
                ctx.fillRect(x, 96, 10, 2);
            }
        },

        _drawPyramidSilhouette(ctx, cx, baseY, height, lightColor, darkColor) {
            for (let row = 0; row < height; row += 2) {
                const half = Math.round((row / height) * height);
                ctx.fillStyle = lightColor;
                ctx.fillRect(cx - half, baseY - height + row, half, 2);
                ctx.fillStyle = darkColor;
                ctx.fillRect(cx, baseY - height + row, half + 1, 2);
            }
        },

        _drawShadow(ctx, x, jumpHeight, rx, ry, alpha) {
            const scale = Math.max(0.45, 1 - jumpHeight / 90);
            ctx.save();
            ctx.globalAlpha = 0.42 * alpha * scale;
            ctx.fillStyle = '#000000';
            ctx.beginPath();
            ctx.ellipse(
                Math.round(x),
                GROUND_Y - 2,
                Math.max(4, rx * scale),
                Math.max(2, ry * scale),
                0, 0, Math.PI * 2
            );
            ctx.fill();
            ctx.restore();
        },

        _drawWeapon(ctx, px, py, sx, sy, alpha, tintColor) {
            const wIdx = this.state.weaponSpriteIndex;
            if (typeof wIdx !== 'number') return;
            const key = 'weapon_' + (wIdx < 10 ? ('0' + wIdx) : String(wIdx));
            const img = getAiSprite(key);
            if (!img) return;

            const cfg = WEAPON_OFFSET[wIdx] || WEAPON_OFFSET[0];
            const sw = img.naturalWidth || 128;
            const sh = img.naturalHeight || 128;
            let src = img;

            if (tintColor) {
                if (!this._tintBuf) {
                    this._tintBuf = document.createElement('canvas');
                    this._tintCtx = this._tintBuf.getContext('2d');
                }
                if (this._tintBuf.width !== sw || this._tintBuf.height !== sh) {
                    this._tintBuf.width = sw;
                    this._tintBuf.height = sh;
                }
                const tctx = this._tintCtx;
                tctx.globalCompositeOperation = 'source-over';
                tctx.globalAlpha = 1;
                tctx.clearRect(0, 0, sw, sh);
                tctx.drawImage(img, 0, 0, sw, sh);
                tctx.globalCompositeOperation = 'source-atop';
                tctx.globalAlpha = 0.72;
                tctx.fillStyle = tintColor;
                tctx.fillRect(0, 0, sw, sh);
                tctx.globalCompositeOperation = 'source-over';
                tctx.globalAlpha = 1;
                src = this._tintBuf;
            }

            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.translate(px + cfg.dx * sx, py + cfg.dy * sy);
            ctx.scale(sx, sy);
            if (cfg.rot) ctx.rotate(cfg.rot);
            const dw = sw * cfg.scale;
            const dh = sh * cfg.scale;
            ctx.drawImage(src, -cfg.gripX * cfg.scale, -cfg.gripY * cfg.scale, dw, dh);
            ctx.restore();
        },

        _drawSprite(ctx, sprite, cx, bottomY, scale, sx, sy, tintColor, flipX) {
            const isImg = (sprite instanceof HTMLImageElement);
            const sw = sprite.naturalWidth || sprite.width;
            const sh = sprite.naturalHeight || sprite.height;
            const dw = Math.round(sw * scale * sx);
            const dh = Math.round(sh * scale * sy);
            const dx = Math.round(cx - dw / 2);
            const dy = Math.round(bottomY - dh);

            let src = sprite;
            if (tintColor) {
                // Render tinted silhouette on an offscreen sprite buffer so only opaque pixels flash
                if (!this._tintBuf) {
                    this._tintBuf = document.createElement('canvas');
                    this._tintCtx = this._tintBuf.getContext('2d');
                }
                if (this._tintBuf.width !== sw || this._tintBuf.height !== sh) {
                    this._tintBuf.width = sw;
                    this._tintBuf.height = sh;
                }
                const tctx = this._tintCtx;
                tctx.globalCompositeOperation = 'source-over';
                tctx.globalAlpha = 1;
                tctx.clearRect(0, 0, sw, sh);
                tctx.drawImage(sprite, 0, 0, sw, sh);
                tctx.globalCompositeOperation = 'source-atop';
                tctx.globalAlpha = 0.72;
                tctx.fillStyle = tintColor;
                tctx.fillRect(0, 0, sw, sh);
                tctx.globalCompositeOperation = 'source-over';
                tctx.globalAlpha = 1;
                src = this._tintBuf;
            }

            ctx.save();
            if (isImg) {
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
            } else {
                ctx.imageSmoothingEnabled = false;
            }
            if (flipX) {
                ctx.translate(Math.round(cx), 0);
                ctx.scale(-1, 1);
                ctx.drawImage(src, -Math.round(dw / 2), dy, dw, dh);
            } else {
                ctx.drawImage(src, dx, dy, dw, dh);
            }
            ctx.restore();
        },

        _drawMiniHud(ctx) {
            // Left: Player Mini HP Bar
            const barW = 86;
            const barH = 7;
            const pPct = Math.max(0, Math.min(1, this.state.playerHp / this.state.playerMaxHp));
            const sPct = Math.max(0, Math.min(1, this.state.playerShield / this.state.playerMaxHp));

            ctx.fillStyle = 'rgba(20, 13, 6, 0.72)';
            ctx.fillRect(6, 5, barW + 4, barH + 4);
            ctx.fillStyle = '#3d241c';
            ctx.fillRect(8, 7, barW, barH);
            ctx.fillStyle = pPct > 0.35 ? '#4cd964' : '#ff4757';
            ctx.fillRect(8, 7, Math.round(barW * pPct), barH);
            if (sPct > 0) {
                ctx.fillStyle = '#6bd4ff';
                ctx.fillRect(8, 7, Math.round(barW * sPct), 2);
            }

            // Player Revive Potion Counter Pill (bottom-left of player HP bar)
            {
                const pots = this.state.playerPotions || 0;
                const low = pots <= 1;
                const label = `x${pots}`;
                const pBadgeW = pots >= 100 ? 44 : (pots >= 10 ? 38 : 32);
                const pbx = 6;
                const pby = 18;
                ctx.fillStyle = low
                    ? (Math.sin(this.time * 10) > 0 ? '#c0392b' : '#7f1d1d')
                    : 'rgba(20, 13, 6, 0.76)';
                ctx.fillRect(pbx, pby, pBadgeW, 11);

                // Crisp tiny 5x7 pixel potion flask icon
                const fx = pbx + 4;
                const fy = pby + 2;
                ctx.fillStyle = '#d4a359'; // cork
                ctx.fillRect(fx + 1, fy, 3, 1);
                ctx.fillStyle = '#d9f2ff'; // glass neck
                ctx.fillRect(fx + 1, fy + 1, 3, 1);
                ctx.fillStyle = low ? (pots === 0 ? '#7f8c8d' : '#ff6b6b') : '#4cd964'; // liquid
                ctx.fillRect(fx, fy + 2, 5, 5);
                ctx.fillStyle = '#ffffff'; // glass specular pixel
                ctx.fillRect(fx + 1, fy + 3, 1, 2);

                ctx.fillStyle = low ? '#ffe44d' : '#b7ffca';
                ctx.font = 'bold 8px monospace';
                ctx.textAlign = 'left';
                ctx.fillText(label, pbx + 12, pby + 8);
            }

            // Center VS tag (crisp 14px+ bold with dark backing & outline)
            ctx.save();
            ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = 'rgba(18, 10, 4, 0.86)';
            ctx.fillRect(W / 2 - 20, 3, 40, 20);
            ctx.strokeStyle = '#d4a017';
            ctx.lineWidth = 1;
            ctx.strokeRect(W / 2 - 19.5, 3.5, 39, 19);
            ctx.lineWidth = 3;
            ctx.strokeStyle = '#120802';
            ctx.strokeText('VS', W / 2, 13.5);
            ctx.fillStyle = '#ffe45e';
            ctx.fillText('VS', W / 2, 13.5);
            ctx.restore();

            // Right: Enemy Mini HP Bar
            const ePct = Math.max(0, Math.min(1, this.state.enemyHp / this.state.enemyMaxHp));
            const ex = W - barW - 10;
            ctx.fillStyle = 'rgba(20, 13, 6, 0.72)';
            ctx.fillRect(ex, 5, barW + 4, barH + 4);
            ctx.fillStyle = '#3d1c1c';
            ctx.fillRect(ex + 2, 7, barW, barH);
            ctx.fillStyle = '#ff5252';
            const ew = Math.round(barW * ePct);
            ctx.fillRect(ex + 2 + (barW - ew), 7, ew, barH);

            // Enemy Attack Countdown Pill (crisp 14px+ bold with dark backing & outline)
            if (this.state.enemyHp > 0) {
                const urgent = this.state.enemyTurns <= 1;
                const cdText = `${stageText('atkIn')}${this.state.enemyTurns}`;
                ctx.save();
                ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                const badgeW = Math.max(58, Math.ceil(ctx.measureText(cdText).width) + 14);
                const badgeH = 20;
                const bx = W - badgeW - 6;
                const by = 18;
                ctx.fillStyle = urgent
                    ? (Math.sin(this.time * 12) > 0 ? 'rgba(192, 57, 43, 0.94)' : 'rgba(127, 29, 29, 0.94)')
                    : 'rgba(18, 10, 4, 0.86)';
                ctx.fillRect(bx, by, badgeW, badgeH);
                ctx.strokeStyle = urgent ? '#ffe44d' : '#c99a2e';
                ctx.lineWidth = 1;
                ctx.strokeRect(bx + 0.5, by + 0.5, badgeW - 1, badgeH - 1);
                ctx.lineWidth = 3;
                ctx.strokeStyle = '#120802';
                ctx.strokeText(cdText, bx + badgeW / 2, by + badgeH / 2 + 0.5);
                ctx.fillStyle = urgent ? '#fff066' : '#ffe89e';
                ctx.fillText(cdText, bx + badgeW / 2, by + badgeH / 2 + 0.5);
                ctx.restore();
            }
        }
    };

    BattleStage.WEAPON_OFFSET = WEAPON_OFFSET;
    BattleStage.resolveWeaponSpriteIndex = resolveWeaponSpriteIndex;
    BattleStage.resolveArmorSpriteIndex = resolveArmorSpriteIndex;
    BattleStage.resolveAmuletPendantIndex = resolveAmuletPendantIndex;
    global.BattleStage = BattleStage;
})(window);
