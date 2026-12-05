import React, { useRef, useState } from 'react';
import { SaveSlotMetadata } from '../types/worldState';

interface TitleScreenProps {
  existingSaves: SaveSlotMetadata[];
  loadError: string | null;
  onStartNew: () => void;
  onContinueLatest: () => void;
  onLoadSlot: (slotId: string) => void;
  onImportJson: (jsonText: string) => { ok: boolean; error?: string };
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  existingSaves,
  loadError,
  onStartNew,
  onContinueLatest,
  onLoadSlot,
  onImportJson,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportJson(text);
      setImportError(res.ok ? null : (res.error ?? 'The selected file is not a valid Second Age chronicle archive.'));
    };
    reader.readAsText(file);
  };

  return (
    <div className="min-h-screen bg-[#11100e] text-[#eae3d5] flex flex-col justify-between">
      <div className="mx-auto w-full max-w-[1160px] px-6 py-12 lg:py-16">
        <div className="mb-8 flex items-center justify-between border-b border-[#2e2923] pb-4 text-xs tracking-widest uppercase text-[#9c9386]">
          <span>APEXEAL Studios</span>
          <span>Second Age 3319 — After the Downfall</span>
        </div>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-2">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[#c29958] mb-3">
                Living-World RPG &amp; Strategy Sandbox
              </p>
              <h1 className="font-display text-4xl lg:text-5xl font-semibold tracking-tight text-[#eae3d5] leading-tight text-balance">
                Annals of the Second Age
              </h1>
              <p className="mt-5 text-base lg:text-lg leading-relaxed text-[#b0a798] max-w-xl">
                Númenor lies beneath the Sundering Seas. Along the shores of Lindon and the Great River Anduin,
                exiled kings raise new citadels while Sauron gathers strength behind the Ash Mountains. Walk Middle-earth
                as Man, Elf, Dwarf, Orc, or veiled Istari in a world that marches onward with every day you travel.
              </p>
            </div>

            <div className="mt-8 space-y-5">
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onStartNew}
                  className="bg-[#c29958] px-6 py-3 text-sm font-semibold text-[#11100e] hover:bg-[#d4ad6c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Begin New Chronicle
                </button>

                {existingSaves.length > 0 && (
                  <button
                    type="button"
                    onClick={onContinueLatest}
                    className="border border-[#463e34] bg-[#181613] px-5 py-3 text-sm font-medium text-[#eae3d5] hover:border-[#c29958] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Continue Latest Chronicle
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-2 text-sm text-[#b0a798] underline decoration-[#463e34] underline-offset-4 hover:text-[#eae3d5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Import Archive
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              {(importError || loadError) && (
                <p role="alert" className="border border-[#a43b34]/70 bg-[#1c1412] px-3.5 py-2.5 text-sm text-[#e6b3ad]">
                  {importError ?? loadError}
                </p>
              )}

              {existingSaves.length > 0 && (
                <div className="border-t border-[#2e2923] pt-5">
                  <p className="text-xs uppercase tracking-widest text-[#7d7569] mb-3">
                    Saved World Archives
                  </p>
                  <div className="space-y-2">
                    {existingSaves.slice(0, 3).map((slot) => (
                      <button
                        key={slot.slotId}
                        type="button"
                        onClick={() => onLoadSlot(slot.slotId)}
                        className="w-full flex items-center justify-between border border-[#2e2923] bg-[#181613] px-4 py-3 text-left hover:border-[#c29958]/70 transition-colors cursor-pointer"
                      >
                        <div>
                          <div className="text-sm font-medium text-[#eae3d5]">{slot.label}</div>
                          <div className="text-xs text-[#9c9386] mt-0.5">
                            {slot.characterName} · {slot.raceName} · {slot.locationName}
                          </div>
                        </div>
                        <div className="text-right font-data text-xs text-[#c29958] shrink-0">
                          {slot.inGameDate}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[340px] border border-[#2e2923] bg-[#181613] overflow-hidden">
              {!imageFailed ? (
                <img
                  src="/src/assets/images/banner_second_age_title_1796438831323.jpg"
                  alt="Twilight coast of western Middle-earth with distant marble towers and stone watchtower"
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full flex items-center justify-center p-8 text-center text-sm text-[#9c9386]">
                  Twilight Coast of Lindon · Second Age Chronicle
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#11100e]/85 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between text-xs text-[#b0a798]">
                <span>Western Shores of Lindon</span>
                <span>Foundation Milestone</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="border-t border-[#2e2923] py-5">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-4 px-6 text-xs text-[#7d7569]">
          <span>APEXEAL Studios · Middle-earth Second Age Sandbox</span>
          <span>Data-Driven Character, Hidden-Grid Geography &amp; Living World Simulation</span>
        </div>
      </footer>
    </div>
  );
};
