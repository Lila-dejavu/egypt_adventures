// ===== App.js - Global Application Container =====
// Centralizes globals to reduce window pollution
// Dependencies: DOMRefs (must be loaded first)

const VISIBLE_ICON_MAP = {
    '⚔️': 'slot_00.png',
    '⚔':  'slot_00.png',
    '⚡️': 'slot_01.png',
    '⚡':  'slot_01.png',
    '🛡️': 'slot_02.png',
    '🛡':  'slot_02.png',
    '💫': 'slot_03.png',
    '💰': 'slot_04.png',
    '🔊': 'ui_00.png',
    '🔇': 'ui_00.png',
    '🏆': 'ui_01.png',
    '💾': 'ui_02.png',
    '📂': 'ui_03.png',
    '🌐': 'ui_04.png',
    '⚙️': 'ui_05.png',
    '🛠️': 'ui_05.png',
    '🎒': 'ui_06.png',
    '🏪': 'ui_07.png',
    '⛺': 'ui_07.png',
    '💎': 'ui_12.png',
    '✨': 'ico1_02.png',
    '🧪': 'ico1_05.png',
    '🔋': 'ico1_05.png',
    '🍀': 'ico1_07.png',
    '🔮': 'ico1_08.png',
    '🪄': 'ico1_08.png',
    '🔨': 'ico1_09.png',
    '🔥': 'ico1_10.png',
    '❤️': 'ico1_11.png',
    '❤':  'ico1_11.png',
    '📖': 'ico1_13.png',
    '⚠️': 'ico1_14.png',
    '⚠':  'ico1_14.png',
    '⚖️': 'ico1_15.png',
    '🔺': 'ico2_00.png',
    '💀': 'ico2_01.png',
    '💪': 'ico2_02.png',
    '🎁': 'ico2_03.png',
    '💡': 'ico2_04.png',
    '💚': 'ico2_05.png',
    '🏹': 'ico2_06.png',
    '🧭': 'ico2_07.png',
    '⭐': 'ico2_08.png',
    '🗺️': 'ico2_09.png',
    '📜': 'ico2_09.png',
    '📚': 'ico2_10.png',
    '💥': 'ico2_11.png',
    '🐪': 'ico2_12.png',
    '🏜️': 'ico2_12.png',
    '🌙': 'ico2_13.png',
    '🔍': 'ico2_14.png',
    '🪙': 'ico2_15.png',
    '👑': 'ui_01.png',
    '💧': 'ico1_05.png',
    '🌴': 'ico2_12.png',
    '🪨': 'ico2_09.png',
    '🌬️': 'ico2_13.png',
    '🏺': 'ico2_03.png',
    '🏛️': 'scenery_04.png',
    '🏛':  'scenery_04.png',
    '🛕': 'scenery_04.png',
    '🌟': 'ico1_02.png',
    '🗡️': 'slot_00.png',
    '🗡':  'slot_00.png',
    '👁️': 'ico1_03.png',
    '⏳': 'ico2_13.png'
};

const VISIBLE_EMOJI_KEYS = Object.keys(VISIBLE_ICON_MAP).sort((a, b) => b.length - a.length);
const VISIBLE_EMOJI_RE = new RegExp(
    VISIBLE_EMOJI_KEYS.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'),
    'g'
);

const App = {
    version: null,
    game: null,

    /**
     * Display-layer only emoji replacer (internal logic emojis untouched).
     * Replaces emojis in text segments outside HTML tags with 1em pixel sprites.
     */
    replaceVisibleEmojis(html) {
        if (!html || typeof html !== 'string') return html;
        return html.replace(/(<[^>]+>)|([^<]+)/g, (match, tag, text) => {
            if (tag) return tag;
            return text.replace(VISIBLE_EMOJI_RE, (emoji) => {
                const file = VISIBLE_ICON_MAP[emoji];
                if (!file) return emoji;
                const extraCls = emoji === '💫' ? ' is-bloodline' : '';
                return `<img class="inline-log-icon${extraCls}" src="images/sprites/${file}" alt="${emoji}">`;
            });
        });
    },

    // Initialize App
    init() {
        this.version = DOMRefs.versionDisplay ? DOMRefs.versionDisplay.textContent.trim() : 'Version 1.1.50';
        console.log('App Version:', this.version);
        this.initLogToggle();
    },

    // Collapsible log bar (Phase 1: mobile starts collapsed to summary, desktop shows fixed-height scroll log)
    initLogToggle() {
        const wrap = document.getElementById('log-panel-wrap');
        const btn = document.getElementById('log-toggle-btn');
        if (!wrap || !btn || btn.dataset.bound === '1') return;
        btn.dataset.bound = '1';

        const isMobile = typeof window !== 'undefined' && window.innerWidth <= 600;
        wrap.classList.toggle('is-collapsed', isMobile);
        this.updateLogToggleLabel();

        btn.addEventListener('click', () => {
            wrap.classList.toggle('is-collapsed');
            this.updateLogToggleLabel();
            const output = DOMRefs.output;
            if (output && !wrap.classList.contains('is-collapsed')) {
                output.scrollTop = output.scrollHeight;
            }
        });
    },

    updateLogToggleLabel() {
        const wrap = document.getElementById('log-panel-wrap');
        const btn = document.getElementById('log-toggle-btn');
        if (!wrap || !btn) return;
        const collapsed = wrap.classList.contains('is-collapsed');
        const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
        const labels = {
            'zh-TW': collapsed ? '日誌 ▾' : '收合 ▴',
            'en': collapsed ? 'Log ▾' : 'Hide ▴',
            'fr': collapsed ? 'Journal ▾' : 'Réduire ▴'
        };
        btn.textContent = labels[lang] || labels['zh-TW'];
        btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
        this._syncLogSummaryBar();
    },

    _syncLogSummaryBar() {
        const wrap = document.getElementById('log-panel-wrap');
        const latestEl = document.getElementById('log-latest-text');
        if (!wrap || !latestEl) return;
        const collapsed = wrap.classList.contains('is-collapsed');
        const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
        if (!collapsed) {
            const titleMap = { 'zh-TW': '冒險紀錄', 'en': 'Adventure Log', 'fr': 'Journal d\'aventure' };
            latestEl.textContent = titleMap[lang] || titleMap['zh-TW'];
            latestEl.title = '';
        } else if (this._lastLogHtml) {
            latestEl.innerHTML = this._lastLogHtml;
            latestEl.title = this._lastLogText || '';
        } else {
            const fallbackMap = { 'zh-TW': '冒險紀錄', 'en': 'Adventure Log', 'fr': 'Journal d\'aventure' };
            latestEl.textContent = fallbackMap[lang] || fallbackMap['zh-TW'];
        }
    },

    // Update story headline banner (#welcome-panel) dynamically per event (Phase 6)
    setStoryHeadline(text) {
        const panel = document.getElementById('welcome-panel');
        if (!panel || !text) return;
        panel.removeAttribute('data-i18n');
        panel.innerHTML = this.replaceVisibleEmojis(String(text));
    },

    // Exact potion description text (Phase 4)
    getPotionDescription() {
        const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
        if (lang === 'en') return 'Potion: Automatically revives you with full stamina upon death. No need to use manually.';
        if (lang === 'fr') return 'Potion : Vous ressuscite automatiquement avec toute votre endurance en cas de mort. Inutile de l\'utiliser manuellement.';
        return '藥水：死亡時自動復活並回復全部體力，平常不需要使用。';
    },

    // Show potion info ONCE in log (no duplicate banner/summary/bottom toast)
    showPotionInfo() {
        const desc = this.getPotionDescription();
        this.showMessage(desc, { skipBanner: true });
    },

    // Central message display function (no 3-way duplication across banner, summary bar, log, toast)
    showMessage(msg, opts = {}) {
        const output = DOMRefs.output;
        if (!output) return;

        let localized = (typeof localizeText === 'function') ? localizeText(msg) : msg;
        if (typeof localized === 'string' && localized.includes('weapon_') && /(獲得|掉落|找到|拿到|發現|發現了|贈予|賜予|送給你)/.test(localized) && !localized.includes('背包裝備') && !localized.includes('已放入背包')) {
            localized += '（請點擊右側「裝備」開啟背包裝備）';
        }
        const node = document.createElement('div');
        node.innerHTML = this.replaceVisibleEmojis(localized);
        output.appendChild(node);

        // Keep only last 20 messages
        while (output.children.length > 20) {
            output.removeChild(output.firstChild);
        }

        // Auto-scroll to newest line immediately and after next paint frame
        output.scrollTop = output.scrollHeight;
        if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => {
                output.scrollTop = output.scrollHeight;
            });
        }

        // Cache latest message for collapsed mobile summary bar only (expanded desktop shows section title)
        const plain = (node.innerHTML || '').replace(/<br\s*\/?>/gi, ' ').replace(/\s+/g, ' ').trim();
        const plainText = (node.textContent || '').replace(/\s+/g, ' ').trim();
        if (plain) {
            this._lastLogHtml = plain;
            this._lastLogText = plainText;
        }
        this._syncLogSummaryBar();

        const isDebugMsg = /Debug模式|Debug:/i.test(plainText);
        if (!opts.skipBanner && !isDebugMsg && plainText) {
            const panel = document.getElementById('welcome-panel');
            if (panel) {
                panel.removeAttribute('data-i18n');
                panel.innerHTML = plain;
            }
        }
    },

    // Enable battle buttons when entering combat
    enableBattleButtons() {
        if (this.game && this.game.inBattle) {
            DOMRefs.enableBattle();
        }
    },

    // Disable movement during battle
    disableMovementButtons() {
        DOMRefs.disableMovement();
    },

    // Enable movement outside battle
    enableMovementButtons() {
        DOMRefs.enableMovement();
    }
};

// Expose globally
window.App = App;
