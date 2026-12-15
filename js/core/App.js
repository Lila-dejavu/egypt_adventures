// ===== App.js - Global Application Container =====
// Centralizes globals to reduce window pollution
// Dependencies: DOMRefs (must be loaded first)

const App = {
    version: null,
    game: null,

    // Initialize App
    init() {
        this.version = DOMRefs.versionDisplay ? DOMRefs.versionDisplay.textContent.trim() : 'Version 1.1.48';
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
    },

    // Central message display function
    showMessage(msg) {
        const output = DOMRefs.output;
        if (!output) return;

        const localized = (typeof localizeText === 'function') ? localizeText(msg) : msg;
        const node = document.createElement('div');
        node.innerHTML = localized;
        output.appendChild(node);

        // Keep only last 20 messages
        while (output.children.length > 20) {
            output.removeChild(output.firstChild);
        }

        // Auto-scroll to bottom (never steals focus or Home key)
        output.scrollTop = output.scrollHeight;

        // Update single-line summary bar with latest message
        const latestEl = document.getElementById('log-latest-text');
        if (latestEl) {
            const plain = (node.textContent || '').replace(/\s+/g, ' ').trim();
            if (plain) {
                latestEl.textContent = plain;
                latestEl.title = plain;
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
