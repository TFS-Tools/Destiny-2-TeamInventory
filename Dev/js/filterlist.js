/*********************************************************************************/
/* Item filter list (funnel icon in the item popup -> filter matrix)             */
/*********************************************************************************/

/** All items of a player (equipped, inventory, vault) with this definition name. */
export function copiesByName(player, name, defs) {
	const all = [
		...(player.characters || []).flatMap(c => [...(c.equipped || []), ...(c.inventory || [])]),
		...(player.vault || [])
	];
	return all.filter(item => defs.items[item.h]?.n === name);
}
