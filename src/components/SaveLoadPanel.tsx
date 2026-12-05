import React, { useRef, useState } from 'react';
import { exportWorldAsJson, LoadWorldResult } from '../systems/saveLoadSystem';
import { SaveSlotMetadata, WorldState } from '../types/worldState';

interface SaveLoadPanelProps {
  world: WorldState;
  slots: SaveSlotMetadata[];
  onSaveNewSlot: (label: string) => void;
  onOverwriteSlot: (slotId: string, label: string) => void;
  onLoadSlot: (slotId: string) => LoadWorldResult;
  onDeleteSlot: (slotId: string) => void;
  onImportJson: (jsonText: string) => LoadWorldResult;
  onStartFreshChronicle: () => void;
}

export const SaveLoadPanel: React.FC<SaveLoadPanelProps> = ({
  world,
  slots,
  onSaveNewSlot,
  onOverwriteSlot,
  onLoadSlot,
  onDeleteSlot,
  onImportJson,
  onStartFreshChronicle,
}) => {
  const [slotLabel, setSlotLabel] = useState(
    `${world.player.name} — ${world.tiles[world.playerTileId]?.name ?? 'Middle-earth'}`
  );
  const [statusMessage, setStatusMessage] = useState<{ text: string; isError?: boolean } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveNew = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveNewSlot(slotLabel);
    setStatusMessage({ text: 'Full world state inscribed to new archive slot.' });
  };

  const handleDownloadJson = () => {
    const json = exportWorldAsJson(world);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `second-age-${world.player.name.toLowerCase().replace(/\s+/g, '-')}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setStatusMessage({ text: 'World chronicle archive exported as JSON.' });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportJson(text);
      if (res.ok) {
        setStatusMessage({
          text: res.migratedFrom
            ? `Imported archive (migrated from schema v${res.migratedFrom}) and restored simulation state.`
            : 'Imported world archive and restored simulation state.',
        });
      } else {
        setStatusMessage({ text: res.error, isError: true });
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="mx-auto max-w-[1040px] px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#2e2923] pb-5">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#c29958]">
            Persistent World State
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#eae3d5] mt-1">
            Chronicle Archives
          </h1>
          <p className="text-xs text-[#9c9386] mt-1">
            Saves preserve character, inventory, date, settlements, factions, armies, NPCs, and world events.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadJson}
            className="border border-[#463e34] bg-[#181613] px-4 py-2 text-xs text-[#eae3d5] hover:border-[#c29958] cursor-pointer"
          >
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="border border-[#463e34] bg-[#181613] px-4 py-2 text-xs text-[#eae3d5] hover:border-[#c29958] cursor-pointer"
          >
            Import JSON
          </button>
          <button
            type="button"
            onClick={onStartFreshChronicle}
            className="border border-[#a43b34]/60 bg-[#181613] px-4 py-2 text-xs text-[#d9776c] hover:border-[#a43b34] cursor-pointer"
          >
            New Character
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileUpload}
            className="hidden"
          />
        </div>
      </div>

      {statusMessage && (
        <div
          role={statusMessage.isError ? 'alert' : 'status'}
          className={`border px-4 py-3 text-sm ${
            statusMessage.isError
              ? 'border-[#a43b34] bg-[#1c1412] text-[#e6b3ad]'
              : 'border-[#c29958]/60 bg-[#1a1712] text-[#eae3d5]'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      <form
        onSubmit={handleSaveNew}
        className="border border-[#2e2923] bg-[#161411] p-5 flex flex-wrap items-end gap-4"
      >
        <div className="flex-1 min-w-[240px]">
          <label className="block text-xs uppercase tracking-wider text-[#9c9386] mb-2">
            Archive Title
          </label>
          <input
            type="text"
            value={slotLabel}
            onChange={(e) => setSlotLabel(e.target.value)}
            maxLength={70}
            className="w-full border border-[#2e2923] bg-[#11100e] px-3.5 py-2 text-sm text-[#eae3d5] focus:border-[#c29958] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="bg-[#c29958] px-5 py-2 text-sm font-semibold text-[#11100e] hover:bg-[#d4ad6c] transition-colors cursor-pointer"
        >
          Save New Slot
        </button>
      </form>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-medium text-[#eae3d5]">
          Stored Chronicles ({slots.length})
        </h2>

        {slots.length === 0 ? (
          <p className="text-sm text-[#7d7569]">No saved archives found in browser storage.</p>
        ) : (
          <div className="divide-y divide-[#2e2923] border border-[#2e2923] bg-[#161411]">
            {slots.map((slot) => (
              <div
                key={slot.slotId}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
              >
                <div>
                  <div className="text-sm font-semibold text-[#eae3d5]">{slot.label}</div>
                  <div className="text-xs text-[#9c9386] mt-0.5">
                    {slot.characterName} · {slot.raceName} · {slot.locationName} ·{' '}
                    <span className="font-data text-[#c29958]">{slot.inGameDate}</span>
                  </div>
                  <div className="font-data text-[11px] text-[#7d7569] mt-0.5">
                    Saved {new Date(slot.savedAtIso).toLocaleString()}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const res = onLoadSlot(slot.slotId);
                      if (res.ok) {
                        setStatusMessage({
                          text: res.migratedFrom
                            ? `Loaded archive "${slot.label}" (migrated from schema v${res.migratedFrom}).`
                            : `Loaded archive "${slot.label}".`,
                        });
                      } else {
                        setStatusMessage({ text: res.error, isError: true });
                      }
                    }}
                    className="border border-[#c29958]/70 px-3.5 py-1.5 text-xs text-[#eae3d5] hover:border-[#c29958] cursor-pointer"
                  >
                    Load
                  </button>
                  {slot.slotId !== 'autosave' && (
                    <button
                      type="button"
                      onClick={() => {
                        onOverwriteSlot(slot.slotId, slot.label);
                        setStatusMessage({ text: `Updated archive "${slot.label}".` });
                      }}
                      className="border border-[#463e34] px-3.5 py-1.5 text-xs text-[#b0a798] hover:border-[#c29958] hover:text-[#eae3d5] cursor-pointer"
                    >
                      Overwrite
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteSlot(slot.slotId)}
                    className="border border-[#2e2923] px-3.5 py-1.5 text-xs text-[#9c9386] hover:border-[#a43b34] hover:text-[#d9776c] cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
