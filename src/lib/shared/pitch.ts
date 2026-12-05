const between = (min: number, max: number) => min + Math.random() * (max - min);

const SAMPLE_RATE = 16000;
const MAX_PARTIALS = 14;

/**
 * Piano-like equal-tempered notes struck together, with A4 tuned to 440 Hz.
 *
 * Additive synthesis with the traits that make a struck string sound like a piano: a fast attack,
 * upper partials that start bright and die away faster than the fundamental, slightly stretched
 * (inharmonic) overtones, two strings a fraction of a cent apart, and a short hammer thump.
 *
 * Phases, loudness, brightness, decay, length and a little dither vary on every call, so the same
 * note never produces the same bytes and the answer cannot be looked up from the encoded audio.
 */
export function createPitchAudio(midiNotes: readonly number[]): string {
	const sampleCount = Math.round(SAMPLE_RATE * between(1, 1.2));
	const duration = sampleCount / SAMPLE_RATE;
	const inharmonicity = between(0.0002, 0.0005);
	const brightness = between(0.55, 0.7);
	const baseDecay = between(2.2, 3);
	const detune = 2 ** (between(0.3, 0.8) / 1200);

	const partials: { frequency: number; amplitude: number; decay: number; phase: number }[] = [];
	for (const midiNote of midiNotes) {
		const frequency = 440 * 2 ** ((midiNote - 69) / 12);
		const velocity = between(0.85, 1);
		for (let n = 1; n <= MAX_PARTIALS; n++) {
			// Keep the fundamental exactly on pitch and stretch only the overtones.
			const stretched =
				n * frequency * Math.sqrt((1 + inharmonicity * n * n) / (1 + inharmonicity));
			if (stretched * detune >= SAMPLE_RATE * 0.45) break;
			const amplitude =
				(velocity * (n === 1 ? 1 : brightness ** (n - 1) * between(0.8, 1.2))) / n ** 0.3;
			const decay = baseDecay * (1 + 0.55 * (n - 1));
			// The two strings share an attack phase so the fundamental cannot cancel at the strike.
			const phase = between(0, 2 * Math.PI);
			for (const ratio of [1, detune]) {
				partials.push({
					frequency: stretched * ratio,
					amplitude: amplitude / 2,
					decay,
					phase
				});
			}
		}
	}

	const samples = new Float64Array(sampleCount);
	// Each decaying partial is a rotating phasor: one complex multiply per sample instead of sin/exp.
	for (const partial of partials) {
		const omega = (2 * Math.PI * partial.frequency) / SAMPLE_RATE;
		const shrink = Math.exp(-partial.decay / SAMPLE_RATE);
		const cos = Math.cos(omega) * shrink;
		const sin = Math.sin(omega) * shrink;
		let real = Math.cos(partial.phase) * partial.amplitude;
		let imaginary = Math.sin(partial.phase) * partial.amplitude;
		for (let i = 0; i < sampleCount; i++) {
			samples[i] += imaginary;
			const nextReal = real * cos - imaginary * sin;
			imaginary = real * sin + imaginary * cos;
			real = nextReal;
		}
	}
	let hammer = 0;
	for (let i = 0; i < sampleCount; i++) {
		const time = i / SAMPLE_RATE;
		let value = samples[i];
		// Low-passed noise for the first few milliseconds: the felt hammer hitting the string.
		if (time < 0.02) {
			hammer = hammer * 0.7 + between(-1, 1) * 0.3;
			value += hammer * 0.25 * (1 - time / 0.02);
		}
		const attack = Math.min(1, time / 0.004);
		const release = Math.min(1, (duration - time) / 0.08);
		samples[i] = value * attack * release;
	}

	let peak = 0;
	for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
	const gain = between(20000, 26000) / (peak || 1);

	const dataBytes = sampleCount * 2;
	const headerBytes = 44;
	const wav = new DataView(new ArrayBuffer(headerBytes + dataBytes));
	const writeText = (offset: number, value: string) => {
		for (let i = 0; i < value.length; i++) wav.setUint8(offset + i, value.charCodeAt(i));
	};

	writeText(0, 'RIFF');
	wav.setUint32(4, wav.byteLength - 8, true);
	writeText(8, 'WAVEfmt ');
	wav.setUint32(16, 16, true);
	wav.setUint16(20, 1, true); // PCM
	wav.setUint16(22, 1, true); // Mono
	wav.setUint32(24, SAMPLE_RATE, true);
	wav.setUint32(28, SAMPLE_RATE * 2, true);
	wav.setUint16(32, 2, true);
	wav.setUint16(34, 16, true);
	writeText(36, 'data');
	wav.setUint32(40, dataBytes, true);

	for (let i = 0; i < sampleCount; i++) {
		const dither = Math.round(between(-8, 8));
		const value = Math.round(samples[i] * gain) + dither;
		wav.setInt16(headerBytes + i * 2, Math.max(-32768, Math.min(32767, value)), true);
	}

	let binary = '';
	const bytes = new Uint8Array(wav.buffer);
	for (let i = 0; i < bytes.length; i += 0x2000) {
		binary += String.fromCharCode(...bytes.subarray(i, i + 0x2000));
	}
	return btoa(binary);
}
