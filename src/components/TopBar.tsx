import React from 'react';

export type ActivePanel = 'journal' | 'character' | 'inventory' | 'world' | 'saves';

interface TopBarProps {
  activePanel: ActivePanel;
  onSelectPanel: (panel: ActivePanel) => void;
  onQuickSave: () => void;
  saveFeedback: string | null;
}

const NAV_ITEMS: { id: ActivePanel; label: string }[] = [
  { id: 'journal', label: 'Journal' },
  { id: 'character', label: 'Character' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'world', label: 'Realms' },
  { id: 'saves', label: 'Archives' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activePanel,
  onSelectPanel,
  onQuickSave,
  saveFeedback,
}) => {
  return (
    <header className="border-b border-[#2e2923] bg-[#141210]">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-6 py-4">
        <button
          type="button"
          onClick={() => onSelectPanel('journal')}
          className="font-display text-lg font-semibold tracking-wide text-[#eae3d5] hover:text-[#c29958] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Annals of the Second Age
        </button>

        <nav className="flex items-center gap-6 overflow-x-auto" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activePanel === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectPanel(item.id)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#c29958] underline decoration-[#c29958] decoration-1 underline-offset-8'
                    : 'text-[#b0a798] hover:text-[#eae3d5]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onQuickSave}
            className="border border-[#c29958]/60 bg-[#201d19] px-4 py-2 text-xs font-medium tracking-wide text-[#eae3d5] hover:border-[#c29958] hover:bg-[#2a251f] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {saveFeedback ?? 'Save Chronicle'}
          </button>
        </div>
      </div>
    </header>
  );
};
