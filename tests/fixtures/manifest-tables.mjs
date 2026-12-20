// Small hand-made subset of the Bungie manifest tables (same shape as the real JSON).
export const KINETIC = 1498876634;
export const RAID_TYPE = 2043403989;
export const DUNGEON_TYPE = 608898761;

export function tables() {
	return {
		DestinyInventoryItemDefinition: {
			100: {
				hash: 100, displayProperties: { name: 'Fatebringer', icon: '/fb.png' }, itemTypeDisplayName: 'Hand Cannon',
				inventory: { bucketTypeHash: KINETIC, tierType: 5, tierTypeName: 'Legendary' }, equippingBlock: {}, classType: 3,
				sockets: { socketCategories: [{ socketCategoryHash: 4241085061, socketIndexes: [1, 2] }], socketEntries: [] }
			},
			200: {
				hash: 200, displayProperties: { name: 'Tier 1: Range' }, itemTypeDisplayName: 'Masterwork',
				plug: { plugCategoryIdentifier: 'v400.plugs.weapons.masterworks.stat.range' },
				investmentStats: [{ statTypeHash: 1240592695, value: 1, isConditionallyActive: false }]
			},
			201: {
				hash: 201, displayProperties: { name: 'Outlaw', icon: '/outlaw.png' }, itemTypeDisplayName: 'Trait',
				plug: { plugCategoryIdentifier: 'frames' }
			}
		},
		DestinyStatDefinition: {},
		DestinyInventoryBucketDefinition: {},
		DestinyDamageTypeDefinition: {},
		DestinyClassDefinition: {},
		DestinyRecordDefinition: {},
		DestinyPresentationNodeDefinition: {},
		DestinyStatGroupDefinition: {},
		DestinySocketCategoryDefinition: {},
		DestinySandboxPerkDefinition: {},
		DestinyActivityDefinition: {
			1: { hash: 1, activityTypeHash: RAID_TYPE, displayProperties: { name: 'Vault of Glass: Normal' }, originalDisplayProperties: { name: 'Vault of Glass' } },
			2: { hash: 2, activityTypeHash: RAID_TYPE, displayProperties: { name: 'Vault of Glass: Master' } },
			3: { hash: 3, activityTypeHash: DUNGEON_TYPE, displayProperties: { name: 'Duality' } },
			4: { hash: 4, activityTypeHash: 1, displayProperties: { name: 'The Last Wish (Strike)' } },
			5: { hash: 5, activityTypeHash: RAID_TYPE, displayProperties: { name: '' } },
			6: { hash: 6, activityTypeHash: RAID_TYPE, destinationHash: 3789736692, displayProperties: { name: 'Featured Encore: Morgeth' } }
		},
		DestinyActivityModeDefinition: {
			900: { hash: 900, modeType: 10, displayProperties: { name: 'Control' } },
			901: { hash: 901, modeType: 63, displayProperties: { name: 'Gambit' } }
		}
	};
}
