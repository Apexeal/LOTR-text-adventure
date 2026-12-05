import React from 'react';
import { ITEMS } from '../data/items';
import { calculateCarryCapacity, calculateCarryWeight } from '../systems/inventorySystem';
import { EquipSlot } from '../types/inventory';
import { WorldState } from '../types/worldState';

interface InventoryPanelProps {
  world: WorldState;
  onEquipItem: (itemId: string) => void;
  onUnequipSlot: (slot: EquipSlot) => void;
  onUseProvision: (itemId: string) => void;
  onDropItem: (itemId: string) => void;
}

const SLOT_LABELS: { slot: EquipSlot; label: string }[] = [
  { slot: 'mainHand', label: 'Main Hand' },
  { slot: 'offHand', label: 'Off Hand' },
  { slot: 'armor', label: 'Armor' },
  { slot: 'cloak', label: 'Cloak' },
  { slot: 'accessory', label: 'Token / Relic' },
];

export const InventoryPanel: React.FC<InventoryPanelProps> = ({
  world,
  onEquipItem,
  onUnequipSlot,
  onUseProvision,
  onDropItem,
}) => {
  const carryWeight = calculateCarryWeight(world.inventory);
  const carryCap = calculateCarryCapacity(world.player);
  const isEncumbered = carryWeight > carryCap;

  const isEquipped = (itemId: string) =>
    Object.values(world.player.equipped).includes(itemId);

  return (
    <div className="mx-auto max-w-[1160px] px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#2e2923] pb-5">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#c29958]">
            Wargear &amp; Pack
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#eae3d5] mt-1">
            Equipment &amp; Supplies
          </h1>
        </div>
        <div className="flex items-center gap-6 font-data text-sm">
          <div>
            <span className="text-[#7d7569]">Purse </span>
            <span className="text-[#c29958]">{world.player.vitals.silver} silver</span>
          </div>
          <div>
            <span className="text-[#7d7569]">Rations </span>
            <span className="text-[#eae3d5]">{world.player.vitals.rations} days</span>
          </div>
          <div>
            <span className="text-[#7d7569]">Load </span>
            <span className={isEncumbered ? 'text-[#d9776c]' : 'text-[#eae3d5]'}>
              {carryWeight.toFixed(1)} / {carryCap} st
              {isEncumbered ? ' (Encumbered)' : ''}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section className="lg:col-span-5 border border-[#2e2923] bg-[#161411] p-6 space-y-4">
          <h2 className="font-display text-lg font-medium text-[#eae3d5] border-b border-[#2e2923] pb-2">
            Equipped Gear
          </h2>
          <div className="space-y-3">
            {SLOT_LABELS.map(({ slot, label }) => {
              const itemId = world.player.equipped[slot];
              const item = itemId ? ITEMS[itemId] : null;
              return (
                <div
                  key={slot}
                  className="flex items-center justify-between gap-4 border-b border-[#2e2923]/60 pb-3 last:border-b-0 last:pb-0"
                >
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#7d7569]">
                      {label}
                    </div>
                    <div className="text-sm font-medium text-[#eae3d5] mt-0.5">
                      {item ? item.name : 'Empty'}
                    </div>
                    {item && (
                      <div className="text-xs text-[#9c9386] mt-0.5">{item.description}</div>
                    )}
                  </div>
                  {item && (
                    <button
                      type="button"
                      onClick={() => onUnequipSlot(slot)}
                      className="border border-[#2e2923] px-3 py-1.5 text-xs text-[#b0a798] hover:border-[#c29958] hover:text-[#eae3d5] shrink-0 cursor-pointer"
                    >
                      Unequip
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-7 border border-[#2e2923] bg-[#161411] p-6 space-y-4">
          <h2 className="font-display text-lg font-medium text-[#eae3d5] border-b border-[#2e2923] pb-2">
            Pack Contents
          </h2>

          {world.inventory.length === 0 ? (
            <p className="text-sm text-[#7d7569] py-4">Your pack holds nothing at present.</p>
          ) : (
            <div className="divide-y divide-[#2e2923]/60">
              {world.inventory.map((entry) => {
                const item = ITEMS[entry.itemId];
                if (!item) return null;
                const equipped = isEquipped(entry.itemId);
                return (
                  <div
                    key={entry.itemId}
                    className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="text-sm font-medium text-[#eae3d5]">{item.name}</span>
                        <span className="font-data text-xs text-[#9c9386]">x{entry.quantity}</span>
                        {equipped && (
                          <span className="text-xs text-[#c29958]">· Equipped</span>
                        )}
                      </div>
                      <p className="text-xs text-[#9c9386] mt-0.5">{item.description}</p>
                      <div className="font-data text-[11px] text-[#7d7569] mt-1">
                        {item.weight} st · Value {item.baseValue}s
                        {item.attackBonus ? ` · Atk +${item.attackBonus}` : ''}
                        {item.defenseBonus ? ` · Def +${item.defenseBonus}` : ''}
                        {item.healAmount ? ` · Heals +${item.healAmount}` : ''}
                        {item.rationsGranted ? ` · +${item.rationsGranted} rations` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.equipSlot && !equipped && (
                        <button
                          type="button"
                          onClick={() => onEquipItem(item.id)}
                          className="border border-[#c29958]/70 px-3 py-1.5 text-xs text-[#eae3d5] hover:border-[#c29958] cursor-pointer"
                        >
                          Equip
                        </button>
                      )}
                      {item.category === 'provisions' && (
                        <button
                          type="button"
                          onClick={() => onUseProvision(item.id)}
                          className="border border-[#463e34] px-3 py-1.5 text-xs text-[#eae3d5] hover:border-[#c29958] cursor-pointer"
                        >
                          Use
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDropItem(item.id)}
                        className="border border-[#2e2923] px-3 py-1.5 text-xs text-[#9c9386] hover:border-[#a43b34] hover:text-[#d9776c] cursor-pointer"
                      >
                        Drop
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
