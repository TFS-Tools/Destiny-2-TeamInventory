// Small hand-made profile answer (same shape as GetProfile with components 100,102,200,201,205,300,304,305,800,900).
export const KINETIC = 1498876634;

export const defs = {
	version: 'test-1',
	items: { 100: { n: 'Fatebringer', b: KINETIC, r: 5 }, 300: { n: 'Gjallarhorn', b: 953998645, r: 6 } },
	plugs: {},
	exoticWeapons: [{ h: 300, cols: [7000], cat: 8000 }],
	exoticArmor: [],
	catalystRecords: [8000]
};

export const userInfo = {
	membershipId: '4611686018400000001', membershipType: 3, displayName: 'Guardian',
	bungieGlobalDisplayName: 'Guardian', bungieGlobalDisplayNameCode: 42, applicableMembershipTypes: [3]
};

export function profile({ privateInventory = false } = {}) {
	return {
		profile: { data: { characterIds: ['c1'] } },
		characters: { data: { c1: { classType: 0, light: 2010, emblemBackgroundPath: '/e.jpg', stats: {}, dateLastPlayed: '2026-12-01T00:00:00Z' } } },
		characterEquipment: { data: { c1: { items: [{ itemHash: 100, itemInstanceId: 'i1', state: 4 }] } } },
		characterInventories: privateInventory ? undefined : { data: { c1: { items: [{ itemHash: 999, itemInstanceId: 'x' }] } } },
		profileInventory: { data: { items: [{ itemHash: 300, itemInstanceId: 'i2', state: 0 }] } },
		itemComponents: {
			instances: { data: { i1: { primaryStat: { value: 2000 }, damageTypeHash: 1, gearTier: 3 }, i2: { primaryStat: { value: 1990 } } } },
			stats: { data: { i1: { stats: { 4284893193: { value: 140 }, 1935470627: { value: 2000 } } } } },
			sockets: { data: { i1: { sockets: [{ plugHash: 11 }, { plugHash: 12, isVisible: false }, {}] } } }
		},
		profileCollectibles: { data: { collectibles: { 7000: { state: 0 }, 7001: { state: 1 } } } },
		profileRecords: { data: { records: { 8000: { state: 0, objectives: [{ progress: 5, completionValue: 10, complete: false }] } } } }
	};
}
