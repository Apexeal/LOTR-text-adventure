import React from 'react';
import { ALLEGIANCES, ATTRIBUTE_LABELS, ORIGINS, RACES, SKILL_LABELS } from '../data/races';
import { formatModifier, getAttributeModifier } from '../systems/characterSystem';
import { getEquipmentCombatBonuses } from '../systems/inventorySystem';
import { BaseAttributeId, SkillId } from '../types/character';
import { WorldState } from '../types/worldState';

interface CharacterSheetPanelProps {
  world: WorldState;
}

export const CharacterSheetPanel: React.FC<CharacterSheetPanelProps> = ({ world }) => {
  const { player } = world;
  const race = RACES[player.raceId];
  const origin = ORIGINS.find((o) => o.id === player.originId);
  const allegiance = ALLEGIANCES.find((a) => a.id === player.allegianceId);
  const bonuses = getEquipmentCombatBonuses(player);

  return (
    <div className="mx-auto max-w-[1160px] px-6 py-8 space-y-8">
      <div className="border-b border-[#2e2923] pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#c29958]">
            {race.name} · {origin?.name ?? 'Wanderer'}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#eae3d5] mt-1">
            {player.name}
          </h1>
          <p className="text-sm text-[#9c9386] mt-1">
            Allegiance: {allegiance?.name ?? 'Unbound'} · Age {player.ageYears} ({race.lifespan.label})
          </p>
        </div>

        <div className="flex items-center gap-6 font-data text-sm">
          <div>
            <span className="text-[#7d7569]">Weapon Attack </span>
            <span className="text-[#eae3d5]">+{bonuses.attackBonus}</span>
          </div>
          <div>
            <span className="text-[#7d7569]">Armor Defense </span>
            <span className="text-[#eae3d5]">+{bonuses.defenseBonus}</span>
          </div>
          <div>
            <span className="text-[#7d7569]">Command Cap </span>
            <span className="text-[#c29958]">{player.commandCapacity}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section className="lg:col-span-5 border border-[#2e2923] bg-[#161411] p-6 space-y-4">
          <h2 className="font-display text-lg font-medium text-[#eae3d5] border-b border-[#2e2923] pb-2">
            Attributes &amp; Kindred Nature
          </h2>
          <div className="space-y-3">
            {(Object.keys(ATTRIBUTE_LABELS) as BaseAttributeId[]).map((attr) => {
              const score = player.attributes[attr];
              const mod = getAttributeModifier(score);
              return (
                <div
                  key={attr}
                  className="flex items-baseline justify-between border-b border-[#2e2923]/60 pb-2 last:border-b-0"
                >
                  <div>
                    <div className="text-sm font-medium text-[#eae3d5]">
                      {ATTRIBUTE_LABELS[attr].name}
                    </div>
                    <div className="text-xs text-[#7d7569]">{ATTRIBUTE_LABELS[attr].summary}</div>
                  </div>
                  <div className="font-data text-sm text-[#eae3d5] pl-4 shrink-0">
                    {score} ({formatModifier(mod)})
                  </div>
                </div>
              );
            })}

            <div className="border-t border-[#2e2923] pt-3 flex items-baseline justify-between">
              <div>
                <div className="text-sm font-medium text-[#c29958]">
                  {race.specialAttribute.name}
                </div>
                <div className="text-xs text-[#9c9386]">{race.specialAttribute.description}</div>
              </div>
              <div className="font-data text-base font-semibold text-[#c29958] pl-4 shrink-0">
                {player.specialAttributeValue}
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-7 space-y-6">
          <div className="border border-[#2e2923] bg-[#161411] p-6 space-y-4">
            <h2 className="font-display text-lg font-medium text-[#eae3d5] border-b border-[#2e2923] pb-2">
              Skills &amp; Training
            </h2>
            <div className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
              {(Object.keys(SKILL_LABELS) as SkillId[]).map((sk) => {
                const info = SKILL_LABELS[sk];
                const rank = player.skills[sk];
                const totalMod = getAttributeModifier(player.attributes[info.governingAttr]) + rank;
                return (
                  <div
                    key={sk}
                    className="flex items-center justify-between border-b border-[#2e2923]/60 pb-2"
                  >
                    <div>
                      <div className="text-sm text-[#eae3d5]">{info.name}</div>
                      <div className="text-[11px] text-[#7d7569]">
                        {ATTRIBUTE_LABELS[info.governingAttr].short} · Rank {rank}
                      </div>
                    </div>
                    <span className="font-data text-sm text-[#c29958]">
                      {formatModifier(totalMod)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border border-[#2e2923] bg-[#161411] p-6 space-y-3">
            <h2 className="font-display text-base font-medium text-[#eae3d5]">
              Racial Traits &amp; Standing
            </h2>
            <ul className="space-y-1.5 text-sm text-[#b0a798]">
              {race.racialTraits.map((trait) => (
                <li key={trait}>· {trait}</li>
              ))}
            </ul>
            <div className="border-t border-[#2e2923] pt-3 text-xs text-[#9c9386]">
              Faction Standing:{' '}
              {Object.entries(world.factions)
                .map(([id, f]) => `${f.shortName}: ${world.playerFactionStanding[id] ?? 0}`)
                .join(' · ')}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
