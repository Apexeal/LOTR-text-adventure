import React, { useMemo, useState } from 'react';
import { ALLEGIANCES, ATTRIBUTE_LABELS, ORIGINS, RACES, SKILL_LABELS } from '../data/races';
import { INITIAL_TILES } from '../data/worldSeed';
import { ITEMS } from '../data/items';
import { BaseAttributeId, RaceId } from '../types/character';
import {
  ATTRIBUTE_POINT_BUDGET,
  CharacterCreationInput,
  formatModifier,
  getAttributeModifier,
  validateCharacterCreationInput,
} from '../systems/characterSystem';

interface CharacterCreationProps {
  onCancel: () => void;
  onComplete: (input: CharacterCreationInput) => void;
}

export const CharacterCreation: React.FC<CharacterCreationProps> = ({
  onCancel,
  onComplete,
}) => {
  const [raceId, setRaceId] = useState<RaceId>('man');
  const [name, setName] = useState<string>('Aldarion of Lindon');
  const [originId, setOriginId] = useState<string>('faithful_mariner');
  const [allegianceId, setAllegianceId] = useState<string>('faithful_exiles');
  const [startTileId, setStartTileId] = useState<string>('grey_havens');
  const [ageYears, setAgeYears] = useState<number>(28);
  const [pointsSpent, setPointsSpent] = useState<Partial<Record<BaseAttributeId, number>>>({});
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const race = RACES[raceId];

  const availableOrigins = useMemo(
    () => ORIGINS.filter((o) => o.allowedRaces.includes(raceId)),
    [raceId]
  );

  const selectedOrigin = useMemo(
    () => availableOrigins.find((o) => o.id === originId) ?? availableOrigins[0],
    [availableOrigins, originId]
  );

  const availableAllegiances = useMemo(
    () => ALLEGIANCES.filter((a) => a.allowedRaces.includes(raceId)),
    [raceId]
  );

  const selectedAllegiance = useMemo(
    () => availableAllegiances.find((a) => a.id === allegianceId) ?? availableAllegiances[0],
    [availableAllegiances, allegianceId]
  );

  const availableStartTiles = useMemo(
    () =>
      selectedOrigin.allowedStartTileIds
        .map((id) => INITIAL_TILES.find((t) => t.id === id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [selectedOrigin]
  );

  const activeStartTile =
    availableStartTiles.find((t) => t.id === startTileId) ?? availableStartTiles[0];

  const totalSpent = Object.values(pointsSpent).reduce((sum, v) => sum + (v ?? 0), 0);
  const remainingPoints = ATTRIBUTE_POINT_BUDGET - totalSpent;

  const handleSelectRace = (nextRaceId: RaceId) => {
    const nextRace = RACES[nextRaceId];
    const firstOrigin = ORIGINS.find((o) => o.allowedRaces.includes(nextRaceId)) ?? ORIGINS[0];
    const firstAllegiance =
      ALLEGIANCES.find(
        (a) =>
          a.allowedRaces.includes(nextRaceId) &&
          firstOrigin.preferredAllegianceIds.includes(a.id)
      ) ??
      ALLEGIANCES.find((a) => a.allowedRaces.includes(nextRaceId)) ??
      ALLEGIANCES[0];

    setRaceId(nextRaceId);
    setOriginId(firstOrigin.id);
    setAllegianceId(firstAllegiance.id);
    setStartTileId(firstOrigin.allowedStartTileIds[0]);
    setPointsSpent({});
    setAgeYears(
      Math.round((nextRace.lifespan.startingAgeMin + nextRace.lifespan.startingAgeMax) / 2)
    );

    const defaultNames: Record<RaceId, string> = {
      man: 'Aldarion of Lindon',
      elf: 'Celebrindor',
      dwarf: 'Thráin Ironfoot',
      orc: 'Azgash of Udûn',
      istari: 'Alatar the Grey',
    };
    setName(defaultNames[nextRaceId]);
    setValidationErrors([]);
  };

  const handleSelectOrigin = (nextOriginId: string) => {
    const nextOrigin = ORIGINS.find((o) => o.id === nextOriginId);
    if (!nextOrigin) return;
    setOriginId(nextOrigin.id);
    setStartTileId(nextOrigin.allowedStartTileIds[0]);
    if (nextOrigin.preferredAllegianceIds[0]) {
      setAllegianceId(nextOrigin.preferredAllegianceIds[0]);
    }
    setValidationErrors([]);
  };

  const adjustAttribute = (attr: BaseAttributeId, delta: number) => {
    const current = pointsSpent[attr] ?? 0;
    const next = current + delta;
    if (next < 0) return;
    if (delta > 0 && remainingPoints <= 0) return;

    const baseVal =
      race.baseAttributes[attr] + (selectedOrigin.attributeBonuses[attr] ?? 0);
    if (baseVal + next > race.attributeCaps[attr]) return;

    setPointsSpent((prev) => ({
      ...prev,
      [attr]: next,
    }));
    setValidationErrors([]);
  };

  const computeFinalAttr = (attr: BaseAttributeId) =>
    Math.min(
      race.attributeCaps[attr],
      race.baseAttributes[attr] +
        (selectedOrigin.attributeBonuses[attr] ?? 0) +
        (pointsSpent[attr] ?? 0)
    );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const candidate: CharacterCreationInput = {
      name: name.trim(),
      raceId,
      originId: selectedOrigin.id,
      allegianceId: selectedAllegiance.id,
      startTileId: activeStartTile.id,
      ageYears,
      attributePointsSpent: pointsSpent,
    };

    const result = validateCharacterCreationInput(candidate);
    if (!result.valid) {
      setValidationErrors(result.errors);
      return;
    }

    setValidationErrors([]);
    onComplete(candidate);
  };

  return (
    <div className="min-h-screen bg-[#11100e] text-[#eae3d5] py-10">
      <form
        onSubmit={handleSubmit}
        className="mx-auto max-w-[1180px] px-6 space-y-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#2e2923] pb-6">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#c29958]">
              Year 3319 of the Second Age
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#eae3d5] mt-1">
              Inscribe Your Character
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onCancel}
              className="border border-[#2e2923] px-4 py-2 text-sm text-[#b0a798] hover:text-[#eae3d5] hover:border-[#463e34] transition-colors cursor-pointer"
            >
              Back
            </button>
            <button
              type="submit"
              className="bg-[#c29958] px-6 py-2.5 text-sm font-semibold text-[#11100e] hover:bg-[#d4ad6c] transition-colors cursor-pointer"
            >
              Enter Middle-earth
            </button>
          </div>
        </div>

        {validationErrors.length > 0 && (
          <div
            role="alert"
            className="border border-[#a43b34] bg-[#1c1412] px-5 py-4 text-sm text-[#e6b3ad] space-y-1"
          >
            <div className="font-semibold text-[#eae3d5]">
              Character registration rejected:
            </div>
            <ul className="space-y-1 text-xs">
              {validationErrors.map((err) => (
                <li key={err}>· {err}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Step 1: Race Selection */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-lg font-medium text-[#eae3d5]">
              01. Kindred &amp; Lifespan
            </h2>
            <span className="text-xs text-[#9c9386]">
              Each kindred carries distinct attributes, origins, and span of years
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {(Object.keys(RACES) as RaceId[]).map((id) => {
              const item = RACES[id];
              const selected = id === raceId;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectRace(id)}
                  className={`flex flex-col justify-between border p-4 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#c29958] bg-[#1e1b16]'
                      : 'border-[#2e2923] bg-[#161411] hover:border-[#463e34]'
                  }`}
                >
                  <div>
                    <div className="font-display text-base font-semibold text-[#eae3d5]">
                      {item.name}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#9c9386]">
                      {item.tagline}
                    </p>
                  </div>
                  <div className="mt-3 border-t border-[#2e2923] pt-2 text-[11px] text-[#c29958]">
                    {item.specialAttribute.name}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="border border-[#2e2923] bg-[#161411] p-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-2">
              <div className="text-xs uppercase tracking-wider text-[#c29958]">
                {race.name} Nature &amp; Lifespan — {race.lifespan.label}
              </div>
              <p className="text-sm leading-relaxed text-[#d7cfc0]">
                {race.loreSummary}
              </p>
              <p className="text-xs text-[#9c9386]">{race.lifespan.description}</p>
            </div>
            <div className="lg:col-span-5 border-t border-[#2e2923] pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6 space-y-2">
              <div className="text-xs uppercase tracking-wider text-[#9c9386]">
                Inherent Capabilities
              </div>
              <ul className="space-y-1.5 text-xs text-[#b0a798]">
                {race.racialTraits.map((trait) => (
                  <li key={trait}>· {trait}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Step 2: Name, Age, Origin, Location, Allegiance */}
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-xs uppercase tracking-wider text-[#9c9386] mb-2">
                  Character Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={48}
                  required
                  className="w-full border border-[#2e2923] bg-[#161411] px-3.5 py-2.5 text-sm text-[#eae3d5] focus:border-[#c29958] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#9c9386] mb-2">
                  Starting Age (Years)
                </label>
                <input
                  type="number"
                  value={ageYears}
                  min={race.lifespan.startingAgeMin}
                  max={race.lifespan.startingAgeMax}
                  onChange={(e) => setAgeYears(Number(e.target.value) || race.lifespan.startingAgeMin)}
                  className="w-full border border-[#2e2923] bg-[#161411] px-3.5 py-2.5 font-data text-sm text-[#eae3d5] focus:border-[#c29958] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <h2 className="font-display text-lg font-medium text-[#eae3d5] mb-3">
                02. Background &amp; Origin
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {availableOrigins.map((origin) => {
                  const active = origin.id === selectedOrigin.id;
                  return (
                    <button
                      key={origin.id}
                      type="button"
                      onClick={() => handleSelectOrigin(origin.id)}
                      className={`border p-4 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#c29958] bg-[#1e1b16]'
                          : 'border-[#2e2923] bg-[#161411] hover:border-[#463e34]'
                      }`}
                    >
                      <div className="text-sm font-semibold text-[#eae3d5]">
                        {origin.name}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#9c9386]">
                        {origin.summary}
                      </p>
                      <div className="mt-2.5 text-[11px] text-[#c29958]">
                        {origin.startingSilver} silver ·{' '}
                        {(Object.keys(origin.skillBonuses) as (keyof typeof SKILL_LABELS)[])
                          .map((sk) => `${SKILL_LABELS[sk].name} +${origin.skillBonuses[sk]}`)
                          .join(' · ')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div>
                <h2 className="font-display text-lg font-medium text-[#eae3d5] mb-3">
                  03. Starting Location
                </h2>
                <div className="space-y-2">
                  {availableStartTiles.map((tile) => {
                    const active = tile.id === activeStartTile.id;
                    return (
                      <button
                        key={tile.id}
                        type="button"
                        onClick={() => setStartTileId(tile.id)}
                        className={`w-full border p-3.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#c29958] bg-[#1e1b16]'
                            : 'border-[#2e2923] bg-[#161411] hover:border-[#463e34]'
                        }`}
                      >
                        <div className="text-sm font-medium text-[#eae3d5]">{tile.name}</div>
                        <div className="text-xs text-[#9c9386] mt-0.5">{tile.regionName}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h2 className="font-display text-lg font-medium text-[#eae3d5] mb-3">
                  04. Political Orientation
                </h2>
                <div className="space-y-2">
                  {availableAllegiances.map((allg) => {
                    const active = allg.id === selectedAllegiance.id;
                    return (
                      <button
                        key={allg.id}
                        type="button"
                        onClick={() => setAllegianceId(allg.id)}
                        className={`w-full border p-3.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#c29958] bg-[#1e1b16]'
                            : 'border-[#2e2923] bg-[#161411] hover:border-[#463e34]'
                        }`}
                      >
                        <div className="text-sm font-medium text-[#eae3d5]">{allg.name}</div>
                        <div className="text-xs text-[#9c9386] mt-0.5 line-clamp-2">
                          {allg.summary}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Attributes, Racial Special Stat & Starting Kit */}
          <div className="lg:col-span-5 space-y-6">
            <div className="border border-[#2e2923] bg-[#161411] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#2e2923] pb-3">
                <h2 className="font-display text-lg font-medium text-[#eae3d5]">
                  05. Attributes
                </h2>
                <span className="font-data text-xs text-[#c29958]">
                  {remainingPoints} points remaining
                </span>
              </div>

              <div className="space-y-2.5">
                {(Object.keys(ATTRIBUTE_LABELS) as BaseAttributeId[]).map((attr) => {
                  const score = computeFinalAttr(attr);
                  const mod = getAttributeModifier(score);
                  const canAdjust = race.availableAttributeIds.includes(attr);
                  const spent = pointsSpent[attr] ?? 0;
                  return (
                    <div
                      key={attr}
                      className="flex items-center justify-between border-b border-[#2e2923]/60 pb-2.5 last:border-b-0 last:pb-0"
                    >
                      <div>
                        <div className="text-sm font-medium text-[#eae3d5]">
                          {ATTRIBUTE_LABELS[attr].name}
                        </div>
                        <div className="text-[11px] text-[#7d7569]">
                          Cap {race.attributeCaps[attr]}
                          {!canAdjust && ' · Fixed by kindred'}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        {canAdjust ? (
                          <>
                            <button
                              type="button"
                              onClick={() => adjustAttribute(attr, -1)}
                              disabled={spent <= 0}
                              className="h-7 w-7 border border-[#2e2923] text-sm text-[#b0a798] hover:border-[#c29958] disabled:opacity-30 cursor-pointer"
                            >
                              -
                            </button>
                            <span className="w-14 text-center font-data text-sm text-[#eae3d5]">
                              {score} ({formatModifier(mod)})
                            </span>
                            <button
                              type="button"
                              onClick={() => adjustAttribute(attr, 1)}
                              disabled={remainingPoints <= 0 || score >= race.attributeCaps[attr]}
                              className="h-7 w-7 border border-[#2e2923] text-sm text-[#b0a798] hover:border-[#c29958] disabled:opacity-30 cursor-pointer"
                            >
                              +
                            </button>
                          </>
                        ) : (
                          <span className="w-28 text-right font-data text-sm text-[#9c9386]">
                            {score} ({formatModifier(mod)})
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-[#2e2923] pt-3 flex items-center justify-between">
                <div>
                  <div className="text-xs uppercase tracking-wider text-[#c29958]">
                    {race.specialAttribute.name}
                  </div>
                  <div className="text-xs text-[#9c9386] mt-0.5">
                    {race.specialAttribute.description}
                  </div>
                </div>
                <span className="font-data text-base font-medium text-[#eae3d5] pl-4 shrink-0">
                  {race.specialAttribute.startingValue}
                </span>
              </div>
            </div>

            <div className="border border-[#2e2923] bg-[#161411] p-5 space-y-3">
              <h3 className="font-display text-sm font-medium uppercase tracking-wider text-[#9c9386]">
                Starting Equipment &amp; Provisions
              </h3>
              <ul className="space-y-2 text-xs text-[#d7cfc0]">
                {selectedOrigin.startingItemIds.map((itemId) => {
                  const item = ITEMS[itemId];
                  if (!item) return null;
                  return (
                    <li key={itemId} className="flex items-baseline justify-between gap-4">
                      <span className="font-medium text-[#eae3d5]">{item.name}</span>
                      <span className="text-[#9c9386] shrink-0">{item.category.replace('_', ' ')}</span>
                    </li>
                  );
                })}
              </ul>
              <div className="border-t border-[#2e2923] pt-2.5 text-xs text-[#9c9386]">
                Purse: <span className="font-data text-[#c29958]">{selectedOrigin.startingSilver} silver</span> ·{' '}
                {race.dietAndRestNote}
              </div>
            </div>
          </div>
        </section>
      </form>
    </div>
  );
};
