// ===== Slot Machine Module =====
// Handles slot machine functionality: spinning, stopping, reel management
// Uses real DOM geometry measurement so reels always land dead-center inside .reel::after

/**
 * Slot Machine Manager
 * Dependencies: SYMBOLS (from data.js), Utils (from Utils.js), showMessage (global)
 */

// Module state
let _reels = [];
let _reelState = [];
let _spinBtn = null;
let _stopBtn = null;
let _game = null;
let _resizeBound = false;

// Batch 2 (v1.3.0): battle speed toggle x1/x2/x3, persisted.
// Scales spin wind-up, reel deceleration and auto-spin gap so an
// auto battle that took 20-40s at x1 finishes in ~7-13s at x3.
let _battleSpeed = 1;
try {
	const _savedSpeed = parseInt(localStorage.getItem('egypt_battle_speed') || '1', 10);
	if ([1, 2, 3].includes(_savedSpeed)) _battleSpeed = _savedSpeed;
} catch (e) {}
function getBattleSpeed() { return _battleSpeed; }
function _speedLabel() {
	const base = (typeof t === 'function' && t('battleSpeed') !== 'battleSpeed') ? t('battleSpeed') : '速度';
	return `${base} x${_battleSpeed}`;
}
function updateSpeedBtn() {
	const btn = document.getElementById('speed-btn');
	if (btn) btn.textContent = '⏩ ' + _speedLabel();
}
function cycleBattleSpeed() {
	_battleSpeed = _battleSpeed >= 3 ? 1 : _battleSpeed + 1;
	try { localStorage.setItem('egypt_battle_speed', String(_battleSpeed)); } catch (e) {}
	updateSpeedBtn();
	return _battleSpeed;
}

const STRIP_REPEATS = 12; // Plenty of room for smooth forward-only deceleration

const SLOT_SYMBOL_SPRITES = {
	'⚔️': 'images/sprites/slot_00.png',
	'⚡️': 'images/sprites/slot_01.png',
	'🛡️': 'images/sprites/slot_02.png',
	'💫': 'images/sprites/slot_03.png',
	'💰': 'images/sprites/slot_04.png',
	'💀': 'images/sprites/slot_05.png'
};

/**
 * Measure the real pixel geometry of a reel from the live DOM.
 * Works identically across desktop, mobile, tiny screens, and any border width / zoom level.
 */
function getReelMetrics(reel) {
	const firstSymbol = reel ? reel.querySelector('.symbol') : null;
	const symbolHeight = (firstSymbol && firstSymbol.offsetHeight > 0)
		? firstSymbol.offsetHeight
		: Utils.getSymbolHeight();
	const viewportHeight = (reel && reel.clientHeight > 0)
		? reel.clientHeight
		: symbolHeight * 2;
	// Top coordinate inside the reel viewport so a symbol sits dead-center (matching .reel::after top:50% translateY(-50%))
	const centerOffset = (viewportHeight - symbolHeight) / 2;
	const singleBlock = SYMBOLS.length * symbolHeight;
	return { symbolHeight, viewportHeight, centerOffset, singleBlock };
}

/**
 * Apply a non-negative scroll position (px) to a reel strip cleanly.
 */
function applyStripPosition(strip, pos) {
	const safePos = Math.max(0, pos);
	const value = `translate3d(0, -${safePos.toFixed(2)}px, 0)`;
	strip.style.transform = value;
	strip.style.webkitTransform = value;
}

/**
 * Compute exact translateY distance (positive px) so symbolIndex in `cycle` sits dead-center.
 */
function getAlignedPos(metrics, cycle, symbolIndex) {
	return (cycle * SYMBOLS.length + symbolIndex) * metrics.symbolHeight - metrics.centerOffset;
}

/**
 * Keep stationary reels pixel-aligned when the browser window resizes across breakpoints.
 */
function realignIdleReels() {
	for (let i = 0; i < _reels.length; i++) {
		const reel = _reels[i];
		const state = _reelState[i];
		if (!reel || !state || state.spinning || state.stopping) continue;
		const strip = reel.querySelector('.strip');
		if (!strip) continue;
		const metrics = getReelMetrics(reel);
		const symbolIndex = typeof state.symbolIndex === 'number' ? state.symbolIndex : 0;
		const pos = getAlignedPos(metrics, 2, symbolIndex);
		state.pos = pos;
		applyStripPosition(strip, pos);
	}
}

/**
 * Initialize the slot machine with DOM elements
 * @param {HTMLElement[]} reels - Array of reel elements
 * @param {HTMLElement} spinBtn - Spin button element
 * @param {HTMLElement} stopBtn - Stop button element
 * @param {Object} game - Game instance reference
 */
function initSlotMachine(reels, spinBtn, stopBtn, game) {
	_reels = reels || [];
	_spinBtn = spinBtn;
	_stopBtn = stopBtn;
	_game = game;
	_reelState = _reels.map(() => ({
		raf: null,
		spinning: false,
		stopping: false,
		pos: 0,
		speed: 0,
		symbolIndex: 0
	}));

	if (!_resizeBound && typeof window !== 'undefined') {
		_resizeBound = true;
		window.addEventListener('resize', realignIdleReels);
	}
}

/**
 * Populate reels with symbol strips
 */
function populateReels() {
	if (!_reels || !_reels.length) return;

	for (let r = 0; r < _reels.length; r++) {
		const reel = _reels[r];
		if (!reel) continue;

		const strip = document.createElement('div');
		strip.className = 'strip';

		for (let i = 0; i < STRIP_REPEATS; i++) {
			for (const s of SYMBOLS) {
				const el = document.createElement('div');
				el.className = 'symbol';
				el.dataset.symbol = s;
				const spriteSrc = SLOT_SYMBOL_SPRITES[s];
				if (spriteSrc) {
					const img = document.createElement('img');
					img.className = 'slot-symbol-img' + (s === '💫' ? ' is-bloodline' : '');
					img.src = spriteSrc;
					img.alt = s;
					img.draggable = false;
					el.appendChild(img);
				} else {
					el.textContent = s;
				}
				strip.appendChild(el);
			}
		}

		reel.innerHTML = '';
		reel.appendChild(strip);

		if (!_reelState[r]) {
			_reelState[r] = { raf: null, spinning: false, stopping: false, pos: 0, speed: 0, symbolIndex: 0 };
		}

		const metrics = getReelMetrics(reel);
		const initialSymbolIndex = r % SYMBOLS.length;
		const initialPos = getAlignedPos(metrics, 2, initialSymbolIndex);
		_reelState[r].symbolIndex = initialSymbolIndex;
		_reelState[r].pos = initialPos;
		applyStripPosition(strip, initialPos);
	}

	if (typeof requestAnimationFrame === 'function') {
		requestAnimationFrame(() => realignIdleReels());
	}
}

/**
 * Start spinning all reels smoothly (always moving forward, no CSS parsing bugs)
 */
function startSpin() {
	if (!_reels || !_reels.length) return;

	for (let i = 0; i < _reels.length; i++) {
		const reel = _reels[i];
		if (!reel) continue;

		if (!_reelState[i]) {
			_reelState[i] = { raf: null, spinning: false, stopping: false, pos: 0, speed: 0, symbolIndex: 0 };
		}

		const state = _reelState[i];
		if (state.raf) {
			cancelAnimationFrame(state.raf);
			state.raf = null;
		}

		const strip = reel.querySelector('.strip');
		if (!strip) continue;

		strip.style.transition = '';
		strip.style.webkitTransition = '';

		const metrics = getReelMetrics(reel);
		const singleBlock = metrics.singleBlock;

		// Normalize starting pos cleanly into [singleBlock, 2 * singleBlock) so wrapping is invisible
		let startPos = ((state.pos % singleBlock) + singleBlock) % singleBlock + singleBlock;
		state.pos = startPos;
		state.speed = 38 + i * 5 + Math.random() * 6; // Crisp high-speed arcade spin (px per 60fps frame)
		state.spinning = true;
		state.stopping = false;
		reel.classList.remove('is-stopping', 'is-landed');
		reel.classList.add('is-spinning');

		let lastTime = performance.now();

		const loop = (now) => {
			if (!state.spinning) return;
			const dt = Math.min(50, now - lastTime) / 16.6667; // Frame-rate independent speed
			lastTime = now;

			state.pos += state.speed * dt;
			// Wrap invisibly within [singleBlock, 2 * singleBlock)
			while (state.pos >= singleBlock * 2) {
				state.pos -= singleBlock;
			}

			applyStripPosition(strip, state.pos);
			state.raf = requestAnimationFrame(loop);
		};

		state.raf = requestAnimationFrame(loop);
	}
}

/**
 * Stop reels sequentially with crisp staggered deceleration and exact center landing
 */
function stopSequentially() {
	if (_stopBtn) _stopBtn.disabled = true;

	const results = new Array(3).fill(null);
	const targetSymbols = new Array(3).fill(null);

	const stopReel = (index, extraCycles, durationMs) => {
		return new Promise((resolve) => {
			const targetSymbol = Utils.pickWeightedSymbol();
			targetSymbols[index] = targetSymbol;

			const reel = _reels[index];
			if (!reel) {
				results[index] = targetSymbol;
				resolve();
				return;
			}
			const strip = reel.querySelector('.strip');
			if (!strip) {
				results[index] = targetSymbol;
				resolve();
				return;
			}

			if (!_reelState[index]) {
				_reelState[index] = { raf: null, spinning: false, stopping: false, pos: 0, speed: 0, symbolIndex: 0 };
			}
			const state = _reelState[index];
			state.spinning = false;
			state.stopping = true;
			reel.classList.remove('is-spinning', 'is-landed');
			reel.classList.add('is-stopping');
			if (state.raf) {
				cancelAnimationFrame(state.raf);
				state.raf = null;
			}

			const symbolIndex = SYMBOLS.indexOf(targetSymbol);
			if (symbolIndex === -1) {
				console.error(`Symbol ${targetSymbol} not found in SYMBOLS array`);
				results[index] = SYMBOLS[0];
				state.stopping = false;
				resolve();
				return;
			}

			const metrics = getReelMetrics(reel);
			const { singleBlock } = metrics;

			// Normalize current position into cycle 1..2 so we always have plenty of cycles ahead (up to STRIP_REPEATS - 2)
			const normalizedStart = ((state.pos % singleBlock) + singleBlock) % singleBlock + singleBlock;
			state.pos = normalizedStart;
			applyStripPosition(strip, normalizedStart);

			// Pick a target cycle strictly ahead of normalizedStart
			let targetCycle = 2 + extraCycles;
			let targetPos = getAlignedPos(metrics, targetCycle, symbolIndex);
			while (targetPos <= normalizedStart + singleBlock * 0.5) {
				targetCycle++;
				targetPos = getAlignedPos(metrics, targetCycle, symbolIndex);
			}

			const distance = targetPos - normalizedStart;
			const startTime = performance.now();

			// Smooth deceleration with a subtle mechanical settle at the end (never reverses noticeably)
			const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);

			const animateStop = (now) => {
				const t = Math.min(1, (now - startTime) / durationMs);
				const eased = easeOutQuart(t);
				const current = normalizedStart + distance * eased;
				state.pos = current;
				applyStripPosition(strip, current);

				if (t < 1) {
					state.raf = requestAnimationFrame(animateStop);
				} else {
					// Snap cleanly into cycle 2 so subsequent spins always stay well inside strip bounds
					const restingPos = getAlignedPos(metrics, 2, symbolIndex);
					state.pos = restingPos;
					state.symbolIndex = symbolIndex;
					state.stopping = false;
					state.raf = null;
					applyStripPosition(strip, restingPos);
					reel.classList.remove('is-spinning', 'is-stopping');
					reel.classList.add('is-landed');
					setTimeout(() => reel.classList.remove('is-landed'), Math.round(240 / _battleSpeed));

					// Subtle landing click SFX if available
					if (typeof MusicSystem !== 'undefined' && typeof MusicSystem.playReelStopSfx === 'function') {
						MusicSystem.playReelStopSfx(index);
					}

					results[index] = targetSymbol;
					resolve();
				}
			};

			state.raf = requestAnimationFrame(animateStop);
		});
	};

	// Launch all three decelerations together with classic staggered landing cadence (reel 1 -> 2 -> 3)
	Promise.all([
		stopReel(0, 1, Math.round(520 / _battleSpeed)),
		stopReel(1, 2, Math.round(780 / _battleSpeed)),
		stopReel(2, 3, Math.round(1040 / _battleSpeed))
	]).then(() => {
		for (let i = 0; i < 3; i++) {
			if (!results[i]) results[i] = targetSymbols[i] || SYMBOLS[0];
		}

		const resultLabel = (typeof t === 'function' && t('slotResult') !== 'slotResult')
			? t('slotResult')
			: '轉盤結果：';
		showMessage(`${resultLabel} ${results.join(' | ')}`);

		try {
			if (_game) _game.applySlotResults(results);
		} catch (e) {
			console.error(e);
		}

		if (_game && !_game.inBattle) {
			try { stopAutoSpinLoop(); } catch (e) {}
		}

		isSpinningRound = false;
		if (_game && _game.inBattle && _spinBtn) {
			_spinBtn.disabled = !!autoSpin;
		}
		const autoBtnAfter = document.getElementById('auto-spin-btn');
		if (autoBtnAfter && _game && _game.inBattle) {
			autoBtnAfter.disabled = false;
		}
		if (_stopBtn) _stopBtn.disabled = true;

		if (autoSpin && _game && _game.inBattle) {
			if (autoSpinTimer2) clearTimeout(autoSpinTimer2);
			autoSpinTimer2 = setTimeout(() => {
				autoSpinTimer2 = null;
				if (autoSpin && _game && _game.inBattle) {
					runAutoCycle();
				}
			}, Math.round(450 / _battleSpeed));
		}
	});
}

// ===== Single-click spin & independent Auto-spin control =====
let isSpinningRound = false;
let manualAutoStopTimer = null;
let autoSpin = false;
let autoSpinTimer = null;
let autoSpinTimer2 = null;
let autoSpinActive = false;

/**
 * Run one full spin round: spin briefly, then automatically decelerate, stop, and settle.
 */
function spinOnce() {
	if (!_game || !_game.inBattle) {
		if (typeof showMessage === 'function' && typeof t === 'function') {
			showMessage(t('err_not_in_battle_cant_spin'));
		}
		return false;
	}
	if (isSpinningRound) return false;
	isSpinningRound = true;
	if (_spinBtn) _spinBtn.disabled = true;
	if (_stopBtn) _stopBtn.disabled = true;
	const autoBtnStart = document.getElementById('auto-spin-btn');
	if (autoBtnStart && !autoSpin) autoBtnStart.disabled = true;
	if (typeof showMessage === 'function' && typeof t === 'function') {
		showMessage(t('start_spinning'));
	}
	startSpin();
	if (manualAutoStopTimer) clearTimeout(manualAutoStopTimer);
	manualAutoStopTimer = setTimeout(() => {
		manualAutoStopTimer = null;
		stopSequentially();
	}, Math.round(420 / _battleSpeed));
	return true;
}

/**
 * Stop auto-spin loop
 */
function stopAutoSpinLoop() {
	autoSpin = false;
	if (autoSpinTimer) { clearTimeout(autoSpinTimer); autoSpinTimer = null; }
	if (autoSpinTimer2) { clearTimeout(autoSpinTimer2); autoSpinTimer2 = null; }
	autoSpinActive = false;

	const btn = document.getElementById('auto-spin-btn');
	if (btn) {
		const startTxt = (typeof t === 'function') ? (t('auto_spin_text_start') !== 'auto_spin_text_start' ? t('auto_spin_text_start') : t('autoSpin')) : '自動旋轉';
		btn.textContent = startTxt || '自動旋轉';
		btn.style.background = '';
		btn.classList.remove('active');
	}
	if (_spinBtn && _game && _game.inBattle && !isSpinningRound) {
		_spinBtn.disabled = false;
	}
}

/**
 * Run one auto-spin cycle
 */
function runAutoCycle() {
	if (!autoSpin || !_game || !_game.inBattle) {
		autoSpinActive = false;
		stopAutoSpinLoop();
		return;
	}
	if (isSpinningRound) {
		autoSpinTimer = setTimeout(runAutoCycle, 250);
		return;
	}
	spinOnce();
}

/**
 * Start auto-spin loop
 */
function startAutoSpinLoop() {
	if (autoSpinActive) return;
	autoSpinActive = true;
	if (_spinBtn) _spinBtn.disabled = true;
	const btn = document.getElementById('auto-spin-btn');
	if (btn) {
		btn.classList.add('active');
		const stopTxt = (typeof t === 'function') ? t('auto_spin_text_stop') : '停止自動';
		if (stopTxt && stopTxt !== 'auto_spin_text_stop') btn.textContent = stopTxt;
	}
	runAutoCycle();
}

/**
 * Toggle auto-spin state (independent switch; disables manual spin button while ON)
 * @returns {boolean} New auto-spin state
 */
function toggleAutoSpin() {
	if (!autoSpin && isSpinningRound) return false;
	autoSpin = !autoSpin;
	if (autoSpin) {
		startAutoSpinLoop();
	} else {
		stopAutoSpinLoop();
	}
	return autoSpin;
}

/**
 * Get current auto-spin state
 * @returns {boolean} Current auto-spin state
 */
function isAutoSpinning() {
	return autoSpin;
}

// Expose functions globally for compatibility
window.initSlotMachine = initSlotMachine;
window.populateReels = populateReels;
window.startSpin = startSpin;
window.spinOnce = spinOnce;
window.stopSequentially = stopSequentially;
window.stopAutoSpinLoop = stopAutoSpinLoop;
window.startAutoSpinLoop = startAutoSpinLoop;
window.toggleAutoSpin = toggleAutoSpin;
window.isAutoSpinning = isAutoSpinning;
window.getBattleSpeed = getBattleSpeed;
window.cycleBattleSpeed = cycleBattleSpeed;
window.updateSpeedBtn = updateSpeedBtn;
