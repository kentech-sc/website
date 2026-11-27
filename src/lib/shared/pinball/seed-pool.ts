// `npm run pinball:seeds`로 만든다. 손으로 고치지 않는다.
import type { PinballOutcome } from './engine.js';

export const SEED_POOL_SIZE = 10;
export const SEED_POOL_VERSION = 1;
export const SEED_POOL: Record<PinballOutcome, readonly string[]> = {
	win: [
		'd1276721b9f9b5995e8bae2350f38b8c',
		'54e840ce604de723f1b30464bcd04e85',
		'3486b216379f358470b2c9adf118067a',
		'0111a44e4dee6ba5629bcf42f5ac5e16',
		'2f4fab724f2aad4aaeb7c722c4876114',
		'0e7352fe919f447769e634108945c7f6',
		'57d7f204dae0f1e38660aa8c7051867b',
		'c5eef81a4ba88c0c9e174b5f895d038a',
		'abb589d476ac9826b9146d5c9fec17a8',
		'6209869981e0eeae9d5c761a644bcf3b'
	],
	lose: [
		'222a338e2f96b171ba1942353fe6444e',
		'8886ec9acd4b9e4af7ebd3842945d0fb',
		'21451399f70fa6baeaf7d512a28379cc',
		'daa82c4e96ce5468467c1f2ecfc4e69f',
		'27cbaa67a9bde68f875eecaad0f263e8',
		'331d7826e4c650cdc096af33c3937273',
		'96a2e524c64b12a14df61387133f1efd',
		'd864041b18f818f37cc2d0c558aab25f',
		'3afe435800abe7d6c90f72f31787c7da',
		'c43a0783e245f36988339260f10d33fa'
	]
};
