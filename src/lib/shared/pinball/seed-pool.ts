// `npm run pinball:seeds`로 만든다. 손으로 고치지 않는다.
import type { PinballOutcome } from './engine.js';

export const SEED_POOL_SIZE = 20;
export const SEED_POOL_VERSION = 2;
export const SEED_POOL: Record<PinballOutcome, readonly string[]> = {
	win: [
		'4bab7e08224394b123a90089e18f07e5',
		'09e7e69fb47143e1a569dec9f8e7d1a1',
		'e1e8f5f4b9ffd4e0f049d6548d487288',
		'034657d03d7384acd86e0013894c6a6b',
		'789baa9a0a8da0718f420b71868c78ca',
		'808639d60fef049a08ce8daa0548611c',
		'd15e4dca6f59a1bc5dca3d2d54323a37',
		'a29a10d4d9bec850106e3415c5bc95e6',
		'cda974ff93aeb9fd5d79251aefbfc5a8',
		'16af2c29509923342db7359e7ed4ec6f',
		'30fca63a8e3040e146e95af9d625d2fa',
		'6fd93c7b4b19c81b9af680baab9800fc',
		'ad5bb83351ef79ff2d307c7df09e44f2',
		'c9a4c2484e7d99ee909c2fc2e605f926',
		'145b1e17fc0af50934e59e5069b87361',
		'65c9b7c839279aaf5e247fe085de9a03',
		'f3429df1cfbe139ac24b1b713a494a89',
		'9fcec91f7017c63f8b570749f95b23b0',
		'b267305c480d38eb04189d5d3f150d4e',
		'e8560d8a980971a4e805805427ef46e3'
	],
	lose: [
		'f95381c9ec08fe78700dcdaa1a522be2',
		'2e59dd47ce7c9645d4b02c84233b749a',
		'85f21ba6c72cd78195ccc7cd07e469f4',
		'f0281ae1f55130bdf80d13856e8ce611',
		'876041baa9ebd5a03a831fcb8f90faf6',
		'4fb01626a325fb75e39b8e044a088673',
		'7c45b622a67f8891b7c88bd1582f9fdf',
		'09e0841e44ee0f18d5b2e102954934f6',
		'409f0d988efd84f184ba953f8ca084d7',
		'd6d191c3fd6d2461cb2841b0e22d2279',
		'26b99ad6c263251f73bab96fa4ba9c74',
		'e28789a2f39e8a2bbd42dcf8e73669ff',
		'88f6ea5560665ceb54283bcf53ff830b',
		'e74cd0f34ddce0e0312aae4751c432eb',
		'dca6c1d0fa6c117406e410954749cb20',
		'd6ffbfbe50e7ceb682409fae665853b8',
		'756907c0d14d1189db9581bdd3bf01c9',
		'bde7d1ef53342e10228ddb34d8708d9c',
		'2b46f8d1f372a7fb8550d7699a223152',
		'603db9a8a4416b7cfb98ff617fab1cea'
	]
};
