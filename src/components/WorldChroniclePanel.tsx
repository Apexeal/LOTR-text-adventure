import React, { useState } from 'react';
import { SYSTEM_ARCHITECTURE_MANIFEST } from '../data/architectureManifest';
import { WorldState } from '../types/worldState';

interface WorldChroniclePanelProps {
  world: WorldState;
}

type WorldTab = 'factions' | 'settlements' | 'armies' | 'timeline' | 'architecture';

export const WorldChroniclePanel: React.FC<WorldChroniclePanelProps> = ({ world }) => {
  const [tab, setTab] = useState<WorldTab>('factions');

  const discoveredSettlements = Object.values(world.settlements).filter(
    (s) => world.tiles[s.tileId]?.discovered
  );

  return (
    <div className="mx-auto max-w-[1160px] px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#2e2923] pb-5">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#c29958]">
            Living World Simulation
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#eae3d5] mt-1">
            Realms, Armies &amp; Second Age Annals
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 border border-[#2e2923] bg-[#161411] p-1">
          {(
            [
              ['factions', 'Factions'],
              ['settlements', 'Settlements'],
              ['armies', 'Field Armies'],
              ['timeline', 'Timeline'],
              ['architecture', 'System Roadmap'],
            ] as [WorldTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === id
                  ? 'bg-[#c29958] text-[#11100e]'
                  : 'text-[#b0a798] hover:text-[#eae3d5]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'factions' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Object.values(world.factions).map((faction) => {
            const warTargets = Object.entries(faction.stances)
              .filter(([, stance]) => stance === 'war')
              .map(([fId]) => world.factions[fId]?.shortName)
              .filter(Boolean);
            const allies = Object.entries(faction.stances)
              .filter(([, stance]) => stance === 'allied')
              .map(([fId]) => world.factions[fId]?.shortName)
              .filter(Boolean);

            return (
              <section
                key={faction.id}
                className="border border-[#2e2923] bg-[#161411] p-5 space-y-3"
              >
                <div className="flex items-baseline justify-between gap-2 border-b border-[#2e2923] pb-2">
                  <div>
                    <h2 className="font-display text-lg font-medium text-[#eae3d5]">
                      {faction.name}
                    </h2>
                    <div className="text-xs text-[#9c9386]">{faction.alignmentNote}</div>
                  </div>
                  <span className="font-data text-xs text-[#c29958] shrink-0">
                    Standing {world.playerFactionStanding[faction.id] ?? 0}
                  </span>
                </div>

                <p className="text-sm text-[#b0a798] leading-relaxed">{faction.summary}</p>

                <dl className="grid grid-cols-2 gap-3 border-t border-[#2e2923]/70 pt-3 text-xs">
                  <div>
                    <dt className="text-[#7d7569]">Ruler</dt>
                    <dd className="text-[#eae3d5] mt-0.5">{faction.leaderName}</dd>
                  </div>
                  <div>
                    <dt className="text-[#7d7569]">Posture</dt>
                    <dd className="text-[#eae3d5] capitalize mt-0.5">{faction.strategicFocus}</dd>
                  </div>
                  <div>
                    <dt className="text-[#7d7569]">Manpower &amp; Treasury</dt>
                    <dd className="font-data text-[#eae3d5] mt-0.5">
                      {faction.manpower.toLocaleString()} · {faction.treasury.toLocaleString()}s
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#7d7569]">War Exhaustion</dt>
                    <dd className="font-data text-[#eae3d5] mt-0.5">{faction.warExhaustion}%</dd>
                  </div>
                </dl>

                <div className="text-xs text-[#9c9386] pt-1">
                  {allies.length > 0 && <div>Allied: {allies.join(', ')}</div>}
                  {warTargets.length > 0 && (
                    <div className="text-[#d9776c]">At War: {warTargets.join(', ')}</div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {tab === 'settlements' && (
        <div className="border border-[#2e2923] bg-[#161411] overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#2e2923] text-xs uppercase tracking-wider text-[#9c9386]">
              <tr>
                <th className="px-5 py-3 font-medium">Settlement</th>
                <th className="px-5 py-3 font-medium">Region</th>
                <th className="px-5 py-3 font-medium">Ruling Power</th>
                <th className="px-5 py-3 font-medium">Population</th>
                <th className="px-5 py-3 font-medium">Garrison</th>
                <th className="px-5 py-3 font-medium">Prosperity</th>
                <th className="px-5 py-3 font-medium">Unrest</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2e2923]/60">
              {discoveredSettlements.map((st) => {
                const tile = world.tiles[st.tileId];
                const faction = st.controllingFactionId
                  ? world.factions[st.controllingFactionId]
                  : null;
                return (
                  <tr key={st.id} className="hover:bg-[#1b1915]">
                    <td className="px-5 py-3 font-medium text-[#eae3d5]">{st.name}</td>
                    <td className="px-5 py-3 text-[#9c9386]">{tile?.regionName}</td>
                    <td className="px-5 py-3 text-[#b0a798]">
                      {faction?.shortName ?? 'Independent'}
                    </td>
                    <td className="px-5 py-3 font-data text-[#eae3d5]">
                      {st.population.toLocaleString()}
                    </td>
                    <td className="px-5 py-3 font-data text-[#eae3d5]">
                      {st.garrisonStrength.toLocaleString()}
                    </td>
                    <td className="px-5 py-3 font-data text-[#c29958]">{st.prosperity}%</td>
                    <td className="px-5 py-3 font-data text-[#9c9386]">{st.unrest}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'armies' && (
        <div className="space-y-4">
          <p className="text-xs text-[#9c9386]">
            Fielded hosts march continuously as days pass. Locations reflect scouted regions and crossroads.
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {Object.values(world.armies).map((army) => {
              const faction = world.factions[army.factionId];
              const currentTile = world.tiles[army.tileId];
              const targetTile = army.targetTileId ? world.tiles[army.targetTileId] : null;
              return (
                <div
                  key={army.id}
                  className="border border-[#2e2923] bg-[#161411] p-5 space-y-2.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-display text-base font-semibold text-[#eae3d5]">
                      {army.name}
                    </h2>
                    <span className="font-data text-xs text-[#c29958]">
                      {army.totalStrength.toLocaleString()} troops
                    </span>
                  </div>
                  <div className="text-xs text-[#9c9386]">
                    {faction?.name} · Led by {army.commanderName}
                  </div>
                  <div className="border-t border-[#2e2923]/60 pt-2.5 text-xs text-[#d7cfc0] space-y-1">
                    <div>
                      Current Position: <span className="text-[#eae3d5]">{currentTile?.name}</span> ({currentTile?.regionName})
                    </div>
                    {targetTile && (
                      <div>
                        Orders: <span className="capitalize">{army.mission}</span> toward {targetTile.name}
                      </div>
                    )}
                    <div className="font-data text-[#9c9386] pt-1">
                      Infantry {army.composition.infantry} · Archers {army.composition.archers} · Cavalry {army.composition.cavalry} · Morale {army.morale}%
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'timeline' && (
        <div className="space-y-6">
          <div className="border border-[#2e2923] bg-[#161411] p-6 space-y-4">
            <h2 className="font-display text-lg font-medium text-[#eae3d5] border-b border-[#2e2923] pb-2">
              Second Age Historical Milestones
            </h2>
            <div className="space-y-4">
              {world.historicalMilestones.map((ms) => (
                <div
                  key={ms.id}
                  className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[#2e2923]/60 pb-3 last:border-b-0 last:pb-0"
                >
                  <div className="max-w-2xl">
                    <div className="text-sm font-semibold text-[#eae3d5]">{ms.title}</div>
                    <p className="text-xs text-[#9c9386] mt-1 leading-relaxed">{ms.summary}</p>
                  </div>
                  <div className="font-data text-xs shrink-0">
                    <span className={ms.triggered ? 'text-[#c29958]' : 'text-[#7d7569]'}>
                      S.A. {ms.triggerYear} · {ms.triggered ? 'Occurred' : 'Pending'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-[#2e2923] bg-[#161411] p-6 space-y-3">
            <h2 className="font-display text-lg font-medium text-[#eae3d5] border-b border-[#2e2923] pb-2">
              Recent World Events Log
            </h2>
            <div className="space-y-3">
              {world.worldEvents.map((evt) => (
                <div key={evt.id} className="border-b border-[#2e2923]/60 pb-2.5 last:border-b-0">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-[#eae3d5]">{evt.headline}</span>
                    <span className="font-data text-[#7d7569]">
                      {evt.dateLabel} · {evt.regionName}
                    </span>
                  </div>
                  <p className="text-xs text-[#9c9386] mt-1">{evt.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'architecture' && (
        <div className="space-y-4">
          <p className="text-sm text-[#b0a798] max-w-3xl">
            Foundation status report: this milestone implements core character creation, hidden-grid world geography,
            text exploration, living-world time simulation, inventory/trade, and persistent world save/load, while cleanly
            scaffolding larger systems for subsequent milestones.
          </p>

          <div className="divide-y divide-[#2e2923] border border-[#2e2923] bg-[#161411]">
            {SYSTEM_ARCHITECTURE_MANIFEST.map((mod) => (
              <div key={mod.name} className="p-5 flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-2xl space-y-1">
                  <div className="text-sm font-semibold text-[#eae3d5]">{mod.name}</div>
                  <div className="text-xs text-[#b0a798]">{mod.responsibility}</div>
                  <div className="text-xs text-[#7d7569]">{mod.notes}</div>
                </div>
                <span
                  className={`font-data text-xs uppercase tracking-wider shrink-0 ${
                    mod.status === 'implemented'
                      ? 'text-[#7da37f]'
                      : mod.status === 'scaffolded'
                        ? 'text-[#c29958]'
                        : 'text-[#9c9386]'
                  }`}
                >
                  {mod.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
