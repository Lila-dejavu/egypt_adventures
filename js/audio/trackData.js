// ===== trackData.js - Authentic Middle Eastern / Ancient Egyptian Retro BGM =====
// Composed in D Hijaz Kar / Double Harmonic Major (D, Eb, F#, G, A, Bb, C#, D)
// Multi-track step sequencer format: 16 steps = 1 bar (16th-note resolution)
// Dependencies: None

const TrackData = {
	// Accurate 12-TET chromatic frequencies (Hz) covering all Hijaz / Phrygian Dominant accidentals
	noteFrequencies: {
		'C2': 65.41,  'C#2': 69.30, 'D2': 73.42,  'Eb2': 77.78, 'E2': 82.41,  'F2': 87.31,
		'F#2': 92.50, 'G2': 98.00,  'Ab2': 103.83,'A2': 110.00, 'Bb2': 116.54,'B2': 123.47,

		'C3': 130.81, 'C#3': 138.59,'D3': 146.83, 'Eb3': 155.56,'E3': 164.81, 'F3': 174.61,
		'F#3': 185.00,'G3': 196.00, 'Ab3': 207.65,'A3': 220.00, 'Bb3': 233.08,'B3': 246.94,

		'C4': 261.63, 'C#4': 277.18,'D4': 293.66, 'Eb4': 311.13,'E4': 329.63, 'F4': 349.23,
		'F#4': 369.99,'G4': 392.00, 'Ab4': 415.30,'A4': 440.00, 'Bb4': 466.16,'B4': 493.88,

		'C5': 523.25, 'C#5': 554.37,'D5': 587.33, 'Eb5': 622.25,'E5': 659.25, 'F5': 698.46,
		'F#5': 739.99,'G5': 783.99, 'Ab5': 830.61,'A5': 880.00, 'Bb5': 932.33,'B5': 987.77
	},

	// =========================================================================
	// 1. EXPLORATION: "Sands of Heliopolis" (104 BPM, 16 bars, D Hijaz Kar)
	//    Warm Oud melody + hypnotic Egyptian Maqsum darbuka + D/A drone + Ney flute
	// =========================================================================
	exploration: {
		title: 'Sands of Heliopolis',
		bpm: 104,
		stepsPerBar: 16,
		totalSteps: 256, // 16 bars
		loop: true,
		tracks: [
			// Hypnotic D + A modal drone (changes gently to Eb/Bb tension on bars 7 & 15)
			{
				instrument: 'drone',
				gain: 0.24,
				events: [
					// Bars 1-8
					[0,   'D2',  32], [0,   'A2',  32],
					[32,  'D2',  32], [32,  'A2',  32],
					[64,  'D2',  16], [64,  'A2',  16],
					[80,  'G2',  16], [80,  'D3',  16],
					[96,  'Eb2', 16], [96,  'Bb2', 16],
					[112, 'D2',  16], [112, 'A2',  16],
					// Bars 9-16
					[128, 'D2',  32], [128, 'A2',  32],
					[160, 'G2',  16], [160, 'D3',  16],
					[176, 'D2',  16], [176, 'A2',  16],
					[192, 'A2',  16], [192, 'E3',  16],
					[208, 'G2',  16], [208, 'D3',  16],
					[224, 'Eb2', 16], [224, 'Bb2', 16],
					[240, 'D2',  16], [240, 'A2',  16]
				]
			},
			// Oud (plucked Middle Eastern lute): main melodic voice in bars 1-8, accompaniment in bars 9-16
			{
				instrument: 'oud',
				gain: 0.42,
				events: [
					// Bar 1: iconic Hijaz opening D - Eb - F# - G - A
					[0,  'D4',  4], [4,  'Eb4', 2], [6,  'F#4', 4], [10, 'G4',  2], [12, 'A4',  4],
					// Bar 2: graceful descent G - F# - Eb - D
					[16, 'G4',  4], [20, 'F#4', 2], [22, 'Eb4', 4], [26, 'D4',  6],
					// Bar 3: answer phrase climbing to Bb
					[32, 'D4',  2], [34, 'F#4', 2], [36, 'G4',  4], [40, 'A4',  4], [44, 'Bb4', 4],
					// Bar 4: sighing cadence A - G - F#
					[48, 'A4',  4], [52, 'G4',  2], [54, 'F#4', 6], [60, 'A3',  4],
					// Bar 5: soaring up to C#5 - D5 (augmented 2nd Bb4 -> C#5!)
					[64, 'A4',  4], [68, 'Bb4', 2], [70, 'C#5', 4], [74, 'D5',  6],
					// Bar 6: descending ornamental cascade
					[80, 'C#5', 2], [82, 'Bb4', 2], [84, 'A4',  4], [88, 'G4',  4], [92, 'F#4', 4],
					// Bar 7: Eb tension over Eb drone
					[96, 'G4',  4], [100,'F#4', 2], [102,'Eb4', 4], [106,'F#4', 2], [108,'Eb4', 4],
					// Bar 8: warm landing on D4 with subtle pickup
					[112,'D4',  8], [120,'A3',  2], [122,'C#4', 2], [124,'D4',  4],

					// Bars 9-16: Gentle plucked Oud accompaniment underneath the Ney flute
					// Bar 9-10 (D Hijaz arpeggio)
					[128,'D3',  4], [132,'A3',  2], [134,'F#4', 4], [138,'A3',  2], [140,'D4',  4],
					[144,'D3',  4], [148,'A3',  2], [150,'Eb4', 4], [154,'A3',  2], [156,'D4',  4],
					// Bar 11 (G minor color)
					[160,'G3',  4], [164,'Bb3', 2], [166,'D4',  4], [170,'G4',  2], [172,'D4',  4],
					// Bar 12 (D return)
					[176,'D3',  4], [180,'F#3', 2], [182,'A3',  4], [186,'F#4', 6],
					// Bar 13 (A dominant shimmer)
					[192,'A3',  4], [196,'C#4', 2], [198,'E4',  4], [202,'G4',  2], [204,'E4',  4],
					// Bar 14 (G -> F# step)
					[208,'G3',  4], [212,'Bb3', 2], [214,'D4',  4], [218,'A3',  6],
					// Bar 15 (Eb Hijaz cadence)
					[224,'Eb3', 4], [228,'G3',  2], [230,'Bb3', 4], [234,'G3',  2], [236,'Eb4', 4],
					// Bar 16 (Resolve to D)
					[240,'D3',  4], [244,'A3',  2], [246,'F#4', 4], [250,'D4',  6]
				]
			},
			// Egyptian Ney Flute: enters in Bars 9-16 with breathy, soulful vibrato
			{
				instrument: 'ney',
				gain: 0.28,
				events: [
					// Bar 9-10: haunting sustained entrance
					[128,'A4',  8], [136,'Bb4', 4], [140,'A4',  4],
					[144,'G4',  6], [150,'F#4', 4], [154,'Eb4', 6],
					// Bar 11-12: gentle rise
					[160,'G4',  6], [166,'A4',  4], [170,'Bb4', 6],
					[176,'A4',  8], [184,'F#4', 4], [188,'A4',  4],
					// Bar 13-14: climax on C#5 -> D5
					[192,'C#5', 6], [198,'D5',  6], [204,'C#5', 4],
					[208,'Bb4', 4], [212,'A4',  4], [216,'G4',  4], [220,'F#4', 4],
					// Bar 15-16: bittersweet Hijaz resolution
					[224,'G4',  4], [228,'F#4', 4], [232,'Eb4', 6], [238,'F#4', 2],
					[240,'D4',  12]
				]
			},
			// Authentic Egyptian Maqsum Darbuka Pattern (gentle & steady)
			{
				instrument: 'darbuka',
				gain: 0.34,
				// Pattern per bar (16 steps): D=Dum (low), T=Tak (crisp), k=Ka (soft finger ghost)
				barPatterns: [
					// Bars 1-16 (subtle variation every 4th bar)
					'D.T.k.T.D.k.T.k.', 'D.T.k.T.D.k.T.k.', 'D.T.k.T.D.k.T.k.', 'D.T.k.T.D.T.kTk.',
					'D.T.k.T.D.k.T.k.', 'D.T.k.T.D.k.T.k.', 'D.T.k.T.D.k.T.k.', 'D.T.k.T.D.k.T.T.',
					'D.T.k.T.D.k.T.k.', 'D.T.k.T.D.k.T.k.', 'D.T.k.T.D.k.T.k.', 'D.T.k.T.D.T.kTk.',
					'D.T.k.T.D.k.T.k.', 'D.T.k.T.D.k.T.k.', 'D.T.k.T.D.k.T.k.', 'D.T.k.T.D.k.T...'
				]
			}
		]
	},

	// =========================================================================
	// 2. BATTLE: "Duel of the Pharaohs" (134 BPM, 16 bars, D Phrygian Dominant)
	//    Energetic yet warm 16-bit synth + Oud lead + driving Saidi war drums
	// =========================================================================
	battle: {
		title: 'Duel of the Pharaohs',
		bpm: 134,
		stepsPerBar: 16,
		totalSteps: 256, // 16 bars
		loop: true,
		tracks: [
			// Filtered warm 16-bit bass ostinato
			{
				instrument: 'bass',
				gain: 0.36,
				events: [
					// Bars 1-4: D2 driving pedal with Eb2 & A2 accents
					[0,  'D2', 3], [4,  'D2', 2], [6,  'A2', 2], [8,  'D2', 3], [12, 'Eb2', 2], [14, 'D2', 2],
					[16, 'D2', 3], [20, 'D2', 2], [22, 'A2', 2], [24, 'Eb2',3], [28, 'F#2', 2], [30, 'Eb2',2],
					[32, 'D2', 3], [36, 'D2', 2], [38, 'A2', 2], [40, 'D2', 3], [44, 'A2',  2], [46, 'G2', 2],
					[48, 'Eb2',3], [52, 'Eb2',2], [54, 'F#2',2], [56, 'A2', 4], [60, 'G2',  2], [62, 'Eb2',2],
					// Bars 5-8: G2 -> Eb2 -> D2 heroic progression
					[64, 'G2', 3], [68, 'G2', 2], [70, 'D3', 2], [72, 'G2', 3], [76, 'A2',  2], [78, 'Bb2',2],
					[80, 'F#2',3], [84, 'F#2',2], [86, 'A2', 2], [88, 'D2', 4], [92, 'A2',  2], [94, 'G2', 2],
					[96, 'Eb2',3], [100,'Eb2',2], [102,'Bb2',2], [104,'Eb2',3], [108,'F#2', 2], [110,'Eb2',2],
					[112,'D2', 3], [116,'A2', 2], [118,'D2', 2], [120,'D2', 4], [124,'A2',  4],
					// Bars 9-12: Intense B-section push
					[128,'D2', 3], [132,'A2', 2], [134,'D3', 2], [136,'D2', 3], [140,'C#3', 2], [142,'A2', 2],
					[144,'Bb2',3], [148,'Bb2',2], [150,'F2', 2], [152,'Bb2',3], [156,'A2',  2], [158,'G2', 2],
					[160,'G2', 3], [164,'G2', 2], [166,'D3', 2], [168,'G2', 3], [172,'F#2', 2], [174,'Eb2',2],
					[176,'A2', 3], [180,'A2', 2], [182,'G2', 2], [184,'F#2',3], [188,'Eb2', 2], [190,'D2', 2],
					// Bars 13-16: Climax & turnaround
					[192,'D2', 3], [196,'D2', 2], [198,'F#2',2], [200,'A2', 3], [204,'Bb2', 2], [206,'A2', 2],
					[208,'G2', 3], [212,'G2', 2], [214,'Bb2',2], [216,'A2', 3], [220,'G2',  2], [222,'F#2',2],
					[224,'Eb2',3], [228,'Eb2',2], [230,'G2', 2], [232,'Bb2',3], [236,'A2',  2], [238,'G2', 2],
					[240,'D2', 4], [244,'A2', 2], [246,'F#2',2], [248,'D2', 4], [252,'Eb2', 2], [254,'A2', 2]
				]
			},
			// Punchy Oud Lead: agile Hijaz battle motif
			{
				instrument: 'oud',
				gain: 0.40,
				events: [
					// Bar 1-2
					[0,  'D4', 2], [2,  'D4', 2], [4,  'Eb4',2], [6,  'F#4',2], [8,  'G4', 2], [10, 'F#4',2], [12, 'Eb4',2], [14, 'D4', 2],
					[16, 'F#4',2], [18, 'G4', 2], [20, 'A4', 4], [24, 'G4', 2], [26, 'F#4',2], [28, 'Eb4',4],
					// Bar 3-4
					[32, 'D4', 2], [34, 'F#4',2], [36, 'A4', 2], [38, 'Bb4',2], [40, 'A4', 2], [42, 'G4', 2], [44, 'F#4',2], [46, 'G4', 2],
					[48, 'Eb4',4], [52, 'F#4',2], [54, 'Eb4',2], [56, 'D4', 6], [62, 'A3', 2],
					// Bar 5-6
					[64, 'G4', 2], [66, 'G4', 2], [68, 'A4', 2], [70, 'Bb4',2], [72, 'A4', 2], [74, 'G4', 2], [76, 'F#4',2], [78, 'G4', 2],
					[80, 'A4', 4], [84, 'G4', 2], [86, 'F#4',2], [88, 'D4', 4], [92, 'F#4',2], [94, 'A4', 2],
					// Bar 7-8
					[96, 'Bb4',2], [98, 'A4', 2], [100,'G4', 2], [102,'F#4',2], [104,'Eb4',4], [108,'F#4',2], [110,'Eb4',2],
					[112,'D4', 6], [118,'F#4',2], [120,'A4', 4], [124,'G4', 2], [126,'F#4',2],

					// Bars 9-16: High-energy B section with rhythmic syncopation
					// Bar 9-10
					[128,'D5', 4], [132,'C#5',2], [134,'Bb4',2], [136,'A4', 4], [140,'Bb4',2], [142,'C#5',2],
					[144,'D5', 2], [146,'Eb5',2], [148,'D5', 2], [150,'C#5',2], [152,'Bb4',4], [156,'A4', 4],
					// Bar 11-12
					[160,'G4', 2], [162,'A4', 2], [164,'Bb4',4], [168,'A4', 2], [170,'G4', 2], [172,'F#4',2], [174,'Eb4',2],
					[176,'A4', 4], [180,'G4', 2], [182,'F#4',2], [184,'Eb4',4], [188,'F#4',4],
					// Bar 13-14
					[192,'D4', 2], [194,'F#4',2], [196,'A4', 2], [198,'C#5',2], [200,'D5', 4], [204,'C#5',2], [206,'Bb4',2],
					[208,'A4', 2], [210,'Bb4',2], [212,'A4', 2], [214,'G4', 2], [216,'F#4',4], [220,'G4', 2], [222,'A4', 2],
					// Bar 15-16
					[224,'Bb4',2], [226,'A4', 2], [228,'G4', 2], [230,'F#4',2], [232,'Eb4',2], [234,'F#4',2], [236,'G4', 2], [238,'Eb4',2],
					[240,'D4', 6], [246,'A3', 2], [248,'D4', 4], [252,'Eb4',2], [254,'C#4',2]
				]
			},
			// Ney counter-melody (warm high accents on bars 5-8 & 9-16)
			{
				instrument: 'ney',
				gain: 0.22,
				events: [
					[64, 'Bb4', 6], [70, 'A4',  2], [72, 'G4',  6],
					[80, 'A4',  6], [86, 'F#4', 2], [88, 'A4',  6],
					[96, 'G4',  4], [100,'F#4', 4], [104,'Eb4', 6],
					[112,'D4',  8], [120,'A4',  6],

					[128,'A4',  6], [136,'D5',  6],
					[144,'Bb4', 6], [152,'D5',  6],
					[160,'G4',  6], [168,'Bb4', 6],
					[176,'A4',  8], [184,'G4',  4], [188,'F#4', 4],

					[192,'A4',  6], [200,'D5',  6],
					[208,'Bb4', 6], [216,'A4',  6],
					[224,'G4',  6], [232,'Bb4', 6],
					[240,'D5',  8], [248,'A4',  6]
				]
			},
			// Energetic Egyptian Saidi war-drum pattern
			{
				instrument: 'darbuka',
				gain: 0.42,
				barPatterns: [
					'D.T.k.D.D.k.T.k.', 'D.T.k.D.D.k.T.T.', 'D.T.k.D.D.k.T.k.', 'D.T.D.T.kTkTD.T.',
					'D.T.k.D.D.k.T.k.', 'D.T.k.D.D.k.T.T.', 'D.T.k.D.D.k.T.k.', 'D.T.D.T.D.T.kTkT',
					'D.T.k.D.D.k.T.k.', 'D.T.k.D.D.k.T.T.', 'D.T.k.D.D.k.T.k.', 'D.T.D.T.kTkTD.T.',
					'D.T.k.D.D.k.T.k.', 'D.T.k.D.D.k.T.T.', 'D.T.k.D.D.k.T.k.', 'D.T.D.T.D.D.T.T.'
				]
			}
		]
	},

	// =========================================================================
	// 3. VICTORY: "Pharaoh's Triumph" (122 BPM, 4 bars, one-shot fanfare)
	//    Celebratory Hijaz brass & Oud fanfare landing on a radiant D chord
	// =========================================================================
	victory: {
		title: "Pharaoh's Triumph",
		bpm: 122,
		stepsPerBar: 16,
		totalSteps: 64, // 4 bars (~7.9s)
		loop: false,
		tracks: [
			{
				instrument: 'brass',
				gain: 0.34,
				events: [
					// Ascending triumphant Hijaz fanfare
					[0,  'D4',  4], [4,  'F#4', 2], [6,  'A4',  4], [10, 'Bb4', 2], [12, 'A4',  4],
					[16, 'G4',  2], [18, 'F#4', 2], [20, 'A4',  4], [24, 'C#5', 4], [28, 'D5',  4],
					// Grand golden chord resolution (D4 + F#4 + A4 + D5)
					[32, 'D4',  24], [32, 'F#4', 24], [32, 'A4',  24], [32, 'D5',  24]
				]
			},
			{
				instrument: 'oud',
				gain: 0.38,
				events: [
					[0,  'D4',  2], [2,  'A4',  2], [4,  'F#4', 2], [6,  'A4',  2], [8,  'D5',  4], [12, 'A4',  4],
					[16, 'Bb4', 2], [18, 'A4',  2], [20, 'G4',  2], [22, 'F#4', 2], [24, 'A4',  2], [26, 'C#5', 2], [28, 'D5', 4],
					// Arpeggiated celebratory flourish over the final chord
					[32, 'D4',  3], [35, 'F#4', 3], [38, 'A4',  3], [41, 'D5',  12]
				]
			},
			{
				instrument: 'drone',
				gain: 0.28,
				events: [
					[0,  'D2',  16], [16, 'A2',  16],
					[32, 'D2',  24], [32, 'A2',  24]
				]
			},
			{
				instrument: 'darbuka',
				gain: 0.40,
				barPatterns: [
					'D.T.k.T.D.T.kTkT',
					'D.T.k.D.D.T.kTkT',
					'D...kTkTD.......',
					'................'
				]
			}
		]
	}
};

// Expose globally
window.TrackData = TrackData;
