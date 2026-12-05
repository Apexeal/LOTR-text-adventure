import { ITEMS } from '../data/items';
import { PlayerCharacter } from '../types/character';
import { EquipSlot, InventoryItem } from '../types/inventory';

export function addItemToInventory(
  inventory: InventoryItem[],
  itemId: string,
  quantity = 1
): InventoryItem[] {
  const existing = inventory.find((i) => i.itemId === itemId);
  if (existing) {
    return inventory.map((i) =>
      i.itemId === itemId ? { ...i, quantity: i.quantity + quantity } : i
    );
  }
  return [...inventory, { itemId, quantity }];
}

export function removeItemFromInventory(
  inventory: InventoryItem[],
  itemId: string,
  quantity = 1
): InventoryItem[] {
  return inventory
    .map((i) => (i.itemId === itemId ? { ...i, quantity: i.quantity - quantity } : i))
    .filter((i) => i.quantity > 0);
}

export function calculateCarryWeight(inventory: InventoryItem[]): number {
  return inventory.reduce((sum, entry) => {
    const def = ITEMS[entry.itemId];
    return sum + (def ? def.weight * entry.quantity : 0);
  }, 0);
}

export function calculateCarryCapacity(player: PlayerCharacter): number {
  const base = 24 + player.attributes.might * 2 + player.attributes.endurance;
  return player.raceId === 'dwarf' ? base + 14 : base;
}

export function getEquipmentCombatBonuses(player: PlayerCharacter): {
  attackBonus: number;
  defenseBonus: number;
  moraleBonus: number;
} {
  let attackBonus = 0;
  let defenseBonus = 0;
  let moraleBonus = 0;

  (Object.values(player.equipped) as (string | null)[]).forEach((itemId) => {
    if (!itemId) return;
    const item = ITEMS[itemId];
    if (!item) return;
    attackBonus += item.attackBonus ?? 0;
    defenseBonus += item.defenseBonus ?? 0;
    moraleBonus += item.moraleBonus ?? 0;
  });

  return { attackBonus, defenseBonus, moraleBonus };
}

export function equipInventoryItem(
  player: PlayerCharacter,
  itemId: string
): PlayerCharacter {
  const item = ITEMS[itemId];
  if (!item || !item.equipSlot) return player;
  const slot: EquipSlot = item.equipSlot;
  return {
    ...player,
    equipped: {
      ...player.equipped,
      [slot]: itemId,
    },
  };
}

export function unequipSlot(player: PlayerCharacter, slot: EquipSlot): PlayerCharacter {
  return {
    ...player,
    equipped: {
      ...player.equipped,
      [slot]: null,
    },
  };
}

export function autoEquipStartingGear(
  player: PlayerCharacter,
  inventory: InventoryItem[]
): PlayerCharacter {
  let nextPlayer = player;
  for (const entry of inventory) {
    const def = ITEMS[entry.itemId];
    if (def?.equipSlot && !nextPlayer.equipped[def.equipSlot]) {
      nextPlayer = equipInventoryItem(nextPlayer, entry.itemId);
    }
  }
  return nextPlayer;
}

export function consumeProvisionItem(
  player: PlayerCharacter,
  inventory: InventoryItem[],
  itemId: string
): { player: PlayerCharacter; inventory: InventoryItem[]; message: string } {
  const def = ITEMS[itemId];
  if (!def || def.category !== 'provisions') {
    return { player, inventory, message: 'That item cannot be consumed.' };
  }

  const nextInv = removeItemFromInventory(inventory, itemId, 1);
  const heal = def.healAmount ?? 0;
  const rations = def.rationsGranted ?? 0;

  const nextHealth = Math.min(player.vitals.maxHealth, player.vitals.health + heal);
  const nextRations = player.vitals.rations + rations;

  const parts: string[] = [];
  if (rations > 0) parts.push(`+${rations} travel rations`);
  if (heal > 0) parts.push(`+${nextHealth - player.vitals.health} health restored`);

  return {
    player: {
      ...player,
      vitals: {
        ...player.vitals,
        health: nextHealth,
        rations: nextRations,
      },
    },
    inventory: nextInv,
    message: `Used ${def.name}: ${parts.join(', ')}.`,
  };
}
