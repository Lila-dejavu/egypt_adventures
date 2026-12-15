// ===== 音樂系統 (Warm 16-bit Middle Eastern Web Audio Synth & Sequencer) =====
// Track data is defined in js/audio/trackData.js
// Features: multi-voice lookahead scheduler, warm low-pass master bus, desert delay reverb,
// synthesized Oud, Ney flute, Drone, Bass, Brass, and Egyptian Darbuka percussion.

const MusicSystem = {
	audioContext: null,
	masterGain: null,
	masterFilter: null,
	compressor: null,
	delaySend: null,
	noiseBuffer: null,

	isPlaying: false,
	volume: 0.5,
	isEnabled: false,
	currentTrack: 'exploration', // 'exploration' | 'battle' | 'victory'
	_iosUnlocked: false,
	_unlockInFlight: false,
	_unlockListenersBound: false,
	_silentAudioEl: null,
	_sessionId: 0, // Monotonic token so stale timers/promises can never overlap an active track

	// Sequencer state
	schedulerTimer: null,
	victoryTimeout: null,
	switchTimeout: null,
	trackBus: null,
	trackDelayBus: null,
	_activeNodes: new Set(),
	activeTrackData: null,
	preparedTrack: null,
	currentStep: 0,
	nextStepTime: 0,
	scheduleAheadTime: 0.14, // Lookahead window (seconds)
	lookaheadMs: 25,         // Scheduler tick interval (ms)

	noteFrequencies: null,

	init() {
		if (typeof TrackData !== 'undefined') {
			this.noteFrequencies = TrackData.noteFrequencies;
		} else {
			console.error('TrackData not loaded - music will not work');
			return;
		}

		// Load saved preferences
		const saved = localStorage.getItem('musicEnabled');
		const savedVolume = localStorage.getItem('musicVolume');
		this.isEnabled = saved === 'true';
		this.volume = savedVolume !== null ? Math.max(0, Math.min(1, parseFloat(savedVolume))) : 0.5;
		if (isNaN(this.volume)) this.volume = 0.5;

		this.activeTrackData = TrackData.exploration;
		this.preparedTrack = this._prepareTrack(this.activeTrackData);

		this._bindGestureUnlock();
		this.updateUI();
	},

	/**
	 * Safely advance nextStepTime ONLY if it has fallen behind currentTime.
	 * Never rewinds nextStepTime backwards (which previously caused double/triple overlapping notes on taps!).
	 */
	_syncNextStepTime() {
		if (!this.audioContext) return;
		const now = this.audioContext.currentTime;
		if (!Number.isFinite(this.nextStepTime) || this.nextStepTime < now + 0.02) {
			this.nextStepTime = now + 0.05;
		}
	},

	/**
	 * Bind first-touch / click unlock & iOS foreground resume handlers.
	 * On iPhone Safari, AudioContext starts 'suspended' (or becomes 'interrupted' after backgrounding)
	 * and requires a direct user gesture + Playback audio session to output sound.
	 */
	_bindGestureUnlock() {
		if (this._unlockListenersBound) return;
		this._unlockListenersBound = true;

		const onUserGesture = () => {
			if (!this.isEnabled) return;
			const ctxNotRunning = !this.audioContext || this.audioContext.state !== 'running';
			const needsStart = !this.isPlaying && !this.switchTimeout;
			const needsUnlock = (!this._iosUnlocked && !this._unlockInFlight) || ctxNotRunning || needsStart;
			if (!needsUnlock) return;

			this._unlockIOSAudio();
			if (needsStart) {
				this.play();
			} else if (this.isPlaying && this.audioContext && this.masterGain) {
				const now = this.audioContext.currentTime;
				this.masterGain.gain.cancelScheduledValues(now);
				this.masterGain.gain.setValueAtTime(this._effectiveMasterVolume(), now);
				this._syncNextStepTime();
			}
		};

		document.addEventListener('touchstart', onUserGesture, { passive: true });
		document.addEventListener('touchend', onUserGesture, { passive: true });
		document.addEventListener('click', onUserGesture, { passive: true });

		document.addEventListener('visibilitychange', () => {
			if (!document.hidden && this.isEnabled && this.audioContext && this.audioContext.state !== 'running') {
				const sid = this._sessionId;
				this.audioContext.resume().then(() => {
					if (sid !== this._sessionId || !this.isPlaying || !this.audioContext) return;
					this._syncNextStepTime();
				}).catch(() => {});
			}
		});
	},

	/**
	 * Unlock iOS Safari Web Audio & switch iOS audio session to 'playback'
	 * so sound works even when the iPhone hardware silent switch is enabled.
	 */
	_unlockIOSAudio() {
		// 1. iOS 17+ AudioSession API: switch from 'ambient' (muted by silent switch) to 'playback'
		try {
			if (navigator.audioSession && navigator.audioSession.type !== 'playback') {
				navigator.audioSession.type = 'playback';
			}
		} catch (e) { /* ignore on unsupported browsers */ }

		// 2. Ensure AudioContext exists and play a 1-sample silent buffer synchronously in gesture
		this._ensureAudioGraph();
		const ctx = this.audioContext;
		if (ctx) {
			if (ctx.state !== 'running') {
				try {
					const silentBuf = ctx.createBuffer(1, 1, 22050);
					const src = ctx.createBufferSource();
					src.buffer = silentBuf;
					src.connect(ctx.destination);
					src.start(0);
				} catch (e) {}

				const sid = this._sessionId;
				ctx.resume().then(() => {
					if (sid !== this._sessionId) return;
					if (this.isPlaying && this.audioContext && this.masterGain) {
						const now = this.audioContext.currentTime;
						this.masterGain.gain.cancelScheduledValues(now);
						this.masterGain.gain.setValueAtTime(this._effectiveMasterVolume(), now);
						this._syncNextStepTime();
					}
				}).catch(() => {});
			}
		}

		// 3. Fallback for iOS versions where silent switch still mutes Web Audio:
		// playing a tiny silent <audio> WAV once inside a tap activates iOS Playback category
		if (!this._iosUnlocked && !this._unlockInFlight) {
			this._unlockInFlight = true;
			try {
				if (!this._silentAudioEl) {
					const a = document.createElement('audio');
					a.setAttribute('playsinline', '');
					a.setAttribute('webkit-playsinline', '');
					a.preload = 'auto';
					// Minimal valid 1-sample silent PCM WAV (45 bytes base64)
					a.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
					this._silentAudioEl = a;
				}
				const p = this._silentAudioEl.play();
				if (p && typeof p.then === 'function') {
					p.then(() => {
						this._iosUnlocked = true;
						this._unlockInFlight = false;
					}).catch(() => {
						this._unlockInFlight = false;
					});
				} else {
					this._iosUnlocked = true;
					this._unlockInFlight = false;
				}
			} catch (e) {
				this._iosUnlocked = true;
				this._unlockInFlight = false;
			}
		}
	},

	/**
	 * Lazily create and wire the master audio bus (requires user gesture in modern browsers)
	 */
	_ensureAudioGraph() {
		if (!this.audioContext) {
			const AudioCtx = window.AudioContext || window.webkitAudioContext;
			this.audioContext = new AudioCtx();
		}

		if (!this.masterGain) {
			const ctx = this.audioContext;

			// Master Dynamics Compressor to prevent harsh clipping when multiple voices layer
			this.compressor = ctx.createDynamicsCompressor();
			this.compressor.threshold.setValueAtTime(-16, ctx.currentTime);
			this.compressor.knee.setValueAtTime(18, ctx.currentTime);
			this.compressor.ratio.setValueAtTime(4, ctx.currentTime);
			this.compressor.attack.setValueAtTime(0.006, ctx.currentTime);
			this.compressor.release.setValueAtTime(0.18, ctx.currentTime);

			// Warm master low-pass filter to remove digital harshness
			this.masterFilter = ctx.createBiquadFilter();
			this.masterFilter.type = 'lowpass';
			this.masterFilter.frequency.setValueAtTime(3800, ctx.currentTime);
			this.masterFilter.Q.setValueAtTime(0.6, ctx.currentTime);

			// Master output gain (real-time volume slider target)
			this.masterGain = ctx.createGain();
			this.masterGain.gain.setValueAtTime(this._effectiveMasterVolume(), ctx.currentTime);

			// Subtle desert echo / reverb bus (warm filtered feedback delay)
			this.delaySend = ctx.createGain();
			this.delaySend.gain.setValueAtTime(0.22, ctx.currentTime);

			const delayNode = ctx.createDelay(1.0);
			delayNode.delayTime.setValueAtTime(0.285, ctx.currentTime);

			const delayFilter = ctx.createBiquadFilter();
			delayFilter.type = 'lowpass';
			delayFilter.frequency.setValueAtTime(1650, ctx.currentTime);

			const delayFeedback = ctx.createGain();
			delayFeedback.gain.setValueAtTime(0.26, ctx.currentTime);

			// Wire dry & wet buses
			this.masterFilter.connect(this.compressor);
			this.delaySend.connect(delayNode);
			delayNode.connect(delayFilter);
			delayFilter.connect(delayFeedback);
			delayFeedback.connect(delayNode);
			delayFilter.connect(this.compressor);

			this.compressor.connect(this.masterGain);
			this.masterGain.connect(ctx.destination);

			// Pre-build reusable noise buffer for Darbuka Tak / Ka hits
			const bufferSize = Math.floor(ctx.sampleRate * 0.15);
			const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
			const data = buffer.getChannelData(0);
			for (let i = 0; i < bufferSize; i++) {
				data[i] = Math.random() * 2 - 1;
			}
			this.noiseBuffer = buffer;
		}
	},

	_effectiveMasterVolume() {
		// Gentle scaling so 50% slider feels comfortable and never blares
		return this.volume * 0.55;
	},

	/**
	 * Convert declarative TrackData into a step-indexed lookup table for O(1) scheduling
	 */
	_prepareTrack(trackData) {
		if (!trackData) return null;
		const totalSteps = trackData.totalSteps || 64;
		const stepMap = Array.from({ length: totalSteps }, () => []);
		const secondsPerStep = (60 / trackData.bpm) / 4; // 16th note duration

		for (const voice of trackData.tracks || []) {
			if (voice.events) {
				for (const ev of voice.events) {
					const step = ev[0];
					const note = ev[1];
					const durSteps = ev[2] || 2;
					if (step >= 0 && step < totalSteps) {
						stepMap[step].push({
							instrument: voice.instrument,
							note,
							duration: durSteps * secondsPerStep,
							gain: voice.gain || 0.3
						});
					}
				}
			}

			if (voice.barPatterns) {
				const stepsPerBar = trackData.stepsPerBar || 16;
				voice.barPatterns.forEach((pattern, barIdx) => {
					for (let s = 0; s < pattern.length && s < stepsPerBar; s++) {
						const ch = pattern[s];
						if (ch === '.' || ch === ' ') continue;
						const globalStep = barIdx * stepsPerBar + s;
						if (globalStep < totalSteps) {
							stepMap[globalStep].push({
								instrument: voice.instrument,
								hit: ch, // 'D' (Dum), 'T' (Tak), 'k' (Ka)
								gain: voice.gain || 0.35
							});
						}
					}
				});
			}
		}

		return {
			bpm: trackData.bpm,
			totalSteps,
			loop: trackData.loop !== false,
			secondsPerStep,
			stepMap
		};
	},

	switchTrack(trackName) {
		if (trackName === this.currentTrack && (this.isPlaying || this.switchTimeout)) return;

		const wasPlaying = this.isPlaying || !!this.switchTimeout || this.isEnabled;
		this.stop();

		this.currentTrack = trackName;
		if (trackName === 'battle') {
			this.activeTrackData = TrackData.battle;
		} else if (trackName === 'victory') {
			this.activeTrackData = TrackData.victory;
		} else {
			this.activeTrackData = TrackData.exploration;
		}
		this.preparedTrack = this._prepareTrack(this.activeTrackData);

		if (wasPlaying && this.isEnabled) {
			const sid = this._sessionId;
			this.switchTimeout = setTimeout(() => {
				if (sid !== this._sessionId) return;
				this.switchTimeout = null;
				if (this.isEnabled && !this.isPlaying) {
					this.play();
				}
			}, 90);
		}
	},

	/**
	 * Play victory fanfare once, then return to exploration music
	 */
	playVictory(callback) {
		if (!this.isEnabled) {
			if (callback) callback();
			return;
		}

		this.stop();
		this.currentTrack = 'victory';
		this.activeTrackData = TrackData.victory;
		this.preparedTrack = this._prepareTrack(this.activeTrackData);

		this.play();

		const sid = this._sessionId;
		const totalDurationMs = this.preparedTrack
			? this.preparedTrack.totalSteps * this.preparedTrack.secondsPerStep * 1000
			: 6000;

		this.victoryTimeout = setTimeout(() => {
			if (sid !== this._sessionId) return;
			this.victoryTimeout = null;
			this.stop();
			this.currentTrack = 'exploration';
			this.activeTrackData = TrackData.exploration;
			this.preparedTrack = this._prepareTrack(this.activeTrackData);
			if (this.isEnabled) {
				this.play();
			}
			if (callback) callback();
		}, totalDurationMs + 250);
	},

	toggle() {
		this.isEnabled = !this.isEnabled;
		localStorage.setItem('musicEnabled', this.isEnabled);

		if (this.isEnabled) {
			this._unlockIOSAudio();
			if (this.audioContext && this.audioContext.state !== 'running') {
				this.audioContext.resume().then(() => {
					if (this.isEnabled && !this.isPlaying) this.play();
				}).catch(() => {});
			}
			// Start immediately inside the user gesture so iOS Safari keeps the audio stream active
			this.play();
		} else {
			this.stop();
		}

		this.updateUI();
	},

	setVolume(value) {
		const num = parseFloat(value);
		this.volume = isNaN(num) ? 0.5 : Math.max(0, Math.min(1, num / 100));
		localStorage.setItem('musicVolume', this.volume);

		// Real-time smooth volume adjustment (no clicks)
		if (this.audioContext && this.masterGain) {
			this.masterGain.gain.setTargetAtTime(
				this._effectiveMasterVolume(),
				this.audioContext.currentTime,
				0.03
			);
		}
	},

	_trackNode(node) {
		if (!node) return node;
		this._activeNodes.add(node);
		node.onended = () => {
			this._activeNodes.delete(node);
		};
		return node;
	},

	_createTrackBuses() {
		const ctx = this.audioContext;
		const now = ctx.currentTime;
		const dry = ctx.createGain();
		dry.gain.setValueAtTime(0.0001, now);
		dry.gain.linearRampToValueAtTime(1.0, now + 0.05);
		dry.connect(this.masterFilter);

		const wet = ctx.createGain();
		wet.gain.setValueAtTime(0.0001, now);
		wet.gain.linearRampToValueAtTime(1.0, now + 0.05);
		wet.connect(this.delaySend);

		if (this.delaySend) {
			this.delaySend.gain.cancelScheduledValues(now);
			this.delaySend.gain.setValueAtTime(0.22, now);
		}

		this.trackBus = dry;
		this.trackDelayBus = wet;
	},

	_killActiveVoices() {
		const ctx = this.audioContext;
		const now = ctx ? ctx.currentTime : 0;

		// Immediately silence & detach the previous track's dedicated buses so old notes & echoes cannot bleed
		const oldDry = this.trackBus;
		const oldWet = this.trackDelayBus;
		this.trackBus = null;
		this.trackDelayBus = null;

		[oldDry, oldWet].forEach(bus => {
			if (!bus || !ctx) return;
			try {
				bus.gain.cancelScheduledValues(now);
				bus.gain.setValueAtTime(Math.max(0.0001, bus.gain.value), now);
				bus.gain.linearRampToValueAtTime(0.0001, now + 0.015);
				setTimeout(() => { try { bus.disconnect(); } catch (e) {} }, 25);
			} catch (e) {}
		});

		if (this.delaySend && ctx) {
			try {
				this.delaySend.gain.cancelScheduledValues(now);
				this.delaySend.gain.setValueAtTime(0.0001, now);
			} catch (e) {}
		}

		// Disconnect & stop all scheduled oscillators / noise sources from the old track
		// (disconnecting also guarantees immediate silence on WebKit where double stop() throws)
		this._activeNodes.forEach(node => {
			try { node.disconnect(); } catch (e) {}
			try { node.stop(now + 0.02); } catch (e) {}
		});
		this._activeNodes.clear();
	},

	play() {
		if (!this.isEnabled || this.isPlaying || !this.preparedTrack) return;

		this._sessionId += 1;
		const sid = this._sessionId;

		if (this.switchTimeout) {
			clearTimeout(this.switchTimeout);
			this.switchTimeout = null;
		}
		if (this.schedulerTimer) {
			clearInterval(this.schedulerTimer);
			this.schedulerTimer = null;
		}

		this._ensureAudioGraph();
		this._killActiveVoices();
		this._createTrackBuses();

		const ctx = this.audioContext;
		if (ctx.state !== 'running') {
			ctx.resume().then(() => {
				if (sid !== this._sessionId) return;
				if (this.isPlaying && this.audioContext && this.masterGain) {
					const now = this.audioContext.currentTime;
					this.masterGain.gain.cancelScheduledValues(now);
					this.masterGain.gain.setValueAtTime(this._effectiveMasterVolume(), now);
					this._syncNextStepTime();
				}
			}).catch(() => {});
		}

		// Restore master volume cleanly
		this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
		this.masterGain.gain.setValueAtTime(this._effectiveMasterVolume(), ctx.currentTime);

		this.isPlaying = true;
		this.currentStep = 0;
		this.nextStepTime = ctx.currentTime + 0.05;

		this.schedulerTimer = setInterval(() => this._schedulerTick(sid), this.lookaheadMs);
	},

	stop() {
		this._sessionId += 1;
		this.isPlaying = false;

		if (this.schedulerTimer) {
			clearInterval(this.schedulerTimer);
			this.schedulerTimer = null;
		}
		if (this.victoryTimeout) {
			clearTimeout(this.victoryTimeout);
			this.victoryTimeout = null;
		}
		if (this.switchTimeout) {
			clearTimeout(this.switchTimeout);
			this.switchTimeout = null;
		}

		this._killActiveVoices();
	},

	_schedulerTick(sid) {
		if (sid !== this._sessionId || !this.isPlaying || !this.preparedTrack || !this.audioContext || !this.trackBus) return;
		const ctx = this.audioContext;
		if (ctx.state !== 'running') return;
		const track = this.preparedTrack;

		// Prevent burst catch-up if tab was backgrounded or resumed from suspension on mobile
		if (this.nextStepTime < ctx.currentTime - 0.15) {
			this.nextStepTime = ctx.currentTime + 0.05;
		}

		while (this.nextStepTime < ctx.currentTime + this.scheduleAheadTime) {
			if (this.currentStep >= track.totalSteps) {
				if (track.loop) {
					this.currentStep = 0;
				} else {
					clearInterval(this.schedulerTimer);
					this.schedulerTimer = null;
					this.isPlaying = false;
					return;
				}
			}

			const events = track.stepMap[this.currentStep];
			if (events && events.length) {
				for (const ev of events) {
					this._triggerVoice(ev, this.nextStepTime);
				}
			}

			this.nextStepTime += track.secondsPerStep;
			this.currentStep++;
		}
	},

	_triggerVoice(ev, time) {
		// Never emit orphan voices if the isolated track bus has been torn down
		if (!this.trackBus) return;
		if (ev.instrument === 'darbuka') {
			this._playDarbuka(ev.hit, time, ev.gain);
			return;
		}

		const freq = this.noteFrequencies ? this.noteFrequencies[ev.note] : 0;
		if (!freq) return;

		switch (ev.instrument) {
			case 'oud':
				this._playOud(freq, time, ev.duration, ev.gain);
				break;
			case 'ney':
				this._playNey(freq, time, ev.duration, ev.gain);
				break;
			case 'drone':
				this._playDrone(freq, time, ev.duration, ev.gain);
				break;
			case 'bass':
				this._playBass(freq, time, ev.duration, ev.gain);
				break;
			case 'brass':
				this._playBrass(freq, time, ev.duration, ev.gain);
				break;
			default:
				this._playOud(freq, time, ev.duration, ev.gain);
				break;
		}
	},

	// --- Instrument 1: Oud (Warm Middle Eastern plucked lute) ---
	_playOud(freq, time, duration, volume) {
		const ctx = this.audioContext;
		const osc1 = ctx.createOscillator();
		const osc2 = ctx.createOscillator();
		const filter = ctx.createBiquadFilter();
		const env = ctx.createGain();

		osc1.type = 'triangle';
		osc2.type = 'sawtooth';
		osc1.frequency.setValueAtTime(freq, time);
		osc2.frequency.setValueAtTime(freq * 1.002, time); // Subtle doubled-course shimmer (Oud has paired strings!)

		const osc2Gain = ctx.createGain();
		osc2Gain.gain.setValueAtTime(0.24, time);

		// Pluck filter envelope: crisp wooden attack -> warm woody decay
		filter.type = 'lowpass';
		filter.Q.setValueAtTime(1.2, time);
		filter.frequency.setValueAtTime(Math.min(2600, freq * 5.5), time);
		filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.8), time + Math.min(0.28, duration));

		const tail = Math.max(duration, 0.22);
		env.gain.setValueAtTime(0.0001, time);
		env.gain.linearRampToValueAtTime(volume, time + 0.008);
		env.gain.exponentialRampToValueAtTime(volume * 0.32, time + Math.min(0.18, tail * 0.45));
		env.gain.exponentialRampToValueAtTime(0.0001, time + tail + 0.08);

		osc1.connect(filter);
		osc2.connect(osc2Gain);
		osc2Gain.connect(filter);
		filter.connect(env);
		env.connect(this.trackBus || this.masterFilter);
		env.connect(this.trackDelayBus || this.delaySend);

		this._trackNode(osc1).start(time);
		this._trackNode(osc2).start(time);
		osc1.stop(time + tail + 0.1);
		osc2.stop(time + tail + 0.1);
	},

	// --- Instrument 2: Egyptian Ney (Breathy desert reed flute with gentle vibrato) ---
	_playNey(freq, time, duration, volume) {
		const ctx = this.audioContext;
		const osc = ctx.createOscillator();
		const harmonic = ctx.createOscillator();
		const lfo = ctx.createOscillator();
		const lfoGain = ctx.createGain();
		const filter = ctx.createBiquadFilter();
		const env = ctx.createGain();

		osc.type = 'sine';
		harmonic.type = 'triangle';
		osc.frequency.setValueAtTime(freq, time);
		harmonic.frequency.setValueAtTime(freq * 2, time);

		const harmGain = ctx.createGain();
		harmGain.gain.setValueAtTime(0.12, time);

		// Expressive subtle vibrato (~5.2 Hz) fading in after breath attack
		lfo.frequency.setValueAtTime(5.2, time);
		lfoGain.gain.setValueAtTime(0, time);
		lfoGain.gain.linearRampToValueAtTime(freq * 0.006, time + Math.min(0.25, duration * 0.5));
		lfo.connect(lfoGain);
		lfoGain.connect(osc.frequency);
		lfoGain.connect(harmonic.frequency);

		filter.type = 'lowpass';
		filter.frequency.setValueAtTime(1900, time);

		const attack = Math.min(0.075, duration * 0.25);
		const release = Math.min(0.14, duration * 0.3);
		env.gain.setValueAtTime(0.0001, time);
		env.gain.linearRampToValueAtTime(volume, time + attack);
		env.gain.setValueAtTime(volume * 0.85, time + Math.max(attack, duration - release));
		env.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.06);

		osc.connect(filter);
		harmonic.connect(harmGain);
		harmGain.connect(filter);
		filter.connect(env);
		env.connect(this.trackBus || this.masterFilter);
		env.connect(this.trackDelayBus || this.delaySend);

		this._trackNode(osc).start(time);
		this._trackNode(harmonic).start(time);
		this._trackNode(lfo).start(time);
		osc.stop(time + duration + 0.08);
		harmonic.stop(time + duration + 0.08);
		lfo.stop(time + duration + 0.08);
	},

	// --- Instrument 3: Desert Drone (Warm low modal foundation) ---
	_playDrone(freq, time, duration, volume) {
		const ctx = this.audioContext;
		const osc = ctx.createOscillator();
		const filter = ctx.createBiquadFilter();
		const env = ctx.createGain();

		osc.type = 'triangle';
		osc.frequency.setValueAtTime(freq, time);

		filter.type = 'lowpass';
		filter.frequency.setValueAtTime(380, time);

		env.gain.setValueAtTime(0.0001, time);
		env.gain.linearRampToValueAtTime(volume, time + 0.25);
		env.gain.setValueAtTime(volume * 0.85, time + Math.max(0.3, duration - 0.25));
		env.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.1);

		osc.connect(filter);
		filter.connect(env);
		env.connect(this.trackBus || this.masterFilter);

		this._trackNode(osc).start(time);
		osc.stop(time + duration + 0.12);
	},

	// --- Instrument 4: Warm 16-bit Battle Bass ---
	_playBass(freq, time, duration, volume) {
		const ctx = this.audioContext;
		const osc = ctx.createOscillator();
		const sub = ctx.createOscillator();
		const filter = ctx.createBiquadFilter();
		const env = ctx.createGain();

		osc.type = 'sawtooth';
		sub.type = 'triangle';
		osc.frequency.setValueAtTime(freq, time);
		sub.frequency.setValueAtTime(freq, time);

		filter.type = 'lowpass';
		filter.frequency.setValueAtTime(720, time);
		filter.frequency.exponentialRampToValueAtTime(260, time + duration);

		env.gain.setValueAtTime(0.0001, time);
		env.gain.linearRampToValueAtTime(volume, time + 0.01);
		env.gain.exponentialRampToValueAtTime(volume * 0.45, time + duration * 0.7);
		env.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.03);

		osc.connect(filter);
		sub.connect(filter);
		filter.connect(env);
		env.connect(this.trackBus || this.masterFilter);

		this._trackNode(osc).start(time);
		this._trackNode(sub).start(time);
		osc.stop(time + duration + 0.05);
		sub.stop(time + duration + 0.05);
	},

	// --- Instrument 5: Warm Victory Brass ---
	_playBrass(freq, time, duration, volume) {
		const ctx = this.audioContext;
		const osc1 = ctx.createOscillator();
		const osc2 = ctx.createOscillator();
		const filter = ctx.createBiquadFilter();
		const env = ctx.createGain();

		osc1.type = 'sawtooth';
		osc2.type = 'sawtooth';
		osc1.frequency.setValueAtTime(freq, time);
		osc2.frequency.setValueAtTime(freq * 1.004, time);

		filter.type = 'lowpass';
		filter.frequency.setValueAtTime(450, time);
		filter.frequency.linearRampToValueAtTime(2200, time + Math.min(0.14, duration * 0.35));
		filter.frequency.exponentialRampToValueAtTime(1100, time + duration);

		env.gain.setValueAtTime(0.0001, time);
		env.gain.linearRampToValueAtTime(volume, time + 0.045);
		env.gain.setValueAtTime(volume * 0.8, time + Math.max(0.08, duration - 0.18));
		env.gain.exponentialRampToValueAtTime(0.0001, time + duration + 0.15);

		osc1.connect(filter);
		osc2.connect(filter);
		filter.connect(env);
		env.connect(this.trackBus || this.masterFilter);
		env.connect(this.trackDelayBus || this.delaySend);

		this._trackNode(osc1).start(time);
		this._trackNode(osc2).start(time);
		osc1.stop(time + duration + 0.18);
		osc2.stop(time + duration + 0.18);
	},

	// --- Instrument 6: Egyptian Darbuka Hand Drum (Dum / Tak / Ka) ---
	_playDarbuka(hit, time, volume) {
		const ctx = this.audioContext;

		if (hit === 'D') {
			// DUM: warm resonant low hand-strike in drum center
			const osc = ctx.createOscillator();
			const env = ctx.createGain();
			osc.type = 'sine';
			osc.frequency.setValueAtTime(150, time);
			osc.frequency.exponentialRampToValueAtTime(62, time + 0.095);

			env.gain.setValueAtTime(0.0001, time);
			env.gain.linearRampToValueAtTime(volume * 1.05, time + 0.004);
			env.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);

			osc.connect(env);
			env.connect(this.trackBus || this.masterFilter);
			this._trackNode(osc).start(time);
			osc.stop(time + 0.18);
		} else {
			// TAK ('T') or KA ('k'): crisp rim tap using band-passed noise + subtle metallic body ping
			const isSoft = hit === 'k';
			const level = isSoft ? volume * 0.28 : volume * 0.55;

			if (this.noiseBuffer) {
				const noise = ctx.createBufferSource();
				noise.buffer = this.noiseBuffer;

				const bp = ctx.createBiquadFilter();
				bp.type = 'bandpass';
				bp.frequency.setValueAtTime(isSoft ? 3600 : 2500, time);
				bp.Q.setValueAtTime(2.4, time);

				const nEnv = ctx.createGain();
				nEnv.gain.setValueAtTime(0.0001, time);
				nEnv.gain.linearRampToValueAtTime(level, time + 0.002);
				nEnv.gain.exponentialRampToValueAtTime(0.0001, time + (isSoft ? 0.032 : 0.055));

				noise.connect(bp);
				bp.connect(nEnv);
				nEnv.connect(this.trackBus || this.masterFilter);

				this._trackNode(noise).start(time);
				noise.stop(time + 0.07);
			}

			if (!isSoft) {
				// Crisp darbuka rim tone
				const ping = ctx.createOscillator();
				const pEnv = ctx.createGain();
				ping.type = 'triangle';
				ping.frequency.setValueAtTime(490, time);
				ping.frequency.exponentialRampToValueAtTime(320, time + 0.035);

				pEnv.gain.setValueAtTime(0.0001, time);
				pEnv.gain.linearRampToValueAtTime(volume * 0.24, time + 0.002);
				pEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

				ping.connect(pEnv);
				pEnv.connect(this.trackBus || this.masterFilter);
				this._trackNode(ping).start(time);
				ping.stop(time + 0.055);
			}
		}
	},

	/**
	 * Subtle wooden/golden click SFX when each slot reel lands (pitched on D Hijaz chord)
	 */
	playReelStopSfx(reelIndex) {
		if (!this.isEnabled || !this.audioContext || this.audioContext.state !== 'running') return;
		this._ensureAudioGraph();
		const ctx = this.audioContext;
		const now = ctx.currentTime;
		const pitches = [587.33, 739.99, 880.00]; // D5, F#5, A5
		const freq = pitches[reelIndex % pitches.length];

		const osc = ctx.createOscillator();
		const env = ctx.createGain();
		osc.type = 'triangle';
		osc.frequency.setValueAtTime(freq, now);
		osc.frequency.exponentialRampToValueAtTime(freq * 0.92, now + 0.06);

		env.gain.setValueAtTime(0.0001, now);
		env.gain.linearRampToValueAtTime(0.22, now + 0.004);
		env.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

		osc.connect(env);
		env.connect(this.masterFilter);
		osc.start(now);
		osc.stop(now + 0.09);
	},

	updateUI() {
		const toggleBtn = document.getElementById('music-toggle');
		const volumeSlider = document.getElementById('volume-slider');
		const volumeDisplay = document.getElementById('volume-display');

		if (toggleBtn) {
			const onLabel = (typeof t === 'function' && t('musicOn') !== 'musicOn') ? t('musicOn') : '音樂：開啟';
			const offLabel = (typeof t === 'function' && t('musicOff') !== 'musicOff') ? t('musicOff') : '音樂：關閉';
			if (this.isEnabled) {
				toggleBtn.innerHTML = `<img class="ui-btn-icon" src="images/sprites/ui_00.png" alt=""> <span data-i18n="musicOn">${onLabel}</span>`;
				toggleBtn.style.background = '#d4edda';
			} else {
				toggleBtn.innerHTML = `<img class="ui-btn-icon is-muted" src="images/sprites/ui_00.png" alt=""> <span data-i18n="musicOff">${offLabel}</span>`;
				toggleBtn.style.background = '#f4e4c1';
			}
		}

		if (volumeSlider) {
			volumeSlider.value = Math.round(this.volume * 100);
		}

		if (volumeDisplay) {
			volumeDisplay.textContent = Math.round(this.volume * 100) + '%';
		}
	}
};
