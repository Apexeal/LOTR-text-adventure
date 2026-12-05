import { useEffect, useState } from 'react';
import { CharacterCreation } from './components/CharacterCreation';
import { CharacterSheetPanel } from './components/CharacterSheetPanel';
import { ExplorationWorkspace } from './components/ExplorationWorkspace';
import { InventoryPanel } from './components/InventoryPanel';
import { SaveLoadPanel } from './components/SaveLoadPanel';
import { TitleScreen } from './components/TitleScreen';
import { ActivePanel, TopBar } from './components/TopBar';
import { WorldChroniclePanel } from './components/WorldChroniclePanel';
import { CharacterCreationInput } from './systems/characterSystem';
import {
  buyItemFromMarket,
  campAndRest,
  createInitialWorldState,
  exploreSurroundings,
  investigateLandmark,
  resolveEncounterChoice,
  sellItemToMarket,
  speakWithNpc,
  toggleSettlementEntry,
  travelToTile,
} from './systems/explorationSystem';
import {
  consumeProvisionItem,
  equipInventoryItem,
  removeItemFromInventory,
  unequipSlot,
} from './systems/inventorySystem';
import {
  autosaveWorld,
  deleteSaveSlot,
  importWorldFromJsonDetailed,
  listSaveSlots,
  loadLatestWorldDetailed,
  loadWorldFromSlotDetailed,
  LoadWorldResult,
  saveWorldToSlot,
} from './systems/saveLoadSystem';
import { EquipSlot } from './types/inventory';
import { SaveSlotMetadata, WorldState } from './types/worldState';

type ScreenMode = 'title' | 'character_creation' | 'playing';

export default function App() {
  const [screen, setScreen] = useState<ScreenMode>('title');
  const [activePanel, setActivePanel] = useState<ActivePanel>('journal');
  const [world, setWorld] = useState<WorldState | null>(null);
  const [saveSlots, setSaveSlots] = useState<SaveSlotMetadata[]>(() => listSaveSlots());
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [titleLoadError, setTitleLoadError] = useState<string | null>(null);

  const refreshSlots = () => setSaveSlots(listSaveSlots());

  const updateWorld = (updater: (prev: WorldState) => WorldState) => {
    setWorld((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      autosaveWorld(next);
      return next;
    });
  };

  useEffect(() => {
    if (world) {
      refreshSlots();
    }
  }, [world?.clock.totalHoursElapsed, world?.journal.length]);

  const handleCreateCharacter = (input: CharacterCreationInput) => {
    const initial = createInitialWorldState(input);
    autosaveWorld(initial);
    setWorld(initial);
    setTitleLoadError(null);
    refreshSlots();
    setActivePanel('journal');
    setScreen('playing');
  };

  const handleLoadSlot = (slotId: string): LoadWorldResult => {
    const res = loadWorldFromSlotDetailed(slotId);
    if (res.ok) {
      setWorld(res.world);
      setTitleLoadError(null);
      setActivePanel('journal');
      setScreen('playing');
    } else {
      setTitleLoadError(res.error);
    }
    return res;
  };

  const handleContinueLatest = () => {
    const res = loadLatestWorldDetailed();
    if (res.ok) {
      setWorld(res.world);
      setTitleLoadError(null);
      setActivePanel('journal');
      setScreen('playing');
    } else {
      setTitleLoadError(res.error);
    }
  };

  const handleImportJson = (jsonText: string): LoadWorldResult => {
    const res = importWorldFromJsonDetailed(jsonText);
    if (!res.ok) return res;
    autosaveWorld(res.world);
    setWorld(res.world);
    setTitleLoadError(null);
    refreshSlots();
    setActivePanel('journal');
    setScreen('playing');
    return res;
  };

  const handleQuickSave = () => {
    if (!world) return;
    autosaveWorld(world);
    refreshSlots();
    setSaveFeedback('Saved');
    window.setTimeout(() => setSaveFeedback(null), 1600);
  };

  if (screen === 'title') {
    return (
      <TitleScreen
        existingSaves={saveSlots}
        loadError={titleLoadError}
        onStartNew={() => {
          setTitleLoadError(null);
          setScreen('character_creation');
        }}
        onContinueLatest={handleContinueLatest}
        onLoadSlot={handleLoadSlot}
        onImportJson={handleImportJson}
      />
    );
  }

  if (screen === 'character_creation') {
    return (
      <CharacterCreation
        onCancel={() => setScreen(world ? 'playing' : 'title')}
        onComplete={handleCreateCharacter}
      />
    );
  }

  if (!world) {
    return (
      <TitleScreen
        existingSaves={saveSlots}
        loadError={titleLoadError}
        onStartNew={() => {
          setTitleLoadError(null);
          setScreen('character_creation');
        }}
        onContinueLatest={handleContinueLatest}
        onLoadSlot={handleLoadSlot}
        onImportJson={handleImportJson}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#11100e] text-[#eae3d5]">
      <TopBar
        activePanel={activePanel}
        onSelectPanel={setActivePanel}
        onQuickSave={handleQuickSave}
        saveFeedback={saveFeedback}
      />

      {activePanel === 'journal' && (
        <ExplorationWorkspace
          world={world}
          onTravel={(targetTileId) => updateWorld((w) => travelToTile(w, targetTileId))}
          onExplore={() => updateWorld((w) => exploreSurroundings(w))}
          onInvestigateLandmark={() => updateWorld((w) => investigateLandmark(w))}
          onCamp={(hours) => updateWorld((w) => campAndRest(w, hours))}
          onToggleSettlement={(enter) => updateWorld((w) => toggleSettlementEntry(w, enter))}
          onSpeakNpc={(npcId) => updateWorld((w) => speakWithNpc(w, npcId))}
          onEncounterChoice={(choiceId) => updateWorld((w) => resolveEncounterChoice(w, choiceId))}
          onBuyItem={(itemId, mult) => updateWorld((w) => buyItemFromMarket(w, itemId, mult))}
          onSellItem={(itemId) => updateWorld((w) => sellItemToMarket(w, itemId))}
        />
      )}

      {activePanel === 'character' && <CharacterSheetPanel world={world} />}

      {activePanel === 'inventory' && (
        <InventoryPanel
          world={world}
          onEquipItem={(itemId) =>
            updateWorld((w) => ({
              ...w,
              player: equipInventoryItem(w.player, itemId),
            }))
          }
          onUnequipSlot={(slot: EquipSlot) =>
            updateWorld((w) => ({
              ...w,
              player: unequipSlot(w.player, slot),
            }))
          }
          onUseProvision={(itemId) =>
            updateWorld((w) => {
              const res = consumeProvisionItem(w.player, w.inventory, itemId);
              return {
                ...w,
                player: res.player,
                inventory: res.inventory,
              };
            })
          }
          onDropItem={(itemId) =>
            updateWorld((w) => ({
              ...w,
              inventory: removeItemFromInventory(w.inventory, itemId, 1),
            }))
          }
        />
      )}

      {activePanel === 'world' && <WorldChroniclePanel world={world} />}

      {activePanel === 'saves' && (
        <SaveLoadPanel
          world={world}
          slots={saveSlots}
          onSaveNewSlot={(label) => {
            saveWorldToSlot(world, `manual_${Date.now()}`, label);
            refreshSlots();
          }}
          onOverwriteSlot={(slotId, label) => {
            saveWorldToSlot(world, slotId, label);
            refreshSlots();
          }}
          onLoadSlot={handleLoadSlot}
          onDeleteSlot={(slotId) => {
            deleteSaveSlot(slotId);
            refreshSlots();
          }}
          onImportJson={handleImportJson}
          onStartFreshChronicle={() => setScreen('character_creation')}
        />
      )}
    </div>
  );
}
