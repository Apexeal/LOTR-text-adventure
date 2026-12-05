export type ItemCategory =
  | 'weapon'
  | 'shield'
  | 'armor'
  | 'cloak'
  | 'accessory'
  | 'provisions'
  | 'trade_good'
  | 'lore';

export type EquipSlot = 'mainHand' | 'offHand' | 'armor' | 'cloak' | 'accessory';

export interface ItemDefinition {
  id: string;
  name: string;
  category: ItemCategory;
  equipSlot?: EquipSlot;
  weight: number;
  baseValue: number; // in silver pieces
  attackBonus?: number;
  defenseBonus?: number;
  moraleBonus?: number;
  rationsGranted?: number;
  healAmount?: number;
  description: string;
  rarity: 'common' | 'fine' | 'crafted' | 'ancient';
}

export interface InventoryItem {
  itemId: string;
  quantity: number;
}
