import React, { useState } from 'react';
import { ITEMS } from '../data/items';
import { RACES } from '../data/races';
import { getAvailableRoutes, getRegionBannerImage, TERRAIN_LABELS } from '../systems/geographySystem';
import { formatSecondAgeDate } from '../systems/timeSystem';
import { WorldState } from '../types/worldState';

interface ExplorationWorkspaceProps {
  world: WorldState;
  onTravel: (targetTileId: string) => void;
  onExplore: () => void;
  onInvestigateLandmark: () => void;
  onCamp: (hours: number) => void;
  onToggleSettlement: (enter: boolean) => void;
  onSpeakNpc: (npcId: string) => void;
  onEncounterChoice: (choiceId: string) => void;
  onBuyItem: (itemId: string, multiplier?: number) => void;
  onSellItem: (itemId: string) => void;
}

export const ExplorationWorkspace: React.FC<ExplorationWorkspaceProps> = ({
  world,
  onTravel,
  onExplore,
  onInvestigateLandmark,
  onCamp,
  onToggleSettlement,
  onSpeakNpc,
  onEncounterChoice,
  onBuyItem,
  onSellItem,
}) => {
  const [marketOpen, setMarketOpen] = useState(false);
  const [bannerError, setBannerError] = useState(false);

  const currentTile = world.tiles[world.playerTileId];
  const settlement = currentTile.settlementId ? world.settlements[currentTile.settlementId] : null;
  const landmark = currentTile.landmarkId ? world.landmarks[currentTile.landmarkId] : null;
  const controllingFaction = currentTile.controllingFactionId
    ? world.factions[currentTile.controllingFactionId]
    : null;

  const routes = getAvailableRoutes(world.tiles, world.playerTileId, world.clock.weather);
  const npcsHere = Object.values(world.npcs).filter(
    (npc) => npc.alive && npc.locationTileId === currentTile.id
  );
  const armiesHere = Object.values(world.armies).filter(
    (army) => army.tileId === currentTile.id && army.totalStrength > 0
  );

  const race = RACES[world.player.raceId];
  const encounter = world.activeEncounter;
  const bannerUrl = getRegionBannerImage(currentTile);
  const dateString = formatSecondAgeDate(world.clock.date);

  const showSettlementMarket =
    Boolean(world.inSettlement && settlement?.hasMarket && marketOpen) ||
    Boolean(encounter?.kind === 'merchant' && encounter.merchantItemIds?.length);

  const merchantStockIds =
    encounter?.kind === 'merchant'
      ? encounter.merchantItemIds ?? []
      : settlement?.marketStockItemIds ?? [];

  return (
    <div className="mx-auto max-w-[1280px] px-6 py-8">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-start">
        {/* Main Narrative & Action Column (70%) */}
        <main className="lg:col-span-8 space-y-8">
          {/* Atmospheric Location Header */}
          <section className="border border-[#2e2923] bg-[#161411] overflow-hidden">
            <div className="relative h-44 w-full bg-[#1a1815]">
              {!bannerError ? (
                <img
                  src={bannerUrl}
                  alt={currentTile.name}
                  referrerPolicy="no-referrer"
                  onError={() => setBannerError(true)}
                  className="h-full w-full object-cover opacity-75"
                />
              ) : (
                <div className="h-full w-full bg-[#1a1815]" />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#161411] via-[#161411]/55 to-transparent" />
              <div className="absolute bottom-4 left-6 right-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-[0.18em] text-[#c29958]">
                    {currentTile.regionName} · {TERRAIN_LABELS[currentTile.terrain]}
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#eae3d5] mt-1">
                    {world.inSettlement && settlement ? settlement.name : currentTile.name}
                  </h1>
                </div>
                <div className="text-right font-data text-xs text-[#d7cfc0]">
                  <div>{dateString}</div>
                  <div className="text-[#9c9386] mt-0.5">
                    {world.clock.mode === 'tactical_turn' && world.clock.turnState
                      ? `Tactical Turn ${world.clock.turnState.turnNumber}`
                      : `Weather: ${world.clock.weather}`}
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-[#2e2923] px-6 py-3 flex flex-wrap items-center justify-between gap-4 text-xs text-[#b0a798]">
              <span>
                Domain: {controllingFaction ? controllingFaction.name : 'Unclaimed Borderlands'}
              </span>
              <span>
                {currentTile.hasRoad ? 'Great Road' : 'Wild Track'}
                {currentTile.hasRiver ? ' · River Crossing' : ''}
                {' · '}
                {world.inSettlement && settlement ? 'Inside Settlement Gates' : 'Open Country'}
              </span>
            </div>
          </section>

          {/* Active Turn-Based Encounter Banner */}
          {encounter && (
            <section className="border border-[#a43b34]/70 bg-[#1a1513] p-6 space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#2e2923] pb-3">
                <div>
                  <span className="text-xs uppercase tracking-widest text-[#d9776c]">
                    Active Encounter · Turn {encounter.turnCount}
                  </span>
                  <h2 className="font-display text-xl font-semibold text-[#eae3d5] mt-1">
                    {encounter.title}
                  </h2>
                </div>
                <span className="font-data text-xs text-[#9c9386]">
                  {encounter.opponentName} · Vigor {encounter.opponentStrength}
                </span>
              </div>

              <p className="text-base leading-relaxed text-[#eae3d5] max-w-prose">
                {encounter.description}
              </p>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {encounter.choices.map((choice) => {
                  const insufficientCoin =
                    choice.silverCost !== undefined &&
                    world.player.vitals.silver < choice.silverCost;
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      disabled={insufficientCoin}
                      onClick={() => onEncounterChoice(choice.id)}
                      className="border border-[#463e34] bg-[#201d19] px-4 py-3 text-left hover:border-[#c29958] disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      <div className="text-sm font-medium text-[#eae3d5]">
                        {choice.label}
                      </div>
                      <div className="text-xs text-[#9c9386] mt-0.5">
                        {insufficientCoin ? 'Insufficient silver' : choice.detail}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Market / Barter Drawer (when open inside settlement or merchant encounter) */}
          {showSettlementMarket && (
            <section className="border border-[#c29958]/50 bg-[#161411] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#2e2923] pb-3">
                <div>
                  <h2 className="font-display text-lg font-medium text-[#eae3d5]">
                    {encounter?.kind === 'merchant' ? 'Caravan Barter' : `${settlement?.name} Market`}
                  </h2>
                  <p className="text-xs text-[#9c9386] mt-0.5">
                    Purse: <span className="font-data text-[#c29958]">{world.player.vitals.silver} silver</span>
                  </p>
                </div>
                {!encounter && (
                  <button
                    type="button"
                    onClick={() => setMarketOpen(false)}
                    className="text-xs text-[#b0a798] hover:text-[#eae3d5] underline underline-offset-4 cursor-pointer"
                  >
                    Close Market
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <div className="text-xs uppercase tracking-wider text-[#9c9386]">
                    Goods Offered
                  </div>
                  {merchantStockIds.map((itemId) => {
                    const item = ITEMS[itemId];
                    if (!item) return null;
                    const price = encounter?.kind === 'merchant'
                      ? Math.round(item.baseValue * 1.1)
                      : item.baseValue;
                    const canAfford = world.player.vitals.silver >= price;
                    return (
                      <div
                        key={itemId}
                        className="flex items-center justify-between gap-3 border-b border-[#2e2923]/60 py-2"
                      >
                        <div className="min-w-0">
                          <div className="text-sm text-[#eae3d5] truncate">{item.name}</div>
                          <div className="text-[11px] text-[#7d7569] truncate">
                            {item.description}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() =>
                            onBuyItem(itemId, encounter?.kind === 'merchant' ? 1.1 : 1.0)
                          }
                          className="border border-[#463e34] px-3 py-1.5 font-data text-xs text-[#eae3d5] hover:border-[#c29958] disabled:opacity-35 shrink-0 cursor-pointer"
                        >
                          Buy {price}s
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  <div className="text-xs uppercase tracking-wider text-[#9c9386]">
                    Sell from Pack
                  </div>
                  {world.inventory.length === 0 ? (
                    <p className="text-xs text-[#7d7569] py-2">Your pack is empty.</p>
                  ) : (
                    world.inventory.map((entry) => {
                      const item = ITEMS[entry.itemId];
                      if (!item) return null;
                      const payout = Math.max(1, Math.round(item.baseValue * 0.55));
                      return (
                        <div
                          key={entry.itemId}
                          className="flex items-center justify-between gap-3 border-b border-[#2e2923]/60 py-2"
                        >
                          <div className="min-w-0">
                            <div className="text-sm text-[#eae3d5] truncate">
                              {item.name} <span className="font-data text-xs text-[#9c9386]">x{entry.quantity}</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSellItem(entry.itemId)}
                            className="border border-[#2e2923] px-3 py-1.5 font-data text-xs text-[#b0a798] hover:border-[#c29958] hover:text-[#eae3d5] shrink-0 cursor-pointer"
                          >
                            Sell {payout}s
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Central Narrative Journal */}
          <section className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-[#2e2923] pb-2">
              <h2 className="font-display text-lg font-medium text-[#eae3d5]">
                Chronicle Entries
              </h2>
              <span className="text-xs text-[#7d7569]">
                {world.journal.length} recorded passages
              </span>
            </div>

            <div className="space-y-6">
              {world.journal.slice(0, 8).map((entry, idx) => (
                <article
                  key={entry.id}
                  className={`border-b border-[#2e2923]/70 pb-6 last:border-b-0 ${
                    idx === 0 ? 'text-[#eae3d5]' : 'text-[#b0a798]'
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                    <h3 className="font-display text-base font-semibold text-[#eae3d5]">
                      {entry.title}
                    </h3>
                    <span className="font-data text-xs text-[#7d7569]">{entry.dateLabel}</span>
                  </div>
                  <p
                    className={`max-w-prose whitespace-pre-line text-[16px] leading-[1.75] ${
                      idx === 0
                        ? 'first-letter:float-left first-letter:mr-2.5 first-letter:mt-1 first-letter:font-display first-letter:text-4xl first-letter:font-semibold first-letter:text-[#c29958]'
                        : ''
                    }`}
                  >
                    {entry.body}
                  </p>
                </article>
              ))}
            </div>
          </section>

          {/* Context-Sensitive Actions (hidden during active encounter turns) */}
          {!encounter && (
            <section className="space-y-6 border-t border-[#2e2923] pt-6">
              {/* Local & Settlement Actions */}
              <div className="space-y-3">
                <h2 className="font-display text-base font-medium text-[#eae3d5]">
                  Local Actions
                </h2>
                <div className="flex flex-wrap gap-2.5">
                  {settlement && !world.inSettlement && (
                    <button
                      type="button"
                      onClick={() => onToggleSettlement(true)}
                      className="border border-[#c29958]/70 bg-[#1e1b16] px-4 py-2 text-sm text-[#eae3d5] hover:border-[#c29958] transition-colors cursor-pointer"
                    >
                      Enter {settlement.name}
                    </button>
                  )}

                  {settlement && world.inSettlement && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setMarketOpen(false);
                          onToggleSettlement(false);
                        }}
                        className="border border-[#463e34] bg-[#181613] px-4 py-2 text-sm text-[#eae3d5] hover:border-[#c29958] transition-colors cursor-pointer"
                      >
                        Leave {settlement.name}
                      </button>

                      {settlement.hasMarket && (
                        <button
                          type="button"
                          onClick={() => setMarketOpen((prev) => !prev)}
                          className="border border-[#c29958]/70 bg-[#1e1b16] px-4 py-2 text-sm text-[#eae3d5] hover:border-[#c29958] transition-colors cursor-pointer"
                        >
                          {marketOpen ? 'Close Market' : 'Visit Market & Trade'}
                        </button>
                      )}
                    </>
                  )}

                  <button
                    type="button"
                    onClick={onExplore}
                    className="border border-[#463e34] bg-[#181613] px-4 py-2 text-sm text-[#eae3d5] hover:border-[#c29958] transition-colors cursor-pointer"
                  >
                    Scout Surrounding Area (4h)
                  </button>

                  {landmark && landmark.discovered && (
                    <button
                      type="button"
                      onClick={onInvestigateLandmark}
                      className="border border-[#463e34] bg-[#181613] px-4 py-2 text-sm text-[#eae3d5] hover:border-[#c29958] transition-colors cursor-pointer"
                    >
                      {landmark.searched ? `Revisit ${landmark.name}` : `Explore ${landmark.name} (3h)`}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onCamp(8)}
                    className="border border-[#463e34] bg-[#181613] px-4 py-2 text-sm text-[#eae3d5] hover:border-[#c29958] transition-colors cursor-pointer"
                  >
                    {world.inSettlement && settlement ? 'Rest in Quarters (8h)' : 'Make Camp & Rest (8h)'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onCamp(24)}
                    className="border border-[#2e2923] bg-[#141210] px-4 py-2 text-sm text-[#b0a798] hover:border-[#463e34] hover:text-[#eae3d5] transition-colors cursor-pointer"
                  >
                    Pass Full Day (24h)
                  </button>
                </div>

                {npcsHere.length > 0 && (
                  <div className="pt-2 space-y-2">
                    <div className="text-xs uppercase tracking-wider text-[#9c9386]">
                      Notable Persons Present
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {npcsHere.map((npc) => (
                        <button
                          key={npc.id}
                          type="button"
                          onClick={() => onSpeakNpc(npc.id)}
                          className="border border-[#463e34] bg-[#181613] px-4 py-2 text-left hover:border-[#c29958] transition-colors cursor-pointer"
                        >
                          <div className="text-sm font-medium text-[#eae3d5]">{npc.name}</div>
                          <div className="text-[11px] text-[#9c9386]">{npc.title}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Travel Routes (Strictly directional prose — NO coordinates!) */}
              <div className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <h2 className="font-display text-base font-medium text-[#eae3d5]">
                    Roads &amp; Paths Beyond
                  </h2>
                  <span className="text-xs text-[#7d7569]">
                    Traveling advances world simulation
                  </span>
                </div>

                <div className="divide-y divide-[#2e2923] border border-[#2e2923] bg-[#161411]">
                  {routes.map((route) => (
                    <button
                      key={route.targetTileId}
                      type="button"
                      onClick={() => {
                        setMarketOpen(false);
                        onTravel(route.targetTileId);
                      }}
                      className="w-full flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-[#1e1b16] transition-colors cursor-pointer"
                    >
                      <div>
                        <div className="text-sm font-medium text-[#eae3d5]">
                          {route.targetName}
                        </div>
                        <div className="text-xs text-[#9c9386] mt-0.5">
                          {route.relativeDirection} · {route.regionName} · {route.terrainLabel}
                        </div>
                      </div>
                      <div className="text-right font-data text-xs text-[#b0a798] shrink-0">
                        <div className="text-[#c29958]">{route.travelHours}h march</div>
                        <div className="text-[#7d7569] mt-0.5">{route.dangerAssessment}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}
        </main>

        {/* Right Margin Column (30%): Vitals, Local Intelligence, Background World Dispatches */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Character Summary */}
          <section className="border border-[#2e2923] bg-[#161411] p-5 space-y-4">
            <div className="border-b border-[#2e2923] pb-3">
              <div className="font-display text-lg font-semibold text-[#eae3d5]">
                {world.player.name}
              </div>
              <div className="text-xs text-[#9c9386] mt-0.5">
                {race.name} · Age {world.player.ageYears} · Renown {world.player.renown}
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-[#7d7569]">Health</dt>
                <dd className="font-data text-base text-[#eae3d5]">
                  {world.player.vitals.health} / {world.player.vitals.maxHealth}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-[#7d7569]">Stamina</dt>
                <dd className="font-data text-base text-[#eae3d5]">
                  {world.player.vitals.stamina} / {world.player.vitals.maxStamina}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-[#7d7569]">Morale</dt>
                <dd className="font-data text-base text-[#eae3d5]">
                  {world.player.vitals.morale} / {world.player.vitals.maxMorale}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-[#7d7569]">
                  {race.specialAttribute.name}
                </dt>
                <dd className="font-data text-base text-[#c29958]">
                  {world.player.specialAttributeValue}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-[#7d7569]">Rations</dt>
                <dd className="font-data text-base text-[#eae3d5]">
                  {world.player.vitals.rations} days
                </dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-[#7d7569]">Silver</dt>
                <dd className="font-data text-base text-[#c29958]">
                  {world.player.vitals.silver} s
                </dd>
              </div>
            </dl>
          </section>

          {/* Local Surroundings, Sighted Armies & Rumors */}
          <section className="border border-[#2e2923] bg-[#161411] p-5 space-y-4">
            <h3 className="font-display text-sm font-medium uppercase tracking-wider text-[#9c9386] border-b border-[#2e2923] pb-2">
              Local Intelligence
            </h3>

            {settlement && (
              <div className="space-y-1">
                <div className="text-sm font-medium text-[#eae3d5]">{settlement.name}</div>
                <div className="text-xs text-[#9c9386]">
                  Pop. {settlement.population.toLocaleString()} · Garrison {settlement.garrisonStrength} · Prosperity {settlement.prosperity}%
                </div>
                {settlement.rumors[0] && (
                  <p className="text-xs italic text-[#b0a798] pt-1">
                    “{settlement.rumors[0]}”
                  </p>
                )}
              </div>
            )}

            {landmark && (
              <div className="border-t border-[#2e2923] pt-3 space-y-1">
                <div className="text-xs uppercase tracking-wider text-[#7d7569]">
                  Nearby Landmark
                </div>
                <div className="text-sm text-[#eae3d5]">
                  {landmark.discovered ? landmark.name : 'Uncharted Feature Nearby'}
                </div>
                <div className="text-xs text-[#9c9386]">
                  {landmark.discovered
                    ? landmark.searched
                      ? 'Already surveyed'
                      : 'Discovered — open for investigation'
                    : 'Scout the area to uncover this site.'}
                </div>
              </div>
            )}

            {armiesHere.length > 0 && (
              <div className="border-t border-[#2e2923] pt-3 space-y-2">
                <div className="text-xs uppercase tracking-wider text-[#c29958]">
                  Forces in This Area
                </div>
                {armiesHere.map((army) => (
                  <div key={army.id} className="text-xs text-[#d7cfc0]">
                    <div className="font-medium text-[#eae3d5]">{army.name}</div>
                    <div className="text-[#9c9386]">
                      {world.factions[army.factionId]?.shortName} · {army.totalStrength} troops · {army.mission}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Living World Events Feed */}
          <section className="border border-[#2e2923] bg-[#161411] p-5 space-y-3">
            <h3 className="font-display text-sm font-medium uppercase tracking-wider text-[#9c9386] border-b border-[#2e2923] pb-2">
              Tidings from Afar
            </h3>
            <div className="space-y-3">
              {world.worldEvents.slice(0, 5).map((evt) => (
                <div key={evt.id} className="border-b border-[#2e2923]/60 pb-2.5 last:border-b-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-medium text-[#eae3d5]">{evt.headline}</span>
                    <span className="font-data text-[11px] text-[#7d7569] shrink-0">{evt.dateLabel}</span>
                  </div>
                  <p className="text-xs text-[#9c9386] mt-0.5 leading-relaxed">{evt.detail}</p>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};
