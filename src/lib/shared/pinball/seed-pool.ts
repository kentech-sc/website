// `npm run pinball:seeds`로 만든다. 손으로 고치지 않는다.
import type { PinballOutcome } from './engine.js';

export const SEED_POOL_SIZE = 20;
export const SEED_POOL_VERSION = 2;
export const SEED_POOL: Record<PinballOutcome, readonly string[]> = {
	win: [
		'65ab89f33a36b3f46e3c81f35c916c14',
		'3b1c615aa21e691b60f0b9a62cfe10a2',
		'9bb89ab4acb1c48b6a49787081243c55',
		'1788ae7eb23434d68f603c1569a99389',
		'84bf2c90a9e20e86bdc1e52dd6f56c04',
		'40f9b38a8f8887176d143747c9b8cc04',
		'dab39d452e3414643d3a3e3f999433d6',
		'f5e5925ffc8188ab92a9d94b7c9a5c06',
		'447e60037bfb15479dbe1e5e989356e1',
		'07b0ad7ddfab4d299cfb7a039a2fd3eb',
		'5c7bf1a969b684f63b865ab955138e24',
		'd7e955afc4741d0e4177f5cf8c6411aa',
		'b2ae7639b6ee2125e891ed50404ca3cc',
		'b9ce8907d49a3a297bf3ae4fb0135075',
		'def3b77066110994f0f52e3f6726824d',
		'c592ce0f7e1e9b1950291aab1050d885',
		'12a1a98ac51522fb262e59833efd2ede',
		'66610724e8a87f4a43456b33a7cd43bd',
		'ef14073c9b9ac6bc6717df712ded3e13',
		'dc072972ce9f1b810b8b4195586f01bb'
	],
	lose: [
		'82ba71c782d944d5460db9e926dd90c8',
		'2dd6d814754649b6aec0f59d716a6007',
		'd0c308eedee485f8745ffcc2766c0335',
		'da3128d1c78093e9aff0c98c9764cc74',
		'4e86da38ac2e731936a8ed0b53b8d6cb',
		'01055d2a43652f3ef49c765c9ff26127',
		'548b6dd6af4ad18adec2bf4ef0ea9e8a',
		'b75470df1da3da3f504557ba18bdcb0c',
		'73a7c80ab86ed4d5f671e14151a0c05e',
		'8d1320c72348886029e95c86d528a024',
		'8c3b0c5b12df3627572cb9a0745b79e8',
		'ece9a7850279d1ecc73cbaca1ebbf499',
		'071a62ec0ed4710d319c0a1953f86cb5',
		'c854da423f938dd07ce4acbb98c69f25',
		'16d4e238cc3ece67d70d11c55c8a80ed',
		'eac8889e15501bdfc7ecc7b00a7cad47',
		'c1656ce512c688fff5222cd3f8b7c012',
		'8f564f166f0554d216d5c99cad6a2098',
		'bcc8c77d5b8d96df9e3cecfe70e8e530',
		'396a200ea3286490c024b8520b8939df'
	]
};
