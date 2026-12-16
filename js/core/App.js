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
    '💀': 'slot_05.png',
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
    '⏳': 'ico2_13.png',
    '🦁': 'ico1_12.png', '🏮': 'ico2_04.png', '🕯️': 'ico1_10.png', '🕯': 'ico1_10.png',
    '👹': 'ico2_01.png', '😈': 'ico2_01.png', '🌑': 'ico2_01.png', '🍖': 'ico1_11.png', '💊': 'ico1_05.png',
    '💼': 'ui_06.png', '🔒': 'ico1_14.png', '🔓': 'ico1_12.png', '🚶': 'ico2_07.png',
    '🔰': 'ico2_08.png', '🐺': 'ico1_00.png', '🏃': 'ico2_07.png', '💨': 'ico1_03.png',
    '🌪️': 'ico1_03.png', '🌪': 'ico1_03.png', '💔': 'ico1_11.png', '💓': 'ico1_11.png',
    '❌': 'ico1_14.png', '✕': 'ico1_14.png', '🌊': 'ico1_05.png', '🔄': 'ico1_08.png',
    '🟢': 'ico2_05.png', '💸': 'ico2_15.png', '🗝️': 'ico1_09.png', '🩸': 'ico1_03.png',
    '☀️': 'ico2_08.png', '☀': 'ico2_08.png', '🦂': 'ico2_01.png', '🎉': 'ico1_02.png',
    '😔': 'ico1_14.png', '😰': 'ico1_14.png', '😓': 'ico1_14.png', '😣': 'ico1_14.png',
    '😌': 'ico2_05.png', '😊': 'ico2_05.png', '😵': 'ico2_11.png', '😕': 'ico1_14.png',
    '😨': 'ico1_14.png', '😱': 'ico1_14.png', '😴': 'ico2_13.png', '😎': 'ico1_12.png',
    '🙏': 'ico1_02.png', '🪲': 'item_01.png', '👤': 'ico1_12.png', '👥': 'ico1_12.png',
    '🧩': 'ico1_08.png', '🚪': 'ico2_09.png', '🎲': 'ico1_07.png', '📍': 'ico2_07.png',
    '🌅': 'ico2_08.png', '💤': 'ico2_13.png', '🕊️': 'ico2_05.png', '🏕️': 'ui_07.png',
    '🏔️': 'ico2_09.png', '⚱️': 'ico2_03.png', '✅': 'ico2_05.png', '🗑️': 'ico1_14.png',
    '🔻': 'ico1_14.png', '🛒': 'ui_07.png', '🧙': 'ico1_08.png', '👴': 'ico1_13.png',
    '✋': 'ico2_02.png', '🌀': 'ico1_08.png', '🤝': 'ico2_05.png', '🧘': 'ico2_05.png',
    '🐾': 'ico2_12.png', '🍞': 'ico1_11.png', '❄️': 'ico1_02.png', '❄': 'ico1_02.png',
    '💭': 'ico1_08.png', '👻': 'ico2_01.png', '🧨': 'ico2_11.png', '🎯': 'ico2_06.png',
    '➡️': 'ico2_07.png', '➤': 'ico2_07.png', '🌠': 'ico1_02.png', '🕰️': 'ico2_13.png',
    '🧞': 'ico1_08.png', '🥋': 'ico2_02.png', '🔎': 'ico2_14.png', '🪶': 'ico2_05.png',
    '⛲': 'ico1_05.png', '⚰️': 'ico2_01.png', '🐉': 'ico2_01.png', '🌌': 'ico2_13.png'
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
        this.version = DOMRefs.versionDisplay ? DOMRefs.versionDisplay.textContent.trim() : 'Version 1.1.54';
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
        const latestEl = document.getElementById('log-latest-text');
        if (!latestEl) return;
        const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
        const titleMap = { 'zh-TW': '冒險紀錄', 'en': 'Adventure Log', 'fr': 'Journal d\'aventure' };
        latestEl.textContent = titleMap[lang] || titleMap['zh-TW'];
        latestEl.title = '';
    },

    // Extract a clean 1-sentence summary for the top banner without ellipsis truncation
    _summarizeForBanner(text, explicitHeadline) {
        if (explicitHeadline) return String(explicitHeadline).trim();
        if (!text) return '';
        let s = String(text).replace(/\s+/g, ' ').trim();
        // Bloodline awakening descriptions must show in full (never cut mid-sentence)
        if (/血脈覺醒|Bloodline Awakened|Lignée éveillée/.test(s)) return s;
        // Split at first sentence-ending punctuation if followed by more text
        const m = s.match(/^(.+?[。！？!?])(?:\s+.+)$/);
        if (m && m[1]) s = m[1].trim();
        if (s.length > 72) {
            const cut = s.slice(0, 72);
            const lastSep = Math.max(cut.lastIndexOf('，'), cut.lastIndexOf(','), cut.lastIndexOf(' '));
            s = (lastSep > 20 ? cut.slice(0, lastSep) : cut).trim() + '…';
        }
        return s;
    },

    // Update story headline banner (#welcome-panel) dynamically per event (Phase 6)
    setStoryHeadline(text) {
        const panel = document.getElementById('welcome-panel');
        if (!panel || !text) return;
        this._bannerRaw = String(text);
        this._bannerHeadline = null;
        panel.removeAttribute('data-i18n');
        const summary = this._summarizeForBanner(String(text));
        panel.innerHTML = this.replaceVisibleEmojis(summary);
    },

    // Exact potion description text (Phase 4)
    getPotionDescription() {
        const lang = (typeof currentLanguage !== 'undefined') ? currentLanguage : 'zh-TW';
        if (lang === 'en') return 'Potion: Automatically revives you at full health when you fall. You never need to use it manually.';
        if (lang === 'fr') return 'Potion : elle vous ressuscite automatiquement avec tous vos points de vie quand vous tombez. Vous n\'avez jamais besoin de l\'utiliser vous-même.';
        return '藥水：倒下時自動消耗一瓶，滿血復活，平常不需要自己使用。';
    },

    // Show potion info ONCE at the clicked element (no duplicate banner/summary/log)
    showPotionInfo(targetEl) {
        const desc = this.getPotionDescription();
        if (typeof document === 'undefined' || !targetEl || typeof targetEl.getBoundingClientRect !== 'function') {
            this.showMessage(desc, { skipBanner: true });
            return;
        }
        const prev = document.getElementById('potion-click-tooltip');
        if (prev && prev.parentNode) prev.parentNode.removeChild(prev);

        const tip = document.createElement('div');
        tip.id = 'potion-click-tooltip';
        tip.className = 'potion-click-tooltip';
        tip.textContent = desc;
        document.body.appendChild(tip);

        const rect = targetEl.getBoundingClientRect();
        const tipRect = tip.getBoundingClientRect();
        const left = Math.max(8, Math.min(window.innerWidth - tipRect.width - 8, rect.left + (rect.width - tipRect.width) / 2));
        const top = (rect.top - tipRect.height - 8 >= 8) ? (rect.top - tipRect.height - 8) : (rect.bottom + 8);
        tip.style.left = `${Math.round(left)}px`;
        tip.style.top = `${Math.round(top)}px`;

        const dismiss = () => {
            if (tip.parentNode) tip.parentNode.removeChild(tip);
            document.removeEventListener('click', onDocClick, true);
        };
        const onDocClick = (ev) => {
            if (ev.target && ev.target.closest && ev.target.closest('[data-potion-info="1"]') === targetEl) return;
            dismiss();
        };
        setTimeout(() => document.addEventListener('click', onDocClick, true), 0);
        setTimeout(dismiss, 3500);
    },

    // Render one message in the current language from its raw (source) text
    _renderLocalizedMessage(msg) {
        let localized = (typeof localizeText === 'function') ? localizeText(msg) : msg;
        if (typeof localized === 'string' && String(msg).includes('weapon_') && /(獲得|掉落|找到|拿到|發現|發現了|贈予|賜予|送給你)/.test(String(msg)) && !String(msg).includes('背包裝備') && !String(msg).includes('已放入背包')) {
            const hint = '（請點擊右側「裝備」開啟背包裝備）';
            localized += (typeof localizeText === 'function') ? localizeText(hint) : hint;
        }
        return this.replaceVisibleEmojis(localized);
    },

    // Re-translate every visible log message + banner after a language switch.
    // Messages keep their raw source text on the DOM node, so nothing is lost.
    relocalizeMessages() {
        const output = DOMRefs.output;
        if (output) {
            Array.from(output.children).forEach(node => {
                if (node.dataset && node.dataset.rawMsg !== undefined) {
                    node.innerHTML = this._renderLocalizedMessage(node.dataset.rawMsg);
                }
            });
            output.scrollTop = output.scrollHeight;
        }
        const panel = document.getElementById('welcome-panel');
        if (panel && this._bannerRaw) {
            const localized = (typeof localizeText === 'function') ? localizeText(this._bannerRaw) : this._bannerRaw;
            const tmp = document.createElement('div');
            tmp.innerHTML = this.replaceVisibleEmojis(localized);
            const plainText = (tmp.textContent || '').replace(/\s+/g, ' ').trim();
            const headline = this._bannerHeadline
                ? ((typeof localizeText === 'function') ? localizeText(this._bannerHeadline) : this._bannerHeadline)
                : null;
            panel.removeAttribute('data-i18n');
            panel.innerHTML = this.replaceVisibleEmojis(this._summarizeForBanner(plainText, headline));
        }
        this._syncLogSummaryBar();
    },

    // Central message display function (no 3-way duplication across banner, summary bar, log, toast)
    showMessage(msg, opts = {}) {
        const output = DOMRefs.output;
        if (!output) return;

        const node = document.createElement('div');
        node.dataset.rawMsg = String(msg);
        node.innerHTML = this._renderLocalizedMessage(msg);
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

        this._syncLogSummaryBar();

        const plainText = (node.textContent || '').replace(/\s+/g, ' ').trim();
        const isDebugMsg = /Debug模式|Debug:/i.test(plainText);
        if (!opts.skipBanner && !isDebugMsg && plainText) {
            this._bannerRaw = String(msg);
            this._bannerHeadline = opts.headline || null;
            const panel = document.getElementById('welcome-panel');
            if (panel) {
                panel.removeAttribute('data-i18n');
                const summary = this._summarizeForBanner(plainText, opts.headline);
                panel.innerHTML = this.replaceVisibleEmojis(summary);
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
