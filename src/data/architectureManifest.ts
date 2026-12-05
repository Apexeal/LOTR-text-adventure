export interface SystemModuleStatus {
  name: string;
  responsibility: string;
  status: 'implemented' | 'scaffolded' | 'planned';
  notes: string;
}

export const SYSTEM_ARCHITECTURE_MANIFEST: SystemModuleStatus[] = [
  {
    name: 'Character Creation & Race Rules',
    responsibility: 'Data-driven races (Men, Elves, Dwarves, Orcs, Istari), distinct lifespans, racial attributes, filtered origins, and allegiances.',
    status: 'implemented',
    notes: 'Races enforce unique lifespan rules, attribute caps, special racial stats, and eligible starting regions.',
  },
  {
    name: 'Hidden Coordinate World Geography',
    responsibility: 'Internal (x, y) tile grid tracking terrain, elevation, roads, rivers, resources, settlements, landmarks, and fog-of-war without exposing grid coordinates.',
    status: 'implemented',
    notes: 'Players navigate strictly by place names, compass bearings, road quality, and terrain descriptions.',
  },
  {
    name: 'Text Exploration & Turn Encounters',
    responsibility: 'Travel, wilderness scouting, settlement visits, landmark searches, NPC council, supply camping, and turn-based encounter resolution.',
    status: 'implemented',
    notes: 'Encounters switch the clock into tactical turns with skill checks, barter, parley, and skirmish outcomes.',
  },
  {
    name: 'Hybrid Time & Living World Simulation',
    responsibility: 'Second Age calendar progression (S.A. 3319 onward) with background army movement, faction clashes, settlement drift, and historical milestones.',
    status: 'implemented',
    notes: 'Armies march along tiles, clash when hostile forces meet, and update regional rumors while the player travels or rests.',
  },
  {
    name: 'Inventory, Equipment & Barter',
    responsibility: 'Equippable gear slots, carry weight, armor/attack modifiers, ration consumption, healing items, and settlement/merchant trading.',
    status: 'implemented',
    notes: 'Transactions update silver coin, item stacks, and equipment bonuses directly.',
  },
  {
    name: 'Persistent World Save / Load',
    responsibility: 'Multi-slot localStorage persistence and JSON export/import preserving the entire world simulation state.',
    status: 'implemented',
    notes: 'Autosaves after major actions and supports named manual save slots.',
  },
  {
    name: 'Full D&D Turn-Based Individual Combat',
    responsibility: 'Grid/positioning tactical rounds, initiative order, spell/ability cooldowns, and multi-enemy combat maneuvers.',
    status: 'scaffolded',
    notes: 'Hooks exist in TurnState, weapon/armor stats, and wounds; currently encounters resolve via tactical turn checks rather than full gridded combat.',
  },
  {
    name: 'Total War-Style Army Battles & Player Command',
    responsibility: 'Real-time or phase-based battlefield formation tactics, flanking, morale routing, and player joining/leading troops.',
    status: 'scaffolded',
    notes: 'Armies track infantry/archers/cavalry composition, morale, and supplies; clashes currently resolve via strategic simulation.',
  },
  {
    name: 'Companions, Kingdom Founding & Diplomacy',
    responsibility: 'Recruitable companions with loyalty, founding player realms, construction, and formal treaty negotiation.',
    status: 'planned',
    notes: 'PlayerCharacter reserves companionIds, commandCapacity, and foundedRealmId hooks for the next milestone.',
  },
];
