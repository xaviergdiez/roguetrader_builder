import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { framingStyle, panFraming, DEFAULT_FRAMING } from './framing.js';
import { shrinkToDataUrl } from './imageshrink.js';
import { portraitLook, lookChanges } from '../lib/portraitlook.js';
import {
  savePortrait, keepCurrent, listPortraits, deletePortrait, downloadPortrait, blobToDataUrl,
  dataUrlParts, portraitFileName, KEEP_PORTRAITS
} from './portraits.js';
import {
  readLocal as readLocalGrounds, writeLocal as writeLocalGrounds,
  cloudList as groundsList, cloudGet as groundGet, cloudPut as groundPut, cloudDelete as groundDelete,
  cloudReindexAll as groundsReindex, describeRecoveredGrounds,
  takeLegacy as takeLegacyGrounds
} from './grounds.js';
import {
  makeBundle, bundleText, bundleFileName, groundsForDecks, uniqueName as uniqueMapName
} from './mapbundle.js';
import {
  readLocal as readLocalDecks, writeLocal as writeLocalDecks,
  cloudList as decksList, cloudGet as deckGet, cloudPut as deckPut, cloudDelete as deckDelete,
  cloudReindexAll as decksReindex, describeRecovered,
  takeLegacy as takeLegacyDecks, deckSize
} from './decks.js';
import { movedIds, markMoved, describeMove } from './localmove.js';
import {
  HOMEBREW_LISTS, BACKUP_KEY, syncedIds, rememberSynced, restorable, mergeHomebrew, putBack,
  homebrewIds, describeRestore, reindexTried, markReindexTried
} from './heal.js';
import MapWindow from './MapWindow.jsx';
import KeystonePanel, { KeystonePattern } from './KeystonePanel.jsx';
import { bindFrame } from './keystone.js';
import InquisitionCard from './InquisitionCard.jsx';
import LegaturePanel from './LegaturePanel.jsx';
import { armourSummary, parseArmour, soakAt } from './armour.js';
import {
  readMap as readBattleMap, newBattleMap, publishMap, arriveFrom, packMap as packBattleMap,
  readCustomTheme, readSavedMap, packCombat, combatSansMap, MAP_THEMES
} from './battlemap.js';
import { readRoster, writeRoster, upsert, remove as removeChar, newId, sameNamed,
  cloudList, cloudGet, cloudPut, cloudDelete } from './roster.js';
import { parseGear, gearInfo, CRAFT, GEAR, availabilityOf } from './gear.js';
import { woundState, applyDamage, adjustMax } from './wounds.js';
import { movementFor } from './movement.js';
import { roll1d100, resolveTest, DIFFICULTIES } from './dice.js';
import {
  LOCATIONS, DAMAGE_TYPES, hitLocation, locationById, damageTypeById, resolveHit, furyTriggered
} from './crits.js';
import {
  AUGMETICS, gradeOf, labelFor, costOf, freeUsedIn, STARTING_MAX, acquisitionFor,
  conditionalsFor as augConditionalsFor
} from './augmetics.js';
import {
  attempt as attemptAcquisition, describe as describeTarget,
  acquisitionTarget, QUANTITY, CRAFTSMANSHIP
} from './acquisition.js';
import {
  EMPTY as EMPTY_PURSE, read as readPurse, balance as purseBalance,
  spent as purseSpent, grant as purseGrant, spend as purseSpend,
  refund as purseRefund, canAfford, fmt as fmtThrones
} from './purse.js';
import { conditionalsFor } from './effects.js';
import {
  MODES as PSY_MODES, MAX_PUSH, effectivePsyRating, phenomenaModifier,
  risksPhenomena, psyRatingInfo, disciplineSlots, thoughtSendingKm,
  describePower, manifest, sustainPenalty, DISCIPLINES, ALL_TECHNIQUES
} from './psychic.js';
import {
  rankForXp, romanRank, xpToNextRank, isStartingBudget, spendableXp, remainingXp,
  tierFor, ADVANCE_LEVELS, ADVANCE_STEP, advanceCost, cumulativeAdvanceCost
} from './xp.js';
import {
  allAdvances, advanceStatus, MAX_TABLED_RANK, alternateRanksFor, alternateRankByName, alternateAdvances
} from './advances.js';
import { elitePresets, heldNames, INQUISITION_KINDS } from './elite.js';
import { readLegature, onTheInquisitionPath } from './legature.js';
import {
  ACOLYTE, isAcolyte, ACOLYTE_CHOICES, activeChoices, chosenOptions, openChoices, acolyteBackground, acolyteRole,
  acolyteAptitudes, acolyteAdvances, acolyteCharTier, canRefund
} from './acolyte.js';
import {
  HULLS, COMPONENTS, ESSENTIAL_CATEGORIES, ESSENTIAL_LABELS, CREW_RATINGS,
  SLOT_NAMES, WEAPON_CLASSES, allHulls, allComponents, isHomebrew, damageText,
  validateHull, validateComponent, usableCustom,
  hullById, componentById, validate, stats, newVitals, advice, constructionSteps
} from './ship.js';
import {
  SHIP_ROLES, GM_EVENTS, roleById, rolesForCareer, playerRoles, isGmOnlyRole
} from './shiproles.js';
import {
  PHASES, PHASE_LABELS, nextPhase, initiativeOrder, toHit, hitsScored,
  resolveAttack, applyCritical, applyEvent, criticalEffect,
  EXTENDED_ACTIONS, mayTakeAction, actionOutcome, MANOEUVRES
} from './voidcombat.js';
import { partsOfBlueprint, partsOfNpc, critTargets, driveOf, shipPlan, labelOf } from './shipplan.js';
import { compartmentDeck, kindOf, deckSizeFor, deckNameFor, syncCompartment } from './compartmentdeck.js';
import { describeLaid } from './shipstate.js';
import { linkShip, describeShipLinks } from './shiplinks.js';
import ShipPlan from './ShipPlan.jsx';
import HazardPanel from './HazardPanel.jsx';
import {
  ACTIONS as GROUND_ACTIONS, SIZE_MODIFIERS as GROUND_SIZES, GROUND_CONDITIONS,
  weaponProfile as gcWeaponProfile, armourProfile as gcArmourProfile, npcAttackRoll, resolveHits,
  ammoCost, spendAmmo, jamCheck, overheatResult, clearJam, reload as gcReload, weaponAllowsAction,
  actionById as gcActionById
} from './groundcombat.js';
import {
  weaponsFor, actionsFor, actionBonus, roundsLeft, attack as weaponAttack, damageSpec, overheatDamage,
  reloaded, jamCleared, nextReady, weaponStatus, catalogueWeapons
} from './attackroll.js';
import NervePanel, { SpotPanel } from './NervePanel.jsx';
import CampaignPanel from './CampaignPanel.jsx';
import DebriefPanel from './DebriefPanel.jsx';
import AmbiencePanel from './AmbiencePanel.jsx';
import HandoutsPanel, { TableHandout, PlayerHandouts } from './HandoutsPanel.jsx';
import { readHandouts, handoutLabel } from './handouts.js';
import ScenesPanel from './ScenesPanel.jsx';
import MapHandoutsPanel from './MapHandoutsPanel.jsx';
import { handoutsOnDeck } from './maphandouts.js';
import Curtain from './Curtain.jsx';
import { readScenes, readTonight, TONIGHT_KEY } from './scenes.js';
import { getBoard as getAmbienceBoard, playCue } from './ambienceEngine.js';
import { loadGsap } from './gsapcdn.js';
import { superiorityByFoe, SUPERIORITY_RULE, patronById } from './patrons.js';
import { situationFor } from './awareness.js';
import { insanityTrack, corruptionTrack, INSANITY_STEP, MALIGNANCY_STEP } from './sanity.js';
import {
  rollNpc, bestiaryToNpc, BESTIARY, BESTIARY_GROUPS, byGroup, pickerLabel,
  THREAT_TIERS, ORIGINS
  , orderById, BREAK_TRIGGERS, breakTest
} from './npcgen.js';
import { moraleDue, moraleTest, moraleLine, moraleGmLine, moraleReasonById } from './morale.js';
import { rollSystem, describeSystem, describePlanet } from './stargen.js';
import {
  combatForBridge, buildScene as buildVoidScene, placeShips as placeVoidShips, pruneShips as pruneVoidShips,
  newVoidMap, readVoidLibrary, saveChart as saveVoidChart, deleteChart as deleteVoidChart,
  chartSummary as voidChartSummary, readVoidMap as readVoidChart
} from './voidmap.js';
import { endVoidTurn, rollStrike } from './voidturn.js';
import {
  TYPES as BESTIARY_TYPES, searchBestiary, citation, indexToNpc
} from './bestiaryindex.js';
import {
  OBJECTIVE_KINDS, STATUSES, kindById,
  /* the read-only view the players get */
  readLibrary as readEndeavours, newEndeavour, newMission, newObjective,
  readEndeavour, objectiveTarget, objectiveComplete, missionProgress,
  endeavourProgress, describeEndeavour,
  endeavourName, missionName, objectiveName
} from './endeavours.js';
import {
  readLibrary as readEncounters, newEncounter, readHostile, toNpcAdd,
  difficulty, encounterWeight, hostileWeight, describeEncounter, draftsFromSystem,
  stockDraft, MAX_HOSTILES
} from './encounters.js';
import {
  createDynasty, joinBridge, leaveBridge, writeBridge, emitEvent, emitGroundEvent, pollBridge,
  readBridge, assignNpc, unassignNpc, sendMessage, markReady, openCrewVote, castCrewVote, closeCrewVote
} from './bridge.js';
import { readyNow } from './ready.js';
import { readVote, tally as voteTally } from './votes.js';
import {
  EMPTY as EMPTY_HOMEBREW, normalise as readHomebrew, isEmpty as homebrewEmpty,
  readLocal as readLocalHomebrew, writeLocal as writeLocalHomebrew, forStorage as forStorageHomebrew,
  cloudGet as homebrewGet, cloudPut as homebrewPut
} from './homebrew.js';
import { parseCsv, parseCharacterSheet, sheetIdFrom } from './sheet.js';
import {
  MACHINE_SPIRIT_ODDITIES, PAST_HISTORIES, oddityById, historyById,
  rollShipPersonality, readHistory, EMPTY_HISTORY, describeMods, describeConditional
} from './shiphistory.js';
import {
  POINT_BASE, POINT_POOL, emptyAllocation, pointsRemaining,
  allocationTotals, allocate, isComplete, grantable
} from './points.js';
import { SKILLS, TALENTS, explainEntry, charGroup } from './glossary.js';
import { buildLore } from './lore.js';
import { guarded, lazyGuarded } from './ErrorBoundary.jsx';
import {
  TAU_BASE, TAU_WOUND_DIE, TAU_WOUND_MULT, TAU_FATE, TAU_STARTING, TAU_TRAITS, COMPETENCES, TAU_CAREER
} from './tau.js';

/* ============================================================
   ROGUE TRADER : ORIGIN PATH COGITATOR
   Character builder for Rogue Trader (FFG, 2009 core rules)
   with an integrated Vox-Synthesiser (Web Speech TTS).
   ============================================================ */

const CHAR_KEYS = ['ws', 'bs', 's', 't', 'ag', 'int', 'per', 'wp', 'fel'];
const CHAR_NAMES = {
  ws: 'Weapon Skill', bs: 'Ballistic Skill', s: 'Strength', t: 'Toughness',
  ag: 'Agility', int: 'Intelligence', per: 'Perception', wp: 'Willpower', fel: 'Fellowship'
};
const CHAR_SHORT = {
  ws: 'WS', bs: 'BS', s: 'S', t: 'T', ag: 'Ag', int: 'Int', per: 'Per', wp: 'WP', fel: 'Fel'
};

const d = (n) => 1 + Math.floor(Math.random() * n);
const anyCharChoice = (idPrefix, bonus) => ({
  id: idPrefix,
  label: `Apply +${bonus} to one characteristic`,
  options: CHAR_KEYS.map((k) => ({ label: CHAR_NAMES[k], mods: { [k]: bonus } }))
});

/* ---------------------------- HOME WORLDS ---------------------------- */

const HOME_WORLDS = [
  {
    id: 'death',
    name: 'Death World',
    blurb: 'You were raised where the ground itself wants you dead. Everything since has felt survivable.',
    mods: { s: 5, t: 5, wp: 5, fel: -5 },
    skills: ['Survival'],
    talents: ['Melee Weapon Training (Primitive)'],
    traits: [
      'Paranoid: −10 to all Interaction Skill Tests in formal surroundings.',
      'Survivor: +10 to any Test to resist Pinning and Shock.'
    ],
    woundDie: () => d(5) + 2,
    woundText: '2 × Toughness Bonus + 1d5+2',
    fateTable: [[5, 2], [10, 3]],
    choices: [{
      id: 'dw_hardened',
      label: 'Hardened',
      options: [
        { label: 'Jaded', talents: ['Jaded'] },
        { label: 'Resistance (Poisons)', talents: ['Resistance (Poisons)'] }
      ]
    }]
  },
  {
    id: 'void',
    name: 'Void Born',
    blurb: 'Born between stars, on a hull that never made planetfall. Gravity is a local opinion.',
    mods: { s: -5, wp: 5 },
    skills: ['Speak Language (Ship Dialect)'],
    traits: [
      'Charmed: when you spend a Fate Point, roll 1d10. On a natural 9 it is not lost.',
      'Ill-Omened: −5 on Fellowship Tests with non-void born humans.',
      'Shipwise: Navigation (Stellar) and Pilot (Spacecraft) count as Basic Skills.',
      'Void Accustomed: immune to space travel sickness; low gravity is not Difficult Terrain.'
    ],
    woundDie: () => d(5),
    woundText: '2 × Toughness Bonus + 1d5',
    fateTable: [[5, 3], [10, 4]]
  },
  {
    id: 'forge',
    name: 'Forge World',
    blurb: 'Weighed, measured, codified and assigned a place in the great pattern before you could walk.',
    mods: { ws: -5, int: 5 },
    skills: ['Common Lore (Tech)', 'Common Lore (Machine Cult)'],
    talents: ['Technical Knock'],
    traits: [
      'Stranger to the Cult: −10 on Tests involving the Imperial Creed, −5 on Fellowship Tests with the Ecclesiarchy in formal settings.'
    ],
    woundDie: () => d(5) + 1,
    woundText: '2 × Toughness Bonus + 1d5+1',
    fateTable: [[5, 2], [9, 3], [10, 4]],
    choices: [anyCharChoice('fw_purpose', 3)]
  },
  {
    id: 'hive',
    name: 'Hive World',
    blurb: 'Raised in a city with no horizon. Quicker on the draw than anyone born under open sky.',
    mods: { t: -5, fel: 5 },
    skills: ['Speak Language (Hive Dialect)', 'Tech-Use'],
    traits: [
      'Accustomed to Crowds: crowds are not Difficult Terrain, and no penalty to keep your feet when running through them.',
      'Caves of Steel: Tech-Use counts as a Basic Skill.',
      'Hivebound: −10 to Survival Tests, and −5 to Intelligence Tests outside a proper hab.',
      'Wary: +1 to Initiative rolls.'
    ],
    woundDie: () => d(5) + 1,
    woundText: '2 × Toughness Bonus + 1d5+1',
    fateTable: [[5, 2], [8, 3], [10, 4]]
  },
  {
    id: 'imperial',
    name: 'Imperial World',
    blurb: 'One of a trillion faithful. You know the hymns, the tithes and exactly how far not to look.',
    mods: { wp: 3 },
    skills: [
      'Common Lore (Imperial Creed)', 'Common Lore (Imperium)', 'Common Lore (War)',
      'Literacy', 'Speak Language (High Gothic)'
    ],
    traits: [
      'Blessed Ignorance: −5 on Forbidden Lore Tests.',
      'Hagiography: wide, shallow knowledge of the Imperium and its martyrs.'
    ],
    woundDie: () => d(5),
    woundText: '2 × Toughness Bonus + 1d5',
    fateTable: [[8, 3], [10, 4]]
  },
  {
    id: 'noble',
    name: 'Noble Born',
    blurb: 'Bloodline first, everything else after. You have never once opened a door yourself.',
    mods: { wp: -5, fel: 5 },
    skills: ['Literacy', 'Speak Language (High Gothic)', 'Speak Language (Low Gothic)'],
    talents: ['Peer (Nobility)'],
    traits: [
      'Etiquette: +10 on Interaction Skill Tests with high authority and in formal situations.',
      'Legacy of Wealth: +1 to the group\u2019s starting Profit Factor.',
      'Vendetta: your house has enemies who want you inconvenienced, harmed or dead.'
    ],
    profit: 1,
    woundDie: () => d(5),
    woundText: '2 × Toughness Bonus + 1d5',
    fateTable: [[3, 2], [9, 3], [10, 4]],
    choices: [{
      id: 'nb_peer',
      label: 'Supremely Connected: choose a second Peer',
      options: ['Academics', 'Adeptus Mechanicus', 'Administratum', 'Astropaths', 'Ecclesiarchy',
        'Government', 'Mercantile', 'Military', 'Underworld'].map((p) => ({
          label: p, talents: [`Peer (${p})`]
        }))
    }]
  },
  {
    id: 'fortress',
    name: 'Fortress World',
    blurb: 'Raised behind guns that never cool, on a world that has been under siege '
      + 'longer than anyone can remember. Vigilance came before speech.',
    mods: { per: 5, wp: 5, fel: -5 },
    // Every fortress worlder is drilled in it from childhood. Spelled exactly
    // as the Arch-Militant package spells it, so the two dedupe into one line
    // instead of listing the same skill twice on the dossier.
    skills: ['Secret Tongue (Military) (Int)'],
    traits: [
      'Never Stop Shooting: semi-automatic burst as a Half Action, once per turn. '
        + 'Spend a Fate Point and you may do it twice in a turn.',
      'Bred for War: loyal to a fault and inflexible with it — −5 to all '
        + 'Interaction Skill Tests in civic surroundings.'
    ],
    woundDie: () => d(5) + 1,
    woundText: '2 × Toughness Bonus + 1d5+1',
    // 1-8 gives three Fate Points, 9-10 gives four.
    fateTable: [[8, 3], [10, 4]],
    choices: [{
      id: 'ftw_doctrine',
      label: 'Combat Doctrine',
      options: [
        { label: 'Nerves of Steel', talents: ['Nerves of Steel'] },
        { label: 'Sprint', talents: ['Sprint'] }
      ]
    }]
  },
  {
    id: 'aeldari',
    name: 'Aeldari',
    blurb: 'Born of the elder kin, shaped by millennial tradition and psychic evolution. Every reflex is honed; every wound more fragile.',
    xenos: true,
    mods: { t: -5, ag: 10, per: 5, fel: -5 },
    skills: [
      'Acrobatics', 'Awareness', 'Common Lore (Eldar)',
      'Dodge', 'Forbidden Lore (Xenos)',
      'Speak Language (Eldar, Low Gothic)', 'Silent Move'
    ],
    talents: [
      'Ambidextrous', 'Catfall', 'Heightened Senses (Sight, Hearing)',
      'Leap Up', 'Exotic Weapon Training (Shuriken Pistol)', 'Sprint'
    ],
    traits: [
      'Unnatural Agility (×2): Agility Bonus is doubled for movement, initiative and evasion.',
      'Waystone: a psychically attuned spirit stone absorbs the soul upon death, protecting it from She Who Thirsts.',
      'Matchless Grace: ignore movement penalties for difficult terrain when Running or Charging.',
      'Non-Imperial: −10 on all tests involving Imperial lore, customs or social interactions with non-Xenophile humans.',
      'Speak Not Unto the Alien: −10 to Fellowship tests when interacting with Imperial citizens.',
      'Cybernetic Rejection: each standard Imperial bionic implant inflicts a permanent −10 to Toughness.'
    ],
    woundMult: 1,
    woundDie: () => d(5) + 6,
    woundText: 'Toughness Bonus + 1d5+6',
    fateTable: [[7, 1], [10, 2]]
  },
  {
    id: 'ork',
    name: 'Ork',
    blurb: 'Born of fungal spores and endless war. Nigh-unkillable, terrifying up close, and happy to work for whoever pays in brawls and loot.',
    xenos: true,
    mods: { bs: -10, s: 10, t: 10, ag: -10, int: -10, fel: -10 },
    skills: [
      'Awareness', 'Common Lore (Orks)', 'Intimidate',
      'Speak Language (Ork, Low Gothic)', 'Survival'
    ],
    talents: [
      'Basic Weapon Training (Primitive, Ork)', 'Pistol Weapon Training (Primitive, Ork)',
      'Melee Weapon Training (Primitive, Ork)', 'Furious Assault',
      'Iron Jaw', 'True Grit', 'Crushing Blow'
    ],
    traits: [
      'Unnatural Toughness (×2): Toughness Bonus is doubled when reducing incoming damage.',
      'Size (Hulking): enemies gain +10 to hit the Ork, but base movement is increased by +1.',
      'Iron Jaw: pass a Routine (+10) Toughness Test to automatically shrug off Stun effects.',
      'True Grit: halve critical damage results (rounded down) when taking Critical Damage.',
      'Make Do: can jury-rig any equipment; Imperial weapons gain Unreliable or Inaccurate when handled by Orks.',
      'Non-Imperial: −10 on tests involving Imperial lore, customs or interactions with non-Xenophile humans.',
      'Speak Not Unto the Alien: −10 to Fellowship tests when interacting with Imperial citizens.',
      'Cybernetic Rejection: each Imperial bionic implant inflicts a permanent −10 to Toughness.'
    ],
    woundMult: 1,
    woundDie: () => d(5) + 12,
    woundText: 'Toughness Bonus + 1d5+12',
    fateTable: [[7, 1], [10, 2]]
  },
  {
    id: 'kroot',
    name: 'Kroot',
    blurb: 'Avian hunters shaped by millennia of consuming the genetic essence of the fallen. Their battlefield awareness and wilderness instincts are without equal.',
    xenos: true,
    mods: { s: 5, t: 5, ag: 5, int: -5, per: 10, fel: -10 },
    skills: [
      'Awareness', 'Climb', 'Concealment', 'Dodge',
      'Speak Language (Kroot, Low Gothic)', 'Shadowing', 'Silent Move', 'Survival'
    ],
    talents: [
      'Basic Weapon Training (Universal)', 'Melee Weapon Training (Universal)',
      'Heightened Senses (Sight, Hearing)', 'Fieldcraft'
    ],
    traits: [
      'Unnatural Perception (×2): Perception Bonus is doubled for sensory, tracking and wilderness survival tests.',
      'Eater of Flesh: consuming a defeated foe’s raw flesh allows the Kroot to absorb genetic traits, unlocking Kindred Advances on the career table.',
      'Fieldcraft: +10 to Concealment, Shadowing and Silent Move tests; base movement is doubled in natural wilderness terrain.',
      'Natural Weapons (Beak & Claws): counts as armed unarmed, dealing 1d10 + SB Rending damage.',
      'Non-Imperial: −10 on tests involving Imperial lore, customs or interactions with non-Xenophile humans.',
      'Speak Not Unto the Alien: −10 to Fellowship tests when interacting with Imperial citizens.',
      'Cybernetic Rejection: each Imperial bionic implant inflicts a permanent −10 to Toughness.'
    ],
    woundMult: 1,
    woundDie: () => d(5) + 11,
    woundText: 'Toughness Bonus + 1d5+11',
    fateTable: [[7, 1], [10, 2]]
  },
  {
    id: 'drukhari',
    name: 'Drukhari',
    blurb: 'Raiders from Commorragh who sustain their immortal lives through inflicted suffering. Lethal and graceful, they feed on agony as others breathe air.',
    xenos: true,
    mods: { ws: 5, bs: 5, t: -5, ag: 10, per: 5, fel: -5 },
    skills: [
      'Acrobatics', 'Awareness', 'Common Lore (Dark Eldar)', 'Dodge',
      'Intimidate', 'Speak Language (Dark Eldar, Low Gothic)', 'Pilot (Flyers)', 'Silent Move'
    ],
    talents: [
      'Ambidextrous', 'Catfall', 'Exotic Weapon Training (Splinter Pistol, Splinter Rifle)',
      'Heightened Senses (Sight, Hearing)', 'Leap Up', 'Melee Weapon Training (Universal)', 'Sprint'
    ],
    traits: [
      'Unnatural Agility (×2): Agility Bonus is doubled for movement, initiative and evasion.',
      'Soul Thirst: must regularly witness or inflict pain; doing so restores Fate Points, heals Wounds and wards off decay.',
      'Matchless Grace: ignore movement penalties for difficult terrain when Running or Charging.',
      'Keen Senses: possesses innate Darkvision and Night Vision, ignoring sight penalties in complete darkness.',
      'Non-Imperial: −10 on tests involving Imperial lore, customs or interactions with non-Xenophile humans.',
      'Speak Not Unto the Alien: −10 to Fellowship tests when interacting with Imperial citizens.',
      'Cybernetic Rejection: each Imperial bionic implant inflicts a permanent −10 to Toughness.'
    ],
    woundMult: 1,
    woundDie: () => d(5) + 7,
    woundText: 'Toughness Bonus + 1d5+7',
    fateTable: [[7, 1], [10, 2]]
  },
  {
    id: 'tau',
    name: "T'au",
    blurb: "A Fire Caste soldier of the T'au Empire, far from the Third Sphere. Made by the Tau Character Guide: the T'au roll from their own characteristic bases, begin with one Fate Point, and choose a Classified Competence.",
    xenos: true,
    // The guide's Table 1-1: 2d10 on the T'au's own bases, not on 25. Nothing is
    // added on top; the differences from a human are already in the bases.
    base: TAU_BASE,
    mods: {},
    skills: TAU_STARTING.skills,
    talents: TAU_STARTING.talents,
    traits: TAU_TRAITS,
    woundMult: TAU_WOUND_MULT,
    woundDie: () => d(TAU_WOUND_DIE.die) + TAU_WOUND_DIE.flat,
    woundText: '2 × Toughness Bonus + 1d5+2',
    fateTable: [[10, TAU_FATE]]
  }
];

/* ---------------------------- BIRTHRIGHT ---------------------------- */

const BIRTHRIGHTS = [
  {
    id: 'scavenger',
    name: 'Scavenger',
    blurb: 'A childhood where surviving the day counted as a win.',
    choices: [
      {
        id: 'sc_t', label: 'Talent',
        options: [
          { label: 'Unremarkable', talents: ['Unremarkable'] },
          { label: 'Resistance (Fear)', talents: ['Resistance (Fear)'] }
        ]
      },
      {
        id: 'sc_b', label: 'Bonus',
        options: [
          { label: '+3 Willpower', mods: { wp: 3 } },
          { label: '+3 Agility', mods: { ag: 3 } }
        ]
      },
      {
        id: 'sc_c', label: 'Cost',
        options: [
          { label: '1d5 Corruption', corruption: () => d(5) },
          { label: '1d5 Insanity', insanity: () => d(5) }
        ]
      }
    ]
  },
  {
    id: 'scapegrace',
    name: 'Scapegrace',
    blurb: 'You came up among entertainers, gangers and reclaimators. Survival was a game with prizes.',
    skills: ['Sleight of Hand'],
    choices: [
      {
        id: 'sg_b', label: 'Bonus',
        options: [
          { label: '+3 Intelligence', mods: { int: 3 } },
          { label: '+3 Perception', mods: { per: 3 } }
        ]
      },
      {
        id: 'sg_c', label: 'Cost',
        options: [
          { label: '1d5 Corruption', corruption: () => d(5) },
          { label: '1d5 Insanity', insanity: () => d(5) }
        ]
      }
    ]
  },
  {
    id: 'stubjack',
    name: 'Stubjack',
    blurb: 'Born to violence, paid in Thrones, and content with the arrangement.',
    skills: ['Intimidate'],
    talents: ['Quick Draw'],
    mods: { fel: -5 },
    insanityRoll: () => d(5),
    notes: ['1d5 Insanity Points'],
    choices: [{
      id: 'sj_b', label: 'Combat bonus',
      options: [
        { label: '+5 Weapon Skill', mods: { ws: 5 } },
        { label: '+5 Ballistic Skill', mods: { bs: 5 } }
      ]
    }]
  },
  {
    id: 'creed',
    name: 'Child of the Creed',
    blurb: 'Raised under the stern gaze of the God-Emperor. The clerics are still at your shoulder.',
    talents: ['Unshakeable Faith'],
    mods: { ws: -3 },
    choices: [{
      id: 'cc_b', label: 'Bonus',
      options: [
        { label: '+3 Willpower', mods: { wp: 3 } },
        { label: '+3 Fellowship', mods: { fel: 3 } }
      ]
    }]
  },
  {
    id: 'savant',
    name: 'Savant',
    blurb: 'Apprenticed young to ink, dust and lexmachinery. Learning is the only comfort you trust.',
    mods: { t: -3 },
    choices: [
      {
        id: 'sv_a', label: 'Training',
        options: [
          { label: 'Logic as a trained Basic Skill', skills: ['Logic'] },
          { label: 'Peer (Academic)', talents: ['Peer (Academic)'] }
        ]
      },
      {
        id: 'sv_b', label: 'Bonus',
        options: [
          { label: '+3 Intelligence', mods: { int: 3 } },
          { label: '+3 Fellowship', mods: { fel: 3 } }
        ]
      }
    ]
  },
  {
    id: 'vaunted',
    name: 'Vaunted',
    blurb: 'Years of exhibitions, strange drugs and carefully hidden violence, high above the toiling masses.',
    talents: ['Decadence'],
    mods: { per: -3 },
    corruptionRoll: () => d(5),
    notes: ['1d5 Corruption Points'],
    choices: [{
      id: 'vt_b', label: 'Bonus',
      options: [
        { label: '+3 Agility', mods: { ag: 3 } },
        { label: '+3 Fellowship', mods: { fel: 3 } }
      ]
    }]
  },
  {
    id: 'trooper',
    name: 'Trooper',
    blurb: 'One of the trillions who hold the line. Separated from your regiment by '
      + 'bad orders, worse luck or a bogged-down bureaucracy, and still standing.',
    // Unconditional, unlike the choice-attached rolls elsewhere: the spec
    // applies it to every Trooper.
    insanityRoll: () => d(5),
    notes: ['1d5 Insanity Points'],
    choices: [
      {
        id: 'tr_skill', label: 'Advanced training',
        options: [
          { label: 'Medicae', skills: ['Medicae'] },
          { label: 'Driver (Ground Vehicle)', skills: ['Driver (Ground Vehicle)'] }
        ]
      },
      {
        id: 'tr_bonus', label: 'Bonus',
        options: [
          { label: '+5 Weapon Skill', mods: { ws: 5 } },
          { label: '+5 Ballistic Skill', mods: { bs: 5 } }
        ]
      }
    ]
  }
];

/* ------------------------- LURE OF THE VOID ------------------------- */

const LURES = [
  {
    id: 'tainted',
    name: 'Tainted',
    blurb: 'Declared vile by the holy. The void was the only door left open.',
    choices: [{
      id: 'tn', label: 'Nature of the taint',
      options: [
        { label: 'Mutant', notes: ['Roll once on the Mutations table (Rulebook p.369).'] },
        { label: 'Insane', mods: { t: 3 }, talents: ['Peer (The Insane)'], insanity: () => d(10) + d(10), notes: ['−3 Fellowship or −1 Fate Point (your call at the table)', '2d10 Insanity Points'] },
        { label: 'Deviant Philosophy', mods: { wp: 3 }, talents: ['Enemy (Ecclesiarchy)'] }
      ]
    }]
  },
  {
    id: 'criminal',
    name: 'Criminal',
    blurb: 'The law caught up with you, or nearly did. Distance became a survival strategy.',
    choices: [{
      id: 'cr', label: 'What drove you off-world',
      options: [
        { label: 'Wanted Fugitive', talents: ['Enemy (Adeptus Arbites)', 'Peer (Underworld)'] },
        { label: 'Hunted by a Crime Baron', mods: { per: 3 }, talents: ['Enemy (Underworld)'] },
        { label: 'Judged and Found Wanting', mods: { fel: -5 }, notes: ['One poor-Craftsmanship bionic limb or implant.'] }
      ]
    }]
  },
  {
    id: 'renegade',
    name: 'Renegade',
    blurb: 'You thought something you were not supposed to think, and then said it out loud.',
    choices: [{
      id: 'rn', label: 'Kind of renegade',
      options: [
        { label: 'Recidivist', skills: ['Concealment'], talents: ['Enemy (Adeptus Arbites)', 'Resistance (Interrogation)'] },
        { label: 'Free-thinker (+3 Int)', mods: { int: 3, wp: -3 }, talents: ['Enemy (Ecclesiarchy)'] },
        { label: 'Free-thinker (+3 Per)', mods: { per: 3, wp: -3 }, talents: ['Enemy (Ecclesiarchy)'] },
        { label: 'Dark Visionary', talents: ['Dark Soul'], skills: ['Forbidden Lore (choose one)'], insanity: () => d(5) + 1, notes: ['1d5+1 Corruption or Insanity Points'] }
      ]
    }]
  },
  {
    id: 'duty',
    name: 'Duty Bound',
    blurb: 'You did not choose the void. You were pointed at it and told to go.',
    choices: [{
      id: 'db', label: 'Sworn to',
      options: [
        { label: 'Duty to the Throne', mods: { wp: 3 }, talents: ['Armour of Contempt (if WP 40+)'], notes: ['−10 to Interaction Tests outside the Imperium.'] },
        { label: 'Duty to Humanity (+3 Per)', mods: { per: 3 }, profit: -1 },
        { label: 'Duty to Humanity (+3 Int)', mods: { int: 3 }, profit: -1 },
        { label: 'Duty to Your Dynasty', mods: { t: -3 }, talents: ['Rival (Rogue Trader family)'], profit: 1 }
      ]
    }]
  },
  {
    id: 'zealot',
    name: 'Zealot',
    blurb: 'Faith took you further than reason ever could, and left marks.',
    choices: [{
      id: 'zl', label: 'Mark of faith',
      options: [
        { label: 'Blessed Scars', notes: ['+10 Intimidate, −10 Charm, one poor-Craftsmanship bionic.'] },
        { label: 'Unnerving Clarity', mods: { wp: 5 }, notes: ['−5 Fellowship or 1d10 Insanity Points.'] },
        { label: 'Favoured of the Faithful', mods: { fel: 5, t: -5 }, talents: ['Peer (Ecclesiarchy)'] }
      ]
    }]
  },
  {
    id: 'destiny',
    name: 'Chosen by Destiny',
    blurb: 'Something out there picked you. Nobody has agreed yet on what.',
    choices: [{
      id: 'cd', label: 'Shape of the calling',
      options: [
        { label: 'Seeker of Truth', mods: { wp: -3 }, talents: ['Foresight', 'Enemy (Academics or Ecclesiarchy)'] },
        { label: 'Xenophile', notes: ['+10 Fellowship with aliens, −5 Willpower against alien artefacts and powers.'] },
        { label: 'Fated for Greatness', fate: 1, insanity: () => d(10) + 1, notes: ['+1 Fate Point, 1d10+1 Insanity Points.'] }
      ]
    }]
  }
];

/* ----------------------- TRIALS AND TRAVAILS ----------------------- */

const TRIALS = [
  {
    id: 'press',
    name: 'Press-Ganged',
    blurb: 'Taken, put to work, and never willing to be somebody else\u2019s game piece again.',
    choices: [{
      id: 'pg', label: 'What the service taught you',
      options: [
        { label: 'A new Skill', skills: ['One Skill of the GM\u2019s choosing'] },
        { label: 'A Common Lore', skills: ['Common Lore (choose one)'] }
      ]
    }],
    notes: ['You react violently to being pressed into service again.']
  },
  {
    id: 'calamity',
    name: 'Calamity',
    blurb: 'Something enormous went wrong and you walked out of it.',
    talents: ['Light Sleeper'],
    choices: [{
      id: 'cl', label: 'Inured to Adversity',
      options: [
        { label: 'Hardy', talents: ['Hardy'] },
        { label: 'Nerves of Steel', talents: ['Nerves of Steel'] }
      ]
    }]
  },
  {
    id: 'shiplorn',
    name: 'Ship-Lorn',
    blurb: 'Your vessel died around you. You did not.',
    choices: [{
      id: 'sl', label: 'Against All Odds',
      options: [
        { label: 'Survival Skill', skills: ['Survival'] },
        { label: 'Dark Soul', talents: ['Dark Soul'] }
      ]
    }]
  },
  {
    id: 'darkvoyage',
    name: 'Dark Voyage',
    blurb: 'A passage through the warp that lasted longer than it should have.',
    insanityRoll: () => d(5),
    notes: ['1d5 Insanity Points'],
    choices: [{
      id: 'dv', label: 'Things Man Was Not Meant to Know',
      options: [
        { label: 'A Forbidden Lore', skills: ['Forbidden Lore (choose one)'] },
        { label: 'Resistance (Fear)', talents: ['Resistance (Fear)'] }
      ]
    }]
  },
  {
    id: 'vendetta',
    name: 'High Vendetta',
    blurb: 'A murderous feud that buried your friends and taught you what allies are worth.',
    skills: ['Inquiry'],
    notes: ['Brook No Insult: you answer serious offence with threat and violence unless you pass a Willpower Test.'],
    choices: [{
      id: 'hv', label: 'Blood Will Have Blood',
      options: [
        { label: 'Die Hard', talents: ['Die Hard'] },
        { label: 'Paranoia', talents: ['Paranoia'] }
      ]
    }]
  },
  {
    id: 'handofwar',
    name: 'The Hand of War',
    blurb: 'A campaign of burning hulks and blasted cities. The dead still have faces.',
    notes: ['The Face of the Enemy: −10 to Fellowship Tests when dealing with your sworn foe.'],
    choices: [
      {
        id: 'hw_t', label: 'The Ashes of War',
        options: [
          { label: 'A Weapon Training Talent', talents: ['Weapon Training (choose one)'] },
          { label: 'Leap Up', talents: ['Leap Up'] }
        ]
      },
      {
        id: 'hw_h', label: 'Hatred (your old foe)',
        options: ['Orks', 'Eldar', 'Mutants', 'Chaos worshippers', 'Imperial Guard', 'Imperial Navy', 'Void pirates']
          .map((f) => ({ label: f, talents: [`Hatred (${f})`] }))
      }
    ]
  }
];

/* ---------------------------- MOTIVATION ---------------------------- */

const MOTIVATIONS = [
  // No notes on these two: wounds/fate are applied to the sheet already, and
  // repeating them under "Notes" read as though they were still outstanding.
  { id: 'endurance', name: 'Endurance', blurb: 'You welcome the storm. What does not kill you is a stairway.', wounds: 1 },
  { id: 'fortune', name: 'Fortune', blurb: 'Everything begins and ends with the clink of Thrones.', fate: 1 },
  {
    id: 'vengeance', name: 'Vengeance', blurb: 'You wake from dreams of knives and go looking for the guilty.',
    choices: [{
      id: 'vg', label: 'Hatred',
      options: ['Orks', 'Eldar', 'Mutants', 'Chaos worshippers', 'Heretics', 'Void pirates', 'A rival dynasty']
        .map((f) => ({ label: f, talents: [`Hatred (${f})`] }))
    }]
  },
  {
    id: 'renown', name: 'Renown', blurb: 'The Imperium is uncaring. You intend to be remembered anyway.',
    choices: [{
      id: 'rw', label: 'Talent',
      options: [
        { label: 'Air of Authority', talents: ['Air of Authority'] },
        { label: 'Peer (choose one)', talents: ['Peer (choose one)'] }
      ]
    }]
  },
  {
    id: 'pride', name: 'Pride', blurb: 'Admiration from allies, grudging esteem from foes, and no insult left standing.',
    choices: [{
      id: 'pr', label: 'Reward',
      options: [
        { label: 'An Heirloom Item', notes: ['Roll on Table 1-2: Heirloom Items (Rulebook p.34).'] },
        { label: '+3 Toughness', mods: { t: 3 } }
      ]
    }]
  },
  {
    id: 'prestige', name: 'Prestige', blurb: 'Position, title and the right people knowing your name.',
    choices: [{
      id: 'pg2', label: 'Talent',
      options: [
        { label: 'Talented (choose one)', talents: ['Talented (choose one)'] },
        { label: 'Peer (choose one)', talents: ['Peer (choose one)'] }
      ]
    }]
  }
];

/* ------------------------------ CAREERS ------------------------------ */

const CAREERS = [
  {
    id: 'roguetrader',
    name: 'Rogue Trader',
    blurb: 'Holder of the Warrant of Trade. The dynasty, the ship and the blame are all yours.',
    skills: ['Command (Fel)', 'Commerce (Fel)', 'Charm (Fel)', 'Common Lore (Imperium) (Int)', 'Evaluate (Int)',
      'Literacy (Int)', 'Scholastic Lore (Astromancy) (Int)', 'Speak Language (High Gothic, Low Gothic) (Int)'],
    talents: ['Air of Authority', 'Pistol Weapon Training (Universal)', 'Melee Weapon Training (Universal)'],
    gear: 'Best laspistol or good hand cannon or common plasma pistol; best mono-sword or common power sword; micro-bead, void suit, fine clothing, xeno-pelt cloak, best enforcer light carapace or storm trooper carapace.'
  },
  {
    id: 'archmilitant',
    name: 'Arch-Militant',
    blurb: 'The dynasty\u2019s master of war. Every weapon in the Expanse is a language you speak.',
    skills: ['Common Lore (War) (Int)', 'Dodge (Ag)', 'Intimidate (S)', 'Scholastic Lore (Tactica Imperialis) (Int)',
      'Secret Tongue (Military) (Int)', 'Speak Language (Low Gothic) (Int)'],
    talents: ['Basic Weapon Training (Universal)', 'Pistol Weapon Training (Universal)',
      'Melee Weapon Training (Universal)', 'Thrown Weapon Training (Universal)', 'Sound Constitution (×3)'],
    gear: 'Good hellgun or best hunting rifle or two bolt pistols; a good primitive melee weapon with mono upgrade; micro-bead, void suit, enforcer light carapace, bolt shell keepsake, medikit, manacles.'
  },
  {
    id: 'astropath',
    name: 'Astropath Transcendent',
    blurb: 'Soul-bound and blind, you carry the dynasty\u2019s voice across the warp.',
    skills: ['Awareness (Per)', 'Common Lore (Adeptus Astra Telepathica) (Int)', 'Forbidden Lore (Psykers) (Int)',
      'Invocation (WP)', 'Psyniscience (Per)', 'Scholastic Lore (Cryptology) (Int)', 'Speak Language (High Gothic, Low Gothic) (Int)'],
    talents: ['Pistol Weapon Training (Universal)', 'Heightened Senses (Sound)', 'Psy Rating 2'],
    gear: 'Best laspistol or best stub automatic; best mono-sword or common shock staff; guard flak armour, charm, void suit, micro-bead, psy-focus.'
  },
  {
    id: 'explorator',
    name: 'Explorator',
    blurb: 'Part adventurer, part warrior, part emissary of Mars. The Quest for Knowledge drives you into the dark.',
    featured: true,
    skills: ['Common Lore (Machine Cult, Tech) (Int)', 'Forbidden Lore (Archeotech, Adeptus Mechanicus) (Int)',
      'Literacy (Int)', 'Logic (Int)', 'Speak Language (Explorator Binary, Low Gothic, Techna-Lingua) (Int)',
      'Tech-Use (Int)', 'Trade (Technomat) (Int)'],
    talents: ['Basic Weapon Training (Universal)', 'Melee Weapon Training (Universal)', 'Logis Implant'],
    traits: ['Mechanicus Implants'],
    gear: 'Boltgun or best lasgun or good hellgun; best shock staff or good power axe; enforcer light carapace, void suit, injector, sacred unguents, micro-bead, combi-tool, dataslate. Begins play owning one servo-skull familiar.'
  },
  {
    id: 'missionary',
    name: 'Missionary',
    blurb: 'You carry the Imperial Creed to worlds that have never heard it, whether they asked or not.',
    skills: ['Common Lore (Imperial Creed, Imperium) (Int)', 'Forbidden Lore (Heresy) (Int)', 'Medicae (Int)',
      'Scholastic Lore (Imperial Creed) (Int)', 'Speak Language (High Gothic, Low Gothic) (Int)'],
    talents: ['Basic Weapon Training (Universal)', 'Melee Weapon Training (Universal)', 'Pure Faith', 'Unshakeable Faith'],
    gear: 'Good chainsword or best staff; good flamer or best lasgun; best guard flak armour, Ecclesiarchal robes, aquila pendant, censer.'
  },
  {
    id: 'navigator',
    name: 'Navigator',
    blurb: 'A scion of the Navis Nobilite, born with the third eye. Only a Navigator can steer a ship safely through the warp.',
    skills: ['Common Lore (Navis Nobilite) (Int)', 'Forbidden Lore (Navigators, Warp) (Int)', 'Literacy (Int)',
      'Navigation (Stellar, Warp) (Int)', 'Psyniscience (Per)', 'Scholastic Lore (Astromancy) (Int)',
      'Speak Language (High Gothic, Low Gothic) (Int)'],
    talents: ['Navigator', 'Pistol Weapon Training (Universal)'],
    gear: 'Best hellpistol or good hand cannon; best metal staff, best xeno-mesh armour, Emperor\u2019s tarot deck, silk headscarf, Nobilite signet, micro-bead.',
    notes: [
      'Warp Eye: the third eye allows Warp-sight and is the source of all Navigator Powers. Keeping it concealed requires a silk headscarf or similar covering.',
      'Navigator Mutation: roll d100 at character creation. 01-10 Minor Stigmata, 11-20 Pale Skin, 21-30 Elongated Fingers, 31-40 Enlarged Eyes, 41-50 Distorted Voice, 51-60 Hairlessness, 61-70 Warp Nimbus, 71-80 Unsettling Gaze, 81-90 Unnatural Hunger, 91-00 Additional Eye.',
      'Navigation Phases: Divining the Tides (Psyniscience), Catching the Wind (Navigation +10), Steering the Vessel (Navigation +20), Leaving the Warp (Navigation).'
    ],
    choices: [{
      id: 'nav_lineage',
      label: 'House Lineage',
      options: [
        {
          label: 'Magisterial', mods: { wp: 5, fel: 5 },
          talents: ['Peer (Navis Nobilite)'],
          notes: [
            'Lineage \u2014 Magisterial House: regal bearing, formal training in court politics; +5 WP, +5 Fel.',
            'Magisterial House: starting gear upgraded to Best Craftsmanship where the option exists.',
            'Magisterial House: +10 to the Navigator Mutation roll \u2014 a life sheltered from the void\u2019s worst does not spare the bloodline\u2019s taint.'
          ]
        },
        {
          label: 'Nomad', mods: { per: 5, int: 5 },
          talents: ['Void Accustomed'],
          traits: ['Steady in the Void: +10 to Navigation (Warp) Tests made aboard a ship.'],
          notes: [
            'Lineage \u2014 Nomad House: wanderers of the void, self-sufficient navigators; +5 Per, +5 Int.',
            'Nomad House: \u221210 Fellowship when dealing with planetary nobility \u2014 a life spent in the void leaves little patience for groundling courts.'
          ]
        },
        {
          label: 'Shrouded', mods: { ag: 5, wp: 5 },
          talents: ['Resistance (Psychic Powers)'],
          skills: ['Forbidden Lore (Warp) (Int)'],
          traits: ['Rival (Magisterial Houses): the Magisterial navigator houses regard the Shrouded with open suspicion and rivalry.'],
          notes: ['Lineage \u2014 Shrouded House: secretive and reclusive, strong warp resistance; +5 Ag, +5 WP.']
        },
        {
          label: 'Renegade', mods: { t: 5, per: 5 },
          traits: ['Enemy (Navis Nobilite): the wider Navis Nobilite regards Renegade-lineage Navigators with open hostility.'],
          notes: [
            'Lineage \u2014 Renegade House: outcasts who serve where they must; +5 T, +5 Per.',
            'Renegade House: choose one \u2014 roll an additional time on the Navigator Mutation table, or raise one Novice Warp Eye Power to Adept tier at no XP cost.'
          ]
        }
      ]
    }]
  },
  {
    id: 'seneschal',
    name: 'Seneschal',
    blurb: 'You keep the ledgers, the secrets and the leverage. Especially the leverage.',
    skills: ['Barter (Fel)', 'Commerce (Fel)', 'Common Lore (Underworld) (Int)', 'Deceive (Fel)', 'Evaluate (Int)',
      'Forbidden Lore (Archeotech) (Int)', 'Inquiry (Fel)', 'Literacy (Int)', 'Speak Language (Low Gothic, Trader\u2019s Cant) (Int)'],
    talents: ['Basic Weapon Training (Universal)', 'Pistol Weapon Training (Universal)'],
    gear: 'Best hellpistol or common inferno pistol; best hellgun or common boltgun; xeno-mesh armour, autoquill, dataslate, micro-bead, multikey, two sets of robes, synskin, chrono, cameleoline cloak.'
  },
  {
    id: 'voidmaster',
    name: 'Void-Master',
    blurb: 'Helm, guns and small craft. You fly the thing everyone else merely rides in.',
    skills: ['Common Lore (Imperial Navy, War) (Int)', 'Forbidden Lore (Xenos) (Int)', 'Navigation (Stellar) (Int)',
      'Pilot (Spacecraft, Flyers) (Ag)', 'Scholastic Lore (Astromancy) (Int)', 'Speak Language (Low Gothic) (Int)'],
    talents: ['Pistol Weapon Training (Universal)', 'Melee Weapon Training (Universal)', 'Nerves of Steel'],
    gear: 'Best mono-sword or common power sword; best hand cannon or common bolt pistol; guard flak, micro-bead, void suit, blessed ship token, re-breather, Navy uniform, pict-recorder, vox-caster.'
  },
  {
    id: 'bladedancer',
    name: 'Bladedancer',
    blurb: 'A swift master of the sword who answers a blow by not being where it lands. '
      + 'Every exchange is a step in a figure only you can see the shape of.',
    skills: ['Acrobatics (Ag)', 'Awareness (Per)', 'Carouse (T)', 'Demolition (Int)',
      'Dodge (Ag)', 'Medicae (Int)'],
    talents: ['Melee Weapon Training (Universal)', 'Pistol Weapon Training (Universal)',
      'Ambidextrous', 'Catfall'],
    traits: [
      'Blade Dance: as a Full Action, make one Standard Attack against every enemy within '
        + 'reach, each at \u221210 Weapon Skill. A sword in each hand grants one extra attack.',
      'Death From Above: as a Full Action, leap up to Agility Bonus metres and strike every '
        + 'enemy adjacent on landing for 1d10 + Strength Bonus Impact. Once per encounter, '
        + 'and again each time you fell an enemy.'
    ],
    gear: 'Best mono-sword or good power sword; two mono-swords; enforcer light carapace '
      + 'or synskin, micro-bead, void suit, medikit.',
    notes: [
      'Bladedancer is an archetype from the Rogue Trader CRPG, not a career in the 2009 '
        + 'tabletop rules. Blade Dance and Death From Above are a conversion of its two '
        + 'keystone abilities and are worth agreeing with your GM before play.'
    ]
  },
  {
    id: 'eldarcorsair',
    name: 'Eldar Corsair',
    blurb: 'A void-roaming Aeldari who traded Craftworld order for the stars. Scout, blade and void-skirmisher — xenos path from Into the Storm.',
    skills: [],
    talents: [],
    gear: 'Aeldari Mesh Armour (AP 3); Shuriken Pistol (3 spare magazines); Eldar Power Sword or Shuriken Catapult; Waystone (Spirit Stone); fine mesh robes or void suit.'
  },
  {
    id: 'orkfreebooter',
    name: 'Ork Freebooter',
    blurb: 'A mercenary Ork who fights for profit, glory and the sheer joy of it. Xenos path from Into the Storm.',
    skills: [],
    talents: [],
    gear: 'Heavy Leather Armour (AP 3 body, legs); Choppa; Slugga or Shoota (3 spare magazines); 1d5 Stikkbombs; Shiny Gubbinz.'
  },
  {
    id: 'krootmercenary',
    name: 'Kroot Mercenary',
    blurb: 'A contract hunter and tracker who sells their skills to void-farers. Invaluable in wilderness, barely understood anywhere else. Xenos path from Into the Storm.',
    skills: [],
    talents: [],
    gear: 'Kroot Rifle (with mono-blade attachment); Kroot Leather Armour (AP 2 body, arms, legs); Meat Hook; Shamanic gubbinz and trophies.'
  },
  {
    id: 'drukharibeliever',
    name: 'Drukhari Kabalite Warrior',
    blurb: "A piratical raider from Commorragh who brings the dark city's cruelty to the Koronus Expanse. Xenos path from The Soul Reaver.",
    skills: [],
    talents: [],
    gear: 'Kabalite Armour (AP 4 all); Splinter Rifle or Splinter Pistol; Agoniser or Power Blade; Combat Drug Injector; Dark Silk Void Robes.'
  },
  {
    id: 'taufirewarrior',
    name: TAU_CAREER,
    blurb: "A Fire Caste soldier spreading the Greater Good beyond the Third Sphere. Exceptional at ranged combat and coordinated fire. Xenos path from the Tau Character Guide; its Alternate Career Ranks (Pathfinder, Drone Handler, Battlesuit Pilot) are taken on the advances tab.",
    skills: [],
    talents: [],
    gear: 'Good Pulse Rifle or Good Pulse Carbine; Best Pulse Pistol; 3 Tau Photon Grenades; Tau Combat Armour (AP 6 all); Micro-bead; Translator Unit; Blacksun Filter.',
    // A xenos home skips straight to the career, so this is where the choice is
    // seen. The guide has every T'au Explorer pick one.
    choices: [{
      id: 'tau_competence',
      label: 'Classified Competence',
      options: COMPETENCES.map((c) => ({
        label: c.name,
        traits: [`Classified Competence (${c.name}): ${c.text}`]
      }))
    }]
  },
  {
    id: 'acolyte',
    name: ACOLYTE,
    blurb: 'An Inquisitor\u2019s agent, aboard for reasons the Captain may not have been told. A Background says where you came from and a Role what you do; between them they set your Aptitudes, and those set what each advance costs you. From Dark Heresy 2 and its supplements, on this game\u2019s ranks and the same 500 starting XP as everyone else.',
    skills: ['Literacy', 'Speak Language (Low Gothic)'],
    talents: [],
    // the kit comes with the Background
    gear: '',
    choices: ACOLYTE_CHOICES
  }
];

const STEPS = [
  { id: 'home', label: 'Home World', data: HOME_WORLDS },
  { id: 'birthright', label: 'Birthright', data: BIRTHRIGHTS },
  { id: 'lure', label: 'Lure of the Void', data: LURES },
  { id: 'trials', label: 'Trials', data: TRIALS },
  { id: 'motivation', label: 'Motivation', data: MOTIVATIONS },
  { id: 'career', label: 'Career', data: CAREERS }
];

// The origin catalogue the sheet importer matches names against. Derived from
// STEPS so it cannot drift from the data the builder itself offers.
// exported so scripts/audit-parse.mjs matches sheets against the same option
// names the app does, rather than a copy that can drift
export const SHEET_CATALOG = {
  steps: STEPS.reduce((out, s) => {
    // xenos rides along for the home step: a xenos species IS its whole
    // origin path, so a caller (scripts/audit-parse.mjs) needs to tell that
    // apart from a human sheet legitimately missing steps.
    out[s.id] = s.data.map(({ id, name, xenos }) => (xenos ? { id, name, xenos } : { id, name }));
    return out;
  }, {})
};

const MAGOS_PRESET = {
  name: 'Magos Linus-Theta 7',
  home: 'forge', birthright: 'savant', lure: 'renegade',
  trials: 'calamity', motivation: 'endurance', career: 'explorator',
  choices: { fw_purpose: 'Intelligence', sv_a: 'Logic as a trained Basic Skill', sv_b: '+3 Intelligence', rn: 'Free-thinker (+3 Int)', cl: 'Hardy' },
  // Drop the image at this path in public/ and the preset picks it up; until
  // then the plate falls back to the initial via the img onError handler.
  avatar: '/magos-linus-theta-7.jpg'
};

/* ======================= VOX SYNTHESISER ENGINE ======================= */

const PROFILES = {
  MAGOS: 'MAGOS',
  BANE: 'BANE',
  HAWKING: 'HAWKING'
};

const PROFILE_META = {
  MAGOS: { label: 'Magos', hint: 'Binary-cant vox-caster. Flat, cold, slightly slowed.', pitch: 0.55, rate: 0.8 },
  BANE: { label: 'Bane', hint: 'Deep and resonant behind a gas-mask filter.', pitch: 0.2, rate: 0.85 },
  HAWKING: { label: 'DECtalk', hint: 'Monotone 1980s speech synthesiser.', pitch: 1.0, rate: 0.95 }
};

function useVoxEngine() {
  const audioCtxRef = useRef(null);
  const [activeProfile, setActiveProfile] = useState(PROFILES.MAGOS);
  const [voices, setVoices] = useState([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState(true);

  const [pitch, setPitch] = useState(PROFILE_META.MAGOS.pitch);
  const [rate, setRate] = useState(PROFILE_META.MAGOS.rate);

  useEffect(() => {
    const meta = PROFILE_META[activeProfile];
    if (meta) { setPitch(meta.pitch); setRate(meta.rate); }
  }, [activeProfile]);

  useEffect(() => {
    if (!('speechSynthesis' in window)) { setSupported(false); return; }
    const updateVoices = () => {
      const avail = window.speechSynthesis.getVoices();
      if (!avail.length) return;
      setVoices(avail);
      setSelectedVoiceName((prev) => {
        if (prev && avail.some((v) => v.name === prev)) return prev;
        const preferred = avail.find((v) =>
          v.lang.includes('en') &&
          ['Daniel', 'Arthur', 'Fred', 'Oliver', 'Alex'].some((n) => v.name.includes(n))
        ) || avail.find((v) => v.lang.includes('en')) || avail[0];
        return preferred ? preferred.name : '';
      });
    };
    updateVoices();
    window.speechSynthesis.onvoiceschanged = updateVoices;
    return () => { window.speechSynthesis.onvoiceschanged = null; };
  }, []);

  const getAudioContext = () => {
    if (!audioCtxRef.current) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtxRef.current = new Ctx();
    }
    if (audioCtxRef.current.state === 'suspended') audioCtxRef.current.resume();
    return audioCtxRef.current;
  };

  // Profile-specific transmission chime
  const playVoxChime = (type = 'start') => {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      if (activeProfile === PROFILES.BANE) {
        const bufferSize = Math.floor(ctx.sampleRate * 0.08);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = type === 'start' ? 1800 : 1200;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.07);
        noise.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
        noise.start(now);
      } else if (activeProfile === PROFILES.HAWKING) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(type === 'start' ? 880 : 440, now);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.05);
      } else {
        // MAGOS: a short burst of binary cant chirps
        const steps = type === 'start' ? [1400, 2100, 1700] : [1700, 1100];
        steps.forEach((freq, i) => {
          const t = now + i * 0.055;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freq, t);
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.value = freq;
          filter.Q.value = 6;
          gain.gain.setValueAtTime(0.06, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
          osc.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
          osc.start(t); osc.stop(t + 0.05);
        });
      }
    } catch (e) {
      console.warn('Vox chime unavailable:', e);
    }
  };

  const speak = (text) => {
    if (!('speechSynthesis' in window) || !text || !text.trim()) return;
    window.speechSynthesis.cancel();
    playVoxChime('start');

    const utterance = new SpeechSynthesisUtterance(text);
    const voice = voices.find((v) => v.name === selectedVoiceName);
    if (voice) utterance.voice = voice;
    utterance.pitch = pitch;
    utterance.rate = rate;
    utterance.volume = 1.0;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => { setSpeaking(false); playVoxChime('end'); };
    utterance.onerror = () => setSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  const stop = () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  };

  return {
    speak, stop, speaking, supported,
    activeProfile, setActiveProfile,
    voices, selectedVoiceName, setSelectedVoiceName,
    pitch, setPitch, rate, setRate
  };
}

/* ====================== PANES THAT FAIL ON THEIR OWN ======================
   Each large screen sits in its own error boundary (ErrorBoundary.jsx), so one
   that cannot draw, from a hand-edited or imported record of the wrong shape
   say, shows a short message with Try again and Close instead of blanking the
   whole app, and the rest keeps working. Made once here so each component's
   identity is stable across renders. A caller may pass resetKey (the open
   character's id, for the two that show one) to clear the message when
   another is opened. */
// The four heavy screens are fetched when first opened, not with the page.
const BattleMap = lazyGuarded(() => import('./BattleMap.jsx'), 'the battle map');
const VoidMap = lazyGuarded(() => import('./VoidMap.jsx'), 'the void map');
const VoidPanel = lazyGuarded(() => import('./VoidPanel.jsx'), 'the void panel');
const CodexDialog = lazyGuarded(() => import('./CodexDialog.jsx'), 'the Lore pages');
const MapLibrary = lazyGuarded(() => import('./MapLibrary.jsx'), 'the map library');
const GmPanel = guarded(GmPanelBase, 'the GM tools');
const BridgePanel = guarded(BridgePanelBase, 'the Bridge');
const ShipPanel = guarded(ShipPanelBase, 'the ship');
const RosterDialog = guarded(RosterDialogBase, 'the roster');
const StepPane = guarded(StepPaneBase, 'this step');
const DossierPane = guarded(DossierPaneBase, 'this character sheet');

/* ============================== STYLES ============================== */

const CSS = `
/* ===========================================================
   ROGUE TRADER : ORIGIN PATH COGITATOR — visual layer
   Modelled on the Owlcat CRPG chrome.
   Brass bezels frame regions. Green backlit glass is the surface.
   Rows sit ON the glass. Parchment carries anything you read at
   length. Amber is focus and selection only. Red is refusal.
   =========================================================== */

/* the html/body reset lives in index.html so it also covers the login screen */

.rt-root{
  /* ground */
  --void:#070a08; --ink:#0a0e0b;
  /* backlit glass */
  --panel:#132019; --panel2:#1b2c22; --panel-lit:#22392c; --well:#0a120d;
  --grid:rgba(143,224,168,.045);
  /* worked brass */
  --brass:#8a7442; --brass-lit:#c9a961; --brass-dim:#544728; --brass-deep:#2a2418;
  /* amber — focus and selection ONLY, never body text */
  --gold:#e0b955; --gold-lit:#f4dd94;
  /* phosphor */
  --green:#8fe0a8; --green-dim:#5f9a74;
  /* text on glass */
  --text:#cfdcd2; --bone:#eef4ec; --dim:#8fa596;
  /* parchment */
  --parch:#e7dcbe; --parch-hi:#f2e9d1; --parch-ink:#2b2418; --parch-dim:#6b6047;
  /* refusal */
  --crimson:#a52a1e; --rust:#c0552a; --bad:#e8998b;
  /* the machine speaking — plasma cyan, off the ambient green */
  --vox:#7fe8d8; --vox-deep:#08201d;
  /* the warp gets its own accent so psychic results never read as vox or gold */
  --warp:#b892e6; --warp-deep:#1b1230;

  --display:"Cinzel","Trajan Pro","EB Garamond",Palatino,Georgia,serif;
  --serif:"EB Garamond","Iowan Old Style",Palatino,Georgia,serif;
  --mono:"IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,monospace;

  --graph:repeating-linear-gradient(0deg,var(--grid) 0 1px,transparent 1px 24px),
          repeating-linear-gradient(90deg,var(--grid) 0 1px,transparent 1px 24px);

  background:
    radial-gradient(115% 70% at 50% -5%,#141b14 0%,transparent 58%),
    radial-gradient(90% 60% at 50% 105%,#0f1712 0%,transparent 60%),
    var(--void);
  background-attachment:fixed;
  color:var(--text);min-height:100vh;
  font-family:var(--serif);font-size:16px;line-height:1.5;
  -webkit-font-smoothing:antialiased;
}
.rt-root *{box-sizing:border-box;}
.rt-root ::selection{background:var(--brass);color:var(--bone);}

/* Atmosphere. Vignette only — above everything, inert to the pointer.
   ponytail: scanlines were tried here and read as screen damage, not
   atmosphere. Don't add them back. */
.rt-root::after{
  content:"";position:fixed;inset:0;z-index:100;pointer-events:none;
  background:radial-gradient(135% 90% at 50% 42%,transparent 52%,rgba(0,0,0,.5) 100%);
}

/* Focus. Amber ring; chamfered controls take an inset ring instead,
   because clip-path would shear an outline off. */
.rt-root :focus-visible{outline:2px solid var(--gold);outline-offset:2px;}
.rt-btn:focus-visible,.rt-opt:focus-visible,.rt-step:focus-visible,
.rt-speak:focus-visible,.rt-voxbtn:focus-visible,.rt-reroll:focus-visible{
  outline:none;box-shadow:inset 0 0 0 2px var(--gold);
}

.rt-wrap{max-width:760px;margin:0 auto;padding:0 14px 132px;position:relative;z-index:1;}

/* ========================= THE BEZEL SCREEN =========================
   Brass frame, gothic corner caps, rivet rail, and a pane of backlit
   green glass. Wraps a whole region — never an individual row.
   ponytail: approximated in CSS. The real frames are art assets; drop
   them in as border-image when they exist and delete ::before/::after. */

.rt-screen{position:relative;padding:20px 15px 17px;border-radius:5px;
  background:linear-gradient(180deg,#6a5a36,#3a3120 20%,#272115 80%,#4a3f27);
  box-shadow:
    inset 0 0 0 1px rgba(201,169,97,.4),
    inset 0 0 0 4px rgba(0,0,0,.42),
    0 8px 26px -10px rgba(0,0,0,.85);}
/* the glass */
.rt-screen::before{content:"";position:absolute;inset:9px;border-radius:11px;
  background:
    repeating-linear-gradient(0deg,rgba(0,0,0,.16) 0 1px,transparent 1px 4px),
    radial-gradient(125% 95% at 50% 4%,#22392b 0%,#152319 46%,#0a130e 100%);
  box-shadow:
    inset 0 0 46px rgba(0,0,0,.8),
    inset 0 1px 0 rgba(160,220,180,.12),
    0 0 0 1px rgba(0,0,0,.65);}
/* corner caps + top rivet rail */
.rt-screen::after{content:"";position:absolute;inset:0;pointer-events:none;
  border-radius:5px;
  background:
    radial-gradient(circle,rgba(201,169,97,.5) 0 1.5px,transparent 2px)
      center top 4px/22px 4px repeat-x,
    linear-gradient(135deg,var(--brass) 0 11px,transparent 11px) left top/24px 24px no-repeat,
    linear-gradient(225deg,var(--brass) 0 11px,transparent 11px) right top/24px 24px no-repeat,
    linear-gradient(45deg,var(--brass) 0 9px,transparent 9px) left bottom/20px 20px no-repeat,
    linear-gradient(315deg,var(--brass) 0 9px,transparent 9px) right bottom/20px 20px no-repeat;}
.rt-screen > *{position:relative;z-index:1;}

/* ------------------------------ HEADER ------------------------------ */

/* Fully opaque, and the top padding carries the status-bar inset: the old
   gradient ended at 95% alpha, which let the dossier show through the bar as
   it scrolled past, and without the inset the strip behind an iOS status bar
   is page content rather than header. */
.rt-head{position:sticky;top:0;z-index:20;
  background:linear-gradient(180deg,#101a14 72%,#0f1813);
  border-bottom:1px solid var(--brass-dim);
  padding:calc(11px + env(safe-area-inset-top)) 14px 10px;
  box-shadow:0 10px 26px -18px #000;}
.rt-head::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:1px;
  background:linear-gradient(90deg,transparent,var(--brass-dim) 18%,var(--brass-lit) 50%,var(--brass-dim) 82%,transparent);
  opacity:.85;}
.rt-head-in{max-width:760px;margin:0 auto;display:flex;align-items:center;gap:11px;}

.rt-sigil{width:36px;height:36px;flex:none;display:grid;place-items:center;
  color:var(--brass-lit);
  background:linear-gradient(160deg,#2a2314,#0d1109);
  border:1px solid var(--brass);
  clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);
  box-shadow:inset 0 0 12px rgba(201,169,97,.18);}

.rt-title{font-family:var(--display);font-size:15.5px;font-weight:700;
  letter-spacing:.11em;text-transform:uppercase;margin:0;line-height:1.2;
  color:var(--brass-lit);}
@supports (-webkit-background-clip:text) or (background-clip:text){
  .rt-title{background:linear-gradient(178deg,#f0dcae,var(--brass-lit) 45%,#7c6733);
    -webkit-background-clip:text;background-clip:text;color:transparent;}
}
.rt-sub{font-family:var(--mono);font-size:9.5px;color:var(--green-dim);
  letter-spacing:.2em;margin-top:3px;}

.rt-head-btns{margin-left:auto;flex:none;display:flex;gap:6px;align-items:center;}

/* The burger only exists on phones — see the max-width:699px block. Four
   header buttons are already 280px wide, and with the sigil and title the row
   needs about 613px; a 390px phone has 362px. A psyker Explorator has six
   buttons and needs 650. So below the tablet breakpoint the row becomes a
   panel under the header instead of overflowing it. */
.rt-burger{display:none;margin-left:auto;flex:none;width:40px;height:40px;
  place-items:center;cursor:pointer;
  border:1px solid var(--brass);color:var(--gold-lit);
  background:linear-gradient(180deg,#2a2214,#14100a);
  clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px);}
.rt-burger:hover{filter:brightness(1.3);}
.rt-burger span{display:block;width:17px;height:1.5px;margin:2.5px 0;
  background:currentColor;transition:transform .16s,opacity .16s;}
.rt-burger.open span:nth-child(1){transform:translateY(4px) rotate(45deg);}
.rt-burger.open span:nth-child(2){opacity:0;}
.rt-burger.open span:nth-child(3){transform:translateY(-4px) rotate(-45deg);}
/* Marks which panels are live, so a closed BRIDGE code or an unread vox is
   still visible with the row folded away. */
.rt-burger.live{border-color:var(--gold-lit);
  box-shadow:0 0 0 1px rgba(224,185,85,.35);}
.rt-headbtn{flex:none;font-family:var(--mono);font-size:11px;letter-spacing:.16em;
  padding:9px 13px;cursor:pointer;
  border:1px solid var(--brass);color:var(--gold-lit);
  background:linear-gradient(180deg,#2a2214,#14100a);
  clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px);
  transition:filter .14s;}
.rt-headbtn:hover{filter:brightness(1.3);}

/* the vox is the one cyan thing in the build — it is the machine talking */
.rt-voxbtn{flex:none;font-family:var(--mono);font-size:11px;
  letter-spacing:.16em;padding:9px 13px;cursor:pointer;
  border:1px solid var(--vox);color:var(--vox);
  background:linear-gradient(180deg,#0f3630,#07201c);
  clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px);
  transition:filter .14s;}
.rt-voxbtn:hover{filter:brightness(1.25);}
.rt-voxbtn:active{filter:brightness(.9);}
.rt-voxbtn.live{border-color:var(--gold-lit);color:#161004;
  background:linear-gradient(180deg,var(--gold-lit),var(--gold));
  animation:rt-pulse 1.5s ease-in-out infinite;}
@keyframes rt-pulse{50%{filter:brightness(1.22);}}
/* Generation takes several seconds; the disabled dimming alone reads as broken. */
.rt-picon.busy{animation:rt-pulse 1.1s ease-in-out infinite;opacity:.75;}

/* ---------------------------- STEP RAIL ----------------------------
   Inactive tabs are recessed glass; the active one lifts into a
   parchment cartouche, the way the game's tab bars read. */

.rt-steps{display:flex;gap:6px;overflow-x:auto;padding:12px 0 13px;
  scrollbar-width:none;counter-reset:rtstep;}
.rt-steps::-webkit-scrollbar{display:none;}

.rt-step{flex:none;cursor:pointer;white-space:nowrap;
  font-family:var(--mono);font-size:11.5px;letter-spacing:.05em;
  padding:8px 12px;color:var(--dim);
  border:1px solid var(--brass-dim);
  background:var(--graph),linear-gradient(180deg,var(--panel2),var(--panel));
  clip-path:polygon(7px 0,100% 0,100% calc(100% - 7px),calc(100% - 7px) 100%,0 100%,0 7px);
  transition:color .14s,border-color .14s;}
.rt-step::before{counter-increment:rtstep;content:counter(rtstep,decimal-leading-zero);
  font-size:9px;letter-spacing:.1em;color:var(--brass);margin-right:7px;}
.rt-step .tick{display:none;}          /* the counter carries this now */
.rt-step:hover{color:var(--text);border-color:var(--brass);}
.rt-step.done{color:var(--text);border-color:var(--brass);}
.rt-step.done::before{content:"✓";color:var(--green);}
.rt-step.on{color:var(--parch-ink);border-color:var(--brass-lit);
  background:linear-gradient(180deg,var(--parch-hi),#d6c8a2);
  box-shadow:0 0 18px -5px rgba(242,233,209,.45),inset 0 1px 0 rgba(255,255,255,.5);}
.rt-step.on::before{color:#7d6835;}
.rt-step.na{opacity:.35;cursor:default;pointer-events:none;}
.rt-xenos-skip{padding:32px 0 16px;text-align:center;}
.rt-xenos-skip p{color:var(--subtext);margin-bottom:14px;}
.rt-gender-row{display:flex;gap:8px;margin:8px 0 0;}
.rt-gender-btn{flex:1;padding:8px 0;background:transparent;border:1px solid var(--border);border-radius:4px;color:var(--text);font-family:var(--serif);font-size:14px;cursor:pointer;transition:border-color .15s,background .15s;}
.rt-gender-btn:hover{border-color:var(--gold);}
.rt-gender-btn.active{background:var(--gold);border-color:var(--gold);color:#0d1a0f;font-weight:600;}

/* --------------------------- TYPE SETTING --------------------------- */

.rt-h2{font-family:var(--display);font-size:23px;font-weight:600;
  letter-spacing:.05em;text-transform:uppercase;color:var(--brass-lit);
  margin:2px 0 0;line-height:1.2;
  text-shadow:0 0 26px rgba(201,169,97,.22);}
.rt-h2::after{content:"";display:block;height:1px;margin-top:9px;
  background:linear-gradient(90deg,var(--brass),var(--brass-dim) 45%,transparent);}
.rt-lead{font-size:15px;line-height:1.62;color:var(--dim);margin:11px 0 16px;}

/* ------------------------- OPTION CARDS ON GLASS ------------------------- */

.rt-cards{display:grid;grid-template-columns:1fr;gap:10px;align-items:start;}

/* a card is now a tile resting on the glass, not its own panel */
.rt-card{position:relative;cursor:pointer;padding:13px 14px;
  border:1px solid rgba(138,116,66,.45);
  background:linear-gradient(180deg,rgba(45,72,55,.5),rgba(18,32,24,.55));
  box-shadow:inset 0 1px 0 rgba(201,169,97,.09);
  transition:border-color .14s,background .14s,transform .14s;}
.rt-card:hover{border-color:var(--brass);background:linear-gradient(180deg,rgba(55,88,66,.55),rgba(22,40,29,.6));}
.rt-card:active{transform:translateY(1px);}
.rt-card.sel{border-color:var(--gold);
  background:linear-gradient(180deg,rgba(62,92,68,.6),rgba(26,44,32,.65));
  box-shadow:inset 0 0 0 1px rgba(224,185,85,.2),0 0 26px -10px rgba(224,185,85,.55);}
/* four amber corner ticks from one pseudo-element — eight tiny gradients,
   no extra markup */
.rt-card.sel::before{content:"";position:absolute;inset:-1px;pointer-events:none;
  background:
    linear-gradient(var(--gold),var(--gold)) left    top/15px 1px no-repeat,
    linear-gradient(var(--gold),var(--gold)) left    top/1px 15px no-repeat,
    linear-gradient(var(--gold),var(--gold)) right   top/15px 1px no-repeat,
    linear-gradient(var(--gold),var(--gold)) right   top/1px 15px no-repeat,
    linear-gradient(var(--gold),var(--gold)) left  bottom/15px 1px no-repeat,
    linear-gradient(var(--gold),var(--gold)) left  bottom/1px 15px no-repeat,
    linear-gradient(var(--gold),var(--gold)) right bottom/15px 1px no-repeat,
    linear-gradient(var(--gold),var(--gold)) right bottom/1px 15px no-repeat;}

.rt-card-h{display:flex;align-items:baseline;gap:8px;}
.rt-card-n{font-family:var(--display);font-size:16.5px;font-weight:600;
  letter-spacing:.04em;color:var(--brass-lit);}
.rt-card.sel .rt-card-n{color:var(--gold-lit);}
.rt-card-b{font-size:14.5px;line-height:1.58;color:var(--dim);margin:6px 0 0;}

.rt-mods{display:flex;flex-wrap:wrap;gap:5px;margin-top:10px;}
.rt-mod{font-family:var(--mono);font-size:10.5px;letter-spacing:.06em;
  padding:3px 7px;border:1px solid var(--brass-dim);color:var(--text);
  background:rgba(6,12,8,.55);}
.rt-mod.up{border-color:#2f6b47;color:var(--green);background:rgba(11,28,19,.7);}
.rt-mod.dn{border-color:#6b2a20;color:var(--bad);background:rgba(28,13,10,.7);}

/* expanded detail */
.rt-detail{margin-top:13px;padding-top:13px;
  border-top:1px solid var(--brass-dim);
  box-shadow:0 -2px 0 -1px rgba(201,169,97,.16);}   /* engraved double rule */
.rt-dl{font-size:14px;color:var(--dim);line-height:1.6;margin:0 0 8px;}
.rt-dl b{color:var(--green);font-weight:400;font-family:var(--mono);
  font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;}
.rt-choice-l{font-family:var(--mono);font-size:10.5px;color:var(--gold);
  letter-spacing:.15em;text-transform:uppercase;margin:13px 0 7px;
  display:flex;align-items:center;gap:8px;}
.rt-choice-l::before{content:"//";color:var(--brass);}   /* registry tick */
.rt-choice-l::after{content:"";flex:1;height:1px;
  background:linear-gradient(90deg,var(--brass-dim),transparent);}

.rt-opts{display:flex;flex-wrap:wrap;gap:6px;}
.rt-opt{cursor:pointer;font-family:var(--mono);font-size:12px;padding:7px 11px;
  border:1px solid var(--brass-dim);color:var(--text);background:rgba(6,12,8,.6);
  clip-path:polygon(6px 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%,0 6px);
  transition:border-color .14s,color .14s;}
.rt-opt:hover{border-color:var(--brass);color:var(--bone);}
.rt-opt.on{color:#161004;border-color:var(--gold-lit);
  background:linear-gradient(180deg,var(--gold-lit),var(--gold));}

/* ====================== CHARACTERISTIC SHEET ======================
   Rows on glass: code chip, name, roll, total, delta, bonus, reroll.
   Flex rather than grid so the dossier's shorter row (no roll, no
   reroll) still lines up without a second column definition. */

.rt-sheet{margin-bottom:14px;}

.rt-sheet-h{display:flex;align-items:center;gap:10px;margin:0 2px 6px;
  font-family:var(--display);font-size:11.5px;font-weight:600;
  letter-spacing:.24em;text-transform:uppercase;color:var(--brass-lit);}
.rt-sheet-h::before,.rt-sheet-h::after{content:"";flex:1;height:1px;
  background:linear-gradient(90deg,transparent,var(--brass));}
.rt-sheet-h::after{background:linear-gradient(90deg,var(--brass),transparent);}

.rt-row{display:flex;align-items:center;gap:10px;padding:7px 3px;
  border-bottom:1px solid rgba(143,224,168,.09);}
.rt-row:last-child{border-bottom:0;}
.rt-code{flex:none;width:34px;text-align:center;padding:2px 0;
  font-family:var(--mono);font-size:9.5px;font-weight:500;letter-spacing:.08em;
  color:var(--gold-lit);background:linear-gradient(180deg,#3b3120,#241d11);
  border:1px solid var(--brass-dim);}
.rt-cname{flex:1;min-width:0;font-size:15px;color:var(--text);
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.rt-croll{flex:none;font-family:var(--mono);font-size:10.5px;color:var(--dim);
  opacity:.8;}
.rt-cval{flex:none;min-width:40px;text-align:right;
  font-family:var(--display);font-size:24px;font-weight:600;line-height:1;
  color:var(--green);text-shadow:0 0 20px rgba(143,224,168,.35);}
.rt-delta{flex:none;min-width:40px;font-family:var(--mono);font-size:11px;}
.rt-delta.up{color:var(--green);}
.rt-delta.dn{color:var(--bad);}
/* same footprint as the dice button beside it, so the row ends on a grid */
.rt-cbon{flex:none;width:27px;height:27px;display:grid;place-items:center;
  font-family:var(--mono);font-size:11px;color:var(--brass-lit);
  border:1px solid var(--brass-dim);background:rgba(6,12,8,.6);}
.rt-reroll{flex:none;width:27px;height:27px;cursor:pointer;font-size:13px;line-height:1;
  border:1px solid var(--brass-dim);color:var(--dim);background:rgba(6,12,8,.6);
  transition:color .14s,border-color .14s;}
.rt-reroll:hover{color:var(--gold);border-color:var(--brass);}
.rt-dice{flex:none;width:27px;height:27px;display:grid;place-items:center;cursor:pointer;
  border:1px solid var(--brass-dim);color:var(--green-dim);background:rgba(6,12,8,.6);
  transition:color .14s,border-color .14s;}
.rt-dice svg{width:15px;height:15px;}
.rt-dice:hover{color:var(--green);border-color:var(--brass);}
.rt-dice.on{color:#0d1b12;border-color:var(--green);
  background:linear-gradient(180deg,var(--green),#4f9e70);}
@media (pointer:coarse){
  .rt-dice,.rt-reroll,.rt-cbon{width:38px;height:38px;}
  .rt-dice svg{width:18px;height:18px;}
}

/* ---- test roller, opening under its characteristic ---- */
.rt-roller{margin:0 0 8px;padding:11px 12px;
  border:1px solid var(--brass-dim);border-left:2px solid var(--green-dim);
  background:rgba(6,14,9,.72);}
.rt-wpn{margin:0 0 10px;padding-bottom:8px;border-bottom:1px solid var(--brass-dim);}
.rt-wpn-pick{display:block;margin-bottom:6px;}
.rt-wpn .rt-sel{margin-bottom:6px;}
.rt-wpns{display:grid;grid-template-columns:repeat(auto-fit,minmax(138px,1fr));gap:4px;margin-bottom:8px;}
.rt-wpn-opt{display:flex;flex-direction:column;align-items:flex-start;gap:1px;cursor:pointer;
  padding:6px 8px;text-align:left;font-family:var(--mono);color:var(--text);
  border:1px solid var(--brass-dim);background:rgba(6,12,8,.6);
  transition:color .14s,border-color .14s;}
.rt-wpn-opt b{font-weight:500;font-size:11px;letter-spacing:.03em;}
.rt-wpn-opt span{font-size:10px;letter-spacing:.08em;color:var(--brass-lit);}
.rt-wpn-opt:hover{border-color:var(--brass);color:var(--bone);}
.rt-wpn-opt.bad span{color:var(--bad);}
.rt-wpn-opt.on{color:#161004;border-color:var(--gold-lit);
  background:linear-gradient(180deg,var(--gold-lit),var(--gold));}
.rt-wpn-opt.on span{color:#3d2c06;}
.rt-wpn-opt.on.bad span{color:#6a1d12;font-weight:600;}
.rt-wpn-opt:focus-visible{outline:2px solid var(--green);outline-offset:1px;}
.rt-wpn .rt-btnrow{align-items:center;}
.rt-roller-h{display:flex;align-items:baseline;gap:10px;margin-bottom:9px;}
.rt-roller-t{flex:1;font-family:var(--display);font-size:12px;font-weight:600;
  letter-spacing:.12em;text-transform:uppercase;color:var(--brass-lit);}
.rt-roller-tg{font-family:var(--mono);font-size:9.5px;letter-spacing:.14em;color:var(--dim);}
.rt-roller-tg b{font-size:14px;color:var(--green);margin-left:5px;}

.rt-diffs{display:grid;grid-template-columns:repeat(auto-fit,minmax(84px,1fr));gap:4px;
  margin-bottom:9px;}
.rt-diff{display:flex;flex-direction:column;align-items:center;gap:1px;cursor:pointer;
  padding:5px 4px;font-family:var(--mono);font-size:9px;letter-spacing:.06em;
  color:var(--dim);border:1px solid var(--brass-dim);background:rgba(6,12,8,.6);
  transition:color .14s,border-color .14s;}
.rt-diff span{font-size:10.5px;color:var(--brass-lit);}
.rt-diff:hover{color:var(--text);border-color:var(--brass);}
.rt-diff.on{color:#161004;border-color:var(--gold-lit);
  background:linear-gradient(180deg,var(--gold-lit),var(--gold));}
.rt-diff.on span{color:#3d2c06;}

/* ---- import dialog ---- */
.rt-framer.rt-import{width:min(620px,94vw);}
.rt-import .rt-field{margin-bottom:7px;}
.rt-import-tab{font-size:14px;}
.rt-import-ta{min-height:90px;font-size:11.5px;color:var(--text);}
.rt-import-foot{margin-top:14px;padding-top:12px;border-top:1px solid var(--brass-dim);
  display:flex;justify-content:center;}
.rt-importwarn{margin-bottom:10px;padding:9px 11px;font-size:13px;line-height:1.5;
  border:1px solid var(--brass);border-left:3px solid var(--gold);
  background:rgba(224,185,85,.1);color:var(--text);}
.rt-importwarn p{margin:0 0 4px;}
.rt-importwarn p:last-child{margin-bottom:0;}
.rt-tabs-found{margin:10px 0;}
.rt-import code{font-family:var(--mono);font-size:11px;color:var(--gold-lit);}

/* ---- point-buy characteristics ---- */
.rt-points{margin-top:4px;}
.rt-pointsum{display:flex;align-items:baseline;gap:10px;margin-bottom:9px;}
.rt-pointsleft{font-family:var(--display);font-size:15px;font-weight:600;
  letter-spacing:.06em;color:var(--gold-lit);}
.rt-pointsleft.done{color:var(--green);}
.rt-pointrow{display:flex;align-items:center;gap:8px;padding:6px 3px;
  border-bottom:1px solid rgba(143,224,168,.09);}
.rt-pointrow:last-child{border-bottom:0;}
.rt-pointbase{font-family:var(--mono);font-size:10.5px;color:var(--dim);}
.rt-pointadd{font-family:var(--mono);font-size:11px;min-width:28px;text-align:right;
  color:var(--gold-lit);}
@media (pointer:coarse){.rt-pointrow{padding:9px 3px;}}

/* ---- psychic panel ---- */
/* ------------------------------ VOIDSHIP ------------------------------ */

.rt-headbtn.ship{border-color:var(--green-dim);color:var(--green);}
.rt-headbtn.gm{border-color:var(--rust);color:var(--rust);}
.rt-headbtn.bridge{border-color:var(--vox);color:var(--vox);}
.rt-headbtn.bridge.on{border-color:var(--gold);color:var(--gold-lit);}
.rt-bridgecode{letter-spacing:.22em;font-family:var(--mono);font-size:15px;}
.rt-bridgevitals{flex-basis:auto;margin-top:0;}

/* ---- GM dashboard ---- */
.rt-gmturn{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;
  padding:9px 11px;border:1px solid var(--brass-dim);background:var(--well);}
.rt-gmphase{flex:1;min-width:120px;font-family:var(--display);font-size:16px;
  color:var(--gold-lit);}
.rt-gmvitals{flex-basis:100%;display:flex;flex-wrap:wrap;gap:9px;align-items:center;
  margin-top:5px;font-family:var(--mono);font-size:9.5px;letter-spacing:.1em;
  color:var(--dim);}
.rt-gmvitals b{color:var(--green);font-size:12px;}
/* Corruption reads as a warning past three-quarters, the same threshold
   Population uses for its own manoeuvre penalty in ship.js. Shared by the
   ship vitals strip (a <b>) and the character Corruption/Insanity gauges
   (a .rt-der-v div), so both selectors are listed. */
.rt-corrhot b,.rt-corrhot .rt-der-v{color:var(--crimson) !important;}
.rt-crewchars{font-family:var(--mono);font-size:10.5px;letter-spacing:.06em;
  color:var(--green);margin:3px 0;}
/* The two the GM reaches for, marked so they are findable at a glance in a
   list of eight officers. */
.rt-crewsecret{border-left:2px solid var(--crimson);padding-left:7px;
  color:var(--bad);}
.rt-crewfavour{border-left:2px solid var(--brass);padding-left:7px;
  color:var(--brass-lit);}
.rt-whisper .rt-entry-t{color:var(--vox);font-style:italic;}
.rt-npcseat{flex-basis:100%;display:flex;align-items:center;gap:8px;margin-top:5px;}
.rt-npcseat .rt-sel{flex:1;min-width:0;}
.rt-brewgrid{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0;}
.rt-brewfield{flex:1 1 110px;display:flex;flex-direction:column;gap:3px;}
.rt-brewfield.wide{flex:1 1 100%;}
.rt-gmsync{font-family:var(--mono);font-size:9.5px;letter-spacing:.1em;
  color:var(--dim);}
.rt-gmsync.on{color:var(--vox);}
.rt-gmdead{opacity:.5;}
.rt-gmdead .rt-entry-t{text-decoration:line-through;}
.rt-gmevade{display:flex;align-items:center;gap:4px;cursor:pointer;color:var(--brass-lit);}
.rt-gmmods{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;}
.rt-gmmods label{flex:1 1 120px;display:flex;flex-direction:column;gap:3px;}
.rt-numin{width:100%;padding:8px 9px;font-size:14px;}
.rt-gmlog{list-style:none;margin:0;padding:0;max-height:220px;overflow-y:auto;}
.rt-gmline{font-family:var(--mono);font-size:11px;line-height:1.55;
  padding:6px 8px;margin-bottom:4px;border-left:2px solid var(--brass-dim);
  background:rgba(6,12,8,.5);color:var(--text);}
.rt-gmline.hit{border-left-color:var(--rust);}
.rt-gmline.miss{border-left-color:var(--brass-dim);color:var(--dim);}
.rt-gmline.critical{border-left-color:var(--crimson);color:var(--bad);}
.rt-gmline.event{border-left-color:var(--warp);}
.rt-gmline.phase,.rt-gmline.initiative{border-left-color:var(--gold);color:var(--gold-lit);}

/* Two classes, and width rather than max-width. Both matter, and each was a
   separate bug:
     max-width cannot widen anything, so the 760 first written here never
       applied to a .rt-framer already set to width:min(430px,94vw);
     and .rt-framer is declared LATER in this stylesheet, so a single-class
       .rt-ship ties on specificity and loses on source order.
   Compound selector, so order stops mattering. */
.rt-framer.rt-ship{width:min(1040px,94vw);}
/* The GM dashboard carries rt-ship as well, and the two selectors tie on
   specificity, so this has to come after it to win. */
.rt-framer.rt-gm{width:min(1120px,94vw);}

/* ---- the Inquisition card ---- */
.rt-inq{margin:16px 0 4px;padding-top:12px;border-top:1px solid var(--brass-dim);}
.rt-inq-h{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:baseline;margin:10px 0 6px;
  font-family:var(--display);font-size:15px;color:var(--gold-lit);}
.rt-inq-h span{color:var(--text);}
.rt-inq-stance{font-style:normal;font-family:var(--mono);font-size:10px;letter-spacing:.12em;
  text-transform:uppercase;padding:2px 6px;border:1px solid var(--brass-dim);}
.rt-inq-stance.radical{color:var(--rust);border-color:var(--rust);}
.rt-inq-stance.puritan{color:var(--green);border-color:var(--green-dim);}
.rt-inq-ph{margin:0 0 10px;padding:8px 12px;border-left:2px solid var(--brass-dim);font-size:14px;line-height:1.55;}
.rt-inq-ph ul{margin:0 0 6px;padding-left:18px;}
.rt-inq-ph p{margin:3px 0;}
.rt-inq-src{font-family:var(--mono);font-size:10.5px;letter-spacing:.06em;color:var(--dim);}
.rt-inq-fk{margin:12px 0 0;}
.rt-inq-fk > summary{cursor:pointer;font-family:var(--mono);font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--brass);}
.rt-inq-clue ul{margin-top:2px;}

/* ---- the Lore tab: rules for the whole table ---- */
.rt-headbtn.lore{border-color:var(--gold);color:var(--gold-lit);}
.rt-lorebtn{margin-left:auto;}
.rt-lorebtn + .rt-close{margin-left:0;}
.rt-framer.rt-cx{width:min(820px,94vw);}
.rt-cx .rt-cx-search{margin:2px 0 10px;}
.rt-cx-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px;}
.rt-cx-chip{cursor:pointer;font-family:var(--mono);font-size:11px;letter-spacing:.08em;
  padding:6px 10px;border:1px solid var(--brass-dim);border-radius:3px;
  background:transparent;color:var(--dim);}
.rt-cx-chip:hover{border-color:var(--brass);color:var(--text);}
.rt-cx-chip.on{border-color:var(--gold);color:var(--gold-lit);}
.rt-cx-chip i{font-style:normal;opacity:.6;margin-left:6px;}
.rt-cx-home{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px;margin-bottom:12px;}
.rt-cx-card{text-align:left;cursor:pointer;padding:11px 12px;border:1px solid var(--brass-dim);
  border-radius:3px;background:rgba(255,255,255,.02);color:var(--text);}
.rt-cx-card:hover{border-color:var(--brass);}
.rt-cx-card b{display:block;font-family:var(--display);font-size:15px;font-weight:600;
  color:var(--gold-lit);margin-bottom:3px;}
.rt-cx-card span{display:block;font-size:13px;line-height:1.45;color:var(--dim);margin-bottom:6px;}
.rt-cx-card em{font-style:normal;font-family:var(--mono);font-size:10px;letter-spacing:.1em;color:var(--brass);}
.rt-cx-count{font-family:var(--mono);font-size:11px;letter-spacing:.1em;text-transform:uppercase;
  color:var(--brass);margin:0 0 8px;}
.rt-cx-list{display:grid;gap:8px;margin-bottom:12px;}
.rt-cx-e{padding:10px 12px;border:1px solid var(--brass-dim);border-radius:3px;
  background:rgba(255,255,255,.015);}
.rt-cx-e > summary,.rt-cx-sum{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;}
.rt-cx-e > summary{cursor:pointer;list-style:none;}
.rt-cx-e > summary::-webkit-details-marker{display:none;}
.rt-cx-e > summary::before{content:"▸";color:var(--brass);font-size:11px;}
.rt-cx-e[open] > summary::before{content:"▾";}
.rt-cx-t{font-family:var(--display);font-size:15px;font-weight:600;color:var(--gold-lit);}
.rt-cx-tag{font-family:var(--mono);font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:var(--brass);}
.rt-cx-b{margin:5px 0 0;font-size:14.5px;line-height:1.55;}
.rt-cx-rows{display:grid;grid-template-columns:minmax(90px,max-content) 1fr;gap:4px 14px;
  margin:8px 0 0;font-size:14px;line-height:1.5;}
.rt-cx-rows dt{font-family:var(--mono);font-size:12px;color:var(--brass);padding-top:1px;}
.rt-cx-rows dd{margin:0;}
.rt-cx-note{margin:4px 0 0;}
@media (max-width:560px){
  .rt-cx-rows{grid-template-columns:1fr;gap:0;}
  .rt-cx-rows dt{margin-top:6px;}
  .rt-cx-home{grid-template-columns:1fr;}
}
.rt-shiprow{display:flex;gap:10px;align-items:flex-end;margin-bottom:12px;}
/* A trailing action button sizes to its own label, so stacked rows ended at
   different x — "New" is 67px and "Delete" 90px, which staggered the field
   above by 23px and left their dropdown chevrons visibly out of line. A
   floor makes short labels match; a long one still takes the room it needs. */
.rt-shiprow > .rt-btn{min-width:96px;flex:0 0 auto;}
.rt-shipfield{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;}
.rt-shipfield.sp{flex:0 0 120px;}

/* The three budgets, always visible. Red is the whole point: an illegal ship
   should look illegal while you build it, not when you submit. */
.rt-shipbuds{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;}
.rt-dd{list-style:none;margin:0 0 10px;padding:0;display:grid;grid-template-columns:repeat(5,1fr);gap:6px;}
.rt-dd li{display:flex;flex-direction:column;gap:2px;padding:7px 8px;border:1px solid var(--brass);background:linear-gradient(180deg,#241d0f,#0d1109);font-size:11px;color:var(--dim);}
.rt-dd li.done{border-color:var(--vox);color:var(--bone);}
.rt-dd-n{font-family:var(--mono);font-size:11px;color:var(--vox);}
.rt-dd-t{font-weight:600;letter-spacing:.03em;}
.rt-dd-d{font-size:10.5px;opacity:.85;line-height:1.25;}
.rt-dd-notes p{margin:0 0 4px;}
.rt-dd-notes p:last-child{margin:0;}
@media (max-width:640px){.rt-dd{grid-template-columns:repeat(2,1fr);}}
.rt-shipbud{text-align:center;padding:9px 6px;
  border:1px solid var(--brass);
  background:linear-gradient(180deg,#241d0f,#0d1109);}
.rt-shipbud.over{border-color:var(--crimson);background:linear-gradient(180deg,#2a0f09,#140705);}
.rt-shipbud.over .rt-der-v,.rt-shipbud.over .rt-shipbud-r{color:var(--bad);}
.rt-shipbud-t{font-family:var(--mono);font-size:11px;color:var(--dim);font-weight:400;}
.rt-shipbud-r{font-family:var(--mono);font-size:9.5px;letter-spacing:.1em;
  color:var(--green-dim);margin-top:3px;}

/* Two per row once there is room. Eight essential components stacked one to a
   row in a 1040px dialog is a column of very wide, very short controls. */
.rt-shipsels{display:grid;grid-template-columns:1fr;gap:0 18px;}
@media (min-width:820px){
  .rt-shipsels{grid-template-columns:1fr 1fr;}
}
.rt-shipsel{display:flex;align-items:center;gap:9px;margin-bottom:7px;}
.rt-shipsel-k{flex:0 0 122px;font-family:var(--mono);font-size:10px;
  letter-spacing:.14em;text-transform:uppercase;color:var(--brass-lit);opacity:.85;}
.rt-sel{flex:1;min-width:0;padding:9px 10px;
  font-family:var(--serif);font-size:14.5px;color:var(--bone);
  background:var(--well);border:1px solid var(--brass-dim);}
.rt-sel:focus{outline:none;border-color:var(--gold);}
@media (pointer:coarse){.rt-sel{padding:12px 10px;}}
@media (max-width:480px){
  .rt-shipsel{flex-direction:column;align-items:stretch;gap:4px;}
  .rt-shipsel-k{flex:none;}
}

.rt-headbtn.psy{border-color:var(--warp);color:var(--warp);
  background:linear-gradient(180deg,#241a3a,#120c1e);}
.rt-psypanel{width:min(520px,94vw);
  background:linear-gradient(180deg,#1b1230,#0a0713 60%);
  border-color:var(--warp);}
.rt-psypanel::backdrop{background:rgba(6,3,12,.85);}
.rt-warp-t{color:var(--warp);text-shadow:0 0 20px rgba(184,146,230,.45);}
.rt-warp-k{color:#9a7fd0;}
.rt-warp-v{color:var(--warp);}
.rt-manifest{margin-top:12px;color:var(--warp);border-color:var(--warp);
  background:linear-gradient(180deg,#2c1f4c,#150e26);
  text-shadow:0 0 16px rgba(184,146,230,.5);}

.rt-psyres{margin-top:9px;padding:8px 10px;
  border-left:2px solid var(--brass-dim);background:rgba(0,0,0,.35);opacity:.66;}
.rt-psyres.last{opacity:1;background:rgba(0,0,0,.5);}
.rt-psyres.ok{border-left-color:var(--green);}
.rt-psyres.no{border-left-color:var(--crimson);}
.rt-psyres-h{display:flex;align-items:baseline;gap:9px;}
.rt-psyres-h > b{font-family:var(--display);font-size:19px;font-weight:600;min-width:32px;
  color:var(--bone);}
.rt-psyres.ok .rt-psyres-h > b{color:var(--green);}
.rt-psyres.no .rt-psyres-h > b{color:var(--bad);}
.rt-psyres-o{flex:1;text-align:right;font-family:var(--mono);font-size:10px;
  letter-spacing:.06em;color:var(--text);}

.rt-warpres{margin-top:7px;padding:7px 9px;
  border:1px solid rgba(184,146,230,.4);background:rgba(27,18,48,.6);}
.rt-warpres.perils{border-color:var(--crimson);background:rgba(40,10,10,.55);}
.rt-warpres-k{font-family:var(--mono);font-size:9px;letter-spacing:.14em;
  text-transform:uppercase;color:#9a7fd0;margin-bottom:3px;}
.rt-warpres.perils .rt-warpres-k{color:var(--bad);}
.rt-warpres > b{font-family:var(--display);font-size:13.5px;font-weight:600;
  letter-spacing:.04em;color:var(--warp);}
.rt-warpres.perils > b{color:#f0a08e;}
.rt-warpres > p{margin:4px 0 0;font-size:13px;line-height:1.5;color:var(--text);}

/* ---- Focus Power manifestation, on the Willpower row only ---- */
.rt-psy{margin-bottom:10px;padding:9px 10px;
  border:1px solid var(--brass-dim);border-left:2px solid var(--vox);
  background:rgba(8,32,29,.5);}
.rt-modes{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;}
.rt-mode{cursor:pointer;padding:7px 4px;font-family:var(--mono);font-size:10px;
  letter-spacing:.1em;text-transform:uppercase;
  color:var(--dim);border:1px solid var(--brass-dim);background:rgba(6,12,8,.6);
  transition:color .14s,border-color .14s;}
.rt-mode:hover{color:var(--text);border-color:var(--brass);}
.rt-mode.on{color:#04140f;border-color:var(--vox);
  background:linear-gradient(180deg,var(--vox),#4fb8a6);}
.rt-pushrow{display:flex;align-items:center;gap:6px;margin-top:7px;}
.rt-pushb{width:34px;cursor:pointer;padding:4px 0;
  font-family:var(--mono);font-size:11px;
  color:var(--dim);border:1px solid var(--brass-dim);background:rgba(6,12,8,.6);}
.rt-pushb.on{color:#161004;border-color:var(--gold-lit);
  background:linear-gradient(180deg,var(--gold-lit),var(--gold));}
.rt-psyline{margin:8px 0 0;font-family:var(--mono);font-size:11px;color:var(--text);}
.rt-psyline b{color:var(--vox);font-size:13px;}
.rt-psynote{font-family:var(--mono);font-size:9.5px;letter-spacing:.06em;
  color:var(--dim);margin:4px 0 0;line-height:1.45;}

/* ---- powers tab ---- */
.rt-psyrow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;}
.rt-psyrow .rt-origin-k{margin-right:0;}
.rt-psyval{min-width:26px;text-align:center;font-family:var(--display);
  font-size:20px;font-weight:600;color:#6d5726;}
.rt-powers .rt-psynote{color:var(--parch-dim);}
.rt-discs{margin-top:14px;padding-top:12px;border-top:1px solid rgba(109,87,38,.4);}

/* ---- xp gauge: a running campaign total, stepped rather than retyped ---- */
.rt-xpgauge{padding:9px 8px;
  border:1px solid var(--brass);
  background:linear-gradient(180deg,#241d0f,#0d1109);
  box-shadow:inset 0 1px 0 rgba(201,169,97,.16);}
.rt-xpin{flex:1;min-width:0;text-align:center;padding:4px 2px;
  font-family:var(--display);font-size:19px;font-weight:600;
  color:var(--gold-lit);background:rgba(0,0,0,.4);border:1px solid var(--brass-dim);}
.rt-xpin:focus{outline:none;border-color:var(--gold);}
.rt-xpin::-webkit-outer-spin-button,.rt-xpin::-webkit-inner-spin-button{
  -webkit-appearance:none;margin:0;}
.rt-xpleft{font-family:var(--mono);font-size:9px;letter-spacing:.14em;
  color:var(--green-dim);}
.rt-xpleft.over{color:var(--bad);}
/* the distance to the next rank, so a threshold crossing is visibly coming */
.rt-nextrank{color:var(--dim);letter-spacing:.08em;opacity:.8;}

/* ---- advances tab ---- */
.rt-advsum{margin:0 0 12px;font-size:13.5px;color:var(--parch-dim);}
.rt-advsum b{color:var(--parch-ink);font-weight:600;}
.rt-pack{margin:8px 0 2px;padding:2px 0 2px 11px;border-left:2px solid #8a6f31;}
.rt-acotools{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 10px;align-items:center;}
.rt-acotools .rt-field{flex:1 1 180px;width:auto;min-width:0;padding:8px 11px;font-size:15px;}
.rt-acotools .rt-opts{margin:0;}
.rt-adv-n small{display:block;font-size:12px;line-height:1.35;color:var(--parch-dim);font-weight:400;}
.rt-over{color:var(--crimson);font-weight:600;}
.rt-advrank{margin-bottom:14px;}
.rt-advrank.locked{opacity:.5;}
.rt-altgrant{margin:8px 0 0;padding:7px 10px;border-left:2px solid #8a6f31;font-size:13.5px;line-height:1.5;}

/* ---- the Inquisition panel (LegaturePanel) ---- */
.rt-leg-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:4px 12px;}
.rt-leg-grid label,.rt-leg-full{display:block;}
.rt-leg-k{display:block;font-family:var(--mono);font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;
  color:#6d5726;margin:6px 0 3px;}
.rt-psyrow .rt-leg-k{display:inline;margin:0;}
.rt-leg-k b{color:var(--parch-ink);font-size:12px;}
.rt-leg-in{padding:8px 10px;font-size:15px;margin-bottom:6px;}
.rt-select.rt-leg-narrow{width:auto;max-width:100%;margin-bottom:0;}
.rt-leg-creed{margin:8px 0 10px;padding:7px 10px;border-left:2px solid #8a6f31;font-size:14px;line-height:1.5;color:var(--parch-ink);}
.rt-leg-creed p{margin:3px 0;}
.rt-leg-creed ul,.rt-leg-list{margin:4px 0 6px;padding-left:18px;font-size:13.5px;line-height:1.45;color:var(--parch-ink);}
.rt-leg-stance{font-style:normal;font-family:var(--mono);font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;
  padding:1px 6px;border:1px solid #8a6f31;color:#6d5726;}
.rt-leg-stance.radical{color:var(--crimson);border-color:var(--crimson);}
.rt-leg-fk{margin:0 0 10px;font-size:13.5px;line-height:1.45;color:var(--parch-ink);}
.rt-leg-fk p{margin:3px 0;}
.rt-leg-check{display:flex;gap:7px;align-items:flex-start;margin:3px 0;font-size:13.5px;color:var(--parch-ink);cursor:pointer;}
.rt-psyrow .rt-leg-check{align-items:center;margin:0;}
.rt-leg-contact{padding:8px 0 4px;border-bottom:1px solid rgba(109,87,38,.28);}
.rt-leg-contact.burned{opacity:.55;}
.rt-leg-step{display:inline-flex;align-items:center;gap:6px;}
.rt-leg-step b{min-width:22px;text-align:center;font-family:var(--mono);font-size:12px;color:var(--parch-ink);}
.rt-leg-tag.on{color:#161004;border-color:var(--gold-lit);background:linear-gradient(180deg,var(--gold-lit),var(--gold));}
.rt-leg-more{margin-top:10px;font-size:13.5px;line-height:1.45;color:var(--parch-ink);}
.rt-leg-more > summary{cursor:pointer;font-family:var(--mono);font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#6d5726;}
.rt-leg-more p{margin:5px 0;}
.rt-elite-k{margin:10px 0 6px;font-family:var(--mono);font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--gold);}
.rt-amb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:12px 0;}
.rt-amb-cue{display:flex;flex-direction:column;align-items:flex-start;gap:4px;min-height:64px;padding:10px 12px;
  border:1px solid rgba(212,175,55,.35);background:rgba(10,12,10,.6);color:var(--gold-lit);cursor:pointer;text-align:left;font:inherit;}
.rt-amb-cue:hover{border-color:var(--gold);}
.rt-amb-cue.on{border-color:var(--gold-lit);background:linear-gradient(180deg,rgba(212,175,55,.28),rgba(212,175,55,.1));
  box-shadow:0 0 0 1px rgba(243,201,110,.4) inset;}
.rt-amb-name{font-size:14px;}
.rt-amb-kind{font-family:var(--mono);font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:var(--dim);}
.rt-amb-vol{display:inline-flex;align-items:center;gap:8px;font-family:var(--mono);font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--dim);}
.rt-amb-bs{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:6px 0 12px;font-size:13.5px;color:var(--dim);}
.rt-amb-edit > summary{cursor:pointer;font-family:var(--mono);font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:var(--gold);margin:6px 0;}
.rt-amb-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid rgba(212,175,55,.15);color:var(--dim);}
.rt-amb-row .rt-field{flex:1;min-width:140px;}
.rt-hos-body{display:grid;grid-template-columns:minmax(180px,240px) 1fr;gap:14px;margin-top:12px;}
@media (max-width:760px){.rt-hos-body{grid-template-columns:1fr;}}
.rt-hos-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px;max-height:520px;overflow:auto;}
.rt-hos-item{display:flex;flex-direction:column;align-items:flex-start;gap:2px;width:100%;padding:7px 10px;text-align:left;
  border:1px solid rgba(212,175,55,.25);background:rgba(10,12,10,.5);color:var(--text);cursor:pointer;font:inherit;font-size:14px;}
.rt-hos-item.on{border-color:var(--gold);background:rgba(212,175,55,.14);}
.rt-hos-item.shown{box-shadow:inset 3px 0 0 var(--gold-lit);}
.rt-hos-k{font-family:var(--mono);font-size:9.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--gold);}
.rt-hos-edit{display:flex;flex-direction:column;gap:10px;min-width:0;}
.rt-hos-edit .rt-field{flex:1;min-width:160px;}
.rt-hos-got{flex-direction:column;align-items:stretch;}
/* A handout, dressed as what it is. */
.rt-ho{position:relative;max-width:720px;padding:18px 22px;border:1px solid;line-height:1.5;white-space:normal;}
.rt-ho-head{font-family:var(--mono);font-size:11px;letter-spacing:.2em;margin-bottom:8px;opacity:.85;}
.rt-ho-title{margin:0 0 10px;font-family:var(--display);font-size:18px;letter-spacing:.04em;}
.rt-ho-text{white-space:pre-wrap;font-size:15px;}
/* The handout's body: what it shows beside what it says, wrapping to one
   above the other when the screen is too narrow for both (HandoutView). */
.rt-ho-body{display:flex;flex-wrap:wrap;gap:14px 22px;align-items:flex-start;}
.rt-ho-media{flex:1 1 300px;min-width:0;display:flex;flex-direction:column;align-items:center;gap:10px;}
.rt-ho-words{flex:1 1 260px;min-width:0;display:flex;flex-direction:column;gap:10px;}
.rt-ho-img,.rt-ho-video{display:block;max-width:100%;max-height:420px;margin:0;object-fit:contain;border:1px solid rgba(255,255,255,.18);background:#000;}
.rt-ho-audio{width:100%;min-height:36px;}
/* Handouts on the map (MapHandoutsPanel). */
.rt-mhos{margin-top:18px;}
.rt-mho-edit{display:flex;flex-direction:column;gap:10px;margin-top:10px;padding:12px;border:1px solid var(--brass-dim);}
.rt-mho-edit .rt-field{flex:1;min-width:160px;}
.rt-mho-media{display:flex;flex-wrap:wrap;gap:12px;}
.rt-mho-slot{flex:1 1 200px;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:6px;}
.rt-mho-thumb{max-width:180px;max-height:120px;object-fit:contain;border:1px solid var(--brass-dim);background:#000;}
.rt-mho-gen{display:flex;flex-direction:column;gap:8px;}
.rt-crop{display:flex;flex-direction:column;gap:8px;}
.rt-crop-win{position:relative;overflow:hidden;border:1px solid var(--gold);background:#000;cursor:grab;touch-action:none;}
.rt-crop-win img{position:absolute;max-width:none;user-select:none;pointer-events:none;}
.rt-ho-dataslate{background:repeating-linear-gradient(180deg,rgba(0,0,0,0) 0 2px,rgba(0,0,0,.22) 2px 3px),#07140c;
  border-color:#2f6b45;color:#8fe0a8;font-family:var(--mono);box-shadow:0 0 24px rgba(80,220,140,.12) inset;}
.rt-ho-dataslate .rt-ho-title{font-family:var(--mono);color:#b6f5c9;}
.rt-ho-vox{background:#120d05;border-color:#7a5a1e;color:#f0b44a;font-family:var(--mono);}
.rt-ho-vox .rt-ho-title{font-family:var(--mono);color:#ffd27a;}
.rt-ho-astropath{background:radial-gradient(ellipse at 50% 0%,rgba(140,110,255,.22),rgba(0,0,0,0) 60%),#0b0a18;
  border-color:#5a4aa0;color:#d8d0ff;font-style:italic;}
.rt-ho-astropath .rt-ho-head{font-style:normal;color:#a99cff;}
.rt-ho-pict{background:#050505;border-color:#444;color:#cfcfcf;font-family:var(--mono);}
.rt-ho-pict .rt-ho-img{max-height:560px;filter:contrast(1.05) saturate(.9);}
.rt-ho-missive{background:linear-gradient(180deg,var(--parch-hi),var(--parch));border-color:#6d5726;color:var(--parch-ink);
  font-family:var(--serif);padding-bottom:42px;}
.rt-ho-missive .rt-ho-title{color:#3b2a10;}
.rt-ho-seal{position:absolute;right:20px;bottom:12px;width:34px;height:34px;border-radius:50%;
  background:radial-gradient(circle at 40% 35%,#c0392b,#7b1e14 70%);box-shadow:0 1px 3px rgba(0,0,0,.5);}
.rt-ho.big{max-width:min(92vw,1100px);max-height:88vh;overflow:auto;padding:30px 38px;}
.rt-ho.big .rt-ho-head{font-size:15px;}
.rt-ho.big .rt-ho-title{font-size:30px;}
.rt-ho.big .rt-ho-text{font-size:24px;}
.rt-ho.big .rt-ho-img,.rt-ho.big .rt-ho-video{max-height:62vh;}
.rt-ho.big .rt-ho-words{max-height:66vh;overflow:auto;}
.rt-ho-stage{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;
  background:rgba(2,3,5,.78);padding:4vh 4vw;}
.rt-curtain{position:fixed;inset:0;z-index:80;background:#000;opacity:0;visibility:hidden;pointer-events:none;}
.rt-tonight{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0 10px;padding:9px 12px;
  border:1px solid var(--gold);background:linear-gradient(180deg,rgba(212,175,55,.16),rgba(212,175,55,.05));}
.rt-tonight-at{flex:1 1 320px;font-size:14px;color:var(--text);}
.rt-tonight-at strong{color:var(--gold-lit);}
.rt-tonight-at em{color:var(--dim);}
.rt-scene-list{list-style:decimal;margin:8px 0;padding-left:22px;}
.rt-scene{padding:8px 0 4px;border-bottom:1px solid rgba(212,175,55,.15);}
.rt-scene.live{box-shadow:inset 3px 0 0 var(--gold-lit);padding-left:8px;}
.rt-scene .rt-field{flex:1;min-width:160px;}
.rt-scene-note{width:100%;margin:4px 0;}
.rt-vote{margin:8px 0 12px;padding:10px 12px;border:1px solid rgba(216,180,254,.55);background:rgba(60,30,90,.35);border-radius:6px;}
.rt-vote-scene{font-style:italic;margin:4px 0 8px;}
.rt-vote-choices{display:flex;flex-direction:column;gap:6px;}
.rt-bm-lead{color:#2ecc71 !important;border-color:#2ecc71 !important;box-shadow:inset 0 0 0 2px #2ecc71;}
.rt-morale{margin:6px 0 10px;padding:6px 10px;border-left:3px solid #e67e22;background:rgba(230,126,34,.08);}
.rt-bm-ownquest{margin:4px 0 8px;padding:8px 12px;border-left:4px solid #f1c40f;background:rgba(241,196,15,.06);}
.rt-bm-ownquest .rt-ta{width:100%;margin:2px 0 6px;min-height:0;height:auto;}
.rt-bm-ownquest .rt-field{width:auto;min-width:240px;}
.rt-bm-ownquest-h{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.75;}
.rt-bm-quest{margin:8px 0;padding:10px 14px;border:1px solid rgba(241,196,15,.55);background:rgba(40,32,8,.85);border-radius:6px;}
.rt-bm-quest h4{margin:0;color:#f1c40f;}
.rt-bm-board{border-color:rgba(231,76,60,.6);background:rgba(44,14,10,.85);}
.rt-bm-board h4{color:#ff8a65;}
.rt-bm-board-log{margin:6px 0 6px 18px;padding:0;font-size:13px;opacity:.9;}
.rt-bm-roster{border-color:rgba(255,112,67,.55);}
.rt-bm-roster h4{color:#ff8a65;}
.rt-bm-roster-list{list-style:none;margin:6px 0;padding:0;display:flex;flex-direction:column;gap:4px;font-size:13px;}
.rt-bm-roster-list li{display:flex;flex-wrap:wrap;align-items:center;gap:6px;}
.rt-bm-roster-table{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;padding:1px 6px;border-radius:9px;background:#fff;color:#0b0e14;}
.rt-bm-quest-brief{margin:6px 0;font-size:14px;font-style:italic;}
.rt-bm-quest-goals{list-style:none;margin:6px 0;padding:0;display:flex;flex-wrap:wrap;gap:4px 14px;}
.rt-bm-sprung{margin:8px 0;padding:10px 14px;border:1px solid rgba(200,140,255,.6);background:rgba(40,16,60,.85);
  color:#eadcff;box-shadow:0 0 0 1px rgba(168,85,247,.25) inset;}
.rt-bm-sprung p{margin:0 0 6px;font-size:14px;}
.rt-bm-sprung strong{color:#d8b4fe;}
.rt-bm-scene{margin:4px 0 8px;font-size:15px;font-style:italic;color:#f3e8ff;}
.rt-bm-choices{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px;}
.rt-ho-close{position:absolute;top:14px;right:18px;width:40px;height:40px;border:1px solid rgba(255,255,255,.25);
  background:rgba(0,0,0,.5);color:#ddd;font-size:22px;cursor:pointer;}
.rt-advlist{list-style:none;margin:0;padding:0;}
.rt-adv{display:flex;flex-wrap:wrap;align-items:center;gap:7px;
  padding:6px 2px;border-bottom:1px solid rgba(109,87,38,.28);}
.rt-adv-n{flex:1;min-width:120px;font-size:14.5px;color:var(--parch-ink);}
.rt-adv.owned .rt-adv-n{font-weight:600;}
.rt-adv-c{font-family:var(--mono);font-size:11px;color:#6d5726;min-width:34px;text-align:right;}
.rt-adv-b{flex:none;cursor:pointer;padding:4px 11px;
  font-family:var(--mono);font-size:10px;letter-spacing:.12em;text-transform:uppercase;
  color:#4a3f28;border:1px solid var(--brass);background:rgba(120,98,54,.14);
  transition:background .14s,color .14s;}
.rt-adv-b:hover:not(:disabled){background:rgba(120,98,54,.3);color:var(--parch-ink);}
.rt-adv-b:disabled{opacity:.35;cursor:default;}
.rt-adv.owned .rt-adv-b{border-color:var(--crimson);color:#8a2c1e;
  background:rgba(165,42,30,.12);}
.rt-adv-p{flex-basis:100%;font-family:var(--mono);font-size:9.5px;
  letter-spacing:.05em;color:#8a6f31;}
.rt-adv.blocked .rt-adv-p{color:var(--crimson);}
@media (pointer:coarse){.rt-adv-b{padding:9px 14px;}}

/* conditional modifiers from traits — off by default, applied per test */
.rt-conds{margin-bottom:9px;}
.rt-conds-h{font-family:var(--mono);font-size:9px;letter-spacing:.16em;
  text-transform:uppercase;color:var(--dim);margin-bottom:5px;}
.rt-cond{display:flex;align-items:center;gap:8px;width:100%;text-align:left;
  cursor:pointer;padding:6px 8px;margin-bottom:3px;
  border:1px solid var(--brass-dim);background:rgba(6,12,8,.5);
  transition:border-color .14s,background .14s;}
.rt-cond:hover{border-color:var(--brass);}
.rt-cond.on{border-color:var(--gold);background:rgba(224,185,85,.12);}
.rt-cond-m{flex:none;min-width:30px;text-align:center;padding:1px 4px;
  font-family:var(--mono);font-size:10.5px;
  border:1px solid var(--brass-dim);background:rgba(0,0,0,.35);}
.rt-cond-m.up{color:var(--green);border-color:#2f6b47;}
.rt-cond-m.dn{color:var(--bad);border-color:#6b2a20;}
.rt-cond-w{flex:1;min-width:0;font-size:12.5px;line-height:1.35;color:var(--dim);}
.rt-cond.on .rt-cond-w{color:var(--text);}
.rt-cond-w b{color:var(--brass-lit);font-weight:400;}
@media (pointer:coarse){.rt-cond{padding:10px 8px;}}

.rt-rollbtn{width:100%;cursor:pointer;padding:11px;
  font-family:var(--display);font-weight:700;font-size:12.5px;
  letter-spacing:.18em;text-transform:uppercase;
  color:#0d1b12;border:1px solid var(--green);
  background:linear-gradient(180deg,var(--green),#4a9268);
  clip-path:polygon(9px 0,100% 0,100% calc(100% - 9px),calc(100% - 9px) 100%,0 100%,0 9px);
  transition:filter .14s;}
.rt-rollbtn:hover{filter:brightness(1.12);}
.rt-rollbtn:active{filter:brightness(.9);}

.rt-rolllog{list-style:none;margin:9px 0 0;padding:0;}
.rt-rollr{display:flex;align-items:baseline;gap:9px;padding:5px 7px;margin-bottom:3px;
  border-left:2px solid var(--brass-dim);background:rgba(0,0,0,.3);opacity:.62;}
.rt-rollr.last{opacity:1;background:rgba(0,0,0,.5);}
.rt-rollr.ok{border-left-color:var(--green);}
.rt-rollr.no{border-left-color:var(--crimson);}
.rt-rollr-d{font-family:var(--display);font-size:17px;font-weight:600;min-width:30px;
  color:var(--bone);}
.rt-rollr.ok .rt-rollr-d{color:var(--green);}
.rt-rollr.no .rt-rollr-d{color:var(--bad);}
.rt-rollr-v{font-family:var(--mono);font-size:9.5px;color:var(--dim);}
.rt-rollr-o{flex:1;text-align:right;font-family:var(--mono);font-size:10px;
  letter-spacing:.06em;color:var(--text);}

/* ---- hit resolution: location, damage type, the critical table ---- */
.rt-hit{margin:9px 0 0;padding:10px;border:1px solid var(--brass-dim);
  border-left:2px solid var(--crimson);background:rgba(16,7,6,.6);}
.rt-hit-h{display:flex;align-items:baseline;gap:8px;margin-bottom:8px;
  font-family:var(--mono);font-size:9px;letter-spacing:.16em;
  text-transform:uppercase;color:var(--dim);}
.rt-hit-h b{font-family:var(--display);font-size:12.5px;letter-spacing:.08em;
  text-transform:none;color:var(--brass-lit);}
.rt-hit-h span{margin-left:auto;font-size:9px;color:var(--dim);}
.rt-picks{display:grid;grid-template-columns:repeat(auto-fit,minmax(74px,1fr));gap:4px;
  margin-bottom:7px;}
.rt-pick{cursor:pointer;padding:5px 4px;font-family:var(--mono);font-size:9px;
  letter-spacing:.06em;color:var(--dim);border:1px solid var(--brass-dim);
  background:rgba(6,12,8,.6);transition:color .14s,border-color .14s;}
.rt-pick:hover{color:var(--text);border-color:var(--brass);}
.rt-pick.on{color:#161004;border-color:var(--gold-lit);
  background:linear-gradient(180deg,var(--gold-lit),var(--gold));}
@media (pointer:coarse){.rt-pick{padding:9px 4px;}}
.rt-nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(86px,1fr));gap:6px;
  margin-bottom:8px;}
.rt-num{display:flex;flex-direction:column;gap:2px;font-family:var(--mono);
  font-size:8.5px;letter-spacing:.11em;text-transform:uppercase;color:var(--dim);}
.rt-num input{width:100%;padding:5px 6px;font-family:var(--display);font-size:13px;
  color:var(--bone);border:1px solid var(--brass-dim);background:rgba(0,0,0,.45);}
.rt-num input:focus{outline:none;border-color:var(--gold);}
.rt-hitline{font-family:var(--mono);font-size:10px;line-height:1.5;letter-spacing:.04em;
  color:var(--text);margin:8px 0 7px;}
.rt-hitline b{font-size:12px;color:var(--green);}
.rt-hitline i{font-style:normal;color:var(--bad);}
.rt-critrow{display:flex;gap:8px;padding:5px 7px;margin-bottom:3px;
  border-left:2px solid var(--crimson);background:rgba(0,0,0,.35);}
.rt-critlv{flex:none;min-width:20px;text-align:center;font-family:var(--display);
  font-size:13px;font-weight:600;color:var(--bad);}
.rt-crittx{flex:1;min-width:0;font-size:12.5px;line-height:1.35;color:var(--text);}
.rt-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:7px;}
.rt-chip{padding:2px 6px;font-family:var(--mono);font-size:9.5px;letter-spacing:.06em;
  color:var(--brass-lit);border:1px solid var(--brass-dim);background:rgba(0,0,0,.4);}
.rt-chip.bad{color:#2b0c08;border-color:var(--crimson);
  background:linear-gradient(180deg,#c4483a,var(--crimson));}
.rt-fury{width:100%;cursor:pointer;padding:8px;margin-top:7px;
  font-family:var(--display);font-weight:700;font-size:11px;letter-spacing:.16em;
  text-transform:uppercase;color:#2b0c08;border:1px solid var(--crimson);
  background:linear-gradient(180deg,#c4483a,var(--crimson));transition:filter .14s;}
.rt-fury:hover{filter:brightness(1.12);}

/* ---- the purse: Throne Gelt granted, spent, and on what ---- */
.rt-purse{margin:0 0 12px;padding:10px 11px;
  border:1px solid var(--brass-dim);border-left:2px solid var(--gold);
  background:rgba(16,12,4,.55);}
.rt-purse-h{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;margin-bottom:8px;
  font-family:var(--mono);font-size:9px;letter-spacing:.16em;
  text-transform:uppercase;color:var(--dim);}
.rt-purse-opt{padding:1px 5px;font-size:8px;letter-spacing:.14em;
  color:var(--dim);border:1px solid var(--brass-dim);}
.rt-purse-b{margin-left:auto;font-family:var(--display);font-size:18px;font-weight:600;
  letter-spacing:.04em;color:var(--gold-lit);}
.rt-purse-b.over{color:var(--bad);}
.rt-purse-r{display:flex;flex-wrap:wrap;align-items:flex-end;gap:6px;margin-bottom:8px;}
.rt-purse-r .rt-num{flex:1 1 84px;}
.rt-purse-r .rt-num.wide{flex:2 1 150px;}
.rt-purse-r .rt-btn{flex:0 0 auto;padding:7px 12px;font-size:11px;}
.rt-spends{list-style:none;margin:0;padding:0;}
.rt-spend{display:flex;align-items:baseline;gap:8px;padding:4px 6px;margin-bottom:3px;
  border-left:2px solid var(--brass-dim);background:rgba(0,0,0,.3);}
.rt-spend-n{flex:1;min-width:0;font-size:12.5px;color:var(--text);}
.rt-spend-c{font-family:var(--mono);font-size:10.5px;color:var(--gold-lit);}
.rt-addi.on{color:var(--gold-lit);border-color:var(--gold);
  background:rgba(224,185,85,.12);}
.rt-aug-av{margin:0 0 6px;font-family:var(--mono);font-size:9.5px;letter-spacing:.04em;
  color:var(--brass-lit);}
.rt-aug-req{padding:1px 6px;font-family:var(--mono);font-size:8.5px;letter-spacing:.12em;
  text-transform:uppercase;color:#161004;border:1px solid var(--gold-lit);
  background:var(--gold);}

/* ---- the initiative strip, shared by naval and ground combat ----
   Same widget either side of the airlock: a clock, an Advance, and the order
   with whoever is up marked. The ship's clock is its phase and the ground's
   is its round, which is the only difference. */
.rt-order{flex-basis:100%;display:flex;flex-wrap:wrap;gap:4px;list-style:none;
  margin:6px 0 0;padding:0;counter-reset:rtinit;}
.rt-order-i{display:flex;align-items:baseline;gap:5px;padding:3px 7px;
  font-family:var(--mono);font-size:10px;letter-spacing:.04em;color:var(--dim);
  border:1px solid var(--brass-dim);background:rgba(6,12,8,.55);}
.rt-order-i > span{font-size:11px;color:var(--brass-lit);}
.rt-order-i.pc{border-color:var(--green-dim);color:var(--text);}
.rt-order-i.now{border-color:var(--gold-lit);color:#161004;
  background:linear-gradient(180deg,var(--gold-lit),var(--gold));}
.rt-order-i.now > span{color:#3d2c06;}
.rt-order-i.out{opacity:.4;text-decoration:line-through;}
.rt-tn-parts{display:block;margin-top:3px;font-family:var(--mono);font-size:9.5px;
  letter-spacing:.04em;color:var(--dim);}
.rt-gmtabbody{border-top:1px solid var(--brass);padding-top:12px;}
/* ---- boarding battle map ---- */
.rt-bm-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:8px;}
.rt-bm-bar select{max-width:260px;}
.rt-bm-mode.on{background:var(--brass);color:#2a1d04;border-color:var(--brass);}
.rt-bm-num{display:flex;align-items:center;gap:4px;font-family:var(--mono);
  font-size:10px;letter-spacing:.04em;color:var(--dim);text-transform:uppercase;}
.rt-bm-num input{width:62px;}
.rt-bm-hint{font-size:11px;color:var(--dim);font-style:italic;}
/* THE MAP'S OWN WINDOW FLOATS THE CONTROLS over the deck instead of pushing
   it down.

   That window exists to show the deck, and bringing the toolbars up to change
   one thing shoved it down by their height and shrank it — the table watched
   the map jump about while the GM reached for a setting. Laid over it, the
   deck does not move at all.

   Keyed on the WINDOW and not on full screen. It was full screen alone at
   first, which missed the ordinary case completely: a maximised window is not
   a full-screen one, so the map everybody actually runs still jumped. (The
   check that was supposed to catch this added the full-screen class by hand
   rather than going full screen, so it proved the rule worked and not that it
   applied.) The in-tab map is left in flow, where the page scrolls and
   nothing is being projected. */
.rt-bm-win .rt-bm-opts{position:absolute;top:0;left:0;right:0;z-index:40;
  max-height:72vh;overflow-y:auto;padding:8px 10px 4px;
  background:rgba(4,7,5,.94);border-bottom:1px solid var(--brass);
  box-shadow:0 10px 28px rgba(0,0,0,.6);}

/* The overlay's own picker, for a map run with the toolbars away. Sits beside
   the peek button rather than under it, and is as quiet as that button is:
   what the table should see is the deck, not the GM's controls. */
.rt-bm-aim{position:absolute;top:8px;right:92px;z-index:6;display:flex;gap:6px;
  align-items:center;opacity:.35;transition:opacity .15s;}
.rt-bm-aim:hover,.rt-bm-aim:focus-within{opacity:1;}
.rt-bm-aim select{max-width:190px;}

/* The way back from a clean map: nearly invisible until the pointer finds it,
   so a projector never shows a button. H does the same thing. */
.rt-bm-peek{position:absolute;top:8px;right:18px;z-index:5;opacity:.1;
  transition:opacity .15s;}
.rt-bm-peek:hover,.rt-bm-peek:focus{opacity:1;}
/* ---- the toolbar's icon buttons ---- */
.rt-ico{display:block;flex:0 0 auto;}
.rt-ico-btn{position:relative;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;
  width:34px;height:34px;padding:0;color:var(--gold-lit);border:1px solid var(--brass-dim);
  background:linear-gradient(180deg,var(--panel-lit),var(--panel));
  transition:color .14s,border-color .14s,filter .14s;}
.rt-ico-btn:hover:not(:disabled){border-color:var(--brass-lit);color:var(--bone);filter:brightness(1.2);}
.rt-ico-btn.on{background:var(--brass);color:#2a1d04;border-color:var(--brass);}
.rt-ico-btn:disabled{opacity:.3;cursor:default;}
.rt-ico-btn:focus-visible{outline:none;box-shadow:inset 0 0 0 2px var(--gold);}
.rt-ico-text{width:auto;min-width:50px;padding:0 6px;font-family:var(--mono);font-size:11px;letter-spacing:.04em;}
/* The icon's name under the pointer. Hidden with visibility rather than
   display so it keeps a box the button can measure before anyone sees it;
   --tip-shift is how far it had to move to stay inside the window. */
.rt-ico-tip{position:absolute;top:calc(100% + 6px);left:50%;
  transform:translateX(calc(-50% + var(--tip-shift,0px)));
  z-index:30;width:max-content;max-width:220px;padding:4px 7px;
  font-family:var(--mono);font-size:10.5px;line-height:1.35;letter-spacing:.03em;
  text-transform:none;text-align:center;white-space:normal;color:var(--bone);
  background:var(--ink);border:1px solid var(--brass);
  box-shadow:0 4px 10px rgba(0,0,0,.55);
  opacity:0;visibility:hidden;pointer-events:none;transition:opacity .12s;}
.rt-ico-btn:hover .rt-ico-tip,
.rt-ico-btn:focus-visible .rt-ico-tip{opacity:1;visibility:visible;}
/* A greyed icon is the one most worth naming — "why can I not press this?" —
   and the browser's own tooltip never answers, because a disabled control
   gets no mouse events. The style engine still paints :hover, so the name
   appears; the script that keeps a tooltip inside the window does NOT run,
   so these hang off the button's left edge rather than its middle, which is
   where there is room for them to open. */
.rt-ico-btn:disabled .rt-ico-tip{left:0;transform:none;}
/* Except in the right-click menu, which scrolls: a tooltip hanging below its
   button would be clipped by the menu's own edge, so those icons keep the
   browser's own tooltip. */
.rt-bm-menu .rt-ico-tip{display:none;}
.rt-bm-top{row-gap:6px;}
.rt-bm-group{display:flex;flex-wrap:wrap;gap:3px;align-items:center;padding-right:8px;
  border-right:1px solid var(--brass-dim);}
.rt-bm-group:last-of-type{border-right:0;}
.rt-bm-toolname{display:inline-flex;align-items:center;gap:6px;font-family:var(--display);
  font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--brass-lit);}
/* ---- the void chart ---- */
.rt-vm{display:flex;flex-direction:column;gap:6px;}
.rt-vm.full{position:fixed;inset:0;z-index:50;background:var(--void);padding:8px;}
.rt-vm-bar{display:flex;flex-wrap:wrap;gap:4px;align-items:center;}
.rt-vm-sep{width:1px;height:22px;background:var(--brass-dim);margin:0 4px;}
.rt-vm-scale{font-family:var(--mono);font-size:11px;color:var(--dim);}
.rt-vm-fightbar{margin-left:auto;display:inline-flex;flex-wrap:wrap;align-items:center;gap:8px;}
.rt-vm-turn{font-family:var(--mono);font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--gold-lit);}
.rt-vm-bar .rt-btn{padding:5px 12px;font-size:11px;min-height:0;line-height:1.3;}
/* In its own window the chart is the window: the stage and the panel take its
   whole height, and the panel scrolls inside it. */
.rt-vm.win{height:calc(100vh - 20px);}
.rt-vm.win .rt-vm-body{flex:1 1 auto;min-height:0;flex-wrap:nowrap;align-items:stretch;}
.rt-vm.win .rt-vm-stage{height:auto;min-height:0;}
.rt-vm.win .rt-vm-side{height:auto;}
.rt-vm-tabs{display:flex;gap:4px;position:sticky;top:0;z-index:2;background:var(--void);padding-bottom:4px;}
.rt-vm-tab{flex:1;padding:6px 8px;font-family:var(--display);font-size:11px;letter-spacing:.12em;text-transform:uppercase;
  background:var(--panel);border:1px solid var(--brass-dim);color:var(--dim);cursor:pointer;}
.rt-vm-tab.on{color:var(--bone);border-color:var(--gold);background:var(--panel-lit);}
.rt-vm-strike{display:flex;flex-direction:column;gap:4px;padding:6px 0;border-top:1px solid rgba(160,190,230,.15);font-size:12.5px;}
.rt-vm-strikeact{display:flex;gap:6px;align-items:center;}
.rt-vm-strikeact .rt-sel{flex:1;font-size:12.5px;padding:3px 6px;min-height:0;}
.rt-vm-mover{display:flex;flex-direction:column;gap:5px;padding-top:6px;border-top:1px solid rgba(160,190,230,.18);}
/* Generate a picture for under a map, and bring it to life (GenerateFloor.jsx). */
.rt-vm-noships{color:#ffcf8a;}
/* The ship plan (ShipPlan.jsx): a cutaway inked in white on black. */
.rt-plan{display:flex;flex-direction:column;gap:8px;}
.rt-plan-title{display:flex;flex-wrap:wrap;align-items:baseline;gap:10px;font-family:var(--display);font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:var(--bone);}
.rt-plan-tally{font-family:var(--mono);font-size:11px;letter-spacing:.04em;text-transform:none;color:var(--dim);}
.rt-plan-svg{width:100%;height:auto;display:block;background:#020305;border:1px solid var(--brass-dim);}
.rt-plan-room{cursor:pointer;outline:none;}
.rt-plan-room:hover rect:first-of-type,.rt-plan-room:focus-visible rect:first-of-type{stroke:#f5c542;stroke-width:2.4;}
.rt-plan-room.filler .rt-plan-label{fill:#7d8794;font-style:italic;}
.rt-plan-label{fill:#e8ecf2;font-family:var(--serif, Georgia, serif);pointer-events:none;}
.rt-plan-tag{font-family:var(--mono);letter-spacing:.08em;pointer-events:none;}
.rt-plan-fire{animation:rt-plan-flicker 1.3s ease-in-out infinite alternate;pointer-events:none;}
@keyframes rt-plan-flicker{from{opacity:.55;}to{opacity:.95;}}
@media (prefers-reduced-motion: reduce){.rt-plan-fire{animation:none;opacity:.8;}}
.rt-plan-legend{display:flex;flex-wrap:wrap;gap:12px;align-items:center;font-size:12px;color:var(--dim);}
.rt-plan-legend span{display:inline-flex;align-items:center;gap:5px;}
.rt-plan-legend i{display:inline-block;width:14px;height:10px;border:1px solid #e8ecf2;}
.rt-plan-legend i.fire{background:radial-gradient(#ffbe50,#ff3c14);border-color:#ffb15a;}
.rt-plan-hint{margin-left:auto;font-style:italic;}
.rt-plan-card{border:1px solid var(--brass-dim);background:var(--panel);padding:10px 12px;display:flex;flex-direction:column;gap:6px;}
.rt-plan-card-h{font-family:var(--display);font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:var(--gold-lit);}
.rt-plan-sub{margin:0;font-size:13px;color:var(--dim);}
.rt-plan-actions{display:flex;flex-wrap:wrap;gap:6px;}
.rt-plan-modes{margin-left:auto;display:inline-flex;gap:4px;}
.rt-plan-modes .rt-btn,.rt-plan-size .rt-btn{padding:4px 10px;font-size:11px;min-height:0;}
.rt-plan-edit{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;}
.rt-plan-edit label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--dim);}
.rt-plan-size{display:inline-flex;gap:6px;align-items:center;}
.rt-plan-layout{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:8px 10px;border:1px dashed var(--brass-dim);}
.rt-plan-add{display:inline-flex;flex-wrap:wrap;gap:6px;align-items:center;flex:1 1 360px;}
.rt-plan-add .rt-field{flex:1 1 200px;}
.rt-plan-chip{background:none;border:1px solid var(--brass-dim);color:var(--bone);padding:2px 8px;margin:0 3px;cursor:pointer;font-size:12px;}
/* Named areas on the battle map (BattleMap.jsx, areas.js). */
.rt-area-swatches{display:inline-flex;gap:4px;align-items:center;}
.rt-area-swatch{width:20px;height:20px;border:1px solid rgba(255,255,255,.35);cursor:pointer;padding:0;}
.rt-area-swatch.on{outline:2px solid var(--bone);outline-offset:1px;}
.rt-area-card{border:1px solid;border-left-width:4px;padding:8px 10px;display:flex;flex-direction:column;gap:6px;background:rgba(4,6,10,.5);}
.rt-genfloor{display:flex;flex-direction:column;gap:6px;margin-top:10px;padding-top:8px;border-top:1px solid var(--brass-dim);}
.rt-genfloor-h{font-family:var(--display);font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--gold-lit);}
.rt-genfloor-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;}
.rt-genfloor textarea.rt-field,.rt-genfloor input.rt-field{width:100%;box-sizing:border-box;}
.rt-vm-sides{display:flex;flex-wrap:wrap;align-items:center;gap:8px;}
.rt-vm-warns{margin:6px 0;padding-left:16px;color:#ffb38a;font-size:13px;}
.rt-vm-body{display:flex;gap:8px;align-items:flex-start;flex-wrap:wrap;}
.rt-vm-stage{position:relative;flex:1 1 560px;min-width:300px;height:min(66vh,680px);
  min-height:360px;background:#03050a;border:1px solid var(--brass-dim);overflow:hidden;}
.rt-vm.full .rt-vm-stage{height:calc(100vh - 62px);}
.rt-vm-canvas{position:absolute;left:0;top:0;touch-action:none;outline:none;display:block;}
.rt-vm-canvas:focus-visible{box-shadow:inset 0 0 0 2px var(--gold);}
.rt-vm-badges{position:absolute;left:8px;bottom:8px;display:flex;gap:4px;flex-wrap:wrap;
  pointer-events:none;max-width:70%;}
.rt-vm-badge{font-family:var(--mono);font-size:10px;letter-spacing:.04em;padding:2px 6px;
  background:rgba(8,14,12,.78);border:1px solid var(--brass-dim);color:var(--dim);}
.rt-vm-badge.warn{color:#f3c97a;border-color:#8a6a2c;}
.rt-vm-live{position:absolute;right:8px;top:8px;padding:5px 8px;font-family:var(--mono);
  font-size:11px;background:rgba(8,14,12,.88);border:1px solid var(--brass);color:var(--bone);
  pointer-events:none;}
.rt-vm-side{flex:0 1 300px;min-width:240px;display:flex;flex-direction:column;gap:8px;
  height:min(66vh,680px);overflow-y:auto;}
.rt-vm.full .rt-vm-side{height:calc(100vh - 62px);}
.rt-vm-card{padding:8px 10px;background:var(--panel);border:1px solid var(--brass-dim);}
.rt-vm-h{font-family:var(--display);font-size:13px;letter-spacing:.08em;color:var(--bone);}
.rt-vm-sub{font-size:11px;color:var(--dim);margin:2px 0 4px;}
.rt-vm-p{font-size:12px;margin:4px 0;line-height:1.4;}
.rt-vm-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0;}
.rt-vm-grid label,.rt-vm-wide{display:flex;flex-direction:column;gap:2px;font-family:var(--mono);
  font-size:10px;letter-spacing:.04em;color:var(--dim);text-transform:uppercase;}
.rt-vm-grid .rt-vm-wide{grid-column:1 / -1;}
.rt-vm-wide{margin:4px 0;}
.rt-vm-num{width:100%;}
.rt-vm-grid .rt-field,.rt-vm-grid .rt-sel,.rt-vm-wide .rt-field,.rt-vm-wide .rt-sel{font-size:13px;padding:4px 6px;min-height:0;}
.rt-vm-row{display:flex;gap:4px;grid-column:1 / -1;}
.rt-vm-shots{list-style:none;margin:4px 0 0;padding:0;display:flex;flex-direction:column;gap:3px;}
.rt-vm-shot{display:grid;grid-template-columns:1fr auto;gap:0 8px;width:100%;text-align:left;
  padding:4px 7px;background:var(--well);border:1px solid var(--brass-dim);color:var(--text);
  cursor:pointer;font:inherit;font-size:12px;}
.rt-vm-shot:hover{border-color:var(--brass-lit);}
.rt-vm-shot.on{border-color:var(--gold);background:var(--panel-lit);}
.rt-vm-shot.bad .rt-vm-note{color:#e58a7a;}
.rt-vm-dist{font-family:var(--mono);font-size:11px;color:var(--gold-lit);}
.rt-vm-note{grid-column:1 / -1;font-size:10.5px;color:var(--dim);}
.rt-vm-shotcard{margin-top:8px;padding:6px 8px;background:var(--well);border:1px solid var(--gold);
  font-size:12px;display:flex;flex-direction:column;gap:2px;}
.rt-vm-shotcard .bad{color:#e58a7a;}
.rt-vm-shotcard button{margin-top:4px;align-self:flex-start;}
.rt-vm-add{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;}
/* ---- the chart's controls hidden, its menu, its questions ---- */
.rt-vm.clean .rt-vm-bar,.rt-vm.clean .rt-vm-side{display:none;}
.rt-vm.clean .rt-vm-stage{flex-basis:100%;}
.rt-vm-peek{position:absolute;top:8px;right:8px;z-index:6;width:30px;height:30px;padding:0;
  display:inline-flex;align-items:center;justify-content:center;cursor:pointer;
  color:var(--gold-lit);background:rgba(8,14,12,.8);border:1px solid var(--brass-dim);
  opacity:.12;transition:opacity .15s;}
.rt-vm-peek:hover,.rt-vm-peek:focus{opacity:1;}
.rt-vm-menu{position:absolute;z-index:7;width:244px;max-height:calc(100% - 8px);overflow-y:auto;
  padding:5px;background:var(--panel);border:1px solid var(--brass);
  box-shadow:0 8px 28px rgba(0,0,0,.6);font-size:12.5px;color:var(--text);}
.rt-vm-menu-h{font-family:var(--display);font-size:10px;letter-spacing:.14em;text-transform:uppercase;
  color:var(--brass-lit);padding:2px 6px 4px;}
.rt-vm-menu-item{display:flex;align-items:center;gap:6px;width:100%;text-align:left;padding:5px 7px;
  background:transparent;border:1px solid transparent;color:var(--text);cursor:pointer;font:inherit;}
.rt-vm-menu-item:hover{background:var(--panel-lit);border-color:var(--brass-dim);}
.rt-vm-menu-item kbd{margin-left:auto;font-family:var(--mono);font-size:10px;color:var(--dim);}
.rt-vm-menu-tick{display:inline-block;width:14px;text-align:center;flex:0 0 auto;color:var(--gold-lit);}
.rt-vm-menu-sep{height:1px;margin:4px 2px;background:var(--brass-dim);}
.rt-vm-menu-group{padding:2px 4px 4px;}
.rt-vm-menu-gh{font-family:var(--mono);font-size:10px;letter-spacing:.06em;text-transform:uppercase;
  color:var(--dim);margin:2px 0 3px;}
.rt-vm-menu-chips{display:flex;flex-wrap:wrap;gap:3px;}
.rt-vm-menu-chips button{padding:3px 7px;font:inherit;font-size:11.5px;cursor:pointer;
  background:var(--well);color:var(--text);border:1px solid var(--brass-dim);}
.rt-vm-menu-chips button:hover{border-color:var(--brass-lit);background:var(--panel-lit);}
.rt-vm-askwrap{position:absolute;inset:0;z-index:9;display:flex;align-items:center;
  justify-content:center;padding:12px;background:rgba(3,5,4,.72);}
.rt-vm-ask{width:min(420px,100%);padding:14px 16px;background:var(--panel);
  border:1px solid var(--brass);box-shadow:0 18px 50px rgba(0,0,0,.7);outline:none;}
.rt-vm-ask h4{margin:0 0 8px;font-family:var(--display);font-size:13px;letter-spacing:.1em;
  text-transform:uppercase;color:var(--gold-lit);}
.rt-vm-ask p{margin:0 0 12px;font-size:13px;line-height:1.5;color:var(--text);}
.rt-vm-askrow{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;}
.rt-vm-gun{margin-top:8px;padding-top:6px;border-top:1px solid var(--brass-dim);
  display:flex;flex-direction:column;gap:6px;}
.rt-vm-gunrow{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;}
.rt-vm-gunrow label{display:flex;flex-direction:column;gap:2px;font-family:var(--mono);
  font-size:10px;text-transform:uppercase;letter-spacing:.04em;color:var(--dim);}
.rt-vm-gunrow .rt-field{font-size:13px;padding:3px 6px;min-height:0;}
.rt-vm-tn{display:flex;flex-direction:column;gap:1px;font-size:12px;}
.rt-vm-tn b{color:var(--gold-lit);font-size:14px;}
.rt-vm-tn span{font-family:var(--mono);font-size:10.5px;color:var(--dim);}
.rt-vm-btns{display:flex;flex-wrap:wrap;gap:4px;}
.rt-vm-gunlog{list-style:none;margin:2px 0 0;padding:0;display:flex;flex-direction:column;gap:3px;
  max-height:170px;overflow-y:auto;}
.rt-vm-gunlog li{font-size:11.5px;line-height:1.4;padding:3px 6px;background:var(--well);
  border-left:3px solid var(--brass-dim);color:var(--text);}
.rt-vm-gunlog li.hit{border-left-color:#e5574f;}
.rt-vm-gunlog li.soak{border-left-color:#6bd08f;}
.rt-vm-gunlog li.miss{border-left-color:var(--dim);color:var(--dim);}
.rt-vm-gunlog li.critical{border-left-color:#ffbf47;color:#f3d28a;}
.rt-vm-pins{margin:6px 0 2px;}
.rt-vm-fan{margin:6px 0 2px;}
.rt-readylist{list-style:none;margin:4px 0 8px;padding:0;}
.rt-hazdesk{margin:8px 0;}
.rt-hazchips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;}
.rt-hazchip{background:transparent;border:1px solid rgba(201,168,92,0.35);color:#cbb98a;padding:3px 9px;font:inherit;font-size:12px;cursor:pointer;}
.rt-hazchip.on{background:rgba(255,107,44,0.18);border-color:#ff6b2c;color:#ffd8c2;}
.rt-hazprompts .rt-entry.bad .rt-entry-c{color:#ff8a6a;}
.rt-hazprompts .rt-entry.ok .rt-entry-c{color:#6bd08f;}
.rt-readylist li{display:flex;gap:8px;align-items:baseline;padding:3px 0;border-bottom:1px solid rgba(201,168,92,0.12);opacity:0.75;}
.rt-readylist li.done{opacity:1;}
.rt-readylist .rt-entry-c{margin-left:auto;}
.rt-readymark{width:1.2em;text-align:center;color:#c9a85c;}
.rt-readylist li.done .rt-readymark{color:#6bd08f;}
.rt-vm-terrain{margin:4px 0 6px;padding-left:16px;font-size:12px;line-height:1.35;color:#d9c79a;}
.rt-vm-weather{margin:6px 0;}
.rt-vm-wx{font-size:12px;line-height:1.4;margin:6px 0;padding:6px 8px;border-left:2px solid rgba(160,190,230,0.3);}
.rt-vm-wx.on{border-left-color:#ff9a3c;background:rgba(255,154,60,0.07);}
.rt-vm-terrain li{margin:2px 0;}
.rt-vm-chipbtn{padding:3px 8px;font:inherit;font-size:11.5px;cursor:pointer;color:var(--text);
  background:var(--well);border:1px solid var(--brass-dim);}
.rt-vm-chipbtn.on{background:var(--panel-lit);color:var(--gold-lit);}
.rt-vm-saved{list-style:none;margin:6px 0 0;padding:0;display:flex;flex-direction:column;gap:3px;}
.rt-vm-saved li{display:flex;gap:4px;align-items:stretch;}
.rt-vm-saved li.on .rt-vm-open{border-color:var(--gold);background:var(--panel-lit);}
.rt-vm-saved .rt-ico-btn{width:30px;height:auto;flex:0 0 30px;}
.rt-vm-open{flex:1;display:flex;justify-content:space-between;gap:8px;text-align:left;padding:4px 7px;
  background:var(--well);border:1px solid var(--brass-dim);color:var(--text);cursor:pointer;font:inherit;
  font-size:12px;}
.rt-vm-open:hover{border-color:var(--brass-lit);}
.rt-vm-lib .rt-warn{margin:6px 0 0;}
.rt-vm-bears{list-style:none;margin:4px 0 2px;padding:0;display:flex;flex-direction:column;gap:2px;}
.rt-vm-bears button{display:flex;justify-content:space-between;gap:8px;width:100%;text-align:left;
  padding:3px 6px;background:var(--panel);border:1px solid var(--brass-dim);color:var(--text);
  cursor:pointer;font:inherit;font-size:11.5px;}
.rt-vm-bears button.ok span:last-child{color:var(--green);}
.rt-vm-bears button.no span:last-child{color:#e58a7a;}
.rt-vm-bears button.on{border-color:var(--gold);background:var(--panel-lit);}
.rt-vm-arcs{margin-top:8px;display:flex;flex-direction:column;gap:4px;}
.rt-vm-arcrow{display:grid;grid-template-columns:78px 1fr 1fr;gap:6px;align-items:end;
  font-family:var(--mono);font-size:10px;text-transform:uppercase;letter-spacing:.04em;}
.rt-vm-arcrow label{display:flex;flex-direction:column;gap:2px;color:var(--dim);}
.rt-vm-arcrow .rt-field{font-size:13px;padding:3px 6px;min-height:0;}
.rt-vm-setup{display:flex;flex-direction:column;gap:8px;margin-bottom:10px;}
.rt-vm-elements{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:4px;}
.rt-vm-zone{font-family:var(--display);font-size:10px;letter-spacing:.14em;text-transform:uppercase;
  color:var(--brass-lit);margin-top:4px;grid-column:1 / -1;}
.rt-vm-chip{display:flex;align-items:center;gap:6px;padding:4px 8px;font-size:12px;cursor:pointer;
  background:var(--well);border:1px solid var(--brass-dim);}
.rt-vm-chip.on{border-color:var(--brass-lit);background:var(--panel-lit);}
.rt-vm-chip input{margin:0;}
.rt-vm-from{font-family:var(--mono);font-size:11px;color:var(--gold-lit);background:var(--well);
  border:1px solid var(--brass-dim);padding:4px 8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;}
/* The map asking before it destroys something.

   Fixed to the viewport rather than absolute inside the map, because the map
   may be scrolled a long way down a 500-square deck and a question that
   appears at the deck's origin is a question nobody is looking at. Fixed also
   survives full screen, which is where this has to work: the alternative was
   a browser dialog, and in the popped-out window that opened on the window
   BEHIND the map, where it could not be seen or clicked. */
.rt-bm-askwrap{position:fixed;inset:0;z-index:80;display:flex;align-items:center;
  justify-content:center;padding:16px;background:rgba(3,5,4,.72);}
.rt-bm-ask{width:min(440px,100%);padding:16px 18px;background:var(--panel);
  border:1px solid var(--brass);box-shadow:0 18px 50px rgba(0,0,0,.7);}
.rt-bm-ask h4{margin:0 0 8px;font-family:var(--display);font-size:14px;
  letter-spacing:.1em;text-transform:uppercase;color:var(--gold-lit);}
.rt-bm-ask p{margin:0 0 14px;font-size:13px;line-height:1.5;color:var(--text);}
.rt-bm-askrow{display:flex;gap:8px;justify-content:flex-end;}

/* A generated ground's sixteen props, shown as the sheet cut into squares.
   Each cell is the whole sheet behind a window 1/4 of its width, moved to that
   cell's corner — four across, so the step is 100/(4-1) per cell. A chequer
   behind them, because the tokens are transparent and half of them are pale:
   on a flat dark panel an ice barrier is invisible and reads as a failed
   generation.

   The chequer is on the CONTAINER, not the cells: each cell's own background
   is the sheet, set inline, and an inline background-image would paint over a
   chequer declared on the same element. */
.rt-bm-sheet{display:grid;grid-template-columns:repeat(8,1fr);gap:3px;margin:0 0 8px;
  padding:3px;background-color:#191919;
  background-image:linear-gradient(45deg,#262626 25%,transparent 25%,transparent 75%,#262626 75%),
    linear-gradient(45deg,#262626 25%,transparent 25%,transparent 75%,#262626 75%);
  background-size:12px 12px;background-position:0 0,6px 6px;
  border:1px solid var(--brass-dim);}
.rt-bm-sheet i{display:block;aspect-ratio:1;background-size:400% 400%;
  background-repeat:no-repeat;}

/* The grounds a procedural terrain may use. */
.rt-bm-palette{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px;}
/* ---- the Play tab ---- */
.rt-bm-tabs{padding-right:10px;}
.rt-bm-tab{min-width:64px;}
/* ---- the map library ---- */
.rt-ml{display:flex;flex-direction:column;gap:8px;}
.rt-ml-head{display:flex;flex-wrap:wrap;gap:8px;align-items:center;}
.rt-ml-tabs{display:flex;flex-wrap:wrap;gap:4px;margin-right:auto;}
.rt-ml .rt-ml-filter{width:180px;flex:0 0 180px;padding:6px 9px;font-size:14px;}
.rt-ml .rt-ml-bar .rt-field{width:230px;flex:0 1 230px;padding:6px 9px;font-size:14px;}
.rt-ml-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;}
.rt-ml-ask{padding:8px 10px;background:var(--panel-lit);border:1px solid var(--gold);font-size:13px;
  display:flex;flex-direction:column;gap:8px;}
.rt-ml-askrow{display:flex;flex-wrap:wrap;gap:6px;}
.rt-ml-list{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));
  gap:8px;max-height:460px;overflow-y:auto;}
.rt-ml-row{display:flex;gap:10px;padding:8px;background:var(--well);border:1px solid var(--brass-dim);min-width:0;}
.rt-ml-row.on{border-color:var(--gold);background:var(--panel-lit);}
.rt-ml-thumb,.rt-ml-swatch{flex:0 0 104px;width:104px;height:64px;border:1px solid var(--brass-dim);background:#080c0a;
  background-size:cover;background-position:center;}
.rt-ml-thumb.empty{display:flex;align-items:center;justify-content:center;font-family:var(--mono);
  font-size:11px;color:var(--dim);}
.rt-ml-main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:3px;}
.rt-ml-name{width:100%;padding:2px 4px;font:inherit;font-size:14px;color:var(--bone);background:transparent;
  border:1px solid transparent;}
.rt-ml-name:hover{border-color:var(--brass-dim);}
.rt-ml-name:focus{border-color:var(--gold);background:var(--ink);outline:none;}
.rt-ml-name.static{padding:2px 4px;}
.rt-ml-meta{font-family:var(--mono);font-size:10.5px;color:var(--dim);overflow:hidden;text-overflow:ellipsis;
  white-space:nowrap;padding:0 4px;}
.rt-ml-acts{display:flex;flex-wrap:wrap;gap:4px;margin-top:2px;}
.rt-ml-acts .rt-btn{padding:3px 9px;font-size:12px;}
.rt-ml-plan{padding:10px 12px;background:var(--panel);border:1px solid var(--brass);display:flex;
  flex-direction:column;gap:6px;font-size:13px;}
.rt-ml-plist{margin:0;padding-left:18px;font-size:12px;color:var(--text);}
.rt-bm-chip{display:inline-flex;align-items:center;gap:6px;padding:3px 8px 3px 6px;
  border:1px solid var(--brass-dim);font-size:12px;cursor:pointer;background:var(--well);}
.rt-bm-chip.on{border-color:var(--brass-lit);background:var(--panel-lit);}
.rt-bm-chip input{margin:0;}
.rt-bm-chip i{width:12px;height:12px;border:1px solid rgba(255,255,255,.25);display:inline-block;}
/* ---- the right-click menu ---- */
.rt-bm-menu{position:fixed;z-index:60;min-width:250px;max-width:340px;max-height:calc(100vh - 8px);
  overflow-y:auto;padding:6px;background:var(--panel);border:1px solid var(--brass);
  box-shadow:0 8px 28px rgba(0,0,0,.6);font-size:12.5px;color:var(--text);}
.rt-bm-menu-h{font-family:var(--display);font-size:10px;letter-spacing:.14em;text-transform:uppercase;
  color:var(--brass-lit);padding:2px 6px 4px;}
.rt-bm-menu-tools{display:grid;grid-template-columns:1fr 1fr;gap:2px;}
.rt-bm-menu-tool,.rt-bm-menu-item{display:flex;align-items:center;gap:7px;width:100%;text-align:left;
  padding:5px 7px;color:var(--text);background:transparent;border:1px solid transparent;
  cursor:pointer;font:inherit;}
.rt-bm-menu-tool:hover,.rt-bm-menu-item:hover:not(:disabled){background:var(--panel-lit);
  border-color:var(--brass-dim);}
.rt-bm-menu-tool.on,.rt-bm-menu-item.on{color:var(--gold-lit);}
.rt-bm-menu-tool.on{background:var(--brass-deep);border-color:var(--brass);}
.rt-bm-menu-item:disabled{opacity:.35;cursor:default;}
.rt-bm-menu-item kbd{margin-left:auto;font-family:var(--mono);font-size:10px;color:var(--dim);}
.rt-bm-menu-item em{margin-left:auto;font-style:normal;font-size:11px;color:var(--dim);max-width:130px;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.rt-bm-menu-tick{display:inline-block;width:15px;text-align:center;flex:0 0 auto;}
.rt-bm-menu-sep{height:1px;margin:5px 2px;background:var(--brass-dim);}
.rt-bm-menu-list{max-height:240px;overflow-y:auto;margin:0 0 2px 14px;border-left:1px solid var(--brass-dim);}
.rt-bm-menu-icons{display:flex;flex-wrap:wrap;gap:3px;padding:2px 0;}
/* Space held over the map: it pans instead of painting. */
.rt-bm-stage.pan-ready canvas{cursor:grab !important;}
.rt-bm-stage.panning canvas{cursor:grabbing !important;}
/* The canvas can be far wider than the dialog; scroll it rather than
   squashing it, so a square stays the size the GM calibrated it to. */
/* A definite height, not just a cap: the stage is measured to work out how
   many squares fit, and a box that shrinks to its canvas would only ever
   report the size it already is. The value here is a starting point —
   the component measures its own position and takes everything from there
   to the bottom of the screen, which is the only thing that knows what is
   above it in the dialog or in its own window. */
.rt-bm-stage{overflow:auto;height:58vh;border:1px solid var(--brass);
  background:#05070a;padding:0;}
/* The map's own window wears .rt-root to pick up the custom properties every
   rule here reads, but not the atmosphere that comes with it: the vignette
   would darken the corners of a deck that is being projected onto a table,
   and the layered background would show through the grid. */
.rt-mapwin{min-height:0;background:#05070a;}
/* With the controls floating, the deck has the window to itself. */
.rt-bm-win .rt-bm-stage{height:calc(100vh - 24px);}
.rt-mapwin::after{content:none;}
/* THE KEYSTONE (keystone.js). The boarding map's window holds everything in
   one frame that fills it, so the frame can be drawn through a warp for a
   projector at a slant. Fixed, so it is the window's size whatever is inside,
   and the containing block for anything fixed inside it once it is warped;
   it keeps the window's margin, and scrolls nothing (the options scroll in
   their own box). */
.rt-mapwin-frame{position:fixed;inset:0;overflow:hidden;padding:10px;box-sizing:border-box;
  transform-origin:0 0;}
/* The frame drawn on the table while its corners are set: amber, the
   corners numbered as in the panel. */
.rt-ks-pattern{position:absolute;inset:0;z-index:95;pointer-events:none;
  border:6px solid #f0b43c;box-sizing:border-box;}
.rt-ks-pattern svg{position:absolute;inset:0;width:100%;height:100%;}
.rt-ks-pattern line{stroke:rgba(240,180,60,.5);stroke-width:1.5;vector-effect:non-scaling-stroke;}
.rt-ks-pattern line.mid{stroke:#f0b43c;stroke-width:3;}
.rt-ks-c{position:absolute;width:56px;height:56px;display:grid;place-items:center;
  background:#f0b43c;color:#05070a;font:700 30px/1 var(--mono);}
.rt-ks-c1{left:0;top:0;}.rt-ks-c2{right:0;top:0;}.rt-ks-c3{right:0;bottom:0;}.rt-ks-c4{left:0;bottom:0;}
/* The panel on the GM's screen. */
.rt-ks-btns{display:flex;gap:8px;align-items:center;}
.rt-ks{border:1px solid var(--brass);background:rgba(0,0,0,.25);padding:10px 12px;margin-bottom:10px;}
/* Content-box: the handles are placed in exactly the width and height given,
   so the border goes outside them, not inside. */
.rt-ks-preview{position:relative;margin:8px 0;box-sizing:content-box;border:1px solid var(--brass-dim);
  background-color:#05070a;touch-action:none;
  background-image:linear-gradient(rgba(212,175,55,.09) 1px,transparent 1px),
    linear-gradient(90deg,rgba(212,175,55,.09) 1px,transparent 1px);
  background-size:10% 10%;}
.rt-ks-quad{position:absolute;left:0;top:0;pointer-events:none;overflow:visible;}
.rt-ks-quad polygon{fill:rgba(240,180,60,.12);stroke:#f0b43c;stroke-width:2;}
.rt-ks.off .rt-ks-quad polygon{stroke-dasharray:5 4;opacity:.6;}
.rt-ks-handle{position:absolute;width:26px;height:26px;margin:-13px 0 0 -13px;padding:0;
  border-radius:50%;border:2px solid #f0b43c;background:rgba(5,7,10,.85);color:#f0b43c;
  font:700 12px/1 var(--mono);cursor:grab;touch-action:none;}
.rt-ks-handle:active{cursor:grabbing;}
.rt-ks-handle.on{background:#f0b43c;color:#05070a;}
.rt-ks-handle.refused{border-color:#e74c3c;background:#e74c3c;color:#fff;}
.rt-ks-read{font-family:var(--mono);}
/* The canvas is a window onto the deck, not the deck: it sticks to the
   top-left of whatever is scrolled into view and is redrawn for it. The
   wrapper beside it holds the scrollable size. */
.rt-bm-stage canvas{display:block;max-width:none;position:sticky;top:0;left:0;}
.rt-bm-measure{font-family:var(--mono);font-size:11px;padding:6px 8px;margin-bottom:8px;
  border:1px solid var(--brass);background:rgba(212,175,55,.08);}
.rt-bm-measure.blocked{border-color:#e74c3c;background:rgba(231,76,60,.12);}
/* ---- generating a ground ---- */
.rt-bm-gen{border:1px solid var(--brass);background:rgba(0,0,0,.25);padding:10px 12px;
  margin-bottom:10px;}
.rt-bm-field{display:block;margin-bottom:8px;}
.rt-bm-field textarea{display:block;width:100%;margin-top:3px;background:var(--well);
  color:var(--text);border:1px solid var(--brass-dim);padding:6px 8px;
  font-family:var(--serif);font-size:13px;line-height:1.45;resize:vertical;}
/* Tiled, because a floor is judged on how it REPEATS and a single copy hides
   every seam it has — but at a FIXED SQUARE size. background-size:50% 50% is
   50% of the BOX, and the box is wide and short, so a square texture came out
   stretched four to one and every judgement made from it was about a
   distortion this panel invented. */
.rt-bm-preview{height:284px;border:1px solid var(--brass);margin-bottom:8px;
  background-repeat:repeat;background-size:142px 142px;}
/* The upload crop window. The picture is dragged UNDER a fixed square, so
   the frame is what stays still and overflow is clipped to it — what you see
   inside the border is exactly the square that gets cut. */
.rt-bm-cropbar{align-items:flex-start;gap:12px;}
.rt-bm-crop{position:relative;overflow:hidden;flex:0 0 auto;
  border:1px solid var(--brass);background:#05070a;
  cursor:grab;touch-action:none;user-select:none;}
.rt-bm-crop:active{cursor:grabbing;}
.rt-bm-crop img{position:absolute;left:0;top:0;max-width:none;
  pointer-events:none;-webkit-user-drag:none;}
.rt-bm-cropside{display:flex;flex-direction:column;gap:8px;min-width:0;}
.rt-bm-cropside input[type=range]{width:160px;}
/* The seed has to be readable at a glance: it is the one thing on this panel
   worth writing down, and a box that cuts "TDU998" to "TDU" defeats it. */
/* A part of a tool's panel kept folded until it is wanted, so the deck
   below it keeps its height while the GM draws on it. */
.rt-bm-more{margin-top:10px;border-top:1px solid rgba(212,175,55,.25);padding-top:6px;}
.rt-bm-more > summary{cursor:pointer;list-style:none;font-family:var(--mono);font-size:11px;letter-spacing:.12em;
  text-transform:uppercase;color:var(--gold);padding:4px 0;}
.rt-bm-more > summary::-webkit-details-marker{display:none;}
.rt-bm-more > summary::before{content:"▸ ";color:var(--brass);}
.rt-bm-more[open] > summary::before{content:"▾ ";}
.rt-bm-more > summary .rt-bm-hint{text-transform:none;letter-spacing:0;margin-left:8px;}
.rt-bm-gen .rt-bm-num input.rt-field{width:112px;font-family:ui-monospace,monospace;
  letter-spacing:0.06em;}
/* A section heading that carries its own action, so the field below it can
   run the full width of the panel and line up with every other one. */
.rt-sechead{display:flex;align-items:center;justify-content:space-between;
  gap:10px;margin-bottom:4px;}
.rt-sechead .rt-conds-h{margin:0;}
/* A select that owns its whole row rather than sharing it with a button. */
.rt-selwide{display:block;width:100%;margin-bottom:12px;}
.rt-sysout{margin-top:6px;border-top:1px solid rgba(197,160,90,.25);padding-top:6px;}
.rt-cond-chips{flex-basis:100%;display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;}
.rt-condchip{display:flex;align-items:baseline;gap:4px;padding:1px 6px;
  font-family:var(--mono);font-size:9px;letter-spacing:.06em;
  color:var(--bad);border:1px solid var(--crimson);background:rgba(40,10,10,.5);}
.rt-condchip > b{color:var(--bone);font-size:10px;}
.rt-condchip button{cursor:pointer;background:none;border:0;padding:0 0 0 2px;
  color:inherit;font-size:11px;line-height:1;}

/* ---- named Elite Advances offered in the dialog ---- */
.rt-elite{padding:9px 10px;margin-bottom:6px;
  border:1px solid var(--brass-dim);border-left:2px solid var(--brass);
  background:rgba(6,14,9,.6);}
.rt-elite.met{border-left-color:var(--green);}
.rt-elite-h{display:flex;align-items:baseline;gap:8px;margin-bottom:3px;}
.rt-elite-h b{font-family:var(--display);font-size:13px;letter-spacing:.06em;
  color:var(--brass-lit);font-weight:600;}
.rt-elite-c{margin-left:auto;font-family:var(--mono);font-size:10px;color:var(--gold-lit);}
.rt-elite-r{margin:0 0 5px;font-family:var(--mono);font-size:9.5px;letter-spacing:.04em;
  color:var(--dim);}
.rt-elite.met .rt-elite-r{color:var(--green);}
.rt-elite-e{margin:0 0 7px;font-size:12.5px;line-height:1.4;color:var(--text);}

/* ---- augmetics and power armour ---- */
/* Sets width, NOT max-width: .rt-framer sets width:min(430px,94vw) and a
   max-width cannot widen anything. Compound selector so source order between
   this rule and .rt-framer stops mattering. */
.rt-framer.rt-augm{width:min(760px,94vw);}
.rt-auglist{list-style:none;margin:0 0 4px;padding:0;}
.rt-aug{padding:9px 10px;margin-bottom:6px;
  border:1px solid var(--brass-dim);border-left:2px solid var(--green-dim);
  background:rgba(6,14,9,.6);}
.rt-aug.owned{border-left-color:var(--gold);opacity:.72;}
.rt-aug-h{display:flex;align-items:baseline;gap:8px;margin-bottom:3px;}
.rt-aug-h b{font-family:var(--display);font-size:13px;letter-spacing:.06em;
  color:var(--brass-lit);font-weight:600;}
.rt-aug-free{margin-left:auto;padding:1px 6px;font-family:var(--mono);font-size:8.5px;
  letter-spacing:.12em;text-transform:uppercase;color:#0d1b12;
  border:1px solid var(--green);background:var(--green);}
.rt-aug-s{margin:0 0 3px;font-size:12.5px;line-height:1.4;color:var(--text);}
.rt-aug-a{margin:0 0 6px;font-family:var(--mono);font-size:9.5px;letter-spacing:.04em;
  color:var(--dim);}
.rt-aug-g{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px;}
.rt-aug-g .rt-pick{flex:0 0 auto;min-width:92px;}
.rt-aug-e{margin:0 0 7px;font-size:12px;line-height:1.4;color:var(--dim);}
.rt-aug-f{display:flex;flex-wrap:wrap;align-items:center;gap:8px;}
.rt-aug-p{flex:1;min-width:150px;font-family:var(--mono);font-size:10px;
  letter-spacing:.04em;color:var(--brass-lit);}
.rt-aug-f .rt-btn{flex:0 0 auto;min-width:118px;}

/* the brass gauges — wounds, fate, profit factor */
.rt-derived{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:14px 0;}
/* Every gauge in the strip shares one skeleton so they line up across the row:
   label pinned to the top, value centred in the space left over, controls
   pinned to the bottom. Before this, three cells had their label on top and
   two had it underneath, and the numbers sat at whatever height their own box
   produced. The auto/1fr/auto rows are what keep the three bands aligned
   cell to cell. */
   minmax(0,1fr) for the column, because a grid column defaults to max-content
   and the widest label ("RANK I · 2,000 to II") then pushed the XP gauge's
   contents straight out of its own border. */
.rt-der,.rt-wgauge,.rt-xpgauge{display:grid;
  grid-template-columns:minmax(0,1fr);grid-template-rows:auto 1fr auto;}
.rt-der{text-align:center;padding:11px 6px 9px;
  border:1px solid var(--brass);
  background:linear-gradient(180deg,#241d0f,#0d1109);
  box-shadow:inset 0 1px 0 rgba(201,169,97,.16);}

/* label above the number, steppers below it — the label used to sit between
   the buttons, which pushed them past the edge of a 78px gauge */
.rt-der-k.top{margin-top:0;margin-bottom:3px;}
.rt-adjrow{display:flex;align-items:center;justify-content:center;gap:4px;margin-top:4px;}
.rt-adjb{flex:none;width:20px;height:20px;line-height:1;cursor:pointer;font-size:12px;
  border:1px solid var(--brass-dim);color:var(--gold-lit);background:rgba(6,12,8,.55);
  transition:border-color .14s,color .14s;}
.rt-adjb:hover:not(:disabled){border-color:var(--brass-lit);color:var(--bone);}
.rt-adjb:disabled{opacity:.3;cursor:default;}
@media (pointer:coarse){.rt-adjb{width:30px;height:30px;font-size:15px;}}
.rt-der-v{font-family:var(--display);font-size:24px;font-weight:600;line-height:1.1;
  align-self:center;                     /* centre in the 1fr band, see .rt-der */
  color:var(--gold-lit);text-shadow:0 0 18px rgba(224,185,85,.35);}
.rt-der-sub{font-family:var(--mono);font-size:8px;letter-spacing:.06em;color:var(--brass-lit);opacity:.8;margin-top:2px;}
.rt-der-k{font-family:var(--mono);font-size:9px;color:var(--brass-lit);
  letter-spacing:.16em;margin-top:3px;opacity:.8;}

/* Half/Full/Charge/Run/Leap/Jump, one row of six — too many for the default
   single-stat .rt-der layout, so this overrides it to a flex row instead. */
.rt-move{display:flex;justify-content:space-between;gap:4px;}
.rt-move-i{flex:1 1 0;min-width:0;}
.rt-move-i .rt-der-v{font-size:16px;}
.rt-move-i .rt-der-k{font-size:8px;letter-spacing:.08em;}

/* ------------------------------ BUTTONS ------------------------------ */

.rt-btn{cursor:pointer;font-family:var(--display);font-weight:600;
  font-size:12.5px;letter-spacing:.13em;text-transform:uppercase;
  padding:12px 15px;color:var(--gold-lit);
  border:1px solid var(--brass);
  background:linear-gradient(180deg,var(--panel-lit),var(--panel));
  box-shadow:inset 0 1px 0 rgba(201,169,97,.15);
  clip-path:polygon(9px 0,100% 0,100% calc(100% - 9px),calc(100% - 9px) 100%,0 100%,0 9px);
  transition:color .14s,border-color .14s,filter .14s;}
.rt-btn:hover{border-color:var(--brass-lit);color:var(--bone);filter:brightness(1.2);}
.rt-btn:active{filter:brightness(.88);}
.rt-btn.ghost{border-color:var(--brass-dim);color:var(--dim);
  background:linear-gradient(180deg,var(--panel2),var(--panel));box-shadow:none;}
.rt-btn.ghost:hover{color:var(--text);border-color:var(--brass);}
.rt-btn.wide{width:100%;}
.rt-btn:disabled{opacity:.3;cursor:default;filter:none;}
.rt-btnrow{display:flex;gap:8px;margin:16px 0;}
.rt-btnrow .rt-btn{flex:1;}

/* ------------------------- DOSSIER IDENTITY CARD ------------------------- */

/* stretch, so the portrait column runs the full height of the block beside
   it instead of leaving a gap under the icons on narrow screens */
/* flex-start, so a portrait taller than the identity block beside it does not
   drag the gauges into a stretched column. */
.rt-idcard{display:flex;gap:14px;align-items:flex-start;margin-bottom:16px;}
.rt-idtext{flex:1;min-width:0;}

.rt-lore{margin-bottom:18px;padding-top:14px;border-top:1px solid var(--brass-dim);}
.rt-lore-h{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;}
.rt-lore-l{font-family:var(--mono);font-size:10px;letter-spacing:.16em;color:var(--brass);}
.rt-lore-regen{flex:none;background:transparent;border:1px solid var(--brass-dim);
  color:var(--dim);font-family:var(--serif);font-size:12px;padding:4px 10px;
  border-radius:3px;cursor:pointer;transition:border-color .15s,color .15s;}
.rt-lore-regen:hover{border-color:var(--gold);color:var(--gold-lit);}
.rt-lore-ta{width:100%;min-height:96px;resize:vertical;padding:10px 12px;
  font-family:var(--serif);font-size:14.5px;line-height:1.62;color:var(--text);
  background:transparent;border:1px solid var(--brass-dim);border-radius:3px;}
.rt-lore-ta::placeholder{color:var(--dim);}
.rt-lore-ta:focus{outline:none;border-color:var(--gold);}

.rt-intro{margin-bottom:18px;}
.rt-portrait-wrap{flex:none;width:126px;display:flex;flex-direction:column;}
.rt-portrait{position:relative;width:100%;flex:1;display:flex;flex-direction:column;
  padding:7px;border-radius:3px;
  background:linear-gradient(180deg,#6a5a36,#3a3120 22%,#272115 78%,#4a3f27);
  box-shadow:inset 0 0 0 1px rgba(201,169,97,.45),0 4px 14px -6px rgba(0,0,0,.9);}
.rt-port-img{position:relative;flex:1;min-height:148px;overflow:hidden;
  display:grid;place-items:center;
  font-family:var(--display);font-size:42px;font-weight:700;
  color:var(--brass-lit);text-shadow:0 0 28px rgba(201,169,97,.45);
  background:radial-gradient(105% 85% at 50% 12%,#26402f,#0c1610 75%);
  box-shadow:inset 0 0 26px rgba(0,0,0,.8),0 0 0 1px rgba(0,0,0,.6);}
.rt-port-img img{position:absolute;inset:0;width:100%;height:100%;display:block;}

.rt-port-actions{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:8px;}
.rt-picon{height:34px;display:grid;place-items:center;cursor:pointer;
  border:1px solid var(--brass-dim);color:var(--gold-lit);background:rgba(6,12,8,.6);
  transition:border-color .14s,color .14s;}
.rt-picon svg{width:17px;height:17px;}
.rt-picon:hover:not(:disabled){border-color:var(--brass-lit);color:var(--bone);}
.rt-picon:disabled{opacity:.3;cursor:default;}
@media (pointer:coarse){.rt-picon{height:44px;}}
.rt-picon.due{border-color:var(--gold);color:var(--gold-lit);box-shadow:0 0 0 1px rgba(224,185,85,.25);}
.rt-port-due{margin-top:7px;font-size:11.5px;line-height:1.45;color:var(--dim);}
.rt-port-due b{color:var(--gold-lit);font-weight:600;}
.rt-framer.rt-phist{width:min(640px,94vw);}
.rt-phist-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px;}
.rt-phist-item{display:flex;gap:12px;align-items:flex-start;padding:8px;border:1px solid var(--brass-dim);background:rgba(6,12,8,.45);}
.rt-phist-item.on{border-color:var(--gold);}
.rt-phist-item img{width:96px;aspect-ratio:3 / 4;object-fit:cover;flex:none;display:block;}
.rt-phist-meta{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px;}
.rt-phist-when{font-size:13px;color:var(--text);}
.rt-phist-when b{color:var(--gold-lit);font-weight:600;}
.rt-phist-cap{font-size:12.5px;color:var(--dim);line-height:1.45;}
.rt-phist-btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:2px;}
.rt-phist-btns .rt-btn{padding:5px 10px;font-size:12px;}

/* ---- portrait framer dialog ----
   A real <dialog> opened with showModal(): the top layer sits above every
   stacking context, so .rt-wrap's z-index cannot bury it under the nav. */
.rt-framer{width:min(430px,94vw);max-height:88vh;overflow-y:auto;
  padding:16px;border:1px solid var(--brass);border-radius:4px;
  color:var(--text);
  background:linear-gradient(180deg,#16211a,#0a110d 60%);
  box-shadow:0 20px 64px -22px #000;}
.rt-framer::backdrop{background:rgba(3,6,4,.82);}
.rt-framer-in{max-width:100%;}

/* ---- roster list ---- */
.rt-roster-l{list-style:none;margin:0 0 4px;padding:0;}
.rt-roster-i{display:flex;align-items:stretch;gap:6px;margin-bottom:6px;}
.rt-roster-i.on .rt-roster-n{border-color:var(--gold);}
.rt-roster-n{flex:1;min-width:0;text-align:left;cursor:pointer;padding:9px 11px;
  font:inherit;color:var(--text);
  border:1px solid var(--brass-dim);background:rgba(6,12,8,.6);
  transition:border-color .14s;}
.rt-roster-n:hover{border-color:var(--brass);}
.rt-roster-nm{display:block;font-family:var(--display);font-size:14px;font-weight:600;
  letter-spacing:.03em;color:var(--brass-lit);
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.rt-roster-mt{display:block;font-family:var(--mono);font-size:10px;
  letter-spacing:.1em;color:var(--dim);margin-top:3px;}
.rt-signed{display:flex;align-items:center;gap:9px;margin-top:14px;padding-top:12px;
  border-top:1px solid var(--brass-dim);}
.rt-signed-e{flex:1;min-width:0;font-family:var(--mono);font-size:10.5px;
  letter-spacing:.06em;color:var(--dim);
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.rt-framer-h{display:flex;align-items:center;gap:9px;margin-bottom:6px;}
.rt-framer-t{font-family:var(--display);font-size:15px;font-weight:600;
  letter-spacing:.14em;text-transform:uppercase;color:var(--gold-lit);
  text-shadow:0 0 20px rgba(224,185,85,.35);}
.rt-framer-stage{position:relative;width:100%;aspect-ratio:3 / 4;overflow:hidden;
  cursor:grab;touch-action:none;   /* let pointer drags pan instead of scrolling */
  background:#0a110d;border:1px solid var(--brass-dim);
  box-shadow:inset 0 0 30px rgba(0,0,0,.8);}
.rt-framer-stage:active{cursor:grabbing;}
.rt-framer-stage img{position:absolute;inset:0;width:100%;height:100%;display:block;
  user-select:none;-webkit-user-drag:none;}
/* ponytail: the PF badge that used to hang off the portrait corner is gone —
   Profit Factor has its own gauge in the strip, and the badge overlapped the
   name. Don't reintroduce it. */

/* one strip: wounds gauge + the brass gauges, filling the row beside the
   portrait instead of a full-width bar with a separate row underneath */
/* Tiles that wrap, with a ceiling on each: uncapped flex-grow stretched a
   five-cell row across the full width and turned the XP gauge into a banner.
   The bases add up past the space available at every width the dossier uses,
   so the row fills and wraps rather than leaving a ragged tail. */
/* Three rows, every row the same total width:
     WOUNDS
     FATE | PROFIT | TALENTS
     XP
   The three middle tiles are one column each, so together with the two gaps
   they come to exactly the width of the full-width rows above and below.
   A wrapping flex row could not hold that shape — the tiles kept landing
   wherever they fit. */
.rt-idstats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px;
  align-items:stretch;}
.rt-idstats > .rt-wgauge,.rt-idstats > .rt-xpgauge,.rt-idstats > .rt-der.wide{
  grid-column:1 / -1;}
.rt-idstats .rt-der{min-width:0;}
/* wounds and XP share the strip, so wounds gives up the width it used to take
   for itself — both are two-row controls now */
.rt-wgauge{padding:9px 8px;
  border:1px solid var(--brass);
  background:linear-gradient(180deg,#241d0f,#0d1109);
  box-shadow:inset 0 1px 0 rgba(201,169,97,.16);}
.rt-wrow{display:flex;align-items:stretch;gap:6px;align-self:center;width:100%;}
.rt-wbtn{flex:none;width:32px;cursor:pointer;font-size:17px;line-height:1;
  border:1px solid var(--brass-dim);color:var(--gold-lit);background:rgba(6,12,8,.6);
  transition:border-color .14s,color .14s;}
.rt-wbtn:hover:not(:disabled){border-color:var(--brass-lit);color:var(--bone);}
.rt-wbtn:disabled{opacity:.28;cursor:default;}
.rt-wbar{flex:1;position:relative;height:30px;overflow:hidden;
  border:1px solid var(--brass-dim);background:#0a1209;
  box-shadow:inset 0 1px 4px rgba(0,0,0,.7);}
.rt-wbar > span{position:absolute;left:0;top:0;bottom:0;
  background:linear-gradient(180deg,#3f9a63,#1d5c38);
  box-shadow:inset 0 1px 0 rgba(160,230,185,.35);
  transition:width .18s;}
.rt-wgauge.low .rt-wbar > span{background:linear-gradient(180deg,#c08a2a,#7a5312);}
.rt-wgauge.down .rt-wbar > span{background:linear-gradient(180deg,#a5321e,#5e1a0e);}
.rt-wbar > b{position:absolute;inset:0;display:grid;place-items:center;
  font-family:var(--mono);font-size:11px;font-weight:500;letter-spacing:.12em;
  color:#eaf6ee;text-shadow:0 1px 3px rgba(0,0,0,.9);}
/* Above its bar, not below: these two used to carry their label underneath
   while the other gauges carried it on top, so no two labels in the strip sat
   on the same line. */
.rt-whead{display:flex;align-items:center;justify-content:space-between;
  gap:8px;margin-bottom:6px;min-height:14px;}
.rt-wgauge.down .rt-der-k{color:var(--bad);opacity:1;}
.rt-wmax{display:flex;align-items:center;gap:5px;
  font-family:var(--mono);font-size:9px;letter-spacing:.16em;color:var(--brass-lit);}
.rt-wmaxb{width:20px;height:20px;line-height:1;cursor:pointer;font-size:12px;
  border:1px solid var(--brass-dim);color:var(--gold-lit);background:rgba(6,12,8,.6);}
.rt-wmaxb:hover:not(:disabled){border-color:var(--brass-lit);}
.rt-wmaxb:disabled{opacity:.28;cursor:default;}
@media (pointer:coarse){
  .rt-wbtn{width:44px;}
  .rt-wbar{height:44px;}
  .rt-wmaxb{width:32px;height:32px;font-size:15px;}
}
.rt-wbar > span{position:absolute;inset:0;
  background:linear-gradient(180deg,#3f9a63,#1d5c38);
  box-shadow:inset 0 1px 0 rgba(160,230,185,.35);}
.rt-wbar > b{position:absolute;inset:0;display:grid;place-items:center;
  font-family:var(--mono);font-size:9.5px;font-weight:500;letter-spacing:.14em;
  color:#eaf6ee;text-shadow:0 1px 2px rgba(0,0,0,.8);}

/* -------------------------- DOSSIER PARCHMENT --------------------------
   The dossier is the one thing here you actually read at length, so it
   gets the game's parchment treatment: ink on paper, brass rule. */

/* One column, capped to a readable measure. Grid left dead voids under the
   short section; multi-column fixed the voids but broke top alignment and
   scrambled reading order. A sheet reads better as a single document column. */
/* Was capped at 880px inside a wrap that reaches 1200, which left the whole
   dossier hugging the left edge with a 320px void beside it while the step rail
   and header above ran the full width. It shares their edges now. */
.rt-dossier{width:100%;}

/* ---- dossier tabs: raised parchment cartouches over one panel ---- */
.rt-dtabs{display:flex;flex-wrap:wrap;gap:4px;position:relative;z-index:2;
  margin-bottom:-1px;padding-left:2px;}
.rt-dtab{flex:1 1 auto;display:flex;align-items:center;justify-content:center;
  gap:7px;cursor:pointer;
  padding:9px 14px;font-family:var(--display);font-weight:600;font-size:11.5px;
  letter-spacing:.14em;text-transform:uppercase;color:#6f6047;
  border:1px solid var(--brass);border-bottom-color:transparent;
  border-radius:3px 3px 0 0;
  background:linear-gradient(180deg,#c4b48c,#ab9b74);
  transition:color .14s,background .14s;}
.rt-dtab:hover{color:var(--parch-ink);}
.rt-dtab.on{color:var(--parch-ink);
  background:linear-gradient(180deg,var(--parch-hi),var(--parch));
  box-shadow:0 -3px 10px -3px rgba(0,0,0,.35);}
.rt-dtab-n{font-family:var(--mono);font-size:9px;letter-spacing:.06em;
  padding:1px 5px;border-radius:2px;
  background:rgba(58,47,24,.22);color:#5d4f2e;}
.rt-dtab.on .rt-dtab-n{background:rgba(58,47,24,.3);}
.rt-dpanel{border-radius:0 3px 3px 3px;min-height:190px;}

/* two columns on wider screens, mirroring the sheet's skill list */
.rt-2col{display:grid;grid-template-columns:1fr;gap:0 22px;align-items:start;}
.rt-origin-k{font-family:var(--mono);font-size:9.5px;letter-spacing:.14em;
  text-transform:uppercase;color:#7a6534;margin-right:8px;}

/* ---- add / remove on the sheet ---- */
.rt-addbtn{width:100%;margin-top:12px;cursor:pointer;padding:10px;
  font-family:var(--mono);font-size:10.5px;letter-spacing:.16em;text-transform:uppercase;
  color:#6d5726;border:1px dashed rgba(109,87,38,.6);background:rgba(120,98,54,.08);
  transition:color .14s,border-color .14s,background .14s;}
.rt-addbtn:hover{color:var(--parch-ink);border-color:#6d5726;background:rgba(120,98,54,.16);}
@media (pointer:coarse){.rt-addbtn{padding:14px;}}

.rt-rm{flex:none;width:22px;height:22px;line-height:1;cursor:pointer;font-size:15px;
  color:#8a6f31;background:none;border:1px solid transparent;border-radius:2px;
  transition:color .14s,border-color .14s;}
.rt-rm:hover{color:var(--crimson);border-color:rgba(165,42,30,.5);}
/* wrap is load-bearing: without it the expanded detail has no line to drop to
   and overlaps the title */
.rt-entry{display:flex;flex-wrap:wrap;align-items:center;gap:6px;}
.rt-entry .rt-entry-b{flex:1;min-width:0;}
.rt-entry-d{flex-basis:100%;width:100%;}
@media (pointer:coarse){.rt-rm{width:34px;height:34px;font-size:18px;}}

.rt-addl{list-style:none;margin:12px 0 0;padding:0;max-height:46vh;overflow-y:auto;}
.rt-addl > li{margin-bottom:4px;}
.rt-addi{width:100%;text-align:left;cursor:pointer;padding:9px 11px;
  font:inherit;font-size:14px;color:var(--text);
  border:1px solid var(--brass-dim);background:rgba(6,12,8,.6);
  transition:border-color .14s,color .14s;}
.rt-addi:hover{border-color:var(--brass);color:var(--bone);}
.rt-addi.custom{color:var(--gold-lit);border-color:var(--brass);border-style:dashed;}
.rt-addnone{font-size:13.5px;color:var(--dim);font-style:italic;padding:8px 2px;}

/* clickable glossary rows */
.rt-entry{margin-bottom:3px;}
.rt-entry-b{display:flex;align-items:center;gap:7px;width:100%;min-height:32px;
  text-align:left;font:inherit;color:inherit;
  background:none;border:0;padding:5px 0;cursor:pointer;}
/* touch input needs a real target — dense on a mouse, comfortable on a finger */
@media (pointer:coarse){
  .rt-entry-b{min-height:44px;padding:9px 0;}
  .rt-entry-x{font-size:17px;width:22px;}
}
.rt-entry-b:hover .rt-entry-t{color:#000;text-decoration:underline dotted;}
.rt-entry-t{flex:1;min-width:0;}
.rt-entry-c{flex:none;font-family:var(--mono);font-size:9.5px;letter-spacing:.1em;
  color:#7a6534;border:1px solid rgba(109,87,38,.45);padding:1px 4px;
  text-transform:uppercase;}
/* characteristic tint, shared by the stat rows and the skill list. Solid
   backgrounds so the chips read on dark glass and on parchment alike. */
.rt-code[data-g="phys"],.rt-entry-c[data-g="phys"]{
  background:#2c5a40;border-color:#417f5b;color:#bdecd0;}
.rt-code[data-g="mind"],.rt-entry-c[data-g="mind"]{
  background:#2a4763;border-color:#3f6689;color:#bcdcf2;}
.rt-entry-x{flex:none;font-family:var(--mono);font-size:13px;color:#8a6f31;width:12px;}
.rt-entry-d{margin:5px 0 9px;padding:8px 11px;font-size:13.5px;line-height:1.55;
  color:#3a3122;background:rgba(120,98,54,.12);border-left:2px solid #8a6f31;}
.rt-entry-d > p{margin:0;}
.rt-entry-d > p + p{margin-top:6px;}
.rt-entry-s{font-family:var(--mono);font-size:10.5px;letter-spacing:.06em;color:#6d5726;}

/* ---- starting gear ---- */
.rt-gear{padding-left:0;list-style:none;}
.rt-gear-g{margin-bottom:2px;}
.rt-gear-alts{list-style:none;margin:0;padding:0;}
/* ---- armour points ---- */
.rt-ap-locs{display:grid;grid-template-columns:repeat(3,1fr);gap:3px 2px;margin-top:6px;}
.rt-ap-locs span{display:block;line-height:1.15;}
.rt-ap-locs i{display:block;font-style:normal;font-family:var(--mono);font-size:8px;
  letter-spacing:.04em;color:var(--brass-lit);}
.rt-ap-locs b{display:block;font-family:var(--display);font-size:14px;font-weight:600;color:var(--gold-lit);}
.rt-ap-locs .bare{opacity:.4;}
/* A dark card on the parchment, like the Throne ledger beside it: the gold and
   brass of the numbers are for a dark ground and vanish on paper. */
.rt-armour{margin:0 0 14px;padding:11px 12px;border:1px solid var(--brass-dim);
  border-left:2px solid var(--gold);background:rgba(16,12,4,.82);color:var(--text);}
.rt-armour-h{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:8px;}
.rt-armour-t{font-family:var(--display);font-size:15px;font-weight:600;color:var(--gold-lit);}
.rt-armour-big{font-family:var(--mono);font-size:11px;letter-spacing:.1em;color:var(--brass);text-transform:uppercase;}
.rt-armour-grid{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin-bottom:8px;}
.rt-armour-c{text-align:center;padding:7px 2px;border:1px solid var(--brass-dim);border-radius:3px;}
.rt-armour-c b{display:block;font-family:var(--display);font-size:22px;line-height:1.1;color:var(--gold-lit);}
.rt-armour-c.bare b{opacity:.35;}
.rt-armour-c span{display:block;font-family:var(--mono);font-size:9px;letter-spacing:.08em;color:var(--brass-lit);}
.rt-armour-c em{display:block;font-style:normal;font-size:10.5px;color:var(--dim);margin-top:2px;}
.rt-armour-l{list-style:none;margin:0;padding:0;font-size:13.5px;line-height:1.55;color:var(--text);}
.rt-armour-l li{display:flex;gap:8px;flex-wrap:wrap;}
.rt-armour-l .spare{color:var(--dim);}
.rt-armour-n{margin:6px 0 0;font-size:12.5px;line-height:1.5;color:var(--dim);}
@media (max-width:560px){ .rt-armour-grid{grid-template-columns:repeat(3,1fr);} }
.rt-gear-s{font-family:var(--mono);font-size:11px;line-height:1.5;
  color:#4a3f28;letter-spacing:.02em;}
.rt-sect{position:relative;padding:15px 16px;margin-bottom:10px;break-inside:avoid;
  color:var(--parch-ink);
  border:1px solid var(--brass);
  background:
    repeating-linear-gradient(94deg,rgba(120,100,60,.05) 0 2px,transparent 2px 5px),
    linear-gradient(172deg,var(--parch-hi),var(--parch) 55%,#d8cba7);
  box-shadow:inset 0 0 34px rgba(120,98,54,.2),0 3px 12px -4px rgba(0,0,0,.6);}
.rt-sect-h{display:flex;align-items:center;gap:9px;margin-bottom:10px;
  font-family:var(--mono);font-size:10.5px;color:#6d5726;
  letter-spacing:.18em;text-transform:uppercase;}
.rt-sect-h::before{content:"◆";font-size:7px;color:#8a6f31;}
.rt-sect-h::after{content:"";flex:1;height:1px;
  background:linear-gradient(90deg,rgba(109,87,38,.55),transparent);}
.rt-sect .rt-list,.rt-sect .rt-para{color:var(--parch-ink);}
.rt-sect .rt-empty{color:var(--parch-dim);}
.rt-list{margin:0;padding-left:18px;font-size:14.5px;line-height:1.7;}
.rt-list li{margin-bottom:3px;}
.rt-list li::marker{color:#8a6f31;}
.rt-para{font-size:14.5px;line-height:1.65;margin:0;}
.rt-empty{font-size:14.5px;color:var(--dim);font-style:italic;}

/* ------------------------------- INPUTS ------------------------------- */

.rt-field{width:100%;padding:12px 13px;font-family:var(--serif);font-size:17px;
  color:var(--bone);background:var(--well);border:1px solid var(--brass-dim);
  box-shadow:inset 0 2px 7px rgba(0,0,0,.55);}
.rt-field::placeholder{color:#5d6f63;font-style:italic;}
.rt-field:focus{outline:none;border-color:var(--gold);
  box-shadow:inset 0 2px 7px rgba(0,0,0,.55),0 0 0 1px var(--gold);}

/* ------------------------------ BOTTOM NAV ------------------------------ */

.rt-nav{position:fixed;left:0;right:0;bottom:0;z-index:25;
  /* opaque for the same reason as the header — see .rt-head */
  background:linear-gradient(180deg,#0d130f,#0b110d);
  border-top:1px solid var(--brass-dim);
  backdrop-filter:blur(7px);
  padding:10px 14px;padding-bottom:calc(10px + env(safe-area-inset-bottom));}
.rt-nav::before{content:"";position:absolute;left:0;right:0;top:-1px;height:1px;
  background:linear-gradient(90deg,transparent,var(--brass) 22%,var(--brass) 78%,transparent);
  opacity:.7;}
.rt-nav-in{max-width:760px;margin:0 auto;display:flex;gap:8px;align-items:center;}
.rt-nav .rt-btn{flex:1;padding:12px;}
.rt-nav.slim .rt-nav-in{justify-content:flex-end;}
.rt-editbtn{display:flex;align-items:center;gap:8px;cursor:pointer;padding:11px 18px;
  font-family:var(--display);font-weight:600;font-size:12px;
  letter-spacing:.14em;text-transform:uppercase;
  color:var(--gold-lit);border:1px solid var(--brass);
  background:linear-gradient(180deg,var(--panel-lit),var(--panel));
  box-shadow:inset 0 1px 0 rgba(201,169,97,.15);
  clip-path:polygon(9px 0,100% 0,100% calc(100% - 9px),calc(100% - 9px) 100%,0 100%,0 9px);
  transition:color .14s,border-color .14s,filter .14s;}
.rt-editbtn:hover{border-color:var(--brass-lit);color:var(--bone);filter:brightness(1.2);}

/* ---------------------------- VOX DRAWER ----------------------------
   Plasma cyan, picked off the concept art's reactor glow so the machine
   voice never blends into the ambient green. */

.rt-scrim{position:fixed;inset:0;z-index:40;background:rgba(3,6,4,.8);
  backdrop-filter:blur(2px);}
.rt-vox{position:fixed;left:0;right:0;bottom:0;z-index:41;
  max-height:88vh;overflow-y:auto;
  background:linear-gradient(180deg,#08201d,#050d0c 60%);
  border-top:1px solid var(--vox);
  box-shadow:0 -12px 44px -16px rgba(127,232,216,.32);
  padding:16px 14px calc(20px + env(safe-area-inset-bottom));}
.rt-vox-in{max-width:760px;margin:0 auto;}
.rt-vox-h{display:flex;align-items:center;gap:9px;margin-bottom:6px;}
.rt-vox-t{font-family:var(--display);font-size:15px;font-weight:600;
  letter-spacing:.14em;text-transform:uppercase;color:var(--vox);
  text-shadow:0 0 20px rgba(127,232,216,.45);}
.rt-close{margin-left:auto;width:32px;height:32px;line-height:1;font-size:17px;
  cursor:pointer;background:none;border:1px solid var(--brass-dim);color:var(--dim);
  transition:color .14s,border-color .14s;}
.rt-close:hover{color:var(--vox);border-color:var(--vox);}
.rt-vox-hint{font-size:13.5px;color:var(--dim);margin:0 0 12px;line-height:1.55;}

.rt-ta{width:100%;min-height:108px;resize:vertical;padding:12px;
  font-family:var(--mono);font-size:13.5px;line-height:1.55;
  color:var(--vox);background:#030a09;border:1px solid #1d4a44;
  text-shadow:0 0 12px rgba(127,232,216,.35);
  box-shadow:inset 0 2px 10px rgba(0,0,0,.6);}
.rt-ta::placeholder{color:#3e6f68;}
.rt-ta:focus{outline:none;border-color:var(--vox);
  box-shadow:inset 0 2px 10px rgba(0,0,0,.6),0 0 0 1px var(--vox);}

.rt-quick{display:flex;flex-wrap:wrap;gap:6px;margin:11px 0 4px;}
.rt-slider{width:100%;accent-color:#c9a961;margin:4px 0 10px;}
.rt-sl-l{display:flex;justify-content:space-between;
  font-family:var(--mono);font-size:10px;color:var(--dim);letter-spacing:.16em;}
.rt-select{width:100%;padding:10px;margin-bottom:11px;
  font-family:var(--mono);font-size:12.5px;
  color:var(--text);background:var(--well);border:1px solid var(--brass-dim);}
.rt-select:focus{outline:none;border-color:var(--vox);}

.rt-speak{width:100%;cursor:pointer;padding:14px;
  font-family:var(--display);font-weight:700;font-size:13px;
  letter-spacing:.2em;text-transform:uppercase;
  color:var(--vox);border:1px solid var(--vox);
  background:linear-gradient(180deg,#0e3b35,#061a17);
  text-shadow:0 0 16px rgba(127,232,216,.5);
  clip-path:polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px);
  transition:filter .14s;}
.rt-speak:hover{filter:brightness(1.2);}
.rt-speak:disabled{opacity:.4;cursor:default;filter:none;}
.rt-speak.stop{border-color:var(--rust);color:#f0b09a;
  background:linear-gradient(180deg,#3c1409,#1f0a05);
  text-shadow:0 0 16px rgba(192,85,42,.5);}

.rt-warn{padding:11px 12px;margin-bottom:12px;font-size:13.5px;line-height:1.55;
  color:#f0b09a;border:1px solid var(--crimson);
  border-left:3px solid var(--rust);background:#1e0c07;}

/* Same shape as rt-warn, brass instead of crimson: a confirmation dressed as a
   warning reads as a failure. */
.rt-note{padding:11px 12px;margin-bottom:12px;font-size:13.5px;line-height:1.55;
  color:var(--bone);border:1px solid var(--brass);
  border-left:3px solid var(--gold);background:#0b1512;}

/* ============================= RESPONSIVE =============================
   Mobile-first single column. The tab rail is kept at every size — it
   just stops scrolling once the tabs fit. */

/* Phone: the portrait leads, centred, and everything else wraps underneath.
   Beside the stats it was a 126px column stretched by align-items:stretch to
   whatever height the gauges came to — measured 112x307, a strip. An earlier
   pass asked for that full-height column; stacking replaces it. */
@media (max-width:699px){
  /* the header row folds into a panel under the header */
  .rt-burger{display:grid;}
  .rt-head-btns{display:none;position:absolute;left:0;right:0;top:100%;
    flex-direction:column;align-items:stretch;gap:5px;margin:0;
    padding:9px 14px calc(11px + env(safe-area-inset-bottom));
    background:linear-gradient(180deg,#101a14,#0d1611);
    border-bottom:1px solid var(--brass-dim);
    box-shadow:0 14px 30px -14px #000;}
  .rt-head-btns.open{display:flex;}
  .rt-head-btns.open .rt-headbtn,
  .rt-head-btns.open .rt-voxbtn{width:100%;padding:13px;font-size:12px;}

  .rt-idcard{flex-direction:column;align-items:center;gap:13px;}
  .rt-portrait-wrap{width:min(236px,64vw);}
  /* flex:none so the frame follows the image instead of the row height, and a
     portrait aspect so it cannot be stretched into a strip again */
  .rt-port-img{flex:none;aspect-ratio:3 / 4;min-height:0;font-size:56px;}
  .rt-idtext{width:100%;}
  .rt-h2{text-align:center;font-size:25px;}
  .rt-h2::after{background:linear-gradient(90deg,transparent,var(--brass) 50%,transparent);}
  .rt-lead{text-align:center;margin-bottom:14px;}
}

@media (max-width:399px){
  .rt-croll{display:none;}                       /* raw roll is the first to go */
  .rt-derived{grid-template-columns:repeat(2,1fr);}
  .rt-cval{font-size:21px;min-width:34px;}
}

@media (min-width:700px){
  .rt-2col{grid-template-columns:repeat(2,1fr);}
  .rt-idcard{gap:18px;}
  /* the portrait is the character, so it leads the dossier at every size */
  .rt-portrait-wrap{width:212px;}
  .rt-port-img{min-height:250px;font-size:64px;}
  /* a name field has no business being 1100px wide */
  .rt-intro{max-width:520px;}
}

@media (min-width:900px){
  .rt-portrait-wrap{width:264px;}
  .rt-port-img{min-height:320px;font-size:78px;}
  .rt-wrap{max-width:1040px;padding-bottom:120px;}
  .rt-head-in,.rt-nav-in{max-width:1040px;}
  .rt-steps{justify-content:flex-start;flex-wrap:wrap;overflow-x:visible;}
  .rt-cards{grid-template-columns:repeat(2,1fr);padding:24px 20px 21px;}
  .rt-sheet{padding:24px 22px 19px;}
  .rt-row{padding:9px 5px;}
  .rt-cname{font-size:16px;}
  .rt-cval{font-size:27px;min-width:46px;}
  .rt-nav .rt-btn{flex:0 1 220px;}
  .rt-nav-in{justify-content:flex-end;}
}

@media (min-width:1280px){
  .rt-wrap{max-width:1200px;}
  .rt-head-in,.rt-nav-in{max-width:1200px;}
  .rt-cards{grid-template-columns:repeat(3,1fr);}
}

@media (prefers-reduced-motion:reduce){
  .rt-root *,.rt-root *::before,.rt-root *::after{
    transition:none!important;animation:none!important;}
}

/* ============================== PRINT ==============================
   A dossier to hand across the table, not a screenshot of the app.
   The interactive sheet is hidden and .rt-print draws every section at once,
   because the screen dossier is tabbed — printing it directly would emit
   whichever single tab happened to be open.
   ponytail: no PDF library. The browser's own dialog saves to PDF, and does it
   better than rasterising the DOM to a canvas would; jsPDF/html2canvas would
   add a megabyte to produce blurrier output with worse text. */

.rt-print{display:none;}

@media print{
  /* The root element's background covers the whole canvas, page margins
     included, so the sheet still bleeds dark to every edge while each page
     keeps a real margin. Padding on the content instead would only inset the
     first page — anything flowing onto page two would start against the edge. */
  @page{margin:12mm;}

  /* Every rule below would be dropped as "background graphics" without this.
     It is what makes the printed sheet the app's sheet rather than a
     black-on-white transcript of it. */
  html,body,.rt-root,.rt-print,.rt-print *{
    -webkit-print-color-adjust:exact;print-color-adjust:exact;}

  .rt-head,.rt-nav,.rt-steps,dialog,.no-print{display:none!important;}
  /* one rule for the id card, stat sheet, tab rail and tab panel */
  .rt-dossier > *:not(.rt-print){display:none!important;}
  .rt-root::after{display:none;}     /* the vignette darkens the lower corners */

  /* The literal, not var(--void): the custom properties are declared on
     .rt-root, so html and body cannot see them. Same value as index.html. */
  html,body{background:#070a08;}
  .rt-root{min-height:0;font-size:10.5pt;color:var(--text);
    /* fixed attachment paints the gradient on the first page only */
    background:var(--void);background-attachment:scroll;}
  .rt-wrap{max-width:none;padding:0;}

  /* Glows read as smudges on paper; the colour they were carrying stays. */
  *,*::before,*::after{text-shadow:none!important;box-shadow:none!important;}

  .rt-print{display:block;}

  /* ---- identity: brass-bezelled glass, as on the dossier ---- */
  .rt-pr-head{display:flex;gap:6mm;align-items:flex-start;
    padding:5mm;margin-bottom:5mm;
    border:1px solid var(--brass);
    background:linear-gradient(180deg,var(--panel2),var(--panel) 60%,var(--well));}
  .rt-pr-portrait{width:34mm;height:45mm;object-fit:cover;flex:none;
    border:1px solid var(--brass-lit);}
  .rt-pr-id{flex:1;min-width:0;}
  .rt-print h1{font-family:var(--display);font-size:19pt;margin:0;
    letter-spacing:.04em;text-transform:uppercase;color:var(--brass-lit);}
  .rt-pr-sub{font-family:var(--mono);font-size:8.5pt;letter-spacing:.1em;
    margin:2mm 0 4mm;color:var(--green-dim);}

  /* ---- the gauge tiles ---- */
  .rt-pr-stamps{display:flex;flex-wrap:wrap;gap:3mm;margin:0;}
  .rt-pr-stamps > div{border:1px solid var(--brass);padding:2mm 3mm;min-width:20mm;
    text-align:center;
    background:linear-gradient(180deg,#241d0f,#0d1109);}
  .rt-pr-stamps dt{font-family:var(--mono);font-size:7pt;letter-spacing:.16em;
    text-transform:uppercase;color:var(--brass-lit);opacity:.85;}
  .rt-pr-stamps dd{margin:1.5mm 0 0;font-family:var(--display);font-size:15pt;
    font-weight:700;line-height:1;color:var(--gold-lit);}

  /* Ticked with a pen at the table, so a taken box is filled and the rest are
     left as empty brass outlines to write into. */
  .rt-pr-boxes{display:flex;flex-wrap:wrap;gap:1.2mm;margin-top:3mm;}
  .rt-pr-box{width:4.5mm;height:4.5mm;border:1px solid var(--brass);
    background:var(--well);}
  .rt-pr-box.taken{background:var(--crimson);border-color:var(--rust);}

  /* ---- parchment sections, the same inserts the dossier uses ---- */
  .rt-pr-sect{margin-bottom:4mm;padding:4mm;
    break-inside:avoid;page-break-inside:avoid;
    color:var(--parch-ink);
    border:1px solid var(--brass-dim);
    background:
      repeating-linear-gradient(94deg,rgba(120,100,60,.05) 0 2px,transparent 2px 5px),
      linear-gradient(172deg,var(--parch-hi),var(--parch) 55%,#d8cba7);}
  .rt-pr-sect > h2{display:flex;align-items:center;gap:2mm;
    font-family:var(--mono);font-size:8pt;letter-spacing:.18em;
    text-transform:uppercase;margin:0 0 3mm;color:#6d5726;}
  .rt-pr-sect > h2::after{content:"";flex:1;height:1px;
    background:linear-gradient(90deg,rgba(109,87,38,.55),transparent);}
  .rt-pr-cols{columns:2;column-gap:8mm;}
  .rt-pr-cols.three{columns:3;}
  .rt-pr-list{margin:0;padding-left:4.5mm;font-size:9.5pt;line-height:1.55;
    orphans:2;widows:2;}
  .rt-pr-list li{break-inside:avoid;page-break-inside:avoid;}
  .rt-pr-list li::marker{color:#8a6f31;}
  .rt-pr-none{margin:0;font-size:9.5pt;font-style:italic;color:var(--parch-dim);}

  /* ---- characteristics: the backlit stat panel, not a parchment table ---- */
  .rt-pr-chars{width:100%;border-collapse:collapse;font-size:9.5pt;
    color:var(--text);
    background:linear-gradient(180deg,var(--panel),var(--well));}
  .rt-pr-chars th,.rt-pr-chars td{border:1px solid var(--brass-dim);
    padding:1.8mm 2.5mm;text-align:left;}
  .rt-pr-chars th{font-family:var(--mono);font-size:7.5pt;letter-spacing:.14em;
    text-transform:uppercase;color:var(--brass-lit);
    border-color:var(--brass);}
  .rt-pr-chars td.n{text-align:center;font-family:var(--display);font-size:13pt;
    font-weight:700;width:16mm;color:var(--green);}
  /* left empty on purpose: the value a test actually uses, written in by hand */
  .rt-pr-chars td.blank{width:24mm;background:var(--well);}
  /* the characteristics block is glass, so it keeps the dark frame */
  .rt-pr-sect.rt-pr-dark{background:none;border-color:var(--brass);
    padding:0;color:var(--text);}
  .rt-pr-sect.rt-pr-dark > h2{color:var(--brass-lit);
    padding:3mm 3mm 0;margin-bottom:2mm;}
  .rt-pr-sect.rt-pr-dark > h2::after{
    background:linear-gradient(90deg,var(--brass-dim),transparent);}

  .rt-pr-kv{margin:0;font-size:9.5pt;line-height:1.6;}
  .rt-pr-kv dt{font-family:var(--mono);font-size:7.5pt;letter-spacing:.14em;
    text-transform:uppercase;float:left;clear:left;width:34mm;color:#6d5726;}
  .rt-pr-kv dd{margin:0 0 1mm 34mm;}

  .rt-pr-foot{margin-top:5mm;padding-top:2mm;
    border-top:1px solid var(--brass-dim);
    font-family:var(--mono);font-size:7pt;letter-spacing:.12em;
    color:var(--dim);display:flex;justify-content:space-between;}
}
`;

/* ============================ COMPONENTS ============================ */

function ModTags({ mods }) {
  const entries = Object.entries(mods || {});
  if (!entries.length) return null;
  return (
    <div className="rt-mods">
      {entries.map(([k, v]) => (
        <span key={k} className={'rt-mod ' + (v > 0 ? 'up' : 'dn')}>
          {CHAR_SHORT[k]} {v > 0 ? '+' : ''}{v}
        </span>
      ))}
    </div>
  );
}

function OptionCard({ item, selected, onSelect, choices, onChoose }) {
  return (
    <div className={'rt-card' + (selected ? ' sel' : '')} onClick={onSelect}>
      <div className="rt-card-h">
        <span className="rt-card-n">{item.name}</span>
      </div>
      <p className="rt-card-b">{item.blurb}</p>
      <ModTags mods={item.mods} />

      {selected && (
        <div className="rt-detail" onClick={(e) => e.stopPropagation()}>
          {item.skills && <p className="rt-dl"><b>Skills</b> — {item.skills.join(', ')}</p>}
          {item.talents && item.talents.length > 0 && <p className="rt-dl"><b>Talents</b> — {item.talents.join(', ')}</p>}
          {item.traits && item.traits.map((t, i) => <p className="rt-dl" key={i}>{t}</p>)}
          {item.notes && item.notes.map((n, i) => <p className="rt-dl" key={'n' + i}>{n}</p>)}
          {item.gear && <p className="rt-dl"><b>Gear</b> — {item.gear}</p>}
          {item.woundText && <p className="rt-dl"><b>Wounds</b> — {item.woundText}</p>}

          {activeChoices(item, choices).map((c) => {
            const on = c.options.find((o) => o.label === choices[c.id]);
            return (
              <div key={c.id}>
                <div className="rt-choice-l">{c.label}</div>
                <div className="rt-opts">
                  {c.options.map((o) => (
                    <button
                      key={o.label}
                      className={'rt-opt' + (choices[c.id] === o.label ? ' on' : '')}
                      aria-pressed={choices[c.id] === o.label}
                      onClick={() => onChoose(c.id, o.label)}
                    >{o.label}</button>
                  ))}
                </div>
                {/* An option with choices of its own is a package: say what is in it. */}
                {on && on.choices && (
                  <div className="rt-pack">
                    {on.aptitudes && <p className="rt-dl"><b>Aptitudes</b>: {on.aptitudes.map((a) => (Array.isArray(a) ? a.join(' or ') : a)).join(', ')}</p>}
                    {on.skills && on.skills.length > 0 && <p className="rt-dl"><b>Skills</b>: {on.skills.join(', ')}</p>}
                    {on.talents && on.talents.length > 0 && <p className="rt-dl"><b>Talents</b>: {on.talents.join(', ')}</p>}
                    {(on.traits || []).map((t) => <p className="rt-dl" key={t}>{t}</p>)}
                    {on.gear && <p className="rt-dl"><b>Gear</b>: {on.gear}</p>}
                    {(on.notes || []).map((n) => <p className="rt-dl" key={n}>{n}</p>)}
                    {on.source && <p className="rt-psynote">{on.source}</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============================== THE APP ============================== */

export default function RogueTraderBuilder({ me, cloud }) {
  const [name, setName] = useState('');
  const [gender, setGender] = useState(''); // 'Male' | 'Female' | 'Other' | ''
  // A free-text background the player can overwrite. Blank means "show the
  // auto-generated placeholder" rather than "no background" — see lore.js.
  const [background, setBackground] = useState('');
  const [sel, setSel] = useState({});          // stepId -> optionId
  const [choices, setChoices] = useState({});  // choiceId -> option label
  const [rolls, setRolls] = useState(null);    // characteristic base values
  const [woundRoll, setWoundRoll] = useState(null);
  const [damage, setDamage] = useState(0);       // wounds taken in play
  const [woundBonus, setWoundBonus] = useState(0); // level-ups, Sound Constitution
  // Fate is spent and regained in play; Profit Factor shifts with the
  // dynasty's fortunes. Stored as deltas on the derived values rather than
  // absolutes, so changing the origin path still flows through.
  const [fateAdj, setFateAdj] = useState(0);
  const [profitAdj, setProfitAdj] = useState(0);
  // Corruption and Insanity Points accrue from warp exposure, horror and
  // xenos influence over a campaign. The origin path only ever notes a
  // one-off die roll ("1d5 Insanity Points") for the player to add in by
  // hand — there is no other running total to derive these from.
  const [corruption, setCorruption] = useState(0);
  const [insanity, setInsanity] = useState(0);
  // XP spent before this sheet existed. The app only knows about advances
  // bought through its own Advances tab, so a character created elsewhere —
  // every premade, and any starting Explorer who used their 500 at creation —
  // would otherwise show that allowance as still available.
  const [spentAdj, setSpentAdj] = useState(0);
  // Imported sheets: characteristics/wounds/fate stated outright rather than
  // derived. Null means this character was built here and derives normally.
  const [finalTotals, setFinalTotals] = useState(null);
  const [finalWounds, setFinalWounds] = useState(null);
  const [finalFate, setFinalFate] = useState(null);
  // Point-buy: 25 base plus an allocation from a pool of 100. Feeds `rolls`,
  // since the result is a pre-modifier value exactly like a 2d10+25 roll.
  const [pointAlloc, setPointAlloc] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [psyRating, setPsyRating] = useState(0);   // 0 = not a psyker
  const [blueprint, setBlueprint] = useState(EMPTY_BLUEPRINT);
  // The table's homebrew hulls and components. Held here rather than in the
  // blueprint so several ships can share them, and copied INTO the blueprint
  // whenever it is edited so a ship pushed to the bridge arrives complete.
  const [homebrew, setHomebrew] = useState(EMPTY_HOMEBREW);
  // Saving must not start before the library has been loaded, or an empty
  // initial state would be written straight over the stored one.
  const [homebrewLoaded, setHomebrewLoaded] = useState(false);
  const [homebrewErr, setHomebrewErr] = useState('');
  const [shipRole, setShipRole] = useState('');    // '' = no station
  const [shipOpen, setShipOpen] = useState(false);
  const [gmOpen, setGmOpen] = useState(false);
  // The boarding map's own window. Owned here rather than in the GM panel so
  // that closing the dashboard mid-encounter does not shut the map with it.
  const [mapWindow, setMapWindow] = useState(false);
  // A handout on the table's screen (HandoutsPanel.jsx): over the boarding
  // map's window, or the void chart's, or in a window of its own.
  const [tableHandout, setTableHandout] = useState(null);
  // GSAP from the CDN, asked for once at the start so it is here before the
  // first handout or curtain wants it (gsapcdn.js). Nothing waits on it.
  useEffect(() => { loadGsap(); }, []);
  /* TRIGGER ZONES going off on the map (triggers.js): the sound played, the
     handout put up, and the note kept here so every copy of the map and the
     dashboard show the GM the same thing. */
  const [sprung, setSprung] = useState(null);
  const onTriggers = (fired) => {
    setSprung(fired);
    // And on the record, in the GM's log.
    for (const f of fired) gun.say({ kind: 'event', text: `${f.name || 'A trigger'} went off.${f.note ? ' ' + f.note : ''}` });
    const mine = readHandouts(homebrew && homebrew.handouts);
    for (const f of fired) {
      if (f.cue) playCue(f.cue);
      const h = f.handout ? mine.find((x) => x.id === f.handout) : null;
      if (h) setTableHandout(h);
    }
  };
  const triggerCues = getAmbienceBoard().cues.map((c) => ({ id: c.id, name: c.name }));
  const triggerHandouts = readHandouts(homebrew && homebrew.handouts).map((h) => ({ id: h.id, name: handoutLabel(h) }));
  // The party's answer to an event card, taken on the map: the card turns
  // into its outcome, and the outcome goes on the record.
  /* THE CURTAIN (Curtain.jsx): black down over the table's screens while a
     scene is changed under them, then up again. With no table screen open
     there is nothing to hide, and the change is simply made. */
  const [curtain, setCurtain] = useState(false);
  const fadeTable = async (fn) => {
    const open = mapWindow || (voidWindow && combat.void && combat.void.map) || Boolean(tableHandout);
    if (!open) { await fn(); return; }
    setCurtain(true);
    await new Promise((r) => setTimeout(r, 450));
    try { await fn(); } finally { setTimeout(() => setCurtain(false), 200); }
  };
  /* The tab and the tool, held here rather than inside the map, because there
     may be two copies of the map: the one on the projector and the control
     panel the GM may open on the dashboard beside it. One selection between
     them, or picking a tool on the panel would change nothing on the map the
     table is looking at. */
  const [mapTab, setMapTab] = useState('build');
  const [mapMode, setMapMode] = useState('stamp');
  // The overlay's settings too: two copies with a weapon each meant the
  // control panel said Heavy Flamer while the map drew a lasgun.
  const [mapWeapon, setMapWeapon] = useState('lasgun');
  const [mapLos, setMapLos] = useState(true);
  const [mapRings, setMapRings] = useState(true);
  const [mapCone, setMapCone] = useState(30);   // the whole cone, not the half
  const [mapPsyRating, setMapPsyRating] = useState(3);
  const [mapPsyMode, setMapPsyMode] = useState('unfettered');
  const [mapLight, setMapLight] = useState('dark');
  const [mapLightScope, setMapLightScope] = useState('room');
  // Every other option of the tool in hand (the pen, the cover, the marker…),
  // in one bag, so the two copies of the map have the same thing in hand.
  const [mapOpts, setMapOpts] = useState({});
  const sharedMapTools = useMemo(() => ({
    opts: mapOpts, setOpt: (k, v) => setMapOpts((o) => (o[k] === v ? o : { ...o, [k]: v })),
    tab: mapTab, setTab: setMapTab, mode: mapMode, setMode: setMapMode,
    weaponKey: mapWeapon, setWeaponKey: setMapWeapon,
    showLos: mapLos, setShowLos: setMapLos,
    showRings: mapRings, setShowRings: setMapRings,
    coneAngle: mapCone, setConeAngle: setMapCone,
    psyRating: mapPsyRating, setPsyRating: setMapPsyRating,
    psyMode: mapPsyMode, setPsyMode: setMapPsyMode,
    lightType: mapLight, setLightType: setMapLight,
    lightScope: mapLightScope, setLightScope: setMapLightScope
  }), [mapOpts, mapTab, mapMode, mapWeapon, mapLos, mapRings, mapCone, mapPsyRating, mapPsyMode, mapLight, mapLightScope]);
  const [mapErr, setMapErr] = useState('');
  // The void chart's window, owned here for the same reason. voidShot is a
  // shot lined up on the chart waiting to be read by the gunnery panel: it
  // lives here so the chart can be in its own window while the panel is not.
  const [voidWindow, setVoidWindow] = useState(false);
  /* The chart's tool, held here rather than inside it, because there may be
     two copies: the one in its own window and the control panel the GM may
     open on the dashboard beside it. One selection between them, or picking a
     tool on the panel would change nothing on the chart. */
  const [voidTool, setVoidTool] = useState('select');
  const [voidControls, setVoidControls] = useState(false);
  const sharedVoidTools = useMemo(
    () => ({ tool: voidTool, setTool: setVoidTool }), [voidTool]);
  const [voidWindowErr, setVoidWindowErr] = useState('');
  const [voidShot, setVoidShot] = useState(null);
  const [voidLibMsg, setVoidLibMsg] = useState({ error: '', note: '' });

  /* ---- generated grounds: their own store, not the homebrew library ----
     A ground carries its floor as a data URL. Signed in, the index comes
     back without floors and a floor is fetched when a deck actually needs
     one; signed out there is no network to spare, so the browser holds them
     whole. Owned here rather than in the GM panel because the map's own
     window needs to save into it too — that window is where a GM works
     during a session, and until now its save button was simply dead. */
  const [grounds, setGrounds] = useState([]);
  const [groundErr, setGroundErr] = useState('');
  const groundsReached = useRef(false);
  const [groundRecoverNote, setGroundRecoverNote] = useState('');
  const groundReindexing = useRef(null);   // as decksReached, for the grounds the account holds
  /* What a signed-in browser carried up from its own storage, said once. The
     decks and the grounds are moved by separate effects, so the tally is kept
     here and the sentence rebuilt from it each time one of them adds to it. */
  const [moveNote, setMoveNote] = useState('');
  const moveTally = useRef({ decks: 0, grounds: 0, left: 0 });
  const owner = me ? (me.uid || me.email || '') : '';
  const tallyMove = (add) => {
    const t = moveTally.current;
    for (const k of Object.keys(add)) t[k] += add[k];
    setMoveNote(describeMove(t));
  };

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        let list = cloud ? await groundsList() : readLocalGrounds();
        /* Floors uploaded or generated while signed out are in this browser
           only. Send up the ones the account lacks, so they are on the other
           device too; a floor that will not go (over the account's size
           limit) stays here and is counted, not dropped. */
        if (cloud && owner) {
          const mine = restorable(readLocalGrounds(), list, [...movedIds('grounds', owner), ...syncedIds('grounds', owner)], (g) => Boolean(g.texture));
          if (mine.length) {
            const sent = [];
            for (const g of mine) {
              try { await groundPut(g); sent.push(g.id); } catch { /* counted below */ }
            }
            markMoved('grounds', owner, sent);
            if (sent.length) list = await groundsList();
            if (live) tallyMove({ grounds: sent.length, left: mine.length - sent.length });
          }
        }
        /* Floors stored in the account whose entry in its list was lost are
           listed again, once per browser; after that it is the library's own
           button. One request at a time, as for decks. */
        if (cloud && owner && !reindexTried(owner + ':grounds')) {
          try {
            groundReindexing.current = groundReindexing.current || groundsReindex();
            const { recovered } = await groundReindexing.current;
            markReindexTried(owner + ':grounds');
            if (recovered) {
              list = await groundsList();
              if (live) setGroundRecoverNote(describeRecoveredGrounds(recovered));
            }
          } catch { groundReindexing.current = null; /* asked again next time */ }
        }
        groundsReached.current = Boolean(cloud);
        if (live) setGrounds(list);
      } catch (e) {
        groundsReached.current = false;
        if (live) { setGrounds(readLocalGrounds()); setGroundErr(e.message); }
      }
    })();
    return () => { live = false; };
  }, [cloud]);

  useEffect(() => {
    if (cloud && owner && groundsReached.current) {
      rememberSynced('grounds', owner, grounds.map((g) => g.id));
    }
  }, [grounds, cloud, owner]);

  // Grounds lived in the homebrew library for one release. Move them, never
  // drop them: losing them at the store layer is the failure this split came
  // out of. The library is written back only once they are safely stored.
  useEffect(() => {
    if (!homebrewLoaded) return;
    const { legacy, cleaned } = takeLegacyGrounds(homebrew);
    if (!legacy.length) return;
    (async () => {
      const moved = [];
      for (const g of legacy) {
        try {
          if (cloud) await groundPut(g);
          moved.push(g);
        } catch (e) { setGroundErr(e.message); }
      }
      if (!moved.length) return;
      if (!cloud) writeLocalGrounds([...readLocalGrounds(), ...moved]);
      setGrounds((prev) => [...prev, ...moved.map(({ texture, ...meta }) => (cloud ? { ...meta, custom: true } : { texture, ...meta }))]);
      setHomebrew(cleaned);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homebrewLoaded]);

  /* Saves one. Signed in the floor goes to its own key and only the index
     entry is kept in memory, so a session's worth of grounds does not sit in
     the tab as megabytes of base64. */
  const saveGroundToLibrary = async (ground) => {
    const ready = readCustomTheme(ground);
    if (!ready) return null;
    try {
      if (cloud) {
        const meta = await groundPut(ready);
        // Held with its floor and its props so the deck it was just applied
        // to can draw it without a round trip back for what we already have.
        setGrounds((prev) => [...prev.filter((g) => g.id !== meta.id),
          { ...meta, texture: ready.texture, sprites: ready.sprites || null }]);
      } else {
        const next = [...readLocalGrounds().filter((g) => g.id !== ready.id), ready];
        if (!writeLocalGrounds(next)) {
          throw new Error('Could not save — browser storage is full.');
        }
        setGrounds(next);
      }
      setGroundErr('');
      return ready;
    } catch (e) {
      setGroundErr(e.message);
      return null;
    }
  };

  /* A ground's floor, fetched the first time a deck asks to be drawn on it.
     The index has no floors in it, which is the whole point of the split. */
  const loadGroundTexture = async (id) => {
    const have = grounds.find((g) => g.id === id);
    if (!have || have.texture || !cloud) return;
    try {
      const full = await groundGet(id);
      if (full && full.texture) {
        // The props come back in the same answer when the ground has any, so
        // a dressed ground is drawn complete rather than appearing and then
        // sprouting its doors a moment later.
        setGrounds((prev) => prev.map((g) => (g.id === id
          ? { ...g, texture: full.texture, sprites: full.sprites || null }
          : g)));
      }
    } catch (e) { setGroundErr(e.message); }
  };

  /* ---- saved decks: their own store, not the homebrew library ----
     A deck is a record per square, and a big one — up to 500 x 500 — took a
     large part of the homebrew library's single 900KB budget on its own. Each
     deck now has a record of its own, like a ground's floor. Signed in, the
     index comes back with a name and a size per deck and no maps, and a deck's
     map is fetched when it is opened or loaded onto the map; signed out the
     browser holds them whole.

     An entry in `decks` is { id, name, cols?, rows? } until its map is loaded,
     then also { map }. `dirty` means the map changed and has not been saved;
     `renamed` that only the name did. */
  const [decks, setDecks] = useState([]);
  const [decksLoaded, setDecksLoaded] = useState(false);
  // True once the account's own list has been read: only then is `decks` a record of what the account holds.
  const decksReached = useRef(false);
  const [deckRecoverNote, setDeckRecoverNote] = useState('');
  const reindexing = useRef(null);
  const [deckErr, setDeckErr] = useState('');

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        let list = cloud ? await decksList() : readLocalDecks().map(readSavedMap);
        // The same for decks drawn while signed out: see the grounds above.
        if (cloud && owner) {
          const mine = restorable(readLocalDecks().map(readSavedMap), list, [...movedIds('decks', owner), ...syncedIds('decks', owner)], (d) => Boolean(d.map));
          if (mine.length) {
            const sent = [];
            for (const d of mine) {
              try { await deckPut({ id: d.id, name: d.name, map: d.map }); sent.push(d.id); } catch { /* counted below */ }
            }
            markMoved('decks', owner, sent);
            if (sent.length) list = await decksList();
            if (live) tallyMove({ decks: sent.length, left: mine.length - sent.length });
          }
        }
        /* Decks stored in the account whose entry in its list was lost (a
           sign-in used to erase the list) are listed again, once per browser;
           after that it is the library's own button. */
        if (cloud && owner && !reindexTried(owner)) {
          try {
            // One request at a time: the effect can run twice in a row, and
            // two scans of the same account would find the same decks twice.
            reindexing.current = reindexing.current || decksReindex();
            const { recovered } = await reindexing.current;
            markReindexTried(owner);
            if (recovered) {
              list = await decksList();
              if (live) setDeckRecoverNote(describeRecovered(recovered));
            }
          } catch { reindexing.current = null; /* asked again next time: nothing was recorded */ }
        }
        decksReached.current = Boolean(cloud);
        if (live) { setDecks(list); setDecksLoaded(true); }
      } catch (e) {
        decksReached.current = false;
        if (live) { setDecks(readLocalDecks().map(readSavedMap)); setDeckErr(e.message); setDecksLoaded(true); }
      }
    })();
    return () => { live = false; };
  }, [cloud]);

  // What the account holds of decks, remembered so the next load can tell a
  // deck another device removed from an account that lost everything (heal.js).
  useEffect(() => {
    if (cloud && owner && decksLoaded && decksReached.current) {
      rememberSynced('decks', owner, decks.filter((d) => !d.dirty).map((d) => d.id));
    }
  }, [decks, decksLoaded, cloud, owner]);

  // Decks lived in the homebrew library until now. Move them, never drop
  // them, and write the library back only for those that are safely stored:
  // one that could not be moved stays where it was.
  useEffect(() => {
    if (!homebrewLoaded || !decksLoaded) return;
    const { legacy } = takeLegacyDecks(homebrew);
    if (!legacy.length) return;
    (async () => {
      const moved = [];
      for (const raw of legacy) {
        const d = readSavedMap(raw);
        if (decks.some((x) => x.id === d.id)) { moved.push({ id: d.id, already: true }); continue; }
        try {
          if (cloud) await deckPut(d);
          moved.push(d);
        } catch (e) { setDeckErr(e.message); }
      }
      if (!moved.length) return;
      const fresh = moved.filter((d) => !d.already);
      if (!cloud) writeLocalDecks([...decks.filter((d) => d.map), ...fresh]);
      setDecks((prev) => [...prev, ...fresh.filter((d) => !prev.some((x) => x.id === d.id))]);
      const gone = new Set(moved.map((d) => d.id));
      setHomebrew((h) => ({ ...(h || {}), battlemaps: ((h && h.battlemaps) || []).filter((d) => !(d && gone.has(d.id))) }));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homebrewLoaded, decksLoaded]);

  /* Saving. A deck whose map changed is written a moment after the last edit,
     one at a time; a renamed one sends only its name. A write that fails
     leaves the deck marked, so the next change tries again, and says why. What
     is cleared afterwards is only what was sent: if the deck changed again in
     the meantime it is still marked. */
  useEffect(() => {
    if (!decksLoaded) return undefined;
    const pending = decks.filter((d) => (d.dirty && d.map) || d.renamed);
    if (!pending.length) return undefined;
    const t = setTimeout(async () => {
      if (!cloud) {
        if (writeLocalDecks(decks)) {
          setDeckErr('');
          setDecks((prev) => prev.map((d) => (d.dirty || d.renamed ? { ...d, dirty: false, renamed: false } : d)));
        } else setDeckErr('Could not save the decks \u2014 browser storage is full.');
        return;
      }
      for (const d of pending) {
        try {
          const meta = await deckPut(d.dirty ? { id: d.id, name: d.name, map: d.map } : { id: d.id, name: d.name });
          setDeckErr('');
          setDecks((prev) => prev.map((x) => {
            if (x.id !== d.id) return x;
            const same = x.map === d.map && x.name === d.name;
            return { ...x, cols: meta.cols || x.cols, rows: meta.rows || x.rows, bytes: meta.bytes || x.bytes,
              dirty: same ? false : x.dirty, renamed: same ? false : x.renamed };
          }));
        } catch (e) { setDeckErr(e.message); }
      }
    }, 600);
    return () => clearTimeout(t);
  }, [decks, decksLoaded, cloud]);

  /* A deck with its map, fetched the first time it is wanted and kept. Null
     when it cannot be had, with the reason in deckErr. */
  const fetchDeck = async (id) => {
    const have = decks.find((d) => d.id === id);
    if (!have) return null;
    if (have.map || !cloud) return have.map ? { ...have, map: readBattleMap(have.map) } : null;
    try {
      const full = await deckGet(id);
      // Unpacked once, here, and kept that way: left packed it would be
      // unpacked again on every change to any deck.
      const map = readBattleMap(full.map);
      setDecks((prev) => prev.map((d) => (d.id === id && !d.map ? { ...d, map } : d)));
      setDeckErr('');
      return { ...have, map };
    } catch (e) { setDeckErr(e.message); return null; }
  };
  // Picks a deck to design (null picks none). The map is in hand before the
  // view changes, so what the map shows is never a deck that is still on its
  // way.
  const openDeck = async (id) => {
    if (!id) { setDeckId(null); return null; }
    const full = await fetchDeck(id);
    if (full) setDeckId(id);
    return full;
  };
  const createDeck = () => {
    const made = newBattleMap('Deck ' + (decks.length + 1));
    setDecks((prev) => [...prev, { ...made, dirty: true }]);
    setDeckId(made.id);
    return made;
  };
  const renameDeck = (id, name) =>
    setDecks((prev) => prev.map((d) => (d.id === id ? { ...d, name, renamed: true } : d)));
  const deleteDeck = async (id) => {
    if (cloud) {
      try { await deckDelete(id); } catch (e) { setDeckErr(e.message); return false; }
    }
    setDecks((prev) => {
      const next = prev.filter((d) => d.id !== id);
      if (!cloud) writeLocalDecks(next);
      return next;
    });
    setDeckId((cur) => (cur === id ? null : cur));
    return true;
  };

  /* Keeps what was built in the map's own window. The target comes from the
     caller rather than being matched on name: an id writes over that deck, no
     id makes a new one, and nothing is inferred. */
  const saveLiveDeck = ({ id, name, map }) => {
    if (id) {
      const target = decks.find((d) => d.id === id);
      if (!target) return null;
      setDecks((prev) => prev.map((d) => (d.id === id ? { ...d, map, dirty: true } : d)));
      return { ...target, map };
    }
    const made = readSavedMap({ name: String(name || '').trim() || 'Saved deck', map });
    setDecks((prev) => [...prev, { ...made, dirty: true }]);
    return made;
  };
  /* Bringing a saved deck onto the map from the window. For play it goes the
     way Publish for play does (fog on, nothing explored, every contact
     hidden), so the party is never handed a floorplan by a load. While a deck
     is being designed it simply opens that deck instead. Says which it did,
     because only a replaced live map has an earlier state worth undoing to. */
  const loadDeckOntoMap = async (deck) => {
    const full = deck.map ? deck : await fetchDeck(deck.id);
    if (!full) return false;
    if (designing) { setDeckId(full.id); return 'opened'; }
    setActiveMap(publishMap(full));
    return 'replaced';
  };
  const [brewOpen, setBrewOpen] = useState(false);
  const [bridgeOpen, setBridgeOpen] = useState(false);
  const [bridgeCode, setBridgeCode] = useState('');
  // The DYNASTY's Profit Factor, read off the shared ship while a table is
  // open. Lifted out of BridgePanel because the Acquisition test belongs to
  // the character sheet, not the bridge, and it has to spend the pooled
  // figure rather than this sheet's own derivation. null = no table open.
  const [dynastyPf, setDynastyPf] = useState(null);
  // Read once whenever this sheet is at a table, rather than waiting for the
  // bridge dialog to be opened. The dialog keeps it current while it is up
  // (see onDynastyPf in BridgePanel); without this the figure would be null
  // until the player happened to open the bridge, so a reload mid-session
  // put the sheet back on its own derivation with no sign anything had
  // changed. Leaving the table clears the code, and the figure with it.
  useEffect(() => {
    if (!bridgeCode) { setDynastyPf(null); return undefined; }
    let dropped = false;
    readBridge({ code: bridgeCode, since: 0 })
      .then((st) => {
        const pf = st && st.ship && st.ship.vitals && st.ship.vitals.profitFactor;
        if (!dropped) setDynastyPf(pf || null);
      })
      // A table that cannot be reached leaves the sheet on its own figure,
      // which is the same thing that happens when no table is open at all.
      .catch(() => {});
    return () => { dropped = true; };
  }, [bridgeCode]);
  const [fleet, setFleet] = useState([]);          // the GM's NPC ships
  const [combat, setCombat] = useState(EMPTY_COMBAT);
  const gun = useGunnery({ fleet, setFleet, combat, setCombat, blueprint, homebrew, bridgeCode, live: gmOpen || voidWindow });
  /* THE CREW VOTES (votes.js): an event card put to the table. The GM's
     screen polls the ship while a vote is open, so the tally on the card
     moves as the players pick; pressing a choice settles and closes it. */
  const [crewVote, setCrewVote] = useState(null);
  useEffect(() => {
    if (!bridgeCode || !crewVote) return undefined;
    return pollBridge({
      code: bridgeCode, getRev: () => 0, intervalMs: 3000,
      onState: (st) => { if (st && st.ship) setCrewVote(st.ship.vote ? readVote(st.ship.vote) : null); },
      onError: () => {}
    });
  }, [bridgeCode, Boolean(crewVote)]);
  const onCrewVote = bridgeCode ? (f) => {
    if (!f) {
      setCrewVote(null);
      closeCrewVote({ code: bridgeCode }).catch(() => {});
      return;
    }
    openCrewVote({ code: bridgeCode, id: f.id, title: f.name, scene: f.scene, choices: f.choices.map((c) => c.label) })
      .then((r) => setCrewVote(r && r.ship && r.ship.vote ? readVote(r.ship.vote) : null))
      .catch((e) => gun.say({ kind: 'miss', text: 'Vote: ' + e.message }));
  } : null;
  const onChoice = (f, told) => {
    if (!told) return;
    setSprung((prev) => (prev || []).map((x) => (x.id === f.id ? told : x)));
    gun.say({ kind: 'event', text: `${told.name}.${told.note ? ' ' + told.note : ''}` });
    if (crewVote && crewVote.id === f.id && bridgeCode) {
      setCrewVote(null);
      closeCrewVote({ code: bridgeCode }).catch(() => {});
    }
  };
  const triggerProps = {
    cues: triggerCues, handouts: triggerHandouts, onTriggers, sprung, onDismissSprung: () => setSprung(null), onChoice,
    crewVote, onCrewVote
  };
  const voidRoster = useMemo(
    () => (gmOpen || voidWindow ? buildVoidRoster({ fleet, combat, blueprint, homebrew }) : []),
    [gmOpen, voidWindow, fleet, combat, blueprint, homebrew]
  );
  // An enemy added from the void chart's own window, as the Fleet tab adds one.
  const npcHulls = useMemo(() => allHulls(usableCustom(homebrew)).map((h) => ({ id: h.id, name: h.name, cls: h.cls })), [homebrew]);
  const addNpcShip = (hullId) => {
    const hull = hullById(hullId, usableCustom(homebrew));
    if (hull) setFleet((f) => [...f, newNpcShip(hull, f)]);
  };
  /* The crew's hull, picked from the Fleet tab or the void chart when the
     Ship tab never got one. The blueprint is the crew's own, so it is the
     same change the Ship tab makes (weapons cleared with the hull: the mounts
     are the hull's). Vitals already kept for a hull-less ship read 0 hull,
     which would put it in the fight already wrecked: they start whole. */
  const pickCrewHull = (hullId) => {
    const hull = hullById(hullId, usableCustom(homebrew));
    if (!hull) return;
    setBlueprint((b) => ({ ...b, hullId, weapons: [] }));
    setCombat((c) => (c.playerVitals
      ? { ...c, playerVitals: { ...c.playerVitals, hullIntegrity: hull.hullIntegrity } } : c));
  };

  /* ---- saved void charts ----
     Kept in the homebrew library (see MAX_LIBRARY_BYTES in voidmap.js for why
     they are capped well under it). Owned here, not in the dashboard, so the
     chart's own window can save, open, start and close charts too. */
  const voidCharts = useMemo(() => readVoidLibrary(homebrew && homebrew.voidcharts), [homebrew]);
  const voidChartId = (combat.void && combat.void.chartId) || null;
  const voidSaved = voidChartId ? voidCharts.find((c) => c.id === voidChartId) || null : null;
  const voidLive = (combat.void && combat.void.map) || null;
  /* "Changed since it was saved", or for a chart that never was, since it was
     built or opened. A scene a seed can bring back, or a blank chart with the
     fleet on it, is not work to lose; the first thing done to it is. The
     baseline is the chart as it first arrived under this id and seed. */
  const voidJson = useMemo(() => (voidLive ? JSON.stringify(readVoidChart(voidLive)) : ''), [voidLive]);
  const voidSavedJson = useMemo(() => (voidSaved ? JSON.stringify(voidSaved.map) : ''), [voidSaved]);
  const voidBase = useRef({ key: null, json: '' });
  const voidKey = voidLive ? `${voidChartId || '-'}|${voidLive.seed}` : null;
  if (voidBase.current.key !== voidKey) voidBase.current = { key: voidKey, json: voidJson };
  const voidDirty = Boolean(voidLive) && (voidSaved ? voidSavedJson !== voidJson : voidBase.current.json !== voidJson);
  const patchVoid = (patch) => setCombat((c) => ({ ...c, void: { ...(c.void || {}), ...patch } }));
  const voidLib = {
    list: voidCharts.map(voidChartSummary),
    currentId: voidSaved ? voidSaved.id : null,
    currentName: voidSaved ? voidSaved.name : '',
    dirty: voidDirty,
    error: voidLibMsg.error, note: voidLibMsg.note,
    // Over the saved chart, or as a new one. Answers whether it was kept.
    onSave: (name, asNew = false) => {
      if (!voidLive) return false;
      const r = saveVoidChart(voidCharts, { id: asNew ? null : voidChartId, name, map: voidLive });
      if (!r.ok) { setVoidLibMsg({ error: r.error, note: '' }); return false; }
      setHomebrew({ ...(homebrew || {}), voidcharts: r.library });
      patchVoid({ chartId: r.id });
      setVoidLibMsg({ error: '', note: `Saved \u201c${r.entry.name}\u201d.` });
      return true;
    },
    onSaveAs: (name) => voidLib.onSave(name, true),
    onDelete: (id) => {
      const gone = voidCharts.find((c) => c.id === id);
      setHomebrew({ ...(homebrew || {}), voidcharts: deleteVoidChart(voidCharts, id) });
      if (id === voidChartId) patchVoid({ chartId: null });
      setVoidLibMsg({ error: '', note: gone ? `Deleted \u201c${gone.name}\u201d.` : '' });
    },
    // The saved chart's ships are whoever was in the fleet when it was saved:
    // those still here keep their places, the rest come off, new ones are put on.
    onOpen: (id) => {
      const c = voidCharts.find((x) => x.id === id);
      if (!c) return;
      // Tokens the GM placed and whose ships are still in the fleet stay; none
      // are added, the ships being models on the table.
      const m = pruneVoidShips(c.map, voidRoster.map((r) => r.id));
      patchVoid({ map: m, chartId: id });
      setVoidLibMsg({ error: '', note: `Opened \u201c${c.name}\u201d.` });
    },
    onNew: () => {
      const seed = Math.random().toString(36).slice(2, 8).toUpperCase();
      patchVoid({ map: { ...newVoidMap('New chart'), seed }, chartId: null });
      setVoidLibMsg({ error: '', note: '' });
    },
    // Off the screen, and out of its window. The star system stays.
    onClose: () => {
      setCombat((c) => {
        const { map, chartId, ...rest } = c.void || {};
        return { ...c, void: rest };
      });
      setVoidWindow(false);
      setVoidLibMsg({ error: '', note: '' });
    }
  };

  /* THE MAP BOTH PLACES ARE LOOKING AT.

     The window used to render the live map while the tab could be editing a
     saved deck — two different maps, so a column added in one never showed in
     the other. The deck selection and the view live up here now, and the tab
     and the window read the same thing through the same writer.

     Has to sit BELOW `combat`: activeMap reads it while rendering, and read
     above its own declaration it is a dead zone, which took the whole app
     down rather than just the map. */
  // Memoised on the stored list: a big saved deck is stored packed, and
  // unpacking it on every render of this component would be most of what it
  // did.
  const decksForMap = useMemo(
    () => decks.map((d) => (d.map ? { ...d, map: readBattleMap(d.map) } : d)), [decks]);
  const [deckId, setDeckId] = useState(null);
  const [mapView, setMapView] = useState('design');
  const activeDeck = decksForMap.find((d) => d.id === deckId) || null;
  // Only a deck whose map is in hand can be designed.
  const designing = mapView === 'design' && activeDeck && activeDeck.map;
  const liveMapRaw = (combat && combat.ground && combat.ground.map) || null;
  const liveMap = useMemo(() => readBattleMap(liveMapRaw), [liveMapRaw]);
  const activeMap = designing ? activeDeck.map : liveMap;
  // What the map's undo history belongs to: one deck's own, or the live map's.
  const activeMapKey = designing ? activeDeck.id : 'live';
  // What the missions have tied to things on the deck in hand (maphandouts.js):
  // the deck being drawn, or the one the live map was published from.
  const mapHandouts = useMemo(
    () => handoutsOnDeck(readEndeavours(homebrew && homebrew.endeavours), designing ? activeDeck.id : liveMap.deck),
    [homebrew, designing, activeDeck && activeDeck.id, liveMap.deck]);   // eslint-disable-line react-hooks/exhaustive-deps
  const setActiveMap = (next) => {
    if (designing) {
      setDecks((prev) => prev.map((d) => (d.id === activeDeck.id ? { ...d, map: next, dirty: true } : d)));
      return;
    }
    setCombat({
      ...combat,
      ground: {
        ...((combat && combat.ground) || {}),
        npcs: (combat && combat.ground && combat.ground.npcs) || [],
        map: next
      }
    });
  };
  /* Throwing a deck out of the library, from the map's own window. The window
     is often the only thing open during a session, so the library it can add
     to has to be one it can also tidy. The caller has already asked. */
  const deleteSavedDeck = (deck) => deleteDeck(deck.id);

  /* ---- the map library, for the panel that shows it everywhere ----
     Decks and environments in one object, handed to the dashboard's Battle map
     tab and to the map's own window alike, so neither can know something the
     other does not and a change made in one is there in the other. Everything
     here goes through the functions above; nothing new is stored. */
  const fullGround = async (id) => {
    const g = grounds.find((x) => x.id === id);
    if (!g) return null;
    if (g.texture || !cloud) return g.texture ? g : null;
    try { return await groundGet(id); } catch (e) { setGroundErr(e.message); return null; }
  };
  const mapLib = {
    decks: decksForMap,
    grounds,
    currentDeckId: deckId,
    view: mapView,
    liveOccupied: Boolean(liveMapRaw) && Object.keys(liveMap.floor || {}).length > 0,
    error: deckErr || groundErr,
    // A saved deck's map, read but not opened: for joining it onto another.
    fetch: async (id) => {
      const full = await fetchDeck(id);
      return full && full.map ? full.map : null;
    },
    // To draw on: the deck is opened on the Build tab's side of the map.
    open: async (id) => {
      const full = await openDeck(id);
      if (full) setMapView('design');
      return Boolean(full);
    },
    // To run: the deck is published onto the table's map and the view follows.
    play: async (id) => {
      const full = await fetchDeck(id);
      if (!full) return false;
      setCombat((c) => ({
        ...c,
        ground: { ...((c && c.ground) || {}), npcs: (c && c.ground && c.ground.npcs) || [], map: publishMap(full) }
      }));
      setMapView('live');
      return true;
    },
    /* Down the stairs (or up them): the deck on the table is swapped for the
       one they lead to. The deck being left is kept as it stands, packed,
       beside the map, so coming back finds its doors and its fog as the party
       left them; the deck reached is the one kept from last time, or laid out
       fresh for play. The last four decks are kept, which is a ship's worth
       for a night and keeps the shared table state small. */
    travel: async (id, { via, pair } = {}) => {
      const full = await fetchDeck(id);
      if (!full) return false;
      setCombat((c) => {
        const g = (c && c.ground) || {};
        const leaving = readBattleMap(g.map);
        const kept = { ...(g.decksInPlay && typeof g.decksInPlay === 'object' ? g.decksInPlay : {}) };
        if (leaving.deck) { delete kept[leaving.deck]; kept[leaving.deck] = packBattleMap(leaving); }
        const stored = kept[id];
        delete kept[id];
        const keys = Object.keys(kept);
        while (keys.length > 4) delete kept[keys.shift()];
        const base = stored ? readBattleMap(stored) : publishMap(full);
        // Down a drop shaft, the party lands at its foot, not at stairs back.
        // Up the stairs they took, they come out at the other end of the same
        // stairs (a link's `pair`), where two join the same decks.
        const map = arriveFrom({ ...base, deck: id }, leaving.deck, { via, pair });
        return { ...c, ground: { ...g, npcs: g.npcs || [], map, decksInPlay: kept } };
      });
      setMapView('live');
      return true;
    },
    create: () => { const made = createDeck(); setMapView('design'); return made; },
    /* Many decks at once, from the ship plan (shiplinks.js): those the library
       has are given their new maps, the rest are added. Nothing is opened. */
    putMany: (list) => {
      setDecks((prev) => {
        const ids = new Set(prev.map((d) => d.id));
        const byId = new Map(list.map((d) => [d.id, d]));
        const kept = prev.map((d) => (byId.has(d.id) ? { ...d, map: byId.get(d.id).map, dirty: true } : d));
        return [...kept, ...list.filter((d) => !ids.has(d.id)).map((d) => ({ id: d.id, name: d.name, map: d.map, dirty: true }))];
      });
    },
    // A deck that comes already built (a compartment off the ship plan):
    // into the library and open to draw on, as a new one would be.
    createFrom: ({ name, map }) => {
      const made = readSavedMap({ name, map });
      setDecks((prev) => [...prev, { ...made, dirty: true }]);
      setDeckId(made.id);
      setMapView('design');
      return made;
    },
    rename: renameDeck,
    remove: deleteDeck,
    saveHere: saveLiveDeck,
    needDeck: fetchDeck,
    needTexture: loadGroundTexture,
    // Signed in only: lists decks the account stores but has lost the entries for.
    findLost: cloud ? async () => {
      const { recovered } = await decksReindex();
      if (recovered) {
        const list = await decksList();
        setDecks((prev) => [...prev, ...list.filter((d) => !prev.some((x) => x.id === d.id))]);
      }
      return recovered;
    } : null,
    // The same for environments: floors the account stores but no longer lists.
    findLostGrounds: cloud ? async () => {
      const { recovered } = await groundsReindex();
      if (recovered) {
        const list = await groundsList();
        setGrounds((prev) => [...prev, ...list.filter((g) => !prev.some((x) => x.id === g.id))]);
      }
      return recovered;
    } : null,
    duplicate: async (id) => {
      const full = await fetchDeck(id);
      if (!full) return null;
      const made = readSavedMap({ name: uniqueMapName(`${full.name || 'Untitled deck'} copy`, decks.map((d) => d.name)), map: full.map });
      setDecks((prev) => [...prev, { ...made, dirty: true }]);
      return made;
    },
    // A file of decks (or all of them) with the environments they are drawn on.
    // Maps and floors a signed-in library keeps only an index of are fetched
    // first, one at a time.
    exportDecks: async (ids) => {
      const want = ids === 'all' ? decks.map((d) => d.id) : ids;
      const full = [];
      for (const id of want) {
        const d = await fetchDeck(id);
        if (d) full.push(d);
      }
      const wantGrounds = ids === 'all' ? grounds : groundsForDecks(full, grounds);
      const gs = [];
      for (const g of wantGrounds) {
        const f = await fullGround(g.id);
        if (f) gs.push(f);
      }
      const name = ids === 'all' ? 'library' : (full[0] && full[0].name) || 'deck';
      const bundle = makeBundle({ decks: full, grounds: gs, name });
      return { text: bundleText(bundle), filename: bundleFileName(name), decks: bundle.decks.length, grounds: bundle.grounds.length };
    },
    exportGrounds: async (ids) => {
      const gs = [];
      for (const id of ids) {
        const f = await fullGround(id);
        if (f) gs.push(f);
      }
      const bundle = makeBundle({ grounds: gs, name: (gs[0] && gs[0].name) || 'environment' });
      return { text: bundleText(bundle), filename: bundleFileName((gs[0] && gs[0].name) || 'environment'), decks: 0, grounds: bundle.grounds.length };
    },
    // What an import adds: the environments it lacks (each into the ground
    // store, as a generated one is), then the decks, marked unsaved so the
    // normal save writes them.
    importPlan: async (plan) => {
      let kept = 0;
      const failed = [];
      for (const g of plan.grounds) {
        const saved = await saveGroundToLibrary(g);
        if (saved) kept++; else failed.push(g.name);
      }
      if (plan.decks.length) setDecks((prev) => [...prev, ...plan.decks.map((d) => ({ ...d, dirty: true }))]);
      return { decks: plan.decks.length, grounds: kept, failed };
    },
    renameGround: async (id, name) => {
      const g = await fullGround(id);
      if (!g) return false;
      return Boolean(await saveGroundToLibrary({ ...g, name }));
    },
    removeGround: async (id) => {
      try {
        if (cloud) await groundDelete(id);
        else if (!writeLocalGrounds(readLocalGrounds().filter((g) => g.id !== id))) {
          throw new Error('Could not delete \u2014 browser storage would not take the change.');
        }
      } catch (e) { setGroundErr(e.message); return false; }
      setGrounds((prev) => prev.filter((g) => g.id !== id));
      return true;
    }
  };
  // (deleteDeck sends the selection back to no deck when it is the one being
  // designed, so the editor is never left pointed at a deck that is gone. The
  // drawing on screen is untouched either way. It says whether it worked.)

  const [xp, setXp] = useState(5000);              // a starting Explorer's budget
  const [fateRoll, setFateRoll] = useState(null);
  const [stepIx, setStepIx] = useState(0);     // 0..5 origin, 6 characteristics, 7 dossier
  const [avatar, setAvatar] = useState(null);  // { src, framing }
  // Anything gained after character creation — advances, loot, table rulings.
  // Kept apart from `build` so the origin path stays the derived source of truth.
  const [extras, setExtras] = useState(EMPTY_EXTRAS);
  const [roster, setRoster] = useState([]);
  const [charId, setCharId] = useState(null);  // null = unsaved sheet
  // A saved character of the same name, found while saving a sheet that has
  // no id of its own. Held until the GM says which they meant.
  const [clash, setClash] = useState(null);
  const [rosterOpen, setRosterOpen] = useState(false);
  // The rules reference, open from the header and from inside the bridge and
  // the GM dashboard, so a player or a GM never has to close one to read it.
  const [loreOpen, setLoreOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);   // the phone header panel
  const [psyOpen, setPsyOpen] = useState(false);
  const [rosterErr, setRosterErr] = useState('');
  const [rosterNote, setRosterNote] = useState('');   // success, not a failure
  const [rosterBusy, setRosterBusy] = useState(false);
  const [voxOpen, setVoxOpen] = useState(false);
  const [voxText, setVoxText] = useState('');
  const [loaded, setLoaded] = useState(false);

  const vox = useVoxEngine();

  /* ---- autosave of the in-progress sheet ----
     Distinct from the roster: this is the unnamed sheet you are working on, so
     a refresh does not lose it. Was written against window.storage, which does
     not exist in a browser — every read and write threw into an empty catch,
     so nothing was ever saved. */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(AUTOSAVE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        setName(s.name || ''); setGender(s.gender || ''); setBackground(s.background || '');
        setSel(s.sel || {}); setChoices(s.choices || {});
        setRolls(s.rolls || null); setWoundRoll(s.woundRoll ?? null); setFateRoll(s.fateRoll ?? null);
        setDamage(s.damage || 0); setWoundBonus(s.woundBonus || 0);
        setFateAdj(s.fateAdj || 0); setProfitAdj(s.profitAdj || 0);
        setCorruption(s.corruption || 0); setInsanity(s.insanity || 0);
        setSpentAdj(s.spentAdj || 0);
        setFinalTotals(s.finalTotals || null);
        setFinalWounds(s.finalWounds ?? null); setFinalFate(s.finalFate ?? null);
        setPointAlloc(s.pointAlloc || null);
        setAvatar(s.avatar || null); setExtras(readExtras(s.extras));
        setPsyRating(s.psyRating || 0);
        setBlueprint(readBlueprint(s.blueprint));
        setShipRole(s.shipRole || '');
        setFleet(Array.isArray(s.fleet) ? s.fleet : []);
        setBridgeCode(s.bridgeCode || '');
        // Older sheets carried the library inside this blob. It has its own
        // home now, so it is adopted once rather than lost — see the load
        // effect below, which only adopts when nothing else is stored.
        if (s.homebrew) legacyHomebrew.current = readHomebrew(s.homebrew);
        setCombat({ ...EMPTY_COMBAT, ...(s.combat || null) });
        if (typeof s.xp === 'number') setXp(s.xp);
        if (typeof s.stepIx === 'number') setStepIx(s.stepIx);
      }
    } catch { /* nothing saved, or storage unavailable */ }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify({
          name, gender, background, sel, choices, rolls, woundRoll, fateRoll, damage, woundBonus, avatar, extras,
          fateAdj, profitAdj, corruption, insanity, spentAdj, psyRating, xp, stepIx,
          finalTotals, finalWounds, finalFate, pointAlloc, blueprint, shipRole, fleet, combat: packCombat(combat), bridgeCode
        }));
      } catch { /* quota, most likely a large portrait — the build continues in memory */ }
    }, 400);
    return () => clearTimeout(t);
  }, [name, gender, background, sel, choices, rolls, woundRoll, fateRoll, damage, woundBonus, avatar, extras,
      fateAdj, profitAdj, corruption, insanity, spentAdj, psyRating, xp, stepIx,
      finalTotals, finalWounds, finalFate, pointAlloc, blueprint, shipRole, fleet, combat, bridgeCode, loaded]);

  /* ---- aggregation ---- */
  const build = useMemo(() => {
    const out = {
      mods: {}, skills: [], talents: [], traits: [], notes: [],
      profit: 0, bonusWounds: 0, bonusFate: 0, picked: {}, gear: '', extraPicks: []
    };
    const addMods = (m) => { Object.entries(m || {}).forEach(([k, v]) => { out.mods[k] = (out.mods[k] || 0) + v; }); };
    const push = (arr, vals) => (vals || []).forEach((v) => { if (!arr.includes(v)) arr.push(v); });

    STEPS.forEach((step) => {
      const item = step.data.find((x) => x.id === sel[step.id]);
      if (!item) return;
      out.picked[step.id] = item;
      addMods(item.mods);
      push(out.skills, item.skills); push(out.talents, item.talents);
      push(out.traits, item.traits); push(out.notes, item.notes);
      out.profit += item.profit || 0;
      out.bonusWounds += item.wounds || 0;
      out.bonusFate += item.fate || 0;
      if (step.id === 'career') out.gear = item.gear || '';
      chosenOptions(item, choices).forEach((chosen) => {
        addMods(chosen.mods);
        push(out.skills, chosen.skills); push(out.talents, chosen.talents);
        push(out.traits, chosen.traits); push(out.notes, chosen.notes);
        out.profit += chosen.profit || 0;
        out.bonusFate += chosen.fate || 0;
        if (chosen.gear) out.gear = [out.gear, chosen.gear].filter(Boolean).join(' ');
      });
    });
    if (isAcolyte(out.picked.career)) {
      const bg = acolyteBackground(choices); const role = acolyteRole(choices);
      if (bg) out.extraPicks.push({ label: 'Background', name: bg.label });
      if (role) out.extraPicks.push({ label: 'Role', name: role.label });
      const apt = acolyteAptitudes({ home: sel.home, choices });
      if (apt.ready) out.extraPicks.push({ label: 'Aptitudes', name: apt.list.filter((x) => x !== 'General').join(', ') });
    }
    return out;
  }, [sel, choices]);

  const home = build.picked.home;
  const career = build.picked.career;

  // An imported sheet may carry FINAL characteristics, which already include
  // origin modifiers and advances. Those are used verbatim — applying mods on
  // top would count the origin path twice.
  const totals = useMemo(() => {
    if (finalTotals) return finalTotals;
    if (!rolls) return null;
    const t = {};
    CHAR_KEYS.forEach((k) => {
      t[k] = (rolls[k] || 0) + (build.mods[k] || 0) + (extras.charAdvances[k] || 0) * ADVANCE_STEP;
    });
    return t;
  }, [finalTotals, rolls, build.mods, extras.charAdvances]);

  const tBonus = totals ? Math.floor(totals.t / 10) : null;
  // An imported sheet states its wounds outright; a built one derives them.
  // woundMult is 1 for Aeldari (TB + die) and 2 for all standard human home worlds.
  const wounds = finalWounds != null
    ? finalWounds
    : (tBonus != null && woundRoll != null
      ? tBonus * (home ? (home.woundMult ?? 2) : 2) + woundRoll + build.bonusWounds : null);

  // wounds is the origin-path maximum; ws carries the playable state on top
  const ws = woundState(wounds, woundBonus, damage);
  const takeDamage = (n) => setDamage((d) => applyDamage(d, n, ws ? ws.max : 0));
  const changeMax = (n) => setWoundBonus((b) => adjustMax(wounds, b, n));
  const fatePoints = (fateRoll != null && home)
    ? (home.fateTable.find(([max]) => fateRoll <= max) || [0, 3])[1] + build.bonusFate : null;
  const profitFactor = 20 + build.profit;

  // Fate and Profit Factor as actually played: the origin-path derivation plus
  // whatever has been spent, burned or earned since. Both panes read these
  // rather than the raw derived values, or the steppers move state that
  // nothing displays.
  //
  // These MUST stay below fatePoints and profitFactor. Declared above them
  // they still build clean, then throw "Cannot access before initialization"
  // at runtime on every render — const has no hoisted value to read.
  // An imported sheet states its Fate outright, exactly as it does its wounds.
  // Without this the parsed value was stored, persisted and then ignored, and
  // the sheet showed the origin-path derivation instead.
  const fateBase = finalFate != null ? finalFate : fatePoints;
  const fateShown = fateBase == null ? null : Math.max(0, fateBase + fateAdj);
  // A table that has set its Profit Factor overrules the origin-path
  // derivation: there is one pool, and every Explorer draws on the same one.
  // 0 means the table has not set one, so the sheet's own figure stands.
  const ownProfit = Math.max(0, profitFactor + profitAdj);
  const profitShown = dynastyPf ? dynastyPf : ownProfit;

  /* ---- actions ---- */
  const choose = (stepId, id) => {
    setSel((p) => ({ ...p, [stepId]: id }));
    if (stepId === 'home') {
      setWoundRoll(null);
      const hw = HOME_WORLDS.find((x) => x.id === id);
      if (hw?.xenos) setStepIx(5);  // skip Birthright → Motivation for xenos
    }
  };
  const setChoice = (cid, label) => setChoices((p) => ({ ...p, [cid]: label }));

  // 2d10 on a base: 25 for a human, the species' own for the T'au.
  const baseOf = (k) => (home && home.base ? home.base[k] : 25);
  const rollAll = () => {
    const r = {};
    CHAR_KEYS.forEach((k) => { r[k] = baseOf(k) + d(10) + d(10); });
    setRolls(r);
    setWoundRoll(home ? home.woundDie() : d(5));
    setFateRoll(d(10));
  };
  const rerollOne = (k) => setRolls((p) => ({ ...p, [k]: baseOf(k) + d(10) + d(10) }));

  /* ---- point-buy: 25 base, a pool of 100 ---- */

  const startPointBuy = () => {
    const alloc = emptyAllocation();
    setPointAlloc(alloc);
    setFinalTotals(null);
    setRolls(allocationTotals(alloc));
    if (woundRoll == null) setWoundRoll(home ? home.woundDie() : d(5));
    if (fateRoll == null) setFateRoll(d(10));
  };

  const spendPoint = (k, n) => setPointAlloc((prev) => {
    const next = allocate(prev || emptyAllocation(), k, n);
    if (next !== prev) setRolls(allocationTotals(next));
    return next;
  });

  /* ---- importing a character from a sheet ---- */

  const applySheet = (s) => {
    setName(s.name || '');
    setGender(s.gender || '');
    setBackground(s.background || '');
    setSel(s.sel || {});
    setChoices(s.choices || {});
    setRolls(s.rolls || null);
    setFinalTotals(s.finalTotals || null);
    setPointAlloc(null);
    setWoundRoll(s.woundRoll ?? null);
    setFateRoll(s.fateRoll ?? null);
    setFinalWounds(s.finalWounds ?? null);
    setFinalFate(s.finalFate ?? null);
    setDamage(s.damage || 0);
    setWoundBonus(s.woundBonus || 0);
    setPsyRating(s.psyRating || 0);
    if (typeof s.xp === 'number') setXp(s.xp);
    setAvatar(s.avatar && s.avatar.src ? { src: s.avatar.src, framing: DEFAULT_FRAMING } : null);
    setExtras(readExtras(s.extras));
    setFateAdj(0); setProfitAdj(0);
    setCorruption(s.corruption || 0); setInsanity(s.insanity || 0);
    setSpentAdj(0);
    setCharId(null);
    setStepIx(7);
  };

  const loadPreset = () => {
    setName(MAGOS_PRESET.name);
    setSel({
      home: MAGOS_PRESET.home, birthright: MAGOS_PRESET.birthright, lure: MAGOS_PRESET.lure,
      trials: MAGOS_PRESET.trials, motivation: MAGOS_PRESET.motivation, career: MAGOS_PRESET.career
    });
    setChoices(MAGOS_PRESET.choices);
    // Falls back to the initial if the file is not there — see MAGOS_PRESET.
    setAvatar({ src: MAGOS_PRESET.avatar, framing: DEFAULT_FRAMING });
    setStepIx(6);
  };

  const clearAll = () => {
    setName(''); setGender(''); setBackground(''); setSel({}); setChoices({}); setRolls(null); setWoundRoll(null); setFateRoll(null);
    setDamage(0); setWoundBonus(0);
    setFateAdj(0); setProfitAdj(0); setCorruption(0); setInsanity(0); setSpentAdj(0);
    setFinalTotals(null); setFinalWounds(null); setFinalFate(null); setPointAlloc(null);
    setPsyRating(0); setXp(STARTING_XP_DEFAULT);
    setAvatar(null); setExtras(EMPTY_EXTRAS);
    setStepIx(0);
  };

  // The phone header panel overlays the page, so it has to be dismissable
  // without picking something from it.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const away = (e) => {
      if (!e.target.closest('.rt-head-btns') && !e.target.closest('.rt-burger')) {
        setMenuOpen(false);
      }
    };
    const key = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
    };
  }, [menuOpen]);

  /* ---- homebrew library: per account when signed in, per browser otherwise ---- */

  const legacyHomebrew = useRef(null);
  // False when the account's library could not be read: then nothing is
  // uploaded, because this browser's copy might be older than the account's.
  const homebrewReached = useRef(true);
  const [homebrewNote, setHomebrewNote] = useState('');
  const [homebrewLeft, setHomebrewLeft] = useState([]);

  useEffect(() => {
    let live = true;
    (async () => {
      let lib = EMPTY_HOMEBREW;
      let reached = !cloud;           // signed out, this browser IS the library
      try {
        lib = cloud ? await homebrewGet() : readLocalHomebrew();
        reached = true;
      } catch (e) {
        // Fall back to whatever this browser has rather than showing none.
        lib = readLocalHomebrew();
        if (live) setHomebrewErr(e.message);
      }
      /* Put this browser's copy back before anything is written. Taking the
         account's library as it came meant that an account which had lost its
         library (a sign-in used to erase it) overwrote the browser's copy with
         an empty one the moment it loaded. The account's own version of an
         entry always stands, and nothing it holds is removed: see heal.js. */
      if (cloud && reached && owner) {
        const known = Object.fromEntries(HOMEBREW_LISTS.map((n) => [n, syncedIds('hb.' + n, owner)]));
        const local = readLocalHomebrew();
        const { merged, added, left } = mergeHomebrew(lib, local, known);
        if (left.length) {
          // What the browser held and the account no longer does: kept in a
          // backup, and offered back, never silently dropped.
          try { localStorage.setItem(BACKUP_KEY, JSON.stringify(forStorageHomebrew(local))); } catch { /* quota */ }
        }
        if (added) lib = merged;
        if (live) {
          setHomebrewLeft(left);
          setHomebrewNote(describeRestore({ restored: added, left: left.length }));
        }
      }
      // First run on an account, or a browser whose library predates its own
      // storage key: adopt what the sheet was carrying rather than lose it.
      if (homebrewEmpty(lib) && legacyHomebrew.current
        && !homebrewEmpty(legacyHomebrew.current)) {
        lib = legacyHomebrew.current;
      }
      homebrewReached.current = reached;
      if (live) { setHomebrew(lib); setHomebrewLoaded(true); }
    })();
    return () => { live = false; };
  }, [cloud]);

  useEffect(() => {
    if (!homebrewLoaded) return undefined;
    const t = setTimeout(() => {
      // Written to this browser either way, so a library survives being
      // signed out and is there to fall back on.
      writeLocalHomebrew(homebrew);
      if (!cloud || !homebrewReached.current) return;
      homebrewPut(homebrew)
        .then(() => {
          setHomebrewErr('');
          // What the account now holds, for the next load to tell a removal
          // by another device from a loss of everything.
          if (owner) {
            const ids = homebrewIds(homebrew);
            for (const n of HOMEBREW_LISTS) rememberSynced('hb.' + n, owner, ids[n]);
          }
        })
        .catch((e) => setHomebrewErr(e.message));
    }, 600);
    return () => clearTimeout(t);
  }, [homebrew, homebrewLoaded, cloud]);

  // The entries another device removed, put back at the person's word.
  const putHomebrewBack = () => {
    setHomebrew((h) => putBack(h, homebrewLeft));
    setHomebrewLeft([]);
    setHomebrewNote('Put back. They will be in your account on every device.');
  };

  /* ---- roster: save / open / delete / start fresh ---- */

  useEffect(() => {
    if (!cloud) { setRoster(readRoster()); return; }
    let live = true;
    (async () => {
      try {
        let list = await cloudList();
        // First sign-in from a browser that already holds a roster: move it up,
        // so the characters do not look lost. The local copy is left in place
        // as a fallback rather than deleted.
        const local = readRoster();
        if (list.length === 0 && local.length > 0) {
          let moved = 0;
          for (const c of local) {
            try { await cloudPut(c); moved++; } catch { /* reported by the count */ }
          }
          list = await cloudList();
          if (live && moved) {
            setRosterNote(`Moved ${moved} character${moved === 1 ? '' : 's'} `
              + 'from this browser to your account.');
          }
        }
        if (live) setRoster(list);
      } catch (e) {
        // Fall back to whatever this browser has rather than showing nothing.
        if (live) { setRoster(readRoster()); setRosterErr(e.message); }
      }
    })();
    return () => { live = false; };
  }, [cloud]);

  // Writes one character to whichever backend is live, returning the entry to
  // keep in state (cloud mode returns metadata only — the body stays on the
  // server) or throwing a message worth showing. Local mode re-reads storage
  // instead of trusting `roster`, so a loop of imports cannot clobber the
  // entries written earlier in the same tick.
  const persist = async (entry) => {
    if (cloud) return cloudPut(entry);
    const next = upsert(readRoster(), entry);
    if (!writeRoster(next)) {
      throw new Error('Could not save — browser storage is full. '
        + 'A large portrait is the usual cause.');
    }
    return entry;
  };

  /* `mode` is how an already-saved name was resolved: undefined asks,
     'overwrite' takes the existing character's id, 'new' insists on a fresh
     one. The open sheet carries its own id and is simply written back, which
     is the ordinary case and never asks. */
  const saveCharacter = async (arg) => {
    // Wired straight to a click handler in the roster dialog, so the first
    // argument is usually a MouseEvent. Only the two words mean anything;
    // an event read as a mode would skip the question entirely.
    const mode = (arg === 'overwrite' || arg === 'new') ? arg : undefined;
    let id = charId;
    if (!id) {
      const existing = sameNamed(roster, name, charId);
      if (existing && !mode) { setClash(existing); return; }
      if (existing && mode === 'overwrite') id = existing.id;
    }
    if (!id) id = newId();
    setClash(null);
    setRosterBusy(true);
    try {
      const meta = await persist({
        id,
        name: name || 'Unnamed adept',
        career: career ? career.name : null,
        updatedAt: Date.now(),
        state: { name, gender, background, blueprint, shipRole,
                 sel, choices, rolls, woundRoll, fateRoll, damage, woundBonus, avatar, extras,
                 fateAdj, profitAdj, corruption, insanity, spentAdj, psyRating, xp,
                 finalTotals, finalWounds, finalFate, pointAlloc }
      });
      setRoster((prev) => upsert(prev, meta));
      setCharId(id);
      setRosterErr('');
      setRosterNote(cloud ? 'Saved to your account.' : 'Saved in this browser.');
    } catch (e) {
      setRosterErr(e.message);
    } finally {
      setRosterBusy(false);
    }
  };

  const openCharacter = async (id) => {
    let c = roster.find((x) => x.id === id);
    if (!c) return;
    // Cloud entries are metadata; the body is fetched on demand because the
    // index holds every character and a portrait each would be megabytes.
    if (!c.state && cloud) {
      setRosterBusy(true);
      try {
        c = await cloudGet(id);
      } catch (e) {
        setRosterErr(e.message);
        return false;                 // the dialog stays open on the message
      } finally {
        setRosterBusy(false);
      }
    }
    const s = c.state || {};
    setName(s.name || '');
    setGender(s.gender || '');
    setBackground(s.background || '');
    setSel(s.sel || {});
    setChoices(s.choices || {});
    setRolls(s.rolls || null);
    setWoundRoll(s.woundRoll ?? null);
    setFateRoll(s.fateRoll ?? null);
    setDamage(s.damage || 0);
    setWoundBonus(s.woundBonus || 0);
    setFateAdj(s.fateAdj || 0);
    setProfitAdj(s.profitAdj || 0);
    setCorruption(s.corruption || 0);
    setInsanity(s.insanity || 0);
    setSpentAdj(s.spentAdj || 0);
    setFinalTotals(s.finalTotals || null);
    setFinalWounds(s.finalWounds ?? null);
    setFinalFate(s.finalFate ?? null);
    setPointAlloc(s.pointAlloc || null);
    setAvatar(s.avatar || null);
    setExtras(readExtras(s.extras));
    setPsyRating(s.psyRating || 0);
    setBlueprint(readBlueprint(s.blueprint));
    setShipRole(s.shipRole || '');
    setXp(typeof s.xp === 'number' ? s.xp : STARTING_XP_DEFAULT);
    setCharId(id);
    setRosterErr('');
    setRosterNote('');
    setStepIx(7);
    return true;
  };

  /* A link straight to one character, #/char/<id>: what mythwired.com's list of
     everyone's characters points at. Used once and taken off the address, so a
     reload stays on whatever is open by then. A different sheet on the screen may
     hold work not saved to the roster, so it is not replaced without asking. */
  const linked = useRef((window.location.hash.match(/^#\/char\/([A-Za-z0-9_-]{1,64})$/) || [])[1] || null);
  useEffect(() => {
    const id = linked.current;
    if (!id || !loaded) return;
    const entry = roster.find((x) => x.id === id);
    if (!entry) return;                       // the list is still on its way
    linked.current = null;
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    if (id === charId) { setStepIx(7); return; }
    const inHand = Boolean(name || Object.values(sel).some(Boolean));
    if (inHand && !window.confirm(`Open ${entry.name}? Anything on the current sheet that you have not saved to the roster will be lost.`)) return;
    openCharacter(id);
  }, [roster, loaded]);

  const deleteCharacter = async (id) => {
    const c = roster.find((x) => x.id === id);
    const label = c ? c.name : 'this character';
    if (!window.confirm(`Delete "${label}" permanently? This cannot be undone.`)) return;
    if (cloud) {
      setRosterBusy(true);
      try {
        await cloudDelete(id);
      } catch (e) {
        setRosterErr(e.message);
        return;
      } finally {
        setRosterBusy(false);
      }
      setRoster((prev) => removeChar(prev, id));
    } else {
      const next = removeChar(readRoster(), id);
      writeRoster(next);
      setRoster(next);
    }
    setRosterNote('');
    if (charId === id) setCharId(null);
  };

  const newCharacter = () => {
    clearAll(); setCharId(null); setRosterErr(''); setRosterNote('');
  };

  const addExtra = (kind, value) =>
    setExtras((p) => (p[kind].includes(value) ? p : { ...p, [kind]: [...p[kind], value] }));
  const removeExtra = (kind, value) =>
    setExtras((p) => ({ ...p, [kind]: p[kind].filter((v) => v !== value) }));

  // Throne Gelt. The grant is set by the GM, purchases are lines against it,
  // and deleting a line gives the money back — see purse.js.
  const grantThrones = (n) => setExtras((p) => ({ ...p, purse: purseGrant(p.purse, n) }));
  const spendThrones = (line) => setExtras((p) => ({ ...p, purse: purseSpend(p.purse, line) }));
  const refundThrones = (id) => setExtras((p) => ({ ...p, purse: purseRefund(p.purse, id) }));

  const buyAdvance = (a) => setExtras((p) => (
    p.advances.some((x) => x.name === a.name) ? p
      : { ...p, advances: [...p.advances, { name: a.name, type: a.type, cost: a.cost, rank: a.rank, ...(a.alt ? { alt: a.alt } : {}) }] }
  ));
  const setAltRank = (name) => setExtras((p) => ({ ...p, altRank: name || '' }));
  const setInquisition = (patch) => setExtras((p) => ({ ...p, inquisition: readLegature({ ...p.inquisition, ...patch }) }));
  // A weapon's rounds and jam, written as a patch over what is there.
  const setWeaponState = (label, patch) => setExtras((p) => ({
    ...p,
    weaponState: { ...(p.weaponState || {}), [label]: { ...((p.weaponState || {})[label] || {}), ...patch } }
  }));
  const refundAdvance = (name) =>
    setExtras((p) => ({ ...p, advances: p.advances.filter((x) => x.name !== name) }));

  // A GM-approved Elite Advance: a Skill/Talent/Trait the career's own table
  // does not offer, bought outright at a cost the GM sets (typically 200-500
  // XP) rather than looked up from CAREER_ADVANCES. Rank-gating does not
  // apply to these — that gate only exists to pace what a career table
  // offers, and an Elite Advance was never on that table to begin with.
  const addEliteAdvance = (a) => setExtras((p) => (
    p.eliteAdvances.some((x) => x.name === a.name) ? p
      : { ...p, eliteAdvances: [...p.eliteAdvances, { name: a.name, type: a.type, cost: a.cost }] }
  ));
  const removeEliteAdvance = (name) =>
    setExtras((p) => ({ ...p, eliteAdvances: p.eliteAdvances.filter((x) => x.name !== name) }));

  // One +5 characteristic advance per call, cheapest (unbought) tier first —
  // the count IS the tier index into ADVANCE_LEVELS, so there is nothing to
  // pick: buying always takes the next rung, refunding always gives back the
  // last one bought.
  const buyCharAdvance = (charKey) => setExtras((p) => {
    const count = (p.charAdvances && p.charAdvances[charKey]) || 0;
    if (count >= ADVANCE_LEVELS.length) return p;
    return { ...p, charAdvances: { ...p.charAdvances, [charKey]: count + 1 } };
  });
  const refundCharAdvance = (charKey) => setExtras((p) => {
    const count = (p.charAdvances && p.charAdvances[charKey]) || 0;
    if (count <= 0) return p;
    return { ...p, charAdvances: { ...p.charAdvances, [charKey]: count - 1 } };
  });

  const stepDone = (i) => {
    if (i < 6) return !!sel[STEPS[i].id];
    if (i === 6) return !!rolls;
    return false;
  };

  const stepLabels = [...STEPS.map((s) => s.label), 'Characteristics', 'Dossier'];

  const onDossier = stepIx === 7;
  // leaving the dossier re-arms the collapsed control bar for next time
  /* The reference card this character publishes to the bridge.

     Assembled here because the GM cannot read it: a character lives under a
     key only its owner can reach, so the sheet has to volunteer a summary.
     Secret and Favour are pulled out of the notes, where the sheet importer
     puts them, because they are the two the GM reaches for at the table. */
  const noteStartingWith = (re) => {
    const hit = [...build.notes, ...extras.notes].find((x) => re.test(x));
    return hit ? hit.replace(/^[^:]*:\s*/, '') : '';
  };

  // Same gear list DossierPane assembles for the GearList display — origin
  // path entries (minus anything dropped) plus free-text additions. Split
  // into weapons and armour here by the same gear.js `kind` field
  // weaponProfile()/armourProfile() already read, so the card only ever
  // lists what ground combat could actually resolve, not raw prose.
  const cardGear = useMemo(() => [
    ...parseGear(build.gear).flat().filter((l) => !extras.gearDropped.includes(l)),
    ...extras.gear
  ], [build.gear, extras.gear, extras.gearDropped]);
  const cardWeapons = useMemo(() =>
    cardGear.filter((label) => gcWeaponProfile(label)), [cardGear]);
  const cardArmour = useMemo(() =>
    cardGear.filter((label) => gcArmourProfile(label)), [cardGear]);

  const crewCard = useMemo(() => ({
    career: career ? career.name : '',
    homeWorld: home ? home.name : '',
    characteristics: totals || {},
    wounds: ws ? `${ws.current} / ${ws.max}` : '',
    fate: fateShown,
    skills: [...build.skills, ...extras.skills],
    talents: [...build.talents, ...extras.talents],
    traits: [...build.traits, ...extras.traits],
    // Labels only, in gear.js's own spelling — the GM's terminal resolves
    // them itself (weaponProfile()/armourProfile()) rather than this card
    // carrying a second, driftable copy of the stats.
    weapons: cardWeapons,
    armour: cardArmour,
    // Read warily: this card is built outside the sheet's error fence, so a saved
    // powers list of the wrong shape must leave it empty, not take the whole app down.
    powers: [
      ...(Array.isArray(extras.powers) ? extras.powers : []),
      ...(Array.isArray(extras.advances) ? extras.advances : []).filter((a) => a && (a.type === 'Technique' || a.type === 'Power')).map((a) => a.name)
    ],
    psyRating,
    secret: noteStartingWith(/^Secret/i),
    favour: noteStartingWith(/^Favour/i)
  }), [career, home, totals, ws, fateShown, build, extras, cardWeapons, cardArmour, psyRating]);

  /* THE CREW, for the printed kit: each character's weapons and powers, from
     the cards the crew published to the bridge (kept after the bridge panel
     closes, and in this browser across visits) and this sheet's own. */
  const [crewCards, setCrewCards] = useState(() => {
    try { return JSON.parse(window.localStorage.getItem('rt:crewcards') || '[]') || []; } catch { return []; }
  });
  const takeCrew = useCallback((members) => {
    const list = (members || []).filter((mm) => mm && !mm.npc && mm.card)
      .map((mm) => ({ name: mm.name || 'Crew', weapons: mm.card.weapons || [], powers: mm.card.powers || [], psyRating: mm.card.psyRating || 0 }));
    const json = JSON.stringify(list);
    setCrewCards((prev) => (JSON.stringify(prev) === json ? prev : list));
    try { window.localStorage.setItem('rt:crewcards', json); } catch { /* private mode */ }
  }, []);
  const printCrew = useMemo(() => {
    const own = name || cardWeapons.length || crewCard.powers.length
      ? [{ name: name || 'This character', weapons: cardWeapons, powers: crewCard.powers, psyRating }] : [];
    const others = crewCards.filter((c) => c.name !== (name || ''));
    return [...own, ...others];
  }, [crewCards, name, cardWeapons, crewCard, psyRating]);

  useEffect(() => { if (!onDossier) setNavOpen(false); }, [onDossier]);

  // Vox-Synthesiser is Explorator flavour (a Magos' binary-cant vox-caster);
  // Psy is the Focus Power / Phenomena / Perils reference, of no use to a
  // character with no psychic powers to manifest. Closing the panel when its
  // condition goes false covers a career or Psy Rating change made while open.
  const voxAvailable = career?.id === 'explorator';
  const psyAvailable = psyRating > 0;
  useEffect(() => { if (!voxAvailable) setVoxOpen(false); }, [voxAvailable]);
  useEffect(() => { if (!psyAvailable) setPsyOpen(false); }, [psyAvailable]);

  /* ---------------------------- render ---------------------------- */
  return (
    <div className="rt-root">
      <style>{CSS}</style>

      <header className="rt-head">
        <div className="rt-head-in">
          <div className="rt-sigil">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.3" strokeLinecap="round">
              <circle cx="12" cy="12" r="2.9" />
              <circle cx="12" cy="12" r="7.4" opacity=".5" />
              <path d="M12 1.6v3M12 19.4v3M1.6 12h3M19.4 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M19.4 4.6l-2.1 2.1M6.7 17.3l-2.1 2.1" />
            </svg>
          </div>
          <div>
            <h1 className="rt-title">Origin Path Cogitator</h1>
            <div className="rt-sub">ROGUE TRADER / KORONUS EXPANSE</div>
          </div>
          <button className={'rt-burger' + (menuOpen ? ' open' : '')
              + (bridgeCode || vox.speaking ? ' live' : '')}
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen} aria-controls="rt-headnav"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}>
            <span /><span /><span />
          </button>

          {/* One handler for the whole row: any button in it bubbles up here
              and closes the panel, so opening a dialog does not leave the menu
              hanging over it. */}
          <div id="rt-headnav" className={'rt-head-btns' + (menuOpen ? ' open' : '')}
            onClick={() => setMenuOpen(false)}>
            <button className="rt-headbtn" onClick={() => setRosterOpen(true)}>ROSTER</button>
            <button className="rt-headbtn lore" onClick={() => setLoreOpen(true)}
              title="Lore and rules: actions, conditions, critical damage, fear, psychic powers and the ship turn">LORE</button>
            <button className="rt-headbtn ship" onClick={() => setShipOpen(true)}
              title="Voidship blueprint: hull, components, and your station">SHIP</button>
            {/* The door they signed in through, reported by /api/auth/me.
                A player never sees the GM dashboard at all. */}
            {me?.gm && (
              <button className="rt-headbtn gm" onClick={() => setGmOpen(true)}
                title="GM dashboard: the fleet, the turn, attacks and events">GM</button>
            )}
            <button className={'rt-headbtn bridge' + (bridgeCode ? ' on' : '')}
              onClick={() => setBridgeOpen(true)}
              title="The shared bridge: join a table or run one">
              {bridgeCode || 'BRIDGE'}
            </button>
            {psyAvailable && (
              <button className="rt-headbtn psy" onClick={() => setPsyOpen(true)}
                title="Focus Power, Psychic Phenomena and Perils of the Warp">PSY</button>
            )}
            {voxAvailable && (
              <button
                className={'rt-voxbtn' + (vox.speaking ? ' live' : '')}
                onClick={() => setVoxOpen(true)}
                title="Vox-Synthesiser: an Explorator's binary-cant vox-caster"
              >
                {vox.speaking ? '\u25CF VOX' : 'VOX'}
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="rt-wrap">
        <div className="rt-steps">
          {stepLabels.map((label, i) => {
            const xenosSkip = home?.xenos && i >= 1 && i <= 4;
            const cls = 'rt-step'
              + (xenosSkip ? ' na' : '')
              + (i === stepIx ? ' on' : stepDone(i) ? ' done' : '');
            return (
              <button key={label} className={cls} onClick={() => setStepIx(i)}>
                {stepDone(i) && i !== stepIx && <span className="tick">{'\u2713'}</span>}{label}
              </button>
            );
          })}
        </div>

        {stepIx < 6 && (
          <StepPane
            resetKey={charId}
            step={STEPS[stepIx]}
            selected={sel[STEPS[stepIx].id]}
            choices={choices}
            onSelect={choose}
            onChoose={setChoice}
            showIntro={stepIx === 0}
            name={name}
            setName={setName}
            gender={gender}
            setGender={setGender}
            onImport={() => setImportOpen(true)}
            xenosHome={!!(home?.xenos && stepIx >= 1 && stepIx <= 4)}
            onSkipToCareer={() => setStepIx(5)}
          />
        )}

        {stepIx === 6 && (
          <CharacteristicsPane
            rolls={rolls} totals={totals} mods={build.mods}
            rollAll={rollAll} rerollOne={rerollOne} picked={build.picked}
            pointAlloc={pointAlloc} onStartPoints={startPointBuy} onSpendPoint={spendPoint}
            finalTotals={finalTotals}
            home={home} wounds={ws ? ws.max : null} fatePoints={fateShown}
            profitFactor={profitShown} tBonus={tBonus} gear={extras.gear}
          />
        )}

        {stepIx === 7 && (
          <DossierPane
            resetKey={charId}
            name={name} gender={gender} background={background} setBackground={setBackground}
            build={build} totals={totals} homeId={sel.home} choices={choices} onChoose={setChoice}
            ws={ws} onDamage={takeDamage} onAdjustMax={changeMax}
            fatePoints={fateShown} profitFactor={profitShown}
            corruption={corruption} insanity={insanity}
            avatar={avatar} setAvatar={setAvatar}
            extras={extras} onAddExtra={addExtra} onRemoveExtra={removeExtra}
            psyRating={psyRating} onPsyRating={setPsyRating} xp={xp} onXp={setXp}
            onBuyAdvance={buyAdvance} onRefundAdvance={refundAdvance} onAltRank={setAltRank} onInquisition={setInquisition} onWeaponState={setWeaponState}
            onBuyCharAdvance={buyCharAdvance} onRefundCharAdvance={refundCharAdvance}
            onGrantThrones={grantThrones} onSpendThrones={spendThrones}
            onRefundThrones={refundThrones}
            onAddEliteAdvance={addEliteAdvance} onRemoveEliteAdvance={removeEliteAdvance}
            onFate={(n) => setFateAdj((a) => a + n)}
            onProfit={(n) => setProfitAdj((a) => a + n)}
            onCorruption={(n) => setCorruption((c) => Math.max(0, c + n))}
            onInsanity={(n) => setInsanity((v) => Math.max(0, v + n))}
            spentAdj={spentAdj} onSpentAdj={(n) => setSpentAdj((a) => Math.max(0, a + n))}
          />
        )}
      </div>

      {/* On the dossier the controls collapse to a single Edit affordance so
          the sheet reads clean; tapping it reveals Start over / Back / Save. */}
      <nav className={'rt-nav' + (onDossier && !navOpen ? ' slim' : '')}>
        <div className="rt-nav-in">
          {onDossier && !navOpen ? (
            <>
              {/* Print lives beside Edit because it only means anything on the
                  dossier — the print sheet is rendered by DossierPane. */}
              <button className="rt-editbtn" onClick={() => window.print()}
                title="Print or save the dossier as a PDF" aria-label="Print dossier">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 9V3h12v6" />
                  <path d="M6 18H4a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2" />
                  <path d="M6 14h12v7H6z" />
                </svg>
                Print
              </button>
              <button className="rt-editbtn" onClick={() => setNavOpen(true)}
                aria-expanded="false" aria-label="Show sheet controls">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
                Edit
              </button>
            </>
          ) : (
            <>
              {onDossier && (
                <button className="rt-btn ghost" onClick={clearAll}>Start over</button>
              )}
              <button className="rt-btn ghost" disabled={stepIx === 0}
                onClick={() => setStepIx((i) => Math.max(0, i - 1))}>Back</button>
              <button className="rt-btn"
                onClick={() => (onDossier ? saveCharacter() : setStepIx((i) => Math.min(7, i + 1)))}>
                {onDossier ? 'Save' : stepIx === 6 ? 'View dossier' : 'Next'}
              </button>
            </>
          )}
        </div>
      </nav>

      {clash && (
        <SaveClashDialog
          existing={clash}
          name={name}
          onOverwrite={() => saveCharacter('overwrite')}
          onNew={() => saveCharacter('new')}
          onCancel={() => setClash(null)}
        />
      )}

      {rosterOpen && (
        <RosterDialog
          roster={roster} currentId={charId} err={rosterErr} me={me}
          cloud={cloud} note={rosterNote} busy={rosterBusy}
          onSave={() => saveCharacter()} onOpen={openCharacter}
          onDelete={deleteCharacter} onNew={newCharacter}
          onClose={() => setRosterOpen(false)}
        />
      )}

      {importOpen && (
        <ImportDialog
          onApply={applySheet}
          onImportMany={async (s) => {
            const meta = await persist({
              id: newId(), name: s.name, career: null, updatedAt: Date.now(), state: s
            });
            setRoster((prev) => upsert(prev, meta));
          }}
          onPreset={loadPreset}
          onClose={() => setImportOpen(false)}
        />
      )}

      {psyOpen && (
        <PsychicPanel
          psyRating={psyRating} onPsyRating={setPsyRating}
          willpower={totals ? totals.wp : 0}
          onClose={() => setPsyOpen(false)}
        />
      )}

      {voxOpen && (
        <VoxPanel
          vox={vox} text={voxText} setText={setVoxText}
          onClose={() => setVoxOpen(false)}
          careerName={career ? career.name : null}
        />
      )}

      {shipOpen && (
        <ShipPanel
          blueprint={blueprint} setBlueprint={setBlueprint}
          homebrew={homebrew} onEditHomebrew={() => setBrewOpen(true)}
          shipRole={shipRole} setShipRole={setShipRole}
          careerName={career ? career.name : ''}
          onClose={() => setShipOpen(false)}
        />
      )}

      {loreOpen && <CodexDialog onClose={() => setLoreOpen(false)} />}

      {bridgeOpen && (
        <BridgePanel
          onLore={() => setLoreOpen(true)}
          code={bridgeCode} setCode={setBridgeCode}
          characterName={name} charId={charId} shipRole={shipRole}
          blueprint={blueprint} homebrew={homebrew} fleet={fleet} combat={combat} roster={roster}
          card={crewCard}
          // For ground combat: mirrored onto the shared ship on join (see
          // mirrorPlayerWounds in lib/bridge.js), and read back afterward so
          // this sheet is the one place Wounds actually lives.
          characteristics={totals} charWounds={ws}
          insanity={insanity} corruption={corruption}
          onInsanity={(n) => setInsanity((v) => Math.max(0, v + n))}
          onCorruption={(n) => setCorruption((v) => Math.max(0, v + n))}
          onDynastyPf={setDynastyPf}
          onCrew={takeCrew}
          onClose={() => setBridgeOpen(false)}
        />
      )}

      {brewOpen && (
        <HomebrewEditor homebrew={homebrew} setHomebrew={setHomebrew}
          err={homebrewErr} cloud={cloud}
          note={homebrewNote} leftCount={homebrewLeft.length} onPutBack={putHomebrewBack}
          onClose={() => setBrewOpen(false)} />
      )}

      {gmOpen && (
        <GmPanel
          onLore={() => setLoreOpen(true)}
          fleet={fleet} setFleet={setFleet} setBlueprint={setBlueprint} onCrewHull={pickCrewHull}
          combat={combat} setCombat={setCombat}
          blueprint={blueprint} bridgeCode={bridgeCode}
          homebrew={homebrew} setHomebrew={setHomebrew}
          mapWindow={mapWindow} setMapWindow={setMapWindow} sharedMapTools={sharedMapTools}
          mapErr={mapErr} setMapErr={setMapErr}
          voidRoster={voidRoster} voidWindow={voidWindow} setVoidWindow={setVoidWindow}
          sharedVoidTools={sharedVoidTools} voidControls={voidControls} setVoidControls={setVoidControls}
          voidWindowErr={voidWindowErr} setVoidWindowErr={setVoidWindowErr}
          voidShot={voidShot} setVoidShot={setVoidShot} gun={gun} voidLib={voidLib} mapLib={mapLib}
          grounds={grounds} onSaveGround={saveGroundToLibrary}
          onNeedGroundTexture={loadGroundTexture} groundErr={groundErr} moveNote={[moveNote, deckRecoverNote, groundRecoverNote].filter(Boolean).join(' ')}
          decks={decksForMap} deckErr={deckErr} deckId={deckId} openDeck={openDeck}
          createDeck={createDeck} renameDeck={renameDeck} deleteDeck={deleteDeck}
          mapView={mapView} setMapView={setMapView}
          activeMap={activeMap} setActiveMap={setActiveMap} activeMapKey={activeMapKey}
          tableHandout={tableHandout} setTableHandout={setTableHandout} triggerProps={{ ...triggerProps, mapHandouts }}
          printCrew={printCrew}
          loadDeck={fetchDeck}
          fadeTable={fadeTable}
          onClose={() => setGmOpen(false)}
        />
      )}

      {/* The boarding map lives OUT here, not inside the GM panel, so closing
          the dashboard to look something up does not shut the window the
          table is playing on. One React tree and one piece of state, so the
          popup and the panel can never hold different maps. */}
      {mapWindow && (
        <MapWindow
          title="Boarding map"
          /* Drawn through the keystone (keystone.js), for a projector at a slant. */
          bindFrame={bindFrame}
          onClose={(why) => {
            setMapWindow(false);
            if (why === 'blocked') {
              setMapErr('The browser blocked the pop-up. Allow pop-ups for this site, then try again.');
            }
          }}
        >
          {(win) => (<>
            {tableHandout && <TableHandout handout={tableHandout} onClose={() => setTableHandout(null)} />}
            <Curtain down={curtain} />
            <KeystonePattern />
            <BattleMap
              map={activeMap}
              onChange={setActiveMap}
              historyKey={activeMapKey}
              win={win}
              mapHandouts={mapHandouts}
              /* The projector needs the saved grounds too, or a deck built on
                 one would quietly fall back to a built-in theme out there. */
              /* THE SAVE BUTTON IN HERE WAS DEAD. The window had the picker
                 but no way to add to it, so a ground generated during a
                 session — which is when they are generated — went nowhere. */
              customThemes={grounds}
              onSaveTheme={saveGroundToLibrary}
              onNeedTexture={loadGroundTexture}
              library={mapLib}
              crew={printCrew}
              /* And a way to keep the work. This window is often the only one
                 open during a session, and until now everything built in it
                 lived on the live map with no road into the library. */
              decks={decksForMap}
              onSaveDeck={saveLiveDeck}
              onLoadDeck={loadDeckOntoMap}
              onDeleteDeck={deleteSavedDeck}
              shared={sharedMapTools}
              {...triggerProps}
            />
          </>)}
        </MapWindow>
      )}

      {voidWindow && combat.void && combat.void.map && (
        <MapWindow
          name="rt-voidmap"
          title="Void chart"
          onClose={(why) => {
            setVoidWindow(false);
            if (why === 'blocked') {
              setVoidWindowErr('The browser blocked the pop-up. Allow pop-ups for this site, then try again.');
            }
          }}
        >
          {(win) => (<>
            {tableHandout && !mapWindow && <TableHandout handout={tableHandout} onClose={() => setTableHandout(null)} />}
            <Curtain down={curtain} />
            <VoidMap
              map={combat.void.map}
              onChange={(next) => setCombat((c) => ({ ...c, void: { ...(c.void || {}), map: next } }))}
              fleet={voidRoster}
              win={win}
              shared={sharedVoidTools}
              historyKey={`${voidChartId || '-'}|${combat.void.map.seed}`}
              gunnery={gunSurface(gun)}
              library={voidLib}
              onUseShot={(shot) => gun.loadShot(shot)}
              phase={PHASE_LABELS[combat.phase]}
              onAdvance={() => gun.advancePhase({ onFired: onTriggers })}
              onTriggers={onTriggers} cues={triggerCues} handouts={triggerHandouts}
              onAddShip={addNpcShip} hulls={npcHulls} onCrewHull={blueprint.hullId ? null : pickCrewHull}
            />
          </>)}
        </MapWindow>
      )}

      {/* No table window open: the handout gets one of its own, to be dragged
          onto the projector like the map's. */}
      {tableHandout && !mapWindow && !(voidWindow && combat.void && combat.void.map) && (
        <MapWindow name="rt-table" title="Table screen" onClose={() => setTableHandout(null)}>
          <TableHandout handout={tableHandout} onClose={() => setTableHandout(null)} />
          <Curtain down={curtain} />
        </MapWindow>
      )}
    </div>
  );
}

const MAX_AVATAR_BYTES = 8 * 1024 * 1024;
const AUTOSAVE_KEY = 'rt:current';

/* A blueprint belongs to the dynasty rather than the character, but until
   there is a shared dynasty to hang it on it rides along with the sheet — one
   fewer moving part, and it survives a refresh either way. */
const EMPTY_BLUEPRINT = {
  shipName: '', hullId: null, dynastySP: 60, crew: 'competent',
  essential: {}, weapons: [], supplemental: [],
  // Step 3 of starship creation: the Machine Spirit Oddity and the Past
  // History. See shiphistory.js.
  history: EMPTY_HISTORY
};

// The GM's running battle: the phase, the initiative order, and the player
// ship's live vitals. Kept apart from the blueprint, which is the ship as
// built rather than the ship as it currently stands.
const EMPTY_COMBAT = { phase: 'extended', order: [], playerVitals: null };


// Anything absent is defaulted rather than trusted: a blueprint saved before a
// field existed would otherwise arrive as undefined and break the editor.
const readBlueprint = (b) => ({
  ...EMPTY_BLUEPRINT,
  ...(b && typeof b === 'object' ? b : null),
  history: readHistory(b && b.history),
  essential: (b && b.essential) || {},
  weapons: Array.isArray(b && b.weapons) ? b.weapons : [],
  supplemental: Array.isArray(b && b.supplemental) ? b.supplemental : []
});
const STARTING_XP_DEFAULT = 5000;   // a starting Explorer, per the rank table
// advances are objects ({name, type, cost, rank}), not names — the cost has to
// travel with them so spent XP can be summed and refunded
// charAdvances: how many +5 characteristic advances have been bought per
// stat (0-4, one per ADVANCE_LEVELS tier) — see tierFor/CHAR_ADVANCE_COST.
const EMPTY_EXTRAS = {
  skills: [], talents: [], traits: [], gear: [], notes: [], gearDropped: [], powers: [], advances: [],
  charAdvances: {}, eliteAdvances: [], purse: EMPTY_PURSE,
  // the Alternate Career Rank taken in place of one of the career's own ('' = none)
  altRank: '',
  // Rounds left and whether it is jammed, per weapon label: { 'Lasgun': { rounds: 41, jammed: false } }.
  // Kept with the character so a clip survives a reload; a weapon not listed is full.
  weaponState: {},
  // Their place in the Inquisition: master, remit, rosette, contacts (legature.js).
  inquisition: readLegature({})
};
// merges a stored extras object over the empty shape, so an older save that
// predates a category still loads
const readExtras = (v) => ({
  ...EMPTY_EXTRAS, ...(v || {}),
  // normalised rather than spread, so a stored purse with junk in it cannot
  // put NaN Thrones on the sheet
  purse: readPurse(v && v.purse),
  inquisition: readLegature(v && v.inquisition)
});

/* --------------------------- EQUIPMENT ROWS ---------------------------
   Data and parsing live in gear.js; these are just the rows. */

function GearItem({ label, onRemove }) {
  const [open, setOpen] = useState(false);
  const { entry, quality } = gearInfo(label);
  const title = label.charAt(0).toUpperCase() + label.slice(1);

  /* An item the catalogue does not know still opens, the same as every other
     row, and says so: a bare name with no way to open it looked like a
     broken row beside the ones that had a description. */
  if (!entry) {
    return (
      <li className={'rt-entry' + (open ? ' open' : '')}>
        <button className="rt-entry-b" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <span className="rt-entry-t">{title}</span>
          <span className="rt-entry-c">Unlisted</span>
          <span className="rt-entry-x" aria-hidden="true">{open ? '−' : '+'}</span>
        </button>
        {onRemove && <RemoveBtn label={title} onRemove={onRemove} />}
        {open && (
          <div className="rt-entry-d">
            <p>Not in the gear catalogue, so there is no description or profile for it here. Agree what it does with your GM.</p>
          </div>
        )}
      </li>
    );
  }
  const armourAp = entry.kind === 'Armour' || entry.kind === 'Power Armour' ? parseArmour(entry.stats) : null;

  return (
    <li className={'rt-entry' + (open ? ' open' : '')}>
      <button className="rt-entry-b" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="rt-entry-t">{title}</span>
        {entry.kind && <span className="rt-entry-c">{entry.kind}{armourAp ? ` \u00b7 AP ${armourAp.ap}` : ''}</span>}
        <span className="rt-entry-x" aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      {onRemove && <RemoveBtn label={title} onRemove={onRemove} />}
      {open && (
        <div className="rt-entry-d">
          {entry.stats && <p className="rt-gear-s">{entry.stats}</p>}
          <p>{entry.desc}</p>
          {/* The craftsmanship blurb talks about weapons and armour, which is
              wrong for an implant — and an augmetic's grade already spells out
              what Good buys, in its own stats line. */}
          {quality && entry.kind !== 'Bionic' && entry.kind !== 'Power Armour'
            && <p className="rt-entry-s">{CRAFT[quality]}</p>}
        </div>
      )}
    </li>
  );
}

/* What the character's armour adds up to, location by location, and what a hit
   has to get through (that, plus Toughness Bonus). Worked out from the gear
   list as it stands, so dropping a piece or adding one changes it. */
function ArmourPanel({ armour, tBonus }) {
  const names = Object.fromEntries(armour.slots.map((s) => [s.id, s.name]));
  const spare = armour.pieces.filter((p) => !p.counted);
  return (
    <div className="rt-armour">
      <div className="rt-armour-h">
        <span className="rt-armour-t">Armour</span>
        <span className="rt-armour-big">
          {armour.any ? `Body ${armour.bodyAp} AP` : 'None worn'}
          {tBonus != null ? ` \u00b7 Toughness Bonus ${tBonus} adds to every location` : ''}
        </span>
      </div>
      <div className="rt-armour-grid">
        {armour.slots.map((s) => (
          <div key={s.id} className={'rt-armour-c' + (s.ap ? '' : ' bare')} title={s.from.length ? s.from.join(' + ') : 'Nothing covers this location'}>
            <b>{s.ap}</b>
            <span>{s.short}</span>
            {tBonus != null && s.ap ? <em>soak {soakAt(s, tBonus)}</em> : null}
          </div>
        ))}
      </div>
      {armour.pieces.length > 0 ? (
        <ul className="rt-armour-l">
          {armour.pieces.map((p) => (
            <li key={p.label} className={p.counted ? '' : 'spare'}>
              <b>{p.label.charAt(0).toUpperCase() + p.label.slice(1)}</b>
              <span>AP {p.ap}{p.stacks ? ' on top of what is worn' : ''} {'\u00b7'} {p.covers.length === 6 ? 'all locations' : p.covers.map((c) => names[c].toLowerCase()).join(', ')}</span>
              {!p.counted && <span>{'\u2014'} spare: a better piece covers it</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rt-armour-n">No armour on the sheet. Armour from the career, from Add, or from Augmetics shows here.</p>
      )}
      {spare.length > 0 && (
        <p className="rt-armour-n">
          Worn armour does not stack: the best piece counts at each location. Where the gear below offers a
          choice, drop the one you did not take. If your table lets layers add, add the spare by hand.
        </p>
      )}
      {armour.notes.map((n) => <p key={n} className="rt-armour-n">{n}</p>)}
    </div>
  );
}

function GearList({ gear, extra = [], hidden = [], onRemove, onDrop }) {
  // issued kit can be lost, sold or spent, so it is removable too — dropped
  // labels are remembered rather than mutating the career's gear string
  const groups = parseGear(gear)
    .map((alts) => alts.filter((l) => !hidden.includes(l)))
    .filter((alts) => alts.length);

  return (
    <ul className="rt-list rt-gear">
      {groups.map((alts, i) => (
        <li key={i} className="rt-gear-g">
          <ul className="rt-gear-alts">
            {alts.map((label, j) => (
              <GearItem key={j} label={label} onRemove={() => onDrop(label)} />
            ))}
          </ul>
        </li>
      ))}
      {extra.map((label) => (
        <li key={'x' + label} className="rt-gear-g">
          <ul className="rt-gear-alts">
            <GearItem label={label} onRemove={() => onRemove(label)} />
          </ul>
        </li>
      ))}
    </ul>
  );
}

/* One list row. Clickable only when there is something to say. */
function RemoveBtn({ label, onRemove }) {
  return (
    <button className="rt-rm" onClick={onRemove} title={'Remove ' + label}
      aria-label={'Remove ' + label}>&times;</button>
  );
}

function Entry({ text, onRemove }) {
  const [open, setOpen] = useState(false);
  const { title, body, char, spec } = explainEntry(text);

  if (!body) {
    return (
      <li className="rt-entry">
        <span className="rt-entry-t">{title}</span>
        {char && <span className="rt-entry-c" data-g={charGroup(char)}>{char}</span>}
        {onRemove && <RemoveBtn label={title} onRemove={onRemove} />}
      </li>
    );
  }
  return (
    <li className={'rt-entry' + (open ? ' open' : '')}>
      <button className="rt-entry-b" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="rt-entry-t">{title}</span>
        {char && <span className="rt-entry-c" data-g={charGroup(char)}>{char}</span>}
        <span className="rt-entry-x" aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      {onRemove && <RemoveBtn label={title} onRemove={onRemove} />}
      {open && (
        <div className="rt-entry-d">
          {spec && <p className="rt-entry-s">{spec}</p>}
          <p>{body}</p>
        </div>
      )}
    </li>
  );
}

/* ---------------------------- AVATAR FRAMER ----------------------------
   Drag to pan, slider to zoom. One crop target here (the dossier plate),
   so unlike the dnd_multi-user original there is no per-view tab strip. */

function AvatarFramer({ src, framing, setFraming, onClose }) {
  const dialogRef = useRef(null);
  const dragRef = useRef(null);
  const f = framing ?? DEFAULT_FRAMING;

  // showModal puts the dialog in the top layer, which ignores z-index and
  // stacking contexts — .rt-wrap has z-index:1 and would otherwise trap it
  // under the fixed bottom nav. Esc closes it and fires onClose for free.
  useEffect(() => {
    const el = dialogRef.current;
    if (el && !el.open) el.showModal();
  }, []);

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX, startY: e.clientY, start: f,
      box: e.currentTarget.getBoundingClientRect()
    };
  };
  const onPointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag) return;
    setFraming({
      ...drag.start,
      ...panFraming(drag.start, e.clientX - drag.startX, e.clientY - drag.startY, drag.box)
    });
  };
  const onPointerUp = () => { dragRef.current = null; };

  const close = () => dialogRef.current && dialogRef.current.close();

  return (
    <dialog ref={dialogRef} className="rt-framer" onClose={onClose} aria-label="Frame portrait">
        <div className="rt-framer-in">
          <div className="rt-framer-h">
            <span className="rt-framer-t">Frame portrait</span>
            <button className="rt-close" onClick={close} aria-label="Close">&times;</button>
          </div>
          <p className="rt-vox-hint">Drag the image to reposition it, then set the zoom.</p>

          <div
            className="rt-framer-stage"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <img src={src} alt="" draggable="false" style={framingStyle(f)} />
          </div>

          <div className="rt-sl-l"><span>ZOOM</span><span>{f.zoom.toFixed(2)}×</span></div>
          <input
            className="rt-slider" type="range" min="1" max="3" step="0.05"
            value={f.zoom}
            onChange={(e) => setFraming({ ...f, zoom: Number(e.target.value) })}
          />

          <div className="rt-btnrow">
            <button className="rt-btn ghost" onClick={() => setFraming(DEFAULT_FRAMING)}>Reset</button>
            <button className="rt-btn" onClick={close}>Done</button>
          </div>
        </div>
    </dialog>
  );
}

/* ------------------------------- ROSTER -------------------------------
   Save, reopen, delete, or start fresh. Same shape as CharacterList in the
   reference repos with the API half removed — see roster.js. */

async function signOut() {
  try {
    await fetch('/api/auth/logout', { method: 'POST' });
  } catch {
    // no /api under plain `vite dev` — reloading re-stubs the dev user
  }
  window.location.reload();
}

/* Asked when a sheet with no id of its own is saved under a name already in
   the roster. Three ways out, and none of them is the default: overwriting
   the wrong character and silently making a duplicate are both losses, so
   the GM says which they meant. */
function SaveClashDialog({ existing, name, onOverwrite, onNew, onCancel }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);
  return (
    <dialog ref={ref} className="rt-framer" aria-label="Already saved"
      onCancel={(e) => { e.preventDefault(); onCancel(); }}>
      <div className="rt-framer-h">
        <span className="rt-framer-t">Already in your roster</span>
        <button className="rt-close" onClick={onCancel} aria-label="Close">&times;</button>
      </div>
      <p className="rt-vox-hint">
        <strong>{existing.name || 'An unnamed adept'}</strong>
        {existing.career ? ` (${existing.career})` : ''} is already saved, and this
        sheet is not the one you opened. Saving it as new would leave you two
        of them.
      </p>
      <div className="rt-btnrow">
        <button className="rt-btn" onClick={onOverwrite}>
          Overwrite {name ? `“${name}”` : 'it'}
        </button>
        <button className="rt-btn ghost" onClick={onNew}>Save as a new character</button>
        <button className="rt-opt" onClick={onCancel}>Cancel</button>
      </div>
    </dialog>
  );
}

function RosterDialogBase({ roster, currentId, onSave, onOpen, onDelete, onNew, onClose,
  err, me, cloud, note, busy }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    const el = dialogRef.current;
    if (el && !el.open) el.showModal();
  }, []);
  const close = () => dialogRef.current && dialogRef.current.close();

  return (
    <dialog ref={dialogRef} className="rt-framer" onClose={onClose} aria-label="Crew roster">
      <div className="rt-framer-h">
        <span className="rt-framer-t">Crew roster</span>
        <button className="rt-close" onClick={close} aria-label="Close">&times;</button>
      </div>

      {err && <div className="rt-warn">{err}</div>}
      {note && <div className="rt-note">{note}</div>}

      {/* Where the roster lives is worth stating plainly: the localStorage-only
          version looked broken across devices without explaining why. */}
      <p className="rt-vox-hint">
        {cloud
          ? 'Saved to your account — these follow you to any device you sign in on.'
          : 'Saved in this browser only. Sign in to reach them from another device.'}
      </p>

      {roster.length === 0 ? (
        <p className="rt-vox-hint">
          Nothing saved yet. Save the character you are building, or start a fresh sheet.
        </p>
      ) : (
        <ul className="rt-roster-l">
          {roster.map((c) => (
            <li key={c.id} className={'rt-roster-i' + (c.id === currentId ? ' on' : '')}>
              <button className="rt-roster-n" disabled={busy}
                onClick={async () => { if (await onOpen(c.id)) close(); }}>
                <span className="rt-roster-nm">{c.name || 'Unnamed adept'}</span>
                <span className="rt-roster-mt">{c.career || 'No career'}</span>
              </button>
              <button className="rt-opt" disabled={busy}
                onClick={() => onDelete(c.id)}>Delete</button>
            </li>
          ))}
        </ul>
      )}

      <div className="rt-btnrow">
        <button className="rt-btn ghost" onClick={() => { onNew(); close(); }}>New character</button>
        <button className="rt-btn" onClick={onSave} disabled={busy}>
          {busy ? 'Working…' : 'Save current'}
        </button>
      </div>

      {me && (
        <div className="rt-signed">
          <span className="rt-signed-e">{me.email}</span>
          {!me.gm && <a className="rt-opt" style={{ textDecoration: 'none' }} href="/api/auth/google?gm=1">Switch to Game Master</a>}
          <button className="rt-opt" onClick={signOut}>Sign out</button>
        </div>
      )}
    </dialog>
  );
}

/* ---------------------------- IMPORT DIALOG ----------------------------
   Loads a character from a Google Sheet. The fetch goes through /api/sheet
   because Google sends no CORS headers, so `npm run dev` — which has no /api
   — falls back to pasting the CSV, and that path always works. */

function ImportDialog({ onApply, onImportMany, onPreset, onClose }) {
  const dialogRef = useRef(null);
  const [source, setSource] = useState('');
  const [tab, setTab] = useState('');
  const [paste, setPaste] = useState('');
  const [tabs, setTabs] = useState(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [warnings, setWarnings] = useState([]);

  useEffect(() => {
    const el = dialogRef.current;
    if (el && !el.open) el.showModal();
  }, []);
  const close = () => dialogRef.current && dialogRef.current.close();

  const id = sheetIdFrom(source);

  // Vite's dev server has no serverless runtime: it answers /api/sheet with
  // the FILE ITSELF, as text/javascript with a 200. Checking only res.ok lets
  // that JavaScript source reach the CSV parser, which then fails in a way
  // that says nothing useful — so the content type is checked too.
  const API_MISSING = 'The /api/sheet helper is not running here — a plain '
    + '`npm run dev` has no serverless functions. Use `vercel dev`, or the '
    + 'deployed site, or paste the CSV below.';

  const callApi = async (params, expect) => {
    const res = await fetch(`/api/sheet?${new URLSearchParams(params)}`);
    if (!res.ok) {
      throw new Error(res.status === 404
        ? 'Sheet or tab not found. Is it shared with "anyone with the link"?'
        : `Could not reach the sheet (${res.status}).`);
    }
    const type = res.headers.get('content-type') || '';
    if (!type.includes(expect === 'json' ? 'json' : 'csv')) throw new Error(API_MISSING);
    return expect === 'json' ? res.json() : res.text();
  };

  const fetchCsv = (tabName) =>
    callApi(tabName ? { id, tab: tabName } : { id }, 'csv');

  const applyCsv = (text, label) => {
    const { state, warnings: w } = parseCharacterSheet(parseCsv(text), SHEET_CATALOG);
    // A flattened tab parses to nothing on purpose — the parser refuses it
    // rather than handing back a hollow character. Report why.
    if (!state) {
      setErr(w[0]);
      return false;
    }
    if (!state.name && !state.finalTotals && !state.rolls) {
      setErr(`${label || 'That sheet'} did not look like a character sheet.`);
      return false;
    }
    setWarnings(w);
    onApply(state);
    return true;
  };

  const loadOne = async () => {
    setErr(''); setWarnings([]); setBusy('one');
    try {
      if (applyCsv(await fetchCsv(tab.trim()), 'That tab')) close();
    } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };

  const listTabs = async () => {
    setErr(''); setBusy('tabs');
    try {
      setTabs((await callApi({ id, tabs: '1' }, 'json')).tabs || []);
    } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };

  const importAll = async () => {
    setErr(''); setBusy('all');
    const done = [], failed = [];
    try {
      for (const name of tabs) {
        try {
          const { state } = parseCharacterSheet(parseCsv(await fetchCsv(name)), SHEET_CATALOG);
          // Awaited: saving is a network call in cloud mode, and an unawaited
          // rejection would be counted as a success and reported as one.
          if (state && state.name) { await onImportMany(state); done.push(state.name); }
          else failed.push(name);
        } catch { failed.push(name); }
      }
      setWarnings([
        `Saved ${done.length} character${done.length === 1 ? '' : 's'} to the roster.`,
        ...(failed.length ? [`Skipped: ${failed.join(', ')}`] : [])
      ]);
    } finally { setBusy(''); }
  };

  return (
    <dialog ref={dialogRef} className="rt-framer rt-import" onClose={onClose}
      aria-label="Load character">
      <div className="rt-framer-h">
        <span className="rt-framer-t">Load character</span>
        <button className="rt-close" onClick={close} aria-label="Close">&times;</button>
      </div>

      {err && <div className="rt-warn">{err}</div>}
      {warnings.length > 0 && (
        <div className="rt-importwarn">
          {warnings.map((w, i) => <p key={i}>{w}</p>)}
        </div>
      )}

      <div className="rt-conds-h">Google Sheet</div>
      <input className="rt-field" value={source} onChange={(e) => setSource(e.target.value)}
        placeholder="Paste the sheet link, or just its id" />
      {source && !id && <p className="rt-psynote">That is not a Google Sheets link or id.</p>}

      <input className="rt-field rt-import-tab" value={tab} onChange={(e) => setTab(e.target.value)}
        placeholder="Tab name — leave blank for the first tab" />

      <div className="rt-btnrow">
        <button className="rt-btn" disabled={!id || busy} onClick={loadOne}>
          {busy === 'one' ? 'Loading…' : 'Load this tab'}
        </button>
        <button className="rt-btn ghost" disabled={!id || busy} onClick={listTabs}>
          {busy === 'tabs' ? 'Listing…' : 'List tabs'}
        </button>
      </div>

      {tabs && (
        <div className="rt-tabs-found">
          <div className="rt-conds-h">{tabs.length} tab{tabs.length === 1 ? '' : 's'}</div>
          <ul className="rt-addl">
            {tabs.map((t) => (
              <li key={t}>
                <button className="rt-addi" disabled={!!busy}
                  onClick={() => { setTab(t); }}>{t}</button>
              </li>
            ))}
          </ul>
          <button className="rt-btn wide" disabled={!!busy} onClick={importAll}>
            {busy === 'all' ? 'Importing…' : `Import all ${tabs.length} to the roster`}
          </button>
        </div>
      )}

      <div className="rt-conds-h">Or paste the sheet as CSV</div>
      <p className="rt-psynote">
        File → Download → CSV, then paste it here. This needs no server, so it
        works under <code>npm run dev</code> where /api is not available.
      </p>
      <textarea className="rt-ta rt-import-ta" value={paste}
        onChange={(e) => setPaste(e.target.value)}
        placeholder="Field,Value…" />
      <button className="rt-btn wide" disabled={!paste.trim()}
        onClick={() => { setErr(''); setWarnings([]); if (applyCsv(paste, 'That CSV')) close(); }}>
        Load from pasted CSV
      </button>

      <div className="rt-import-foot">
        <button className="rt-opt" onClick={() => { onPreset(); close(); }}>
          Load the example character
        </button>
      </div>
    </dialog>
  );
}

/* ---------------------------- PSYCHIC PANEL ----------------------------
   The psyker's counterpart to the vox: choose a strength mode, make the Focus
   Power test, and read whatever the warp sends back. Every rule lives in
   psychic.js — this gathers the inputs and renders the outcome, nothing more. */

const PSY_LOG_MAX = 5;

function PsychicPanel({ psyRating, onPsyRating, willpower, onClose }) {
  const dialogRef = useRef(null);
  const [mode, setMode] = useState('unfettered');
  const [push, setPush] = useState(1);
  const [sustained, setSustained] = useState(0);
  const [mod, setMod] = useState(0);
  const [log, setLog] = useState([]);

  useEffect(() => {
    const el = dialogRef.current;
    if (el && !el.open) el.showModal();
  }, []);
  const close = () => dialogRef.current && dialogRef.current.close();

  const info = PSY_MODES.find((m) => m.id === mode) || PSY_MODES[1];
  const effective = effectivePsyRating(psyRating, mode, push);
  const sustainMod = sustainPenalty(sustained);
  const target = (willpower || 0) + mod + sustainMod;
  const pushMod = phenomenaModifier(mode, push);

  const go = () => setLog((p) => [
    { ...manifest({ psyRating, mode, push, willpower: willpower || 0, modifier: mod, sustained }),
      id: newId() },
    ...p
  ].slice(0, PSY_LOG_MAX));

  return (
    <dialog ref={dialogRef} className="rt-framer rt-psypanel" onClose={onClose}
      aria-label="Psychic manifestation">
      <div className="rt-framer-h">
        <span className="rt-framer-t rt-warp-t">Psychic Manifestation</span>
        <button className="rt-close" onClick={close} aria-label="Close">&times;</button>
      </div>

      <div className="rt-psyrow">
        <span className="rt-origin-k rt-warp-k">Psy Rating</span>
        <button className="rt-wmaxb" disabled={psyRating <= 0}
          onClick={() => onPsyRating(Math.max(0, psyRating - 1))}
          aria-label="Lower Psy Rating">{'−'}</button>
        <b className="rt-psyval rt-warp-v">{psyRating}</b>
        <button className="rt-wmaxb" onClick={() => onPsyRating(psyRating + 1)}
          aria-label="Raise Psy Rating">+</button>
        {psyRating > 0 && (
          <span className="rt-psynote">
            {disciplineSlots(psyRating)} discipline{disciplineSlots(psyRating) > 1 ? 's' : ''}
            {' · '}Thought Sending {thoughtSendingKm(psyRating)} km
          </span>
        )}
      </div>

      {psyRating <= 0 ? (
        <p className="rt-vox-hint">
          Not a psyker. Raise the Psy Rating above zero to manifest powers.
        </p>
      ) : (
        <>
          <div className="rt-conds-h">Strength mode</div>
          <div className="rt-modes">
            {PSY_MODES.map((m) => (
              <button key={m.id} className={'rt-mode' + (mode === m.id ? ' on' : '')}
                onClick={() => setMode(m.id)} aria-pressed={mode === m.id}>{m.label}</button>
            ))}
          </div>
          {mode === 'push' && (
            <div className="rt-pushrow">
              <span className="rt-origin-k">Push by</span>
              {Array.from({ length: MAX_PUSH }, (_, i) => i + 1).map((p) => (
                <button key={p} className={'rt-pushb' + (push === p ? ' on' : '')}
                  onClick={() => setPush(p)} aria-pressed={push === p}>+{p}</button>
              ))}
            </div>
          )}
          <p className="rt-psynote">{info.note}</p>

          <div className="rt-conds-h">Power difficulty</div>
          <div className="rt-diffs">
            {DIFFICULTIES.map((d) => (
              <button key={d.label} className={'rt-diff' + (mod === d.mod ? ' on' : '')}
                onClick={() => setMod(d.mod)} aria-pressed={mod === d.mod}>
                {d.label}<span>{d.mod > 0 ? '+' : ''}{d.mod}</span>
              </button>
            ))}
          </div>

          <div className="rt-pushrow">
            <span className="rt-origin-k">Sustaining</span>
            <button className="rt-wmaxb" disabled={sustained <= 0}
              onClick={() => setSustained(Math.max(0, sustained - 1))}
              aria-label="Fewer sustained powers">{'−'}</button>
            <b className="rt-psyval">{sustained}</b>
            <button className="rt-wmaxb" onClick={() => setSustained(sustained + 1)}
              aria-label="More sustained powers">+</button>
            {sustainMod < 0 && <span className="rt-psynote">{sustainMod} to all tests</span>}
          </div>

          <p className="rt-psyline">
            Channelling at <b>{effective}</b> of {psyRating}
            {' · '}Focus Power target <b>{target}</b>
            {pushMod > 0
              ? <> · Phenomena at <b>+{pushMod}</b></>
              : !risksPhenomena(mode) && <> · no Phenomena risk</>}
          </p>

          <button className="rt-speak rt-manifest" onClick={go}>Focus Power</button>

          {log.map((r, i) => (
            <div key={r.id} className={'rt-psyres' + (r.focus.success ? ' ok' : ' no') + (i === 0 ? ' last' : '')}>
              <div className="rt-psyres-h">
                <b>{r.focus.roll}</b>
                <span className="rt-rollr-v">vs {r.target}</span>
                <span className="rt-psyres-o">
                  {r.focus.success ? 'Manifested' : 'Failed'}
                  {r.focus.degrees > 0 && ` · ${r.focus.degrees} ${r.focus.success ? 'DoS' : 'DoF'}`}
                  {' · PR '}{r.effective}
                </span>
              </div>

              {r.phenomena ? (
                <div className="rt-warpres">
                  <div className="rt-warpres-k">
                    Psychic Phenomena — d100 {r.phenomena.roll}
                    {r.phenomena.modifier > 0 && ` + ${r.phenomena.modifier} = ${r.phenomena.total}`}
                  </div>
                  <b>{r.phenomena.result.name}</b>
                  <p>{r.phenomena.result.effect}</p>
                </div>
              ) : (
                <p className="rt-psynote">No Psychic Phenomena.</p>
              )}

              {r.perils && (
                <div className="rt-warpres perils">
                  <div className="rt-warpres-k">Perils of the Warp — d100 {r.perils.roll}</div>
                  <b>{r.perils.result.name}</b>
                  <p>{r.perils.result.effect}</p>
                </div>
              )}
            </div>
          ))}
        </>
      )}
    </dialog>
  );
}

/* ---------------------------- PORTRAIT PLATE ---------------------------- */

// Gemini hands back roughly a 900KB portrait, which as a data URL is about
// 1.2MB of localStorage — enough that a few saved characters trip the roster's
// quota guard. Re-encoding to a 768px JPEG in the browser costs nothing and
// avoids a server-side image dependency: measured around 200KB.
// A plain `npm run dev` 404s /api/*, and when it answers it answers with the
// SPA shell, so both shapes mean the same thing to the player.
const API_ABSENT = 'Portrait generation needs the serverless functions, which '
  + '`npm run dev` does not run. Use `vercel dev` or the deployed site.';

/* THE PORTRAIT KEEPS UP WITH THE CHARACTER. Generate paints one from the
   origin path and the sheet as it stands (lib/prompt.js); Evolve sends the
   portrait on the sheet back to be edited, so the face stays the face and only
   what the campaign changed is changed (the arm replaced, the armour bought,
   the wounds, the taint, the years). Each portrait remembers the look it was
   made from, which is how the plate can say what has changed since.

   Every portrait made is kept in this browser (src/portraits.js), so one that
   evolved badly can be taken back from History, and any can be downloaded. */
function PortraitPlate({ name, avatar, setAvatar, identity, look }) {
  const fileRef = useRef(null);
  const [framerOpen, setFramerOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');          // '' | 'new' | 'evolve'
  const has = Boolean(avatar && avatar.src);
  const changes = has ? lookChanges(avatar.look, look) : [];

  /* A new portrait on the sheet. The one it replaces is made sure of first
     (it may be from before histories, or from another computer), so nothing
     made is ever lost; the new one is kept as it goes up. */
  const putUp = async (src, how, framing = DEFAULT_FRAMING) => {
    let line = avatar && avatar.line;
    try {
      const kept = await keepCurrent(avatar, name, newId);
      if (kept) line = kept.line;
    } catch { /* no IndexedDB here: the sheet still takes the portrait */ }
    const next = { src, framing, line: line || newId(), at: Date.now(), look, how };
    setAvatar(next);
    savePortrait(next, name).catch(() => {});
  };

  const generate = async (mode) => {
    setErr(''); setBusy(mode);
    try {
      let body = identity || {};
      if (mode === 'evolve') {
        // A portrait that is a file (the preset's) or a link (an imported
        // sheet's) is read and shrunk like any other first; a link another
        // site will not hand over cannot be.
        let base = dataUrlParts(avatar && avatar.src);
        if (!base) {
          try { base = dataUrlParts(await shrinkToDataUrl(await (await fetch(avatar.src)).blob())); } catch { base = null; }
        }
        if (!base) throw new Error('This portrait cannot be evolved: the picture could not be read. Upload it, or generate a new one.');
        body = { ...body, base, since: avatar.look || null };
      }
      const res = await fetch('/api/generate-avatar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      // A plain `npm run dev` has no serverless runtime and answers with the
      // FILE as text/javascript and a 200, so the type is checked as well.
      const type = res.headers.get('content-type') || '';
      if (!res.ok) {
        let why = `Generation failed (${res.status}).`;
        if (type.includes('json')) {
          try { why = (await res.json()).error || why; } catch { /* keep the status */ }
        }
        if (res.status === 401) why = 'Sign in first — portrait generation is behind sign-in.';
        if (res.status === 404) why = API_ABSENT;
        throw new Error(why);
      }
      if (!type.startsWith('image/')) throw new Error(API_ABSENT);
      const src = await shrinkToDataUrl(await res.blob());
      // An edit keeps the picture's composition, so it keeps its framing too.
      await putUp(src, mode === 'evolve' ? 'evolved' : 'generated',
        mode === 'evolve' && avatar.framing ? avatar.framing : DEFAULT_FRAMING);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy('');
    }
  };

  const onFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';                     // let the same file be picked twice
    if (!file) return;
    if (!file.type.startsWith('image/')) return setErr('That is not an image file.');
    if (file.size > MAX_AVATAR_BYTES) return setErr('Image is over 8 MB. Pick a smaller one.');
    try {
      // Shrunk like a generated portrait rather than stored as-is: an 8MB
      // upload is ~10.6MB as a data URL, which overflows both the localStorage
      // quota and the roster service's per-character limit.
      // An upload is taken to show the character as they are now.
      await putUp(await shrinkToDataUrl(file), 'uploaded');
      setErr('');
    } catch {
      setErr('Could not read that image.');
    }
  };

  const download = () => {
    const mime = (dataUrlParts(avatar.src) || {}).mime;
    downloadPortrait(avatar.src, portraitFileName(name, avatar.at || Date.now(), avatar.how, mime));
  };

  const Icon = ({ children }) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round">{children}</svg>
  );

  return (
    <div className="rt-portrait-wrap">
      <div className="rt-portrait">
        <div className="rt-port-img">
          {has
            ? <img src={avatar.src} alt="" style={framingStyle(avatar.framing)}
                onError={() => setAvatar(null)} />
            : <span aria-hidden="true">{(name || '').trim().charAt(0).toUpperCase() || '?'}</span>}
        </div>
      </div>

      <div className="rt-port-actions">
        <button className="rt-picon" title={has ? 'Replace image' : 'Upload image'}
          aria-label={has ? 'Replace image' : 'Upload image'}
          onClick={() => fileRef.current && fileRef.current.click()}>
          <Icon><path d="M12 16V4" /><path d="m7 9 5-5 5 5" /><path d="M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2" /></Icon>
        </button>
        <button className="rt-picon" title="Frame image" aria-label="Frame image"
          disabled={!has} onClick={() => setFramerOpen(true)}>
          <Icon><path d="M7 2v14a1 1 0 0 0 1 1h14" /><path d="M2 7h14a1 1 0 0 1 1 1v14" /></Icon>
        </button>
        <button className="rt-picon" title="Download this portrait" aria-label="Download portrait"
          disabled={!has} onClick={download}>
          <Icon><path d="M12 4v11" /><path d="m7 10 5 5 5-5" /><path d="M4 19h16" /></Icon>
        </button>
        <button className={'rt-picon' + (busy === 'new' ? ' busy' : '')} onClick={() => generate('new')} disabled={Boolean(busy)}
          title={busy === 'new' ? 'Generating…' : 'Generate a new portrait from this character'}
          aria-label="Generate portrait">
          <Icon><path d="M12 3.5 13.7 9l5.5 1.7-5.5 1.7L12 18l-1.7-5.6L4.8 10.7 10.3 9Z" /><path d="M18.5 3v3M20 4.5h-3" /></Icon>
        </button>
        <button className={'rt-picon' + (busy === 'evolve' ? ' busy' : '') + (changes.length ? ' due' : '')}
          onClick={() => generate('evolve')} disabled={!has || Boolean(busy)}
          title={busy === 'evolve' ? 'Evolving…'
            : 'Evolve this portrait: the same face, brought up to the character as they are now'
              + (changes.length ? ' (' + changes.map((c) => c.label).join(', ') + ')' : '')}
          aria-label="Evolve portrait">
          <Icon><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7" /><path d="M20 4v4.7h-4.7" /><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.3" /><path d="M4 20v-4.7h4.7" /></Icon>
        </button>
        <button className="rt-picon" title="Portrait history: every portrait this character has had"
          aria-label="Portrait history" onClick={() => setHistoryOpen(true)}>
          <Icon><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l3 2" /></Icon>
        </button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
      </div>
      {changes.length > 0 && !busy && (
        <div className="rt-port-due" title={changes.map((c) => c.label).join('\n')}>
          <b>Changed since this portrait:</b>{' '}
          {changes.slice(0, 4).map((c) => c.label).join(' · ')}
          {changes.length > 4 && ` · and ${changes.length - 4} more`}
        </div>
      )}
      {err && <div className="rt-warn" style={{ marginTop: 8 }}>{err}</div>}

      {framerOpen && (
        <AvatarFramer
          src={avatar.src}
          framing={avatar.framing}
          setFraming={(fr) => setAvatar({ ...avatar, framing: fr })}
          onClose={() => setFramerOpen(false)}
        />
      )}
      {historyOpen && (
        <PortraitHistory name={name} avatar={avatar} setAvatar={setAvatar}
          onClose={() => setHistoryOpen(false)} />
      )}
    </div>
  );
}

/* Every portrait this character has had, newest first: put any back on the
   sheet, download it, or let it go. */
function PortraitHistory({ name, avatar, setAvatar, onClose }) {
  const dialogRef = useRef(null);
  const [entries, setEntries] = useState(null);   // null while loading
  const [err, setErr] = useState('');
  const urlsRef = useRef([]);

  useEffect(() => {
    const el = dialogRef.current;
    if (el && !el.open) el.showModal();
  }, []);

  const load = async (line) => {
    urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    urlsRef.current = [];
    const list = await listPortraits(line);
    setEntries(list.map((e) => {
      const url = URL.createObjectURL(e.blob);
      urlsRef.current.push(url);
      return { ...e, url };
    }));
  };

  // A portrait from before histories, or from another computer, is kept now,
  // so the list always has the one on the sheet in it.
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        let line = avatar && avatar.line;
        if (avatar && avatar.src) {
          const kept = await keepCurrent(avatar, name, newId);
          if (kept && (kept.line !== avatar.line || kept.at !== avatar.at)) setAvatar(kept);
          line = kept.line;
        }
        if (live) await load(line);
      } catch {
        if (live) { setErr('This browser will not keep files for the app (a private window, perhaps), so there is no history here. Download the portrait to keep it.'); setEntries([]); }
      }
    })();
    return () => { live = false; urlsRef.current.forEach((u) => URL.revokeObjectURL(u)); };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => dialogRef.current && dialogRef.current.close();

  const use = async (e) => {
    setAvatar({ src: await blobToDataUrl(e.blob), framing: DEFAULT_FRAMING, line: avatar.line,
      at: e.at, look: (e.meta && e.meta.look) || null, how: (e.meta && e.meta.how) || '' });
  };
  const drop = async (e) => {
    if (!window.confirm('Delete this portrait from the history? Download it first if you might want it again.')) return;
    await deletePortrait(avatar.line, e.at);
    await load(avatar.line);
  };

  const current = avatar && avatar.at;
  return (
    <dialog ref={dialogRef} className="rt-framer rt-phist" onClose={onClose} aria-label="Portrait history">
      <div className="rt-framer-in">
        <div className="rt-framer-h">
          <span className="rt-framer-t">Portrait history</span>
          <button className="rt-close" onClick={close} aria-label="Close">&times;</button>
        </div>
        <p className="rt-vox-hint">
          Every portrait this character has had, newest first. They are kept in this browser, not
          in your account, and the {KEEP_PORTRAITS} most recent are kept: download the ones you want to keep for good.
        </p>
        {err && <div className="rt-warn">{err}</div>}
        {entries === null && <p className="rt-vox-hint">Loading…</p>}
        {entries && entries.length === 0 && !err && (
          <p className="rt-vox-hint">No portraits yet. Every portrait made from now on is kept here.</p>
        )}
        {entries && entries.length > 0 && (
          <ul className="rt-phist-list">
            {entries.map((e) => (
              <li key={e.id} className={'rt-phist-item' + (e.at === current ? ' on' : '')}>
                <img src={e.url} alt="" />
                <div className="rt-phist-meta">
                  <div className="rt-phist-when">
                    {new Date(e.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                    {e.how && <span> · {e.how}</span>}
                    {e.at === current && <b> · On the sheet</b>}
                  </div>
                  {e.caption && <div className="rt-phist-cap">{e.caption}</div>}
                  <div className="rt-phist-btns">
                    <button className="rt-btn" disabled={e.at === current} onClick={() => use(e)}>Use this one</button>
                    <button className="rt-btn ghost" onClick={() => downloadPortrait(e.blob, portraitFileName(name, e.at, e.meta && e.meta.how, e.blob.type))}>Download</button>
                    <button className="rt-btn ghost" disabled={e.at === current} onClick={() => drop(e)}>Delete</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </dialog>
  );
}

/* ------------------------------ ADD DIALOG ------------------------------
   Pick from the catalogue for this tab, or type an entry of your own. Tabs
   with no catalogue (traits, notes) are free text only. */

function AddDialog({ title, options, existing, onAdd, onClose,
  acquire = false, profitFactor = 0, onCharge }) {
  const dialogRef = useRef(null);
  const [q, setQ] = useState('');
  // Acquisition mode: picking a row selects it and opens the test, rather
  // than dropping it on the sheet for free.
  const [sel, setSel] = useState(null);
  const [qty, setQty] = useState('negligible');
  const [craft, setCraft] = useState('Common');
  const [rolled, setRolled] = useState(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (el && !el.open) el.showModal();
  }, []);
  const close = () => dialogRef.current && dialogRef.current.close();

  const held = new Set(existing.map((s) => String(s).toLowerCase()));
  const needle = q.trim().toLowerCase();
  const matches = options
    .filter((o) => !held.has(o.toLowerCase()))
    .filter((o) => !needle || o.toLowerCase().includes(needle))
    .slice(0, 80);
  const custom = q.trim();
  const exact = options.some((o) => o.toLowerCase() === custom.toLowerCase());

  const add = (v) => { onAdd(v); close(); };

  // Craftsmanship rides in front of the label, where gearInfo already strips
  // it to find the catalogue entry — the same trick the augmetic grades use.
  const labelled = (base) => (craft === 'Common' ? base : craft + ' ' + base);

  const pick = (v) => {
    setSel(v); setRolled(null); setQty('negligible');
    setCraft(availabilityOf(v).craftsmanship || 'Common');
  };

  const rating = sel ? availabilityOf(sel).rating : null;
  const target = sel ? acquisitionTarget({
    profitFactor,
    availability: rating || 'Average',
    scale: qty,
    craftsmanship: craft === 'Common' ? null : craft
  }) : null;

  const tryAcquire = () => {
    const roll = roll1d100();
    const res = attemptAcquisition(target, roll);
    setRolled({ ...res, roll, target: target.target });
    if (res.success) {
      if (res.pfCost && onCharge) onCharge(-res.pfCost);
      onAdd(labelled(sel));
      close();
    }
  };

  return (
    <dialog ref={dialogRef} className="rt-framer" onClose={onClose} aria-label={title}>
      <div className="rt-framer-h">
        <span className="rt-framer-t">{title}</span>
        <button className="rt-close" onClick={close} aria-label="Close">&times;</button>
      </div>

      <input className="rt-field" autoFocus value={q} onChange={(e) => setQ(e.target.value)}
        placeholder={options.length ? 'Search, or type your own' : 'Type the entry'} />

      <ul className="rt-addl">
        {custom && !exact && (
          <li>
            <button className="rt-addi custom" onClick={() => add(custom)}>
              Add “{custom}” as written
            </button>
          </li>
        )}
        {matches.map((o) => (
          <li key={o}>
            <button className={'rt-addi' + (sel === o ? ' on' : '')}
              onClick={() => (acquire ? pick(o) : add(o))}>{o}</button>
          </li>
        ))}
        {!matches.length && !custom && (
          <li className="rt-addnone">
            {options.length ? 'Everything in the catalogue is already on the sheet.'
              : 'Type above to add an entry.'}
          </li>
        )}
      </ul>

      {acquire && sel && (
        <div className="rt-hit">
          <div className="rt-hit-h">
            Acquire <b>{sel}</b>
            <span>{rating || 'unrated — the GM sets it'}</span>
          </div>

          <div className="rt-choice-l">HOW MANY</div>
          <div className="rt-picks">
            {QUANTITY.map((x) => (
              <button key={x.id} className={'rt-pick' + (qty === x.id ? ' on' : '')}
                onClick={() => { setQty(x.id); setRolled(null); }}
                title={x.detail} aria-pressed={qty === x.id}>
                {x.name} {x.mod > 0 ? '+' : ''}{x.mod}
              </button>
            ))}
          </div>

          <div className="rt-choice-l">CRAFTSMANSHIP</div>
          <div className="rt-picks">
            {Object.keys(CRAFTSMANSHIP).map((c) => (
              <button key={c} className={'rt-pick' + (craft === c ? ' on' : '')}
                onClick={() => { setCraft(c); setRolled(null); }} aria-pressed={craft === c}>
                {c} {CRAFTSMANSHIP[c] > 0 ? '+' : ''}{CRAFTSMANSHIP[c] || ''}
              </button>
            ))}
          </div>

          <p className="rt-aug-av">
            target <b>{target.target}</b> = {describeTarget(target)}
            {target.pfCost > 0 && ' · costs ' + target.pfCost + ' Profit Factor'}
          </p>

          <div className="rt-aug-f">
            <button className="rt-btn" disabled={rolled && !rolled.success}
              title={rolled && !rolled.success
                ? 'Not to be had here — reopen once circumstances change'
                : undefined}
              onClick={tryAcquire}>
              Acquire · {target.target}
            </button>
            {/* The GM handing it over, or kit the character already owns and
                is only recording. No test, no Profit Factor. */}
            <button className="rt-btn ghost" onClick={() => add(labelled(sel))}>
              Add without testing
            </button>
          </div>

          {rolled && !rolled.success && (
            <p className="rt-hitline">
              Acquisition d100 {rolled.roll} vs {rolled.target} —{' '}
              <i>not to be had here</i>{rolled.automatic && ' · automatic'}
            </p>
          )}
        </div>
      )}
    </dialog>
  );
}

/* A Skill/Talent/Trait off the career's own table, priced by the GM rather
   than looked up — see addEliteAdvance. Distinct from AddDialog because it
   needs a type and a cost, not just a name. */
function EliteAdvanceDialog({ onAdd, onClose, careerName = '', rank = 0, owned = [] }) {
  const dialogRef = useRef(null);
  const [name, setName] = useState('');
  const [type, setType] = useState('Talent');
  const [cost, setCost] = useState(200);
  // owned carries every name held, so a rung can stand on the one below it,
  // the Legate Investigator rank included — see prereqElite in elite.js.
  const all = elitePresets({ careerName, rank, owned });
  // The Inquisition's entries are a ladder, so they are shown as one, below
  // the rest; within each part, in the order they open.
  const presets = all.filter((e) => !e.inquisition);
  const ladder = INQUISITION_KINDS.map((k) => ({
    ...k, rows: all.filter((e) => e.inquisition === k.id).sort((a, b) => (a.minRank || 0) - (b.minRank || 0))
  })).filter((k) => k.rows.length);
  const row = (e) => (
    <div key={e.id} className={'rt-elite' + (e.met ? ' met' : '')}>
      <div className="rt-elite-h">
        <b>{e.name}</b>
        <span className="rt-entry-c">{e.type}</span>
        <span className="rt-elite-c">{e.cost.toLocaleString()} XP</span>
      </div>
      {e.requires && (
        <p className="rt-elite-r">
          {e.met ? '\u2713 ' : ''}Requires {e.requires}
          {!e.met && ' \u2014 yours to waive'}
        </p>
      )}
      <p className="rt-elite-e">{e.effect}</p>
      {e.note && <p className="rt-elite-r">{e.note}</p>}
      {/* Fills the form rather than adding outright: the cost is the
          GM's to set, and they may well want a different number. */}
      <button className="rt-btn ghost"
        onClick={() => { setName(e.name); setType(e.type); setCost(e.cost); }}>
        Use this
      </button>
    </div>
  );

  useEffect(() => {
    const el = dialogRef.current;
    if (el && !el.open) el.showModal();
  }, []);
  const close = () => dialogRef.current && dialogRef.current.close();

  const cleanCost = Math.max(0, Math.floor(Number(cost) || 0));
  const trimmed = name.trim();
  const add = () => {
    if (!trimmed) return;
    onAdd({ name: trimmed, type, cost: cleanCost });
    close();
  };

  return (
    <dialog ref={dialogRef} className="rt-framer" onClose={onClose} aria-label="Add an Elite Advance">
      <div className="rt-framer-h">
        <span className="rt-framer-t">Add an Elite Advance</span>
        <button className="rt-close" onClick={close} aria-label="Close">&times;</button>
      </div>
      <p className="rt-vox-hint">
        A Skill, Talent or Trait off this career's own table, granted by the GM
        for whatever cost they set — typically 200-500 XP, for an origin-path
        twist the tables don't cover, a xenos weapon picked up before session
        one, or a defining quirk like being Untouchable. Rank-gating does not
        apply: it was never on the table to begin with.
      </p>
      {all.length > 0 && (
        <>
          <div className="rt-choice-l">OFF THE SHELF</div>
          {presets.map(row)}
          {ladder.length > 0 && (
            <>
              <div className="rt-choice-l">THE INQUISITION</div>
              <p className="rt-vox-hint">
                The first step is the Legate Investigator, an Alternate Career Rank taken on the Advances tab
                when an Inquisitor offers it. These stand on it.
              </p>
              {ladder.map((k) => (
                <React.Fragment key={k.id}>
                  <p className="rt-elite-k">{k.name}</p>
                  {k.rows.map(row)}
                </React.Fragment>
              ))}
            </>
          )}
          <div className="rt-choice-l">OR WRITE YOUR OWN</div>
        </>
      )}

      <input className="rt-field" autoFocus value={name} onChange={(e) => setName(e.target.value)}
        placeholder="Name, e.g. Untouchable (1)" />
      <div className="rt-choice-l">TYPE</div>
      <div className="rt-opts" style={{ marginBottom: 10 }}>
        {['Skill', 'Talent', 'Trait'].map((t) => (
          <button key={t} className={'rt-opt' + (type === t ? ' on' : '')}
            onClick={() => setType(t)} aria-pressed={type === t}>{t}</button>
        ))}
      </div>
      <div className="rt-choice-l">XP COST (GM SETS THIS)</div>
      <input className="rt-field" type="number" min="0" step="50" value={cost}
        onChange={(e) => setCost(e.target.value)} style={{ marginBottom: 10 }} />
      <button className="rt-btn" onClick={add} disabled={!trimmed}>
        Add for {cleanCost.toLocaleString()} XP
      </button>
    </dialog>
  );
}

/* ------------------------------ THE PURSE ------------------------------
   Throne Gelt, for the things the tables price in coin. A Rogue Trader
   dynasty buys through Profit Factor, so this sits beside that rather than
   replacing it: the grant is whatever the GM has handed over, purchases are
   lines against it, and deleting a line refunds it.

   The record-a-purchase row exists because the gear catalogue has no printed
   prices — only bionics and power armour come with a figure, and everything
   else a party buys still has to come out of the same purse. */

function PursePanel({ purse, onGrant, onSpend, onRefund }) {
  const [label, setLabel] = useState('');
  const [cost, setCost] = useState('');
  const p = readPurse(purse);
  const left = purseBalance(p);
  const trimmed = label.trim();
  // Thrones were the first pass at a currency and are kept as an opt-in
  // ledger: Profit Factor is the system Rogue Trader actually uses, and the
  // Throne prices now feed that test as Scale rather than draining a purse.
  // Some tables still want the coin, and the prices are printed, so the
  // ledger stays — silent until someone grants something.

  const record = () => {
    if (!trimmed) return;
    onSpend({ id: 'buy-' + newId(), label: trimmed, cost: N(cost) });
    setLabel(''); setCost('');
  };

  return (
    <div className="rt-purse">
      <div className="rt-purse-h">
        Throne ledger <span className="rt-purse-opt">optional</span>
        <span>{fmtThrones(p.thrones)} granted · {fmtThrones(purseSpent(p))} spent</span>
        <b className={'rt-purse-b' + (left < 0 ? ' over' : '')}>{fmtThrones(left)}</b>
      </div>
      {!p.thrones && !p.spends.length && (
        <p className="rt-aug-e">
          Rogue Trader buys through Profit Factor, not coin — grant Thrones only
          if your table wants a Dark Heresy-style purse alongside it. Leave it
          at zero and the coin route stays out of the way.
        </p>
      )}

      <div className="rt-purse-r">
        <label className="rt-num">Granted
          <input inputMode="numeric" value={p.thrones}
            onChange={(e) => onGrant(e.target.value)} /></label>
        <label className="rt-num wide">Purchase
          <input value={label} onChange={(e) => setLabel(e.target.value)}
            placeholder="Best lasgun, passage, a bribe" /></label>
        <label className="rt-num">Cost
          <input inputMode="numeric" value={cost}
            onChange={(e) => setCost(e.target.value)} /></label>
        <button className="rt-btn" onClick={record} disabled={!trimmed}>Record</button>
      </div>

      {p.spends.length > 0 && (
        <ul className="rt-spends">
          {p.spends.map((x) => (
            <li key={x.id} className="rt-spend">
              <span className="rt-spend-n">{x.label}</span>
              <span className="rt-spend-c">{fmtThrones(x.cost)}</span>
              <RemoveBtn label={x.label} onRemove={() => onRefund(x.id)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------- AUGMETICS AND POWER ARMOUR -------------------
   Three acquisition routes, and the sheet has to tell them apart. An
   Explorator or a Forge World upbringing takes one or two implants as
   initial gear for nothing; everything else is either bought in Throne Gelt
   during downtime, which only the GM can adjudicate, or granted as an Elite
   Advance for XP. That last route is why this dialog writes an elite advance
   as well as a gear line: the XP has to land where every other off-table
   purchase is counted. */

function AugmeticDialog({ careerId, originId, talents = [], gear = [],
  purse, profitFactor = 0, onTake, onClose }) {
  const dialogRef = useRef(null);
  const [grades, setGrades] = useState({});
  const [q, setQ] = useState('');
  const [rolls, setRolls] = useState({});   // id -> the Acquisition attempt

  useEffect(() => {
    const el = dialogRef.current;
    if (el && !el.open) el.showModal();
  }, []);
  const close = () => dialogRef.current && dialogRef.current.close();

  const held = new Set(gear.map((x) => String(x).toLowerCase()));
  const who = { careerId, originId, talents };
  const freeUsed = freeUsedIn(gear, who);
  const left = purseBalance(purse);
  const purseGranted = readPurse(purse).thrones;
  const needle = q.trim().toLowerCase();
  const shown = AUGMETICS.filter((a) => !needle
    || (a.name + ' ' + a.stats + ' ' + a.access).toLowerCase().includes(needle));

  return (
    <dialog ref={dialogRef} className="rt-framer rt-augm" onClose={onClose}
      aria-label="Augmetics and power armour">
      <div className="rt-framer-h">
        <span className="rt-framer-t">Augmetics &amp; Power Armour</span>
        <button className="rt-close" onClick={close} aria-label="Close">&times;</button>
      </div>
      <p className="rt-vox-hint">
        Profit Factor is the currency: an Acquisition test against the
        dynasty's means, where the Throne price sets the <b>Scale</b> of the
        purchase rather than emptying a wallet — the same suit is a Major
        purchase at Profit Factor 20 and a Standard one at 50. A significant
        acquisition costs Profit Factor until the endeavour ends. Failing means
        it is not to be had here, and when that changes is yours to say.
        {' '}An Explorator, a Missionary, or anyone raised on a Forge World
        takes up to {STARTING_MAX} implants as initial gear for nothing —{' '}
        {freeUsed} of {STARTING_MAX} used. The XP route is the GM granting it
        outright, no test. Training talents are always XP, whichever way the
        suit itself arrives.
        {left !== 0 && <> Coin ledger: <b>{fmtThrones(left)} Thrones</b>.</>}
      </p>

      <input className="rt-field" value={q} onChange={(e) => setQ(e.target.value)}
        placeholder="Search implants and suits" style={{ marginBottom: 10 }} />

      {['Bionic', 'Power Armour'].map((kind) => {
        const rows = shown.filter((a) => a.kind === kind);
        if (!rows.length) return null;
        return (
          <React.Fragment key={kind}>
            <div className="rt-choice-l">
              {kind === 'Bionic' ? 'BIONICS & CYBERNETIC IMPLANTS' : 'POWER ARMOUR'}
            </div>
            <ul className="rt-auglist">
              {rows.map((a) => {
                const grade = grades[a.id] || a.grades[0].grade;
                const g = gradeOf(a.id, grade);
                const label = labelFor(a.id, grade);
                const cost = costOf(a.id, grade, { ...who, freeUsed });
                const owned = held.has(label.toLowerCase());
                const acq = acquisitionFor(a.id, grade, { profitFactor, careerId });
                const affordable = cost.gelt != null && canAfford(purse, cost.gelt);
                const rolled = rolls[a.id];
                const tryAcquire = () => {
                  const roll = roll1d100();
                  const res = attemptAcquisition(acq, roll);
                  setRolls((p) => ({ ...p, [a.id]: { ...res, roll, target: acq.target } }));
                  if (res.success) {
                    onTake({ id: a.id, grade, label, cost, route: 'acquire', pfCost: res.pfCost });
                  }
                };
                return (
                  <li key={a.id} className={'rt-aug' + (owned ? ' owned' : '')}>
                    <div className="rt-aug-h">
                      <b>{a.name}</b>
                      {cost.free && <span className="rt-aug-free">initial gear</span>}
                      {!cost.free && cost.requisition
                        && <span className="rt-aug-req">requisition</span>}
                    </div>
                    <p className="rt-aug-s">{a.stats}</p>
                    <p className="rt-aug-av">
                      {acq.rating} · {acq.scale.name} scale · target{' '}
                      <b>{acq.target}</b> = {describeTarget(acq)}
                      {acq.pfCost > 0 && ' · costs ' + acq.pfCost + ' Profit Factor'}
                    </p>
                    <p className="rt-aug-a">{a.access}</p>
                    {a.grades.length > 1 && (
                      <div className="rt-aug-g">
                        {a.grades.map((x) => (
                          <button key={x.grade}
                            className={'rt-pick' + (grade === x.grade ? ' on' : '')}
                            onClick={() => setGrades((p) => ({ ...p, [a.id]: x.grade }))}
                            aria-pressed={grade === x.grade}>{x.grade}</button>
                        ))}
                      </div>
                    )}
                    <p className="rt-aug-e">{g.effect}</p>
                    <div className="rt-aug-f">
                      <span className="rt-aug-p">
                        {cost.free ? 'Initial gear — no XP, no Thrones'
                          : cost.gelt != null ? fmtThrones(cost.gelt) + ' Thrones'
                            : cost.geltNote}
                        {cost.training && ' · ' + cost.training.name
                          + ' ' + cost.training.xp + ' XP'}
                      </span>
                      {cost.free ? (
                        <button className="rt-btn" disabled={owned}
                          onClick={() => onTake({ id: a.id, grade, label, cost, route: 'free' })}>
                          {owned ? 'On the sheet' : 'Take it'}
                        </button>
                      ) : owned ? (
                        <button className="rt-btn" disabled>On the sheet</button>
                      ) : (
                        <>
                          {/* Rolling again after a refusal is what the rule
                              forbids, so the button goes quiet until the
                              dialog is reopened. */}
                          <button className="rt-btn" disabled={rolled && !rolled.success}
                            title={rolled && !rolled.success
                              ? 'Not to be had here — reopen once circumstances change'
                              : undefined}
                            onClick={tryAcquire}>
                            Acquire · {acq.target}
                          </button>
                          {/* The coin route only appears for tables that keep
                              a Throne ledger — see PursePanel. */}
                          {cost.gelt != null && purseGranted > 0 && (
                            <button className="rt-btn ghost" disabled={!affordable}
                              title={affordable ? undefined : 'Not enough Thrones in the ledger'}
                              onClick={() => onTake({ id: a.id, grade, label, cost, route: 'thrones' })}>
                              Coin · {fmtThrones(cost.gelt)}
                            </button>
                          )}
                          <button className="rt-btn ghost"
                            onClick={() => onTake({ id: a.id, grade, label, cost, route: 'xp' })}>
                            Elite Advance · {cost.totalXp.toLocaleString()} XP
                          </button>
                        </>
                      )}
                    </div>

                    {rolled && (
                      <p className="rt-hitline">
                        Acquisition d100 {rolled.roll} vs {rolled.target} —{' '}
                        {rolled.success
                          ? <b>acquired</b>
                          : <i>not to be had here</i>}
                        {rolled.automatic && ' · automatic'}
                        {rolled.success && rolled.pfCost > 0
                          && ' · −' + rolled.pfCost + ' Profit Factor until the endeavour ends'}
                        {rolled.success && rolled.surplus > 0
                          && ' · ' + rolled.surplus + ' surplus degrees to spend'}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </React.Fragment>
        );
      })}
      {!shown.length && <p className="rt-empty">Nothing in the catalogue matches.</p>}
    </dialog>
  );
}

/* ------------------- SHARED COMBAT DISPLAY -------------------
   The two combats in this app are mechanically unrelated — a macrobattery
   against void shields has nothing to do with a chainsword against Toughness
   — but they are READ the same way, and these two pieces are what they share.

   TargetNumber works for both because voidcombat.toHit() and
   groundcombat.toHit() already return the same shape: a base and a list of
   {label, value} parts. That was accidental, and it is the cheapest shared
   display in the app. Zero-value parts are dropped: the ground to-hit always
   returns six of them and a reader does not need "+0 aim".

   TurnStrip is the same: an order, a clock and an Advance. The ship's clock
   is its phase, the ground's is its round. */

function TargetNumber({ total, base, parts = [], band, roll, outcome, warn }) {
  const shown = parts.filter((p) => p.value);
  return (
    <div className={warn ? 'rt-warn' : 'rt-note'}>
      <b>Target {total}</b>
      {roll != null && <>{' \u2014 rolled '}{roll}</>}
      {outcome && <>{' \u2014 '}{outcome}</>}
      <span className="rt-tn-parts">
        {base} base
        {shown.map((p) => ` ${p.value > 0 ? '+' : '\u2212'}${Math.abs(p.value)} ${p.label.toLowerCase()}`).join('')}
        {band ? ` \u00B7 ${band} range` : ''}
      </span>
    </div>
  );
}

function TurnStrip({ label, clock, order = [], current = null, onAdvance,
  advanceLabel = 'Advance', extra, busy, children }) {
  return (
    <div className="rt-gmturn">
      <span className="rt-der-k">{label}</span>
      <b className="rt-gmphase">{clock}</b>
      {onAdvance && (
        <button className="rt-opt" disabled={busy} onClick={onAdvance}>{advanceLabel}</button>
      )}
      {children}
      {extra}
      {order.length > 0 && (
        <ul className="rt-order">
          {order.map((o, i) => (
            <li key={o.id || i}
              className={'rt-order-i' + (o.kind === 'pc' ? ' pc' : '')
                + (i === current ? ' now' : '') + (o.out ? ' out' : '')}>
              {o.name}<span>{o.score}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* What a weapon actually does, wherever one is named. Damage, Penetration and
   range decide every figure in an attack, and until this existed the panel
   printed the bare label — "big choppa" — on the hostile's row and in the
   player's own picker, so both sides had to look the profile up off the sheet
   before they could work a hit out. The stats come from gear.js through
   groundcombat's parser, so there is no second copy to drift. */

function WeaponLine({ label, className = 'rt-entry-s' }) {
  const w = gcWeaponProfile(label);
  if (!w) {
    // A bestiary weapon carries its own line — "Da 'Eadzappa (2d10+11 E;
    // Pen 2; Shocking)" — and is not a gear.js catalogue entry. It needs no
    // apology: the figures are right there. Only a bare label with no dice
    // in it is genuinely missing its stats.
    const selfDescribing = /\dd\d/.test(String(label || ''));
    return (
      <p className={className}>
        {label}
        {selfDescribing ? '' : ' — no stats on file, adjudicate by hand.'}
      </p>
    );
  }
  const bits = [
    w.damage ? `${w.damage.dice}d${w.damage.die}${w.damage.bonus ? (w.damage.bonus > 0 ? '+' : '−') + Math.abs(w.damage.bonus) : ''} ${w.damage.type}` : null,
    w.pen != null ? `Pen ${w.pen}` : null,
    w.range != null ? `${w.range}m` : (w.skillType === 'ws' ? 'melee' : null),
    w.modes && w.modes.semiAuto ? `semi ${w.modes.semiAuto}` : null,
    w.modes && w.modes.fullAuto ? `auto ${w.modes.fullAuto}` : null,
    w.clip != null ? `clip ${w.clip}` : null,
    ...(w.qualities || [])
  ].filter(Boolean);
  return (
    <p className={className}>
      <b>{label}</b>{' · '}{bits.join(' · ')}
    </p>
  );
}

/* A combatant's standing conditions. crits.js has been handing these out all
   along and the panel only printed them in the log; here they stay on the row
   until someone clears them. A countdown is shown because the engine expires
   them on its own at the top of the round. */

function ConditionChips({ list = [], onClear }) {
  if (!list.length) return null;
  return (
    <div className="rt-cond-chips">
      {list.map((c) => {
        const def = GROUND_CONDITIONS.find((g) => g.id === c.id);
        return (
          <span className="rt-condchip" key={c.id} title={(def && def.note) || ''}>
            <b>{(def && def.name) || c.id}</b>
            {c.rounds != null && <>{c.rounds}r</>}
            {onClear && <button onClick={() => onClear(c.id)} title="Clear">{'×'}</button>}
          </span>
        );
      })}
    </div>
  );
}

/* ------------------------------ TEST ROLLER ------------------------------
   Opens under the characteristic it belongs to. Difficulty sets the modifier,
   the target updates live, and the log keeps the last few rolls so a run of
   tests stays on screen. */

const ROLL_LOG_MAX = 6;

function TestRoller({ charKey, charName, base, history, onRoll, conditionals = [],
  weapons = [], weaponState = {}, onWeaponState = null, onAddWeapon = null, strengthBonus = 0 }) {
  const [mod, setMod] = useState(0);
  const [on, setOn] = useState([]);   // indexes of applied conditionals

  /* WITH A WEAPON. A Weapon Skill or Ballistic Skill test is an attack, and an
     attack is made with something: the weapons the character carries are
     offered, the roll spends their rounds, can jam or overheat them, and the
     hit that follows arrives with the weapon's own damage. The rules are in
     attackroll.js (and groundcombat.js under it). With no weapon chosen it is
     the plain skill test it always was.

     The weapon section is there whenever the sheet can keep weapon state (the
     dossier), even for a character whose gear lists no weapon the app can
     read: it says so and offers the catalogue, rather than quietly leaving
     the player with a bare d100 and no sign a picker was ever meant to be there.
     Every weapon shows its rounds, JAMMED or EMPTY on its own button, so
     changing to another when one has jammed is a single press. */
  const armed = Boolean(onWeaponState) && (charKey === 'ws' || charKey === 'bs');
  const [picked, setPicked] = useState(null);   // null: not chosen yet, '' : no weapon
  const [actionId, setActionId] = useState('standard_attack');
  const [note, setNote] = useState('');
  const [oh, setOh] = useState(null);     // overheat damage, once rolled
  // Until the player chooses, the first weapon that can fire; afterwards what they chose.
  const ready = nextReady(weapons, weaponState);
  const pick = picked === '' ? ''
    : picked != null && weapons.some((w) => w.label === picked) ? picked
    : (ready || weapons[0] || { label: '' }).label;
  const catalogue = useMemo(() => (armed && onAddWeapon ? catalogueWeapons(charKey) : []), [armed, onAddWeapon, charKey]);
  const weapon = armed ? (weapons.find((w) => w.label === pick) || null) : null;
  const actions = weapon ? actionsFor(weapon) : [];
  const action = actions.find((a) => a.id === actionId) || actions[0] || null;
  const st = weapon ? (weaponState[weapon.label] || {}) : {};
  const left = weapon ? roundsLeft(st, weapon) : null;

  const toggle = (i) => setOn((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));
  const condMod = on.reduce((n, i) => n + (conditionals[i] ? conditionals[i].mod : 0), 0);
  const total = mod + condMod;
  const stance = weapon && action ? actionBonus(action, weapon.skillType) : 0;
  const target = base + total + stance;

  const rollIt = () => {
    setNote(''); setOh(null);
    if (!weapon) { onRoll(resolveTest(base, total, roll1d100())); return; }
    const r = weaponAttack({
      weapon, state: st, base, modifier: total, actionId: action ? action.id : 'standard_attack',
      roll: roll1d100(), d10: d(10)
    });
    // An empty or jammed weapon is not fired, and nothing is rolled or spent.
    if (r.blocked) {
      const alt = nextReady(weapons, weaponState, weapon.label);
      setNote(alt ? `${r.reason} Or use the ${alt.label}.` : r.reason);
      return;
    }
    setPicked(weapon.label);      // stay with it, even if it jams and another becomes the first ready
    onWeaponState(weapon.label, r.patch);
    onRoll({
      roll: r.roll, target: r.target, success: r.success, degrees: r.degrees, automatic: r.automatic,
      weapon: weapon.label, action: r.actionId, hits: r.hits, cost: r.cost,
      jammed: r.jammed, saved: r.jam.reliableSaved, overheated: r.overheated
    });
  };
  const reload = () => { onWeaponState(weapon.label, reloaded(weapon)); setNote(`${weapon.label} reloaded.`); };
  const unjam = () => {
    const t = clearJam({ bs: base, roll: roll1d100() });
    if (t.cleared) {
      onWeaponState(weapon.label, jamCleared(weapon));
      setNote('Jam cleared. The weapon needs reloading and its ammo is lost.');
    } else {
      setNote(`Still jammed (rolled ${t.roll} vs ${t.target}). Try again next round.`);
    }
  };

  const latest = history[0] || null;
  const latestWeapon = latest && latest.weapon ? gcWeaponProfile(latest.weapon) : null;

  return (
    <div className="rt-roller">
      <div className="rt-roller-h">
        <span className="rt-roller-t">{charName} test</span>
        <span className="rt-roller-tg">TARGET <b>{target}</b></span>
      </div>

      {armed && (
        <div className="rt-wpn">
          <div className="rt-conds-h">{charKey === 'ws' ? 'Melee weapon' : 'Firearm'}</div>
          {weapons.length === 0 && (
            <p className="rt-vox-hint" role="status">
              {charKey === 'ws'
                ? 'No melee weapon on this character\u2019s gear list.'
                : 'No firearm on this character\u2019s gear list.'}
              {catalogue.length > 0 ? ' Add the one they carry below, and it is kept on the sheet.' : ' Add one under Gear to roll the attack with it.'}
            </p>
          )}
          <div className="rt-wpns" role="radiogroup" aria-label="Weapon for this test">
            {weapons.map((w) => {
              const s = weaponState[w.label] || {};
              const status = weaponStatus(w, s);
              const bad = status === 'JAMMED' || status === 'EMPTY';
              return (
                <button key={w.label} role="radio" aria-checked={pick === w.label}
                  className={'rt-wpn-opt' + (pick === w.label ? ' on' : '') + (bad ? ' bad' : '')}
                  onClick={() => { setPicked(w.label); setNote(''); setOh(null); setActionId('standard_attack'); }}>
                  <b>{w.label}</b>
                  {status && <span>{status}</span>}
                </button>
              );
            })}
            {weapons.length > 0 && (
              <button role="radio" aria-checked={pick === ''}
                className={'rt-wpn-opt' + (pick === '' ? ' on' : '')}
                onClick={() => { setPicked(''); setNote(''); setOh(null); }}>
                <b>No weapon</b>
                <span>plain test</span>
              </button>
            )}
          </div>
          {catalogue.length > 0 && (
            <label className="rt-wpn-pick">
              <select className="rt-sel" value="" aria-label="Add a weapon this character carries"
                onChange={(e) => {
                  const label = e.target.value;
                  if (!label) return;
                  onAddWeapon(label); setPicked(label); setNote(''); setOh(null);
                }}>
                <option value="">{'+ Add a weapon from the catalogue\u2026'}</option>
                {[...new Set(catalogue.map((w) => w.kind))].map((kind) => (
                  <optgroup key={kind} label={kind}>
                    {catalogue.filter((w) => w.kind === kind).map((w) => <option key={w.label} value={w.label}>{w.label}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
          )}
          {weapon && <WeaponLine label={weapon.label} className="rt-vox-hint" />}
          {weapon && actions.length > 1 && (
            <div className="rt-diffs" role="group" aria-label="How it is used">
              {actions.map((a) => {
                const b = actionBonus(a, weapon.skillType);
                return (
                  <button key={a.id} className={'rt-diff' + (action && action.id === a.id ? ' on' : '')}
                    onClick={() => setActionId(a.id)} aria-pressed={Boolean(action && action.id === a.id)}>
                    {a.name}
                    {b !== 0 && <span>{b > 0 ? '+' : ''}{b}</span>}
                  </button>
                );
              })}
            </div>
          )}
          {weapon && left != null && (
            <div className="rt-btnrow">
              <span className="rt-vox-hint">
                Rounds {left}/{weapon.clip}{st.jammed ? ' \u00b7 JAMMED' : ''}
              </span>
              <button className="rt-opt" disabled={left === weapon.clip} onClick={reload}>Reload</button>
              {st.jammed && charKey === 'bs' && (
                <button className="rt-opt" onClick={unjam}>Clear jam (BS Test)</button>
              )}
            </div>
          )}
          {note && <p className="rt-vox-hint" role="status">{note}</p>}
        </div>
      )}

      <div className="rt-diffs">
        {DIFFICULTIES.map((d) => (
          <button key={d.label} className={'rt-diff' + (mod === d.mod ? ' on' : '')}
            onClick={() => setMod(d.mod)} aria-pressed={mod === d.mod}>
            {d.label}
            <span>{d.mod > 0 ? '+' : ''}{d.mod}</span>
          </button>
        ))}
      </div>

      {conditionals.length > 0 && (
        <div className="rt-conds">
          <div className="rt-conds-h">Applies to this test?</div>
          {conditionals.map((c, i) => (
            <button key={i} className={'rt-cond' + (on.includes(i) ? ' on' : '')}
              onClick={() => toggle(i)} aria-pressed={on.includes(i)}>
              <span className={'rt-cond-m' + (c.mod > 0 ? ' up' : ' dn')}>
                {c.mod > 0 ? '+' : ''}{c.mod}
              </span>
              <span className="rt-cond-w"><b>{c.from}</b> — {c.when}</span>
            </button>
          ))}
        </div>
      )}

      <button className="rt-rollbtn" onClick={rollIt}>
        {weapon ? `Roll attack with the ${weapon.label}` : 'Roll d100'}
      </button>

      {/* What the weapon did on the last attack, before the hit. */}
      {latest && latest.weapon && latest.jammed && (weaponState[latest.weapon] || {}).jammed && (
        <div className="rt-warn" role="status">
          <p>
            <b>{latest.weapon} JAMMED</b> {'\u2014'} an automatic miss. Clear the jam (a Full Action and a Ballistic
            Skill Test) before it can fire again.
          </p>
          {(() => {
            const alt = nextReady(weapons, weaponState, latest.weapon);
            return alt && (
              <div className="rt-btnrow">
                <button className="rt-opt" onClick={() => { setPicked(alt.label); setNote(''); setActionId('standard_attack'); }}>
                  Use the {alt.label} instead
                </button>
              </div>
            );
          })()}
        </div>
      )}
      {latest && latest.weapon && latest.saved && (
        <p className="rt-vox-hint">Reliable: it would have jammed, but the d10 saved it. A miss.</p>
      )}
      {latest && latestWeapon && latest.overheated && (
        <div className="rt-warn" role="status">
          <p>
            <b>{latest.weapon} OVERHEATS.</b> The wielder takes the weapon{'\u2019'}s own damage (no Penetration) to an
            arm, or drops it as a Free Action. It cannot fire again until the second round after.
          </p>
          <div className="rt-btnrow">
            <button className="rt-opt" onClick={() => setOh(overheatDamage(latestWeapon, d))}>
              Roll the overheat damage
            </button>
            {oh && (
              <span className="rt-vox-hint">
                {oh.total} {latestWeapon.damage.type} damage ({oh.dice.join(' + ')}
                {latestWeapon.damage.bonus ? ` + ${latestWeapon.damage.bonus}` : ''}) to an arm
              </span>
            )}
          </div>
        </div>
      )}

      {/* A landed Weapon Skill or Ballistic Skill test is an attack, so the
          hit follows it here rather than in a separate screen. Keyed on the
          roll, so each new attack starts from a clean panel. With a weapon, the
          hit comes with its damage and one panel's worth for each hit scored. */}
      {(charKey === 'ws' || charKey === 'bs') && latest && latest.success && (
        <HitPanel key={latest.id} roll={latest.roll} target={latest.target != null ? latest.target : target}
          melee={charKey === 'ws'} weapon={latestWeapon} hits={latest.hits || 1} strengthBonus={strengthBonus} />
      )}

      {history.length > 0 && (
        <ul className="rt-rolllog">
          {history.map((r, i) => (
            <li key={r.id} className={'rt-rollr' + (r.success ? ' ok' : ' no') + (i === 0 ? ' last' : '')}>
              <b className="rt-rollr-d">{r.roll}</b>
              <span className="rt-rollr-v">vs {r.target}</span>
              <span className="rt-rollr-o">
                {r.jammed ? 'JAMMED' : r.success ? 'Success' : 'Failure'}
                {r.degrees > 0 && !r.jammed && ` · ${r.degrees} ${r.success ? 'DoS' : 'DoF'}`}
                {r.automatic && ' · automatic'}
                {r.weapon && ` · ${r.weapon}`}
                {r.success && r.hits > 1 && ` · ${r.hits} hits`}
                {r.overheated && ' · overheated'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* --------------------------- HIT RESOLUTION ---------------------------
   A Weapon Skill or Ballistic Skill test that lands is an attack, and an
   attack has a location, a damage type and often a critical. The location is
   the attack roll READ BACKWARDS, so it comes from the roll that just
   happened rather than being asked for again.

   The target's armour and Wounds are typed in: this sheet belongs to the
   attacker and knows nothing about what it just shot at. */

const N = (v) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : 0;
};

const MOD_LABEL = { arm: 'that arm' };

function HitPanel({ roll, target, melee, weapon = null, hits = 1, strengthBonus = 0 }) {
  const auto = hitLocation(roll);
  // The weapon's own damage, when one was used: its dice, its bonus (a blade
  // adds the wielder's Strength Bonus), its type and its Penetration, all
  // filled in. By hand otherwise, as it always was.
  const spec = weapon ? damageSpec(weapon, strengthBonus) : null;
  const die = spec ? spec.die : 10;
  const [loc, setLoc] = useState(auto ? auto.id : 'body');
  const [type, setType] = useState(spec ? spec.type : (melee ? 'rending' : 'impact'));
  const [dice, setDice] = useState(spec ? String(spec.dice) : '1');
  const [bonus, setBonus] = useState(spec ? String(spec.bonus) : '0');
  const [dmg, setDmg] = useState(null);     // { dice, total, fury }
  const [fury, setFury] = useState(null);   // null, or the confirmation roll
  const [t, setT] = useState({ pen: spec ? String(spec.pen) : '0', armour: '0', tb: '0', wounds: '0', crit: '0' });
  const [n, setN] = useState(1);            // which of the hits this is
  const [lost, setLost] = useState(0);      // Wounds the earlier hits took

  const set = (k) => (e) => setT((p) => ({ ...p, [k]: e.target.value }));
  const count = Math.max(1, Math.min(10, N(dice)));

  const rollDamage = () => {
    const faces = Array.from({ length: count }, () => d(die));
    setFury(null);
    setDmg({
      dice: faces,
      total: faces.reduce((a, b) => a + b, 0) + N(bonus),
      fury: furyTriggered(faces)
    });
  };

  // Righteous Fury is earned by a natural 10 and confirmed by a second attack
  // roll against the same target. Only then does the table come out.
  const confirmFury = () => {
    const r = roll1d100();
    const test = resolveTest(target, 0, r);
    setFury({ roll: r, confirmed: test.success, d5: test.success ? d(5) : 0 });
  };

  const res = dmg ? resolveHit({
    damage: dmg.total, penetration: N(t.pen), armour: N(t.armour),
    toughnessBonus: N(t.tb), wounds: N(t.wounds), critSoFar: N(t.crit),
    type, location: loc, fury
  }) : null;
  const rows = res ? [...res.rows, ...res.furyRows] : [];
  const sum = res ? res.summary : null;

  // The next of the hits a burst scored: the target is where the last one left
  // it, so its Wounds and the critical damage it has taken carry over.
  const nextHit = () => {
    setLost((x) => x + res.woundsLost);
    setT((p) => ({ ...p, wounds: String(res.woundsLeft), crit: String(res.critTotal) }));
    setDmg(null); setFury(null); setN((x) => x + 1);
  };

  return (
    <div className="rt-hit">
      {weapon && (
        <div className="rt-hit-h">
          {weapon.label}
          {hits > 1 && <b>{`hit ${n} of ${hits}`}</b>}
          {spec && spec.strengthBonus > 0 && <span>{`includes +${spec.strengthBonus} Strength Bonus`}</span>}
        </div>
      )}
      <div className="rt-hit-h">
        Hit location <b>{locationById(loc).name}</b>
        {auto && <span>d100 {roll} reversed = {auto.roll}</span>}
      </div>

      <div className="rt-picks">
        {LOCATIONS.map((l) => (
          <button key={l.id} className={'rt-pick' + (loc === l.id ? ' on' : '')}
            onClick={() => setLoc(l.id)} aria-pressed={loc === l.id}>{l.name}</button>
        ))}
      </div>
      <div className="rt-picks">
        {DAMAGE_TYPES.map((x) => (
          <button key={x.id} className={'rt-pick' + (type === x.id ? ' on' : '')}
            onClick={() => setType(x.id)} aria-pressed={type === x.id}>
            {x.name} ({x.code})
          </button>
        ))}
      </div>

      <div className="rt-nums">
        <label className="rt-num">d{die}
          <input inputMode="numeric" value={dice}
            onChange={(e) => setDice(e.target.value)} /></label>
        <label className="rt-num">Bonus
          <input inputMode="numeric" value={bonus}
            onChange={(e) => setBonus(e.target.value)} /></label>
        <label className="rt-num">Pen
          <input inputMode="numeric" value={t.pen} onChange={set('pen')} /></label>
        <label className="rt-num">Armour
          <input inputMode="numeric" value={t.armour} onChange={set('armour')} /></label>
        <label className="rt-num">Target TB
          <input inputMode="numeric" value={t.tb} onChange={set('tb')} /></label>
        <label className="rt-num">Wounds left
          <input inputMode="numeric" value={t.wounds} onChange={set('wounds')} /></label>
        <label className="rt-num">Crit taken
          <input inputMode="numeric" value={t.crit} onChange={set('crit')} /></label>
      </div>

      <button className="rt-rollbtn" onClick={rollDamage}>
        Roll {count}d{die}{N(bonus) ? (N(bonus) > 0 ? '+' : '') + N(bonus) : ''} damage
      </button>

      {res && (
        <>
          <p className="rt-hitline">
            {dmg.total} damage ({dmg.dice.join(' + ')}
            {N(bonus) ? (N(bonus) > 0 ? ' + ' : ' − ') + Math.abs(N(bonus)) : ''})
            {' less '}{res.soak} soak = <b>{res.taken}</b>
            <br />
            {res.woundsLost} Wounds lost, {res.woundsLeft} left
            {res.overflow > 0
              ? <> · <i>{res.overflow} critical damage</i> — total {res.critTotal}</>
              : ' · no critical from Wounds'}
          </p>

          {dmg.fury && !fury && (
            <button className="rt-fury" onClick={confirmFury}>
              Righteous Fury — a natural 10, confirm with another attack roll
            </button>
          )}
          {fury && (
            <p className="rt-hitline">
              Fury confirmation d100 {fury.roll} vs {target} —{' '}
              {fury.confirmed
                ? <i>confirmed, 1d5 = {fury.d5}</i>
                : 'it does not land, no critical'}
            </p>
          )}

          {rows.map((r, i) => (
            <div key={i} className="rt-critrow">
              <span className="rt-critlv">{r.level}</span>
              <span className="rt-crittx">{r.effect}</span>
            </div>
          ))}

          {sum && rows.length > 0 && (
            <div className="rt-chips">
              {sum.dead && (
                <span className="rt-chip bad">
                  Dead{sum.delay ? ' — may act until ' + sum.delay : ''}
                </span>
              )}
              {sum.fatigue > 0 && <span className="rt-chip">{sum.fatigue} Fatigue</span>}
              {sum.conditions.map((c) => <span key={c} className="rt-chip">{c}</span>)}
              {sum.lost.map((l, i) => (
                <span key={i} className="rt-chip bad">Lost: {l}</span>
              ))}
              {Object.entries(sum.mods).map(([k, v]) => (
                <span key={k} className="rt-chip">
                  {MOD_LABEL[k] || CHAR_NAMES[k] || k} {v}
                </span>
              ))}
            </div>
          )}

          {hits > 1 && n < hits && (
            <button className="rt-opt" onClick={nextHit}>
              Next hit ({n + 1} of {hits}) {'\u2014'} the target as this one left it
            </button>
          )}
          {hits > 1 && n === hits && (
            <p className="rt-hitline">
              That was the last hit: {lost + res.woundsLost} Wounds lost across {hits} hits.
            </p>
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------ CHARACTERISTIC SHEET ------------------------
   Parchment row sheet after the CRPG: code chip, full name, roll, total,
   modifier delta, bonus. onReroll is optional — the dossier renders the
   same sheet read-only rather than keeping a second copy of this markup. */

function StatSheet({ totals, mods, rolls, onReroll, picked, gear = [], armed = null }) {
  const [rollFor, setRollFor] = useState(null);  // characteristic key, or null
  const [log, setLog] = useState({});            // key -> most recent results

  const record = (k, result) => setLog((prev) => ({
    ...prev,
    [k]: [{ ...result, id: newId() }, ...(prev[k] || [])].slice(0, ROLL_LOG_MAX)
  }));

  return (
    <div className="rt-sheet rt-screen">
      <div className="rt-sheet-h">Characteristics</div>
      {CHAR_KEYS.map((k) => {
        const m = (mods && mods[k]) || 0;
        return (
          <React.Fragment key={k}>
          <div className="rt-row">
            <span className="rt-code" data-g={charGroup(k)}>{CHAR_SHORT[k]}</span>
            <span className="rt-cname">{CHAR_NAMES[k]}</span>
            {rolls && <span className="rt-croll">{rolls[k]}</span>}
            <span className="rt-cval">{totals[k]}</span>
            <span className={'rt-delta' + (m > 0 ? ' up' : m < 0 ? ' dn' : '')}>
              {m !== 0 && (m > 0 ? '▲+' : '▼') + m}
            </span>
            <span className="rt-cbon">{Math.floor(totals[k] / 10)}</span>
            <button className={'rt-dice' + (rollFor === k ? ' on' : '')}
              onClick={() => setRollFor(rollFor === k ? null : k)}
              aria-expanded={rollFor === k}
              aria-label={'Roll a ' + CHAR_NAMES[k] + ' test'} title="Roll a test">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
                strokeLinecap="round" strokeLinejoin="round">
                <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" />
                <circle cx="8.6" cy="8.6" r="1.35" fill="currentColor" stroke="none" />
                <circle cx="15.4" cy="15.4" r="1.35" fill="currentColor" stroke="none" />
                <circle cx="12" cy="12" r="1.35" fill="currentColor" stroke="none" />
              </svg>
            </button>
            {onReroll && (
              <button className="rt-reroll" onClick={() => onReroll(k)}
                aria-label={'Reroll ' + CHAR_NAMES[k]} title="Reroll">{'⟳'}</button>
            )}
          </div>
          {rollFor === k && (
            <TestRoller
              charKey={k}
              charName={CHAR_NAMES[k]}
              base={totals[k]}
              history={log[k] || []}
              onRoll={(r) => record(k, r)}
              /* The weapons carried, for the two skills that attack with one.
                 Only on the dossier, where the gear list is the whole of it. */
              weapons={armed && (k === 'ws' || k === 'bs') ? weaponsFor(gear, k) : []}
              weaponState={armed ? armed.state : {}}
              onWeaponState={armed ? armed.set : null}
              onAddWeapon={armed ? armed.add : null}
              strengthBonus={Math.floor((totals.s || 0) / 10)}
              /* Origin-path traits and worn augmetics both surface here as
                 toggles rather than moving the total: +20 Strength from a
                 powered suit applies while the suit is on, and a bionic arm's
                 +10 applies to that arm. */
              conditionals={[
                ...conditionalsFor(picked, k),
                ...augConditionalsFor(gear, k)
              ]}
            />
          )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

/* ---------------------------- STEP PANE ---------------------------- */

const STEP_LEAD = {
  home: 'Where you were raised. This sets your first characteristic modifiers, your starting Wounds formula and how many Fate Points the Emperor is willing to spare you.',
  birthright: 'What you were doing before the void called. Most birthrights cost you something.',
  lure: 'Why you left. Nobody boards a Rogue Trader vessel without a reason worth the risk.',
  trials: 'What happened on the way. You survived it, which is the point.',
  motivation: 'What you are actually after, now that you are out here.',
  career: 'Your role aboard the ship. This decides your starting Skills, Talents and gear.'
};

function StepPaneBase({ step, selected, choices, onSelect, onChoose, showIntro, name, setName, gender, setGender, onImport, xenosHome, onSkipToCareer }) {
  return (
    <div>
      {showIntro && (
        <div className="rt-intro">
          <input
            className="rt-field"
            placeholder="Name your character"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <div className="rt-gender-row">
            {['Male', 'Female', 'Other'].map((g) => (
              <button
                key={g}
                className={'rt-gender-btn' + (gender === g ? ' active' : '')}
                onClick={() => setGender((prev) => (prev === g ? '' : g))}
              >{g}</button>
            ))}
          </div>
          <div className="rt-btnrow">
            <button className="rt-btn ghost" onClick={onImport}>Load character</button>
          </div>
        </div>
      )}
      {xenosHome && (
        <div className="rt-xenos-skip">
          <p>Aeldari characters skip this step.</p>
          <button className="rt-btn" onClick={onSkipToCareer}>Proceed to Career →</button>
        </div>
      )}
      {!xenosHome && <h2 className="rt-h2">{step.label}</h2>}
      {!xenosHome && <p className="rt-lead">{STEP_LEAD[step.id]}</p>}
      {!xenosHome && <div className="rt-cards rt-screen">
        {step.data.map((item) => (
          <OptionCard
            key={item.id}
            item={item}
            selected={selected === item.id}
            onSelect={() => onSelect(step.id, item.id)}
            choices={choices}
            onChoose={onChoose}
          />
        ))}
      </div>}
    </div>
  );
}

/* ----------------------- CHARACTERISTICS PANE ----------------------- */

function CharacteristicsPane({ rolls, totals, mods, rollAll, rerollOne, home, wounds, fatePoints,
  profitFactor, tBonus, picked, pointAlloc, onStartPoints, onSpendPoint, finalTotals,
  gear = [] }) {
  const remaining = pointAlloc ? pointsRemaining(pointAlloc) : POINT_POOL;
  return (
    <div>
      <h2 className="rt-h2">Characteristics</h2>
      <p className="rt-lead">
        {finalTotals
          ? 'These characteristics came from an imported sheet and already include Origin Path modifiers and advances, so nothing further is applied on top.'
          : pointAlloc
            ? `Every characteristic starts at ${POINT_BASE}. Distribute ${POINT_POOL} points across the nine, then your Origin Path modifiers are applied on top.`
            : home && home.base
              ? `Each characteristic is 2d10 on the ${home.name} base (${CHAR_KEYS.map((k) => CHAR_SHORT[k] + ' ' + home.base[k]).join(', ')}). Nothing is added on top. Reroll any single line if the dice have been unkind.`
              : 'Each characteristic is 2d10 + 25, then your Origin Path modifiers are applied on top. Reroll any single line if the dice have been unkind.'}
      </p>

      {!rolls && !finalTotals && (
        <>
          {!home && <p className="rt-empty" style={{ marginBottom: 12 }}>
            Pick a Home World first so Wounds and Fate Points can be worked out.
          </p>}
          <div className="rt-btnrow">
            <button className="rt-btn" onClick={rollAll}>{home && home.base ? 'Roll 2d10 on the ' + home.name + ' base' : 'Roll 2d10+25'}</button>
            {!(home && home.base) && <button className="rt-btn ghost" onClick={onStartPoints}>Spend {POINT_POOL} points</button>}
          </div>
        </>
      )}

      {pointAlloc && totals && (
        <div className="rt-points">
          <div className="rt-pointsum">
            <span className={'rt-pointsleft' + (remaining === 0 ? ' done' : '')}>
              {remaining} of {POINT_POOL} points left
            </span>
            {isComplete(pointAlloc) && <span className="rt-psynote">Pool fully spent.</span>}
          </div>
          {CHAR_KEYS.map((k) => (
            <div className="rt-pointrow" key={k}>
              <span className="rt-code" data-g={charGroup(k)}>{CHAR_SHORT[k]}</span>
              <span className="rt-cname">{CHAR_NAMES[k]}</span>
              <span className="rt-pointbase">{POINT_BASE}</span>
              <span className="rt-pointadd">+{pointAlloc[k] || 0}</span>
              <button className="rt-adjb" onClick={() => onSpendPoint(k, -1)}
                disabled={!(pointAlloc[k] > 0)} aria-label={'Take a point back from ' + CHAR_NAMES[k]}>{'−'}</button>
              <button className="rt-adjb" onClick={() => onSpendPoint(k, 1)}
                disabled={!grantable(pointAlloc, k, 1)}
                aria-label={'Spend a point on ' + CHAR_NAMES[k]}>+</button>
              <span className="rt-cval">{totals[k]}</span>
            </div>
          ))}
        </div>
      )}

      {rolls && totals && (
        <>
          <StatSheet totals={totals} mods={mods} rolls={rolls} onReroll={rerollOne}
            picked={picked} gear={gear} />

          <div className="rt-derived">
            <div className="rt-der"><div className="rt-der-v">{wounds ?? '\u2014'}</div><div className="rt-der-k">WOUNDS</div></div>
            <div className="rt-der"><div className="rt-der-v">{fatePoints ?? '\u2014'}</div><div className="rt-der-k">FATE</div></div>
            <div className="rt-der"><div className="rt-der-v">{tBonus ?? '\u2014'}</div><div className="rt-der-k">T BONUS</div></div>
            <div className="rt-der"><div className="rt-der-v">{profitFactor}</div><div className="rt-der-k">PROFIT</div></div>
          </div>

          {home && (
            <p className="rt-lead" style={{ marginTop: 4 }}>
              {home.name}: Wounds are {home.woundText}. Profit Factor starts at 20 for a new dynasty and shifts
              with what your Origin Path brings to the table.
            </p>
          )}

          <button className="rt-btn ghost wide" onClick={rollAll}>Roll everything again</button>
        </>
      )}
    </div>
  );
}

/* ---------------------------- DOSSIER PANE ---------------------------- */

/* ---------------------------- PRINT DOSSIER ----------------------------
   Hidden on screen, the only thing visible when printing. Every section at
   once, because the screen sheet is tabbed and a plain window.print() would
   emit one tab. Interactive affordances are left out rather than styled away:
   nothing on paper can be stepped, rolled or removed.
   Takes the lists the dossier has already derived, so the two cannot disagree. */

function PrintSheet({ name, career, picked, extraPicks = [], totals, mods, ws, fate, profit, xp, rank,
  psyRating, corruption = 0, insanity = 0, skills, talents, traits, gear, powers, notes, advances, avatar }) {
  // A characteristic bonus is its tens digit, and every test at the table needs
  // it, so it is printed rather than left to be worked out.
  const bonus = (v) => (typeof v === 'number' ? Math.floor(v / 10) : '—');

  const Section = ({ title, items, cols = 2, empty }) => (
    <section className="rt-pr-sect">
      <h2>{title}{items.length ? ` (${items.length})` : ''}</h2>
      {items.length
        ? <div className={'rt-pr-cols' + (cols === 3 ? ' three' : '')}>
          <ul className="rt-pr-list">
            {items.map((v, i) => <li key={i}>{v}</li>)}
          </ul>
        </div>
        : <p className="rt-pr-none">{empty}</p>}
    </section>
  );

  return (
    <div className="rt-print">
      <header className="rt-pr-head">
        {avatar && avatar.src && (
          <img className="rt-pr-portrait" src={avatar.src} alt=""
            style={framingStyle(avatar.framing)} />
        )}
        <div className="rt-pr-id">
          <h1>{name || 'Unnamed adept'}</h1>
          <p className="rt-pr-sub">
            {career ? career.name : 'No career'}
            {picked.home ? ' · ' + picked.home.name : ''}
            {' · Rank '}{romanRank(rank)}
            {' · '}{xp.toLocaleString()} XP
          </p>
          <dl className="rt-pr-stamps">
            <div>
              <dt>Wounds</dt>
              <dd>{ws ? ws.max : '—'}</dd>
            </div>
            <div><dt>Fate</dt><dd>{fate ?? '—'}</dd></div>
            <div><dt>Profit</dt><dd>{profit}</dd></div>
            {totals && <div><dt>T Bonus</dt><dd>{bonus(totals.t)}</dd></div>}
            {psyRating > 0 && <div><dt>Psy Rating</dt><dd>{psyRating}</dd></div>}
            {corruption > 0 && <div><dt>Corruption</dt><dd>{corruption}</dd></div>}
            {insanity > 0 && <div><dt>Insanity</dt><dd>{insanity}</dd></div>}
          </dl>
          {ws && (
            <div className="rt-pr-boxes" aria-hidden="true">
              {Array.from({ length: ws.max }, (_, i) => (
                <span key={i} className={'rt-pr-box' + (i < ws.taken ? ' taken' : '')} />
              ))}
            </div>
          )}
        </div>
      </header>

      {/* glass rather than parchment: the stat panel reads as the cogitator
          screen it is on the dossier */}
      <section className="rt-pr-sect rt-pr-dark">
        <h2>Characteristics</h2>
        <table className="rt-pr-chars">
          <thead>
            <tr>
              <th>Characteristic</th><th>Value</th><th>Bonus</th><th>In play</th>
            </tr>
          </thead>
          <tbody>
            {CHAR_KEYS.map((k) => (
              <tr key={k}>
                <td>{CHAR_NAMES[k]} ({CHAR_SHORT[k]})</td>
                <td className="n">{totals ? totals[k] : '—'}</td>
                <td className="n">{totals ? bonus(totals[k]) : '—'}</td>
                {/* left blank on purpose: modifiers change per test */}
                <td className="blank" />
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rt-pr-sect">
        <h2>Origin path</h2>
        <dl className="rt-pr-kv">
          {STEPS.map((s) => picked[s.id] && (
            <React.Fragment key={s.id}>
              <dt>{s.label}</dt>
              <dd>{picked[s.id].name}</dd>
            </React.Fragment>
          ))}
          {extraPicks.map((p) => (
            <React.Fragment key={p.label}>
              <dt>{p.label}</dt>
              <dd>{p.name}</dd>
            </React.Fragment>
          ))}
        </dl>
      </section>

      <Section title="Skills" items={skills} cols={3}
        empty="No skills recorded." />
      <Section title="Talents" items={talents}
        empty="No talents recorded." />
      <Section title="Traits" items={traits}
        empty="No traits from this origin path." />
      <Section title="Gear" items={gear}
        empty="No equipment recorded." />
      {armourSummary(gear).any && (
        <Section title="Armour points"
          items={[armourSummary(gear).slots.map((x) => `${x.name} ${x.ap}`).join(' \u00b7 ')]}
          cols={1} empty="" />
      )}
      {psyRating > 0 && (
        <Section title="Psychic powers" items={powers.map(describePower)}
          empty="No powers recorded." />
      )}
      <Section title="Advances taken"
        items={advances.map((a) => `${a.name} — ${a.type}, ${a.cost} XP`)}
        empty="No advances purchased." />
      <Section title="Notes" items={notes} cols={1}
        empty="No notes." />

      <div className="rt-pr-foot">
        <span>Rogue Trader {'·'} Koronus Expanse</span>
        <span>{new Date().toLocaleDateString()}</span>
      </div>
    </div>
  );
}

const DOSSIER_TABS = [
  { id: 'origin', label: 'Origin' },
  { id: 'skills', label: 'Skills' },
  { id: 'talents', label: 'Talents' },
  { id: 'traits', label: 'Traits' },
  { id: 'gear', label: 'Gear' },
  { id: 'powers', label: 'Powers' },
  { id: 'advances', label: 'Advances' },
  { id: 'notes', label: 'Notes' }
];

const ADD_SOURCES = {
  skills:  { title: 'Add a skill',    options: Object.keys(SKILLS) },
  talents: { title: 'Add a talent',   options: Object.keys(TALENTS) },
  traits:  { title: 'Add a trait',    options: [] },
  gear:    { title: 'Add equipment',  options: Object.keys(GEAR) },
  powers:  { title: 'Add a psychic power', options: ALL_TECHNIQUES },
  notes:   { title: 'Add a note',     options: [] }
};

/* The Aptitudes an Acolyte holds, and the free ones still to be named. */
function AptitudePicks({ acolyte, onChoose }) {
  if (!acolyte.ready) return null;
  return (
    <div className="rt-advrank">
      <div className="rt-sect-h">Aptitudes</div>
      <p className="rt-advsum">{acolyte.list.join(', ')}</p>
      {acolyte.picks.map((p) => (
        <div key={p.id} className="rt-psyrow">
          <select className="rt-select" value={p.value} aria-label={'Free Aptitude: ' + p.why}
            onChange={(e) => onChoose(p.id, e.target.value)}>
            <option value="">Choose a free Aptitude</option>
            {p.options.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
          <span className="rt-psynote">{p.why}, so pick a characteristic you lack.</span>
        </div>
      ))}
      <p className="rt-psynote">
        Every advance has two Aptitudes. Hold both and it is at its cheapest; hold neither and it is at its dearest.
        Changing one re-prices characteristics already bought, not Skills and Talents.
      </p>
    </div>
  );
}

const ACO_KINDS = [['Skill', 'Skills'], ['Talent', 'Talents'], ['Technique', 'Psychic']];
/* What an Acolyte may buy: the next step of every Skill, and every Talent the
   Dark Heresy books offer, priced by Aptitude. Long, so it is searched. */
function AcolyteAdvances({ acolyte, open, skills, talents, powers, totals, rank, remaining, owned, onBuy, onRefund }) {
  const [kind, setKind] = useState('Skill');
  const [query, setQuery] = useState('');
  const [all, setAll] = useState(false);
  const rows = useMemo(
    () => acolyteAdvances({ aptitudes: acolyte.list, skills, talents, powers, totals }),
    [acolyte.list.join(), skills.join(), talents.join(), powers.join(), totals]
  );
  if (!acolyte.ready) {
    return <p className="rt-empty">Choose a Background and a Role on the Career step. They set your Aptitudes, and those set what each advance costs.</p>;
  }
  const kindOf = (a) => (a.psychic ? 'Technique' : a.type);
  const kinds = ACO_KINDS.filter(([id]) => id !== 'Technique' || rows.some((a) => a.psychic));
  const now = kinds.some(([id]) => id === kind) ? kind : 'Skill';
  const words = query.trim().toLowerCase();
  const status = (a) => advanceStatus(a, { rank, remaining, totals, owned });
  const pool = rows.filter((a) => (words ? a.name.toLowerCase().includes(words) : kindOf(a) === now && a.rank <= rank));
  // Unsearched, the dear ones are out of the way until asked for.
  const shown = pool.filter((a) => words || all || a.match > 0)
    .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  const later = rows.filter((a) => kindOf(a) === now && a.rank > rank).length;
  const dear = pool.length - shown.length;
  return (
    <>
      {open.length > 0 && (
        <p className="rt-advsum rt-altgrant">
          Still to choose on the Career step: {open.map((c) => c.label.replace(/: one of$/, '')).join(', ')}.
        </p>
      )}
      {owned.length > 0 && (
        <div className="rt-advrank">
          <div className="rt-sect-h">Bought</div>
          <ul className="rt-advlist">
            {owned.map((a) => {
              const free = canRefund(a.name, owned);
              return (
                <li key={a.name} className="rt-adv owned">
                  <span className="rt-adv-n">{a.name}</span>
                  <span className="rt-entry-c">{a.type}</span>
                  <span className="rt-adv-c">{a.cost}</span>
                  <button className="rt-adv-b" disabled={!free} onClick={() => onRefund(a.name)}>Refund</button>
                  {!free && <span className="rt-adv-p">Hand back what was bought on top of it first</span>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <div className="rt-advrank">
        <div className="rt-sect-h">Open at Rank {romanRank(rank)}</div>
        <div className="rt-acotools">
          <div className="rt-opts">
            {kinds.map(([id, label]) => (
              <button key={id} className={'rt-opt' + (!words && now === id ? ' on' : '')} aria-pressed={!words && now === id}
                onClick={() => { setKind(id); setQuery(''); }}>{label}</button>
            ))}
          </div>
          <input className="rt-field" type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Search every rank" aria-label="Search advances" />
        </div>
        <ul className="rt-advlist">
          {shown.map((a) => {
            const st = status(a);
            const why = st.lockedByRank ? `Rank ${romanRank(a.rank)} required`
              : st.unmetChars.length ? 'Needs ' + st.unmetText
                : st.unaffordable ? 'Not enough XP' : null;
            const note = a.type === 'Talent' ? explainEntry(a.name).body : null;
            return (
              <li key={a.name} className={'rt-adv' + (st.blocked ? ' blocked' : '')}>
                <span className="rt-adv-n">{a.name}{note && <small>{note}</small>}</span>
                <span className="rt-entry-c" title={'Aptitudes: ' + a.aptitudes.join(', ')}>{a.psychic ? 'Psychic' : `${a.match} of 2`}</span>
                <span className="rt-adv-c">{a.cost}</span>
                <button className="rt-adv-b" disabled={st.blocked} onClick={() => onBuy(a)}>Buy</button>
                {(why || st.namedPrereqs.length > 0) && (
                  <span className="rt-adv-p">{why || 'Requires ' + st.namedPrereqs.join(', ')}</span>
                )}
              </li>
            );
          })}
        </ul>
        {!shown.length && <p className="rt-empty">{words ? 'Nothing by that name that you do not already have.' : 'Nothing here at this rank.'}</p>}
        {!words && (dear > 0 || all) && (
          <button className="rt-addbtn" onClick={() => setAll((v) => !v)}>
            {all ? 'Hide what matches no Aptitude of yours' : `Show ${dear} more that match no Aptitude of yours`}
          </button>
        )}
        {!words && later > 0 && <p className="rt-psynote">{later} more open at later ranks. Search to see them.</p>}
      </div>
    </>
  );
}

function DossierPaneBase({ name, gender, background, setBackground, build, totals, homeId, choices, onChoose, ws, onDamage, onAdjustMax, fatePoints, profitFactor,
  corruption = 0, insanity = 0, onCorruption, onInsanity,
  avatar, setAvatar, extras, onAddExtra, onRemoveExtra,
  psyRating, onPsyRating, xp, onXp, onBuyAdvance, onRefundAdvance, onAltRank, onInquisition, onWeaponState,
  onBuyCharAdvance, onRefundCharAdvance, onAddEliteAdvance, onRemoveEliteAdvance,
  onGrantThrones, onSpendThrones, onRefundThrones,
  onFate, onProfit, spentAdj = 0, onSpentAdj }) {
  const [tab, setTab] = useState('skills');
  const [adding, setAdding] = useState(null);
  const [addingElite, setAddingElite] = useState(false);
  const [addingAug, setAddingAug] = useState(false);
  const career = build.picked.career;
  // Navigators buy Warp Eye Powers (Lidless Stare, Seek the Path, etc.) as
  // Power-type advances, but they are not sanctioned psykers and never touch
  // Psy Rating — the Navis Primer's third eye is a wholly separate mechanic.
  // Gating their own powers behind "raise your Psy Rating" would just hide
  // them, so the Powers tab treats this career as an exception below.
  const isNavigator = career?.id === 'navigator';
  const pickedName = (id) => (build.picked[id] ? build.picked[id].name : '');
  // STEPS includes career, so build already folded its skills/talents/traits in
  // (and deduped them). Concatenating career.* again is what duplicated every
  // entry in these lists.
  // Purchased advances land in whichever list matches their type, so the sheet
  // reads as one thing rather than making you cross-reference the Advances tab.
  const ofType = (...types) =>
    extras.advances.filter((a) => types.includes(a.type)).map((a) => a.name);
  const advSkills = ofType('Skill');
  const advTalents = ofType('Talent');
  const advPowers = ofType('Technique', 'Power');

  // Elite Advances: a GM-approved Skill/Talent/Trait off the career's own
  // table, priced by the GM rather than looked up — see addEliteAdvance.
  const ofEliteType = (...types) =>
    extras.eliteAdvances.filter((a) => types.includes(a.type)).map((a) => a.name);
  const eliteSkills = ofEliteType('Skill');
  const eliteTalents = ofEliteType('Talent');
  const eliteTraits = ofEliteType('Trait');
  const eliteSpent = extras.eliteAdvances.reduce((n, a) => n + (a.cost || 0), 0);

  const move = totals ? movementFor(Math.floor(totals.ag / 10)) : null;

  const charRank = rankForXp(xp);
  // An Acolyte has no table: what they may buy, and for how much, is worked
  // out from their Aptitudes and what the sheet already shows.
  const acolyte = isAcolyte(career) ? acolyteAptitudes({ home: homeId, choices }) : null;
  const careerAdvances = acolyte ? [] : allAdvances(career ? career.name : '');
  const tierOf = (k) => (acolyte ? (acolyte.ready ? acolyteCharTier(acolyte.list, k) : null) : career ? tierFor(career.name, k) : null);
  const altRanks = career ? alternateRanksFor(career.name) : [];
  const altChosen = alternateRankByName(extras.altRank);
  const altTable = altChosen && altRanks.includes(altChosen) ? alternateAdvances(altChosen.name) : [];
  // Everything held that an Elite Advance may stand on: elites, table advances
  // and the alternate rank. The Inquisition panel keys off the same list.
  const held = heldNames(extras);
  // Each characteristic's tier (and so cost) depends on the career, so a sold
  // or swapped career re-prices whatever was already bought rather than
  // grandfathering the old cost in.
  const charAdvSpent = CHAR_KEYS.reduce((n, k) => {
    const tier = tierOf(k);
    const count = extras.charAdvances[k] || 0;
    return n + (tier ? cumulativeAdvanceCost(tier, count) || 0 : 0);
  }, 0);
  const spentXp = extras.advances.reduce((n, a) => n + (a.cost || 0), 0)
    + charAdvSpent + eliteSpent + spentAdj;
  const remaining = remainingXp(xp, spentXp);

  // An augmetic is a gear line plus, unless it is initial gear, its XP filed
  // against the Elite Advances — the one place off-table purchases are
  // counted. Power armour brings its training talent along as a second entry
  // so the talent shows up on the sheet as a talent, not as fine print.
  const takeAugmetic = ({ id, grade, label, cost, route, pfCost = 0 }) => {
    onAddExtra('gear', label);
    // One route pays for it, never two — but a training talent is always XP,
    // because neither coin nor a dynasty's standing teaches anyone to walk in
    // powered plate.
    if (route === 'acquire') {
      // Profit Factor is not spent like coin: a significant acquisition ties
      // up the dynasty's credit until the endeavour ends, and the GM hands it
      // back with the + control when it does.
      if (pfCost) onProfit(-pfCost);
    } else if (route === 'thrones') {
      onSpendThrones({ id: 'aug-' + id + '-' + grade, label, cost: cost.gelt });
    } else if (route === 'xp') {
      onAddEliteAdvance({ name: label, type: 'Trait', cost: cost.xp });
    }
    if (route !== 'free' && cost.training) {
      onAddEliteAdvance({ name: cost.training.name, type: 'Talent', cost: cost.training.xp });
    }
  };

  // origin-path entries first, then free additions, then purchased advances,
  // then GM-approved Elite Advances
  const allSkills = [...build.skills, ...extras.skills, ...advSkills, ...eliteSkills];
  const allTalents = [...build.talents, ...extras.talents, ...advTalents, ...eliteTalents];
  const allTraits = [...build.traits, ...extras.traits, ...eliteTraits];
  const allPowers = [...extras.powers, ...advPowers];
  const allNotes = [...build.notes, ...extras.notes];
  const allGear = [
    ...parseGear(build.gear).flat().filter((l) => !extras.gearDropped.includes(l)),
    ...extras.gear
  ];
  const gearCount = allGear.length;
  // Armour Points by location, from everything on the gear list.
  const armour = armourSummary(allGear);
  const tBonus = totals ? Math.floor(totals.t / 10) : null;

  const listFor = (kind) => ({
    skills: allSkills, talents: allTalents, traits: allTraits,
    gear: extras.gear, powers: allPowers, notes: allNotes
  }[kind] || []);

  const counts = {
    origin: STEPS.filter((s) => build.picked[s.id]).length,
    skills: allSkills.length,
    talents: allTalents.length,
    traits: allTraits.length,
    gear: gearCount,
    powers: allPowers.length,
    advances: extras.advances.length,
    notes: allNotes.length
  };

  // Shared by the portrait generator (lib/prompt.js, an image prompt) and the
  // background placeholder below (src/lore.js, prose) — same origin path, two
  // different renderings of it.
  const identity = {
    name,
    gender,
    homeWorld: pickedName('home'),
    birthright: pickedName('birthright'),
    lure: pickedName('lure'),
    trials: pickedName('trials'),
    motivation: pickedName('motivation'),
    career: pickedName('career'),
    gear: allGear,
    concept: (allNotes.find((n) => /^(Concept|Role in crew):/.test(n)) || '')
      .replace(/^[^:]+:\s*/, ''),
    /* What the campaign has made of them, for the portrait (lib/portraitlook.js):
       the endpoint reads augmetics and armour from the gear above, and the
       rest from these numbers. */
    sheet: {
      wounds: ws ? { taken: ws.taken, max: ws.max } : null,
      corruption, insanity, rank: charRank, psyRating, chars: totals || null
    }
  };
  // The same look the endpoint will paint, to compare with the portrait's own.
  const look = portraitLook({ ...identity.sheet, gear: allGear });
  // Blank means "still following the origin path" — the moment the player
  // types anything, that text sticks even if the origin path changes later.
  const bio = background || buildLore(identity);

  return (
    <div className="rt-dossier">
      <div className="rt-idcard">
        <PortraitPlate name={name}
          avatar={avatar} setAvatar={setAvatar}
          /* The whole origin path goes to the portrait generator, which turns
             each choice into art direction — see lib/prompt.js — and the sheet
             with it, so the portrait can keep up. Imported sheets keep Concept
             and Role in crew as notes; either gives it more. */
          identity={identity} look={look} />
        <div className="rt-idtext">
          <h2 className="rt-h2">{name || 'Unnamed adept'}</h2>
          <p className="rt-lead">
            {career ? career.name : 'No career chosen'}
            {build.picked.home ? ' \u00B7 ' + build.picked.home.name : ''}
            {gender ? ' \u00B7 ' + gender : ''}
          </p>
          {/* The wounds bar used to run the full width with the gauges in a
              separate row below it. One strip, no dead space. */}
          <div className="rt-idstats">
            <div className={'rt-wgauge' + (ws && ws.down ? ' down' : ws && ws.current / ws.max <= 0.34 ? ' low' : '')}>
              <div className="rt-whead">
                <span className="rt-der-k">{ws && ws.down ? 'DOWN' : 'WOUNDS'}</span>
                <span className="rt-wmax">
                  <button className="rt-wmaxb" onClick={() => onAdjustMax(-1)}
                    disabled={!ws} aria-label="Lower maximum wounds">{'\u2212'}</button>
                  MAX
                  <button className="rt-wmaxb" onClick={() => onAdjustMax(1)}
                    disabled={!ws} aria-label="Raise maximum wounds">+</button>
                </span>
              </div>
              <div className="rt-wrow">
                <button className="rt-wbtn" onClick={() => onDamage(1)}
                  disabled={!ws || ws.down} aria-label="Take one wound">{'\u2212'}</button>
                <div className="rt-wbar">
                  <span style={{ width: ws ? (ws.current / ws.max) * 100 + '%' : '0%' }} />
                  <b>{ws ? ws.current + ' / ' + ws.max : '\u2014'}</b>
                </div>
                <button className="rt-wbtn" onClick={() => onDamage(-1)}
                  disabled={!ws || ws.taken === 0} aria-label="Heal one wound">+</button>
              </div>
            </div>
            <div className="rt-der">
              <div className="rt-der-k top">FATE</div>
              <div className="rt-der-v">{fatePoints ?? '\u2014'}</div>
              <div className="rt-adjrow">
                <button className="rt-adjb" onClick={() => onFate(-1)}
                  disabled={fatePoints == null || fatePoints <= 0}
                  aria-label="Spend a Fate Point">{'\u2212'}</button>
                <button className="rt-adjb" onClick={() => onFate(1)}
                  disabled={fatePoints == null} aria-label="Regain a Fate Point">+</button>
              </div>
            </div>
            <div className="rt-der">
              <div className="rt-der-k top">PROFIT</div>
              <div className="rt-der-v">{profitFactor}</div>
              <div className="rt-adjrow">
                <button className="rt-adjb" onClick={() => onProfit(-1)}
                  disabled={profitFactor <= 0} aria-label="Lower Profit Factor">{'\u2212'}</button>
                <button className="rt-adjb" onClick={() => onProfit(1)}
                  aria-label="Raise Profit Factor">+</button>
              </div>
            </div>
            <div className="rt-der">
              <div className="rt-der-k top">TALENTS</div>
              <div className="rt-der-v">{allTalents.length}</div>
            </div>
            {/* Corruption and Insanity Points accrue over a campaign — the
                origin path only ever notes a one-off die roll for the player
                to add in by hand (see the notes list), so these start at 0
                and are otherwise adjusted the same way Fate is. Past 90 a
                character is lost to the warp or the madhouse either way, so
                that threshold gets the same hot styling as ship corruption. */}
            <div className={'rt-der' + (corruption >= 90 ? ' rt-corrhot' : '')}
              title={`Malignancy Test at every ${MALIGNANCY_STEP} Corruption Points (Willpower, ${corruptionTrack(corruption).mod ?? 0}).`}>
              <div className="rt-der-k top">CORRUPTION</div>
              <div className="rt-der-v">{corruption}</div>
              <div className="rt-der-sub">{corruptionTrack(corruption).degree.toUpperCase()}</div>
              <div className="rt-adjrow">
                <button className="rt-adjb" onClick={() => onCorruption(-1)}
                  disabled={corruption <= 0} aria-label="Lower Corruption Points">{'−'}</button>
                <button className="rt-adjb" onClick={() => onCorruption(1)}
                  aria-label="Raise Corruption Points">+</button>
              </div>
            </div>
            <div className={'rt-der' + (insanity >= 90 ? ' rt-corrhot' : '')}
              title={`Trauma Test at every ${INSANITY_STEP} Insanity Points; Disorders at 40, 60 and 80.`}>
              <div className="rt-der-k top">INSANITY</div>
              <div className="rt-der-v">{insanity}</div>
              <div className="rt-der-sub">{insanityTrack(insanity).degree.toUpperCase()}</div>
              <div className="rt-adjrow">
                <button className="rt-adjb" onClick={() => onInsanity(-1)}
                  disabled={insanity <= 0} aria-label="Lower Insanity Points">{'−'}</button>
                <button className="rt-adjb" onClick={() => onInsanity(1)}
                  aria-label="Raise Insanity Points">+</button>
              </div>
            </div>
            {/* Armour, a tile like the rest: the number that matters most (the
                body, where most hits land) large, and every location under it.
                It took the empty third place beside Corruption and Insanity. */}
            <div className="rt-der rt-ap"
              title={'Armour Points, from everything on the gear list: '
                + armour.slots.map((sl) => `${sl.name} ${sl.ap}`).join(', ') + '. '
                + 'A hit loses its Penetration from these, then Toughness Bonus'
                + (tBonus != null ? ` (${tBonus})` : '') + ' comes off on top.'}>
              <div className="rt-der-k top">ARMOUR</div>
              <div className="rt-der-v">{armour.bodyAp}</div>
              <div className="rt-der-sub">{armour.any ? 'BODY AP' : 'NONE WORN'}</div>
              <div className="rt-ap-locs">
                {armour.slots.map((sl) => (
                  <span key={sl.id} className={sl.ap ? '' : 'bare'}><i>{sl.short}</i><b>{sl.ap}</b></span>
                ))}
              </div>
            </div>
            {move && (
              /* Derived from Agility Bonus alone — see movement.js. Its own
                 full-width row, same as the Psy Rating one below, since six
                 values do not fit a 3-column tile. */
              <div className="rt-der wide rt-move">
                {[
                  ['HALF', move.halfMove], ['FULL', move.fullMove], ['CHARGE', move.charge],
                  ['RUN', move.run], ['LEAP', move.leap], ['JUMP', move.jump]
                ].map(([label, val]) => (
                  <div className="rt-move-i" key={label}>
                    <div className="rt-der-v">{val}</div>
                    <div className="rt-der-k">{label}</div>
                  </div>
                ))}
              </div>
            )}

            {/* XP is a running campaign total, so it gets steppers rather than
                a field you have to select and retype. */}
            <div className="rt-xpgauge">
              <div className="rt-whead">
                <span className="rt-der-k" title={xpToNextRank(xp) != null
                  ? xpToNextRank(xp).toLocaleString() + ' XP to Rank ' + romanRank(charRank + 1)
                  : 'Rank VIII — no further thresholds'}>
                  RANK {romanRank(charRank)}
                  {xpToNextRank(xp) != null && (
                    <span className="rt-nextrank"> · {xpToNextRank(xp).toLocaleString()} to {romanRank(charRank + 1)}</span>
                  )}
                </span>
                <span className={'rt-xpleft' + (remaining < 0 ? ' over' : '')}>
                  {remaining < 0
                    ? (-remaining).toLocaleString() + ' OVER'
                    : remaining.toLocaleString() + ' LEFT'}
                </span>
              </div>
              <div className="rt-wrow">
                <button className="rt-wbtn" disabled={xp <= 0}
                  onClick={() => onXp(Math.max(0, xp - 100))}
                  aria-label="Remove 100 XP">{'−'}</button>
                <input className="rt-xpin" type="number" min="0" step="100" value={xp}
                  onChange={(e) => onXp(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  aria-label="Experience points"
                  title={isStartingBudget(xp)
                    ? 'Within the 4,500-5,000 XP starting allowance'
                    : (xpToNextRank(xp) != null
                      ? xpToNextRank(xp).toLocaleString() + ' XP to the next rank'
                      : 'Rank 8 — no further thresholds')} />
                <button className="rt-wbtn" onClick={() => onXp(xp + 100)}
                  aria-label="Award 100 XP">+</button>
              </div>
            </div>
            {psyRating > 0 && (
              /* its own full-width row, so every row of the strip lines up */
              <div className="rt-der wide">
                <div className="rt-der-k top">PSY RATING</div>
                <div className="rt-der-v">{psyRating}</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Auto-drafted from the origin path (src/lore.js) the same way the
          portrait prompt is, but in prose rather than art direction. Typing
          here overrides the draft for good; clearing it back to empty hands
          drafting back to the origin path. */}
      <div className="rt-lore">
        <div className="rt-lore-h">
          <span className="rt-lore-l">BACKGROUND</span>
          {background && (
            <button className="rt-lore-regen" onClick={() => setBackground('')}
              title="Discard your edits and redraft from the origin path">
              Redraft from origin path
            </button>
          )}
        </div>
        <textarea
          className="rt-lore-ta"
          value={bio}
          onChange={(e) => setBackground(e.target.value)}
          placeholder="A drafted background will appear here once an origin path is chosen."
          aria-label="Character background"
        />
      </div>

      {totals && (
        <StatSheet totals={totals} mods={build.mods} picked={build.picked} gear={allGear}
          armed={onWeaponState ? { state: extras.weaponState || {}, set: onWeaponState, add: (label) => onAddExtra('gear', label) } : null} />
      )}

      {/* Tabbed lower panel, after the CRPG sheet: one parchment panel with
          raised cartouche tabs, rather than six stacked sections. */}
      <div className="rt-dtabs" role="tablist">
        {DOSSIER_TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={'rt-dtab' + (tab === t.id ? ' on' : '')}
            onClick={() => setTab(t.id)}
          >
            {t.label}
            <span className="rt-dtab-n">{counts[t.id]}</span>
          </button>
        ))}
      </div>

      <div className="rt-sect rt-dpanel" role="tabpanel">
        {tab === 'origin' && (
          STEPS.every((s) => !build.picked[s.id])
            ? <p className="rt-empty">Nothing chosen yet. Start at Home World.</p>
            : <ul className="rt-list rt-2col">
              {STEPS.map((s) => build.picked[s.id] && (
                <li key={s.id} className="rt-entry">
                  <span className="rt-origin-k">{s.label}</span>
                  <span className="rt-entry-t">{build.picked[s.id].name}</span>
                </li>
              ))}
              {build.extraPicks.map((p) => (
                <li key={p.label} className="rt-entry">
                  <span className="rt-origin-k">{p.label}</span>
                  <span className="rt-entry-t">{p.name}</span>
                </li>
              ))}
            </ul>
        )}

        {tab === 'skills' && (
          allSkills.length
            ? <ul className="rt-list rt-2col">
              {allSkills.map((v, i) => (
                <Entry key={i} text={v}
                  onRemove={extras.skills.includes(v) ? () => onRemoveExtra('skills', v) : undefined} />
              ))}
            </ul>
            : <p className="rt-empty">Choose a career, or add skills gained in play.</p>
        )}

        {tab === 'talents' && (
          allTalents.length
            ? <ul className="rt-list rt-2col">
              {allTalents.map((v, i) => (
                <Entry key={i} text={v}
                  onRemove={extras.talents.includes(v) ? () => onRemoveExtra('talents', v) : undefined} />
              ))}
            </ul>
            : <p className="rt-empty">Nothing yet. Advances go here as you take them.</p>
        )}

        {tab === 'traits' && (
          allTraits.length
            ? <ul className="rt-list">
              {allTraits.map((v, i) => (
                <Entry key={i} text={v}
                  onRemove={extras.traits.includes(v) ? () => onRemoveExtra('traits', v) : undefined} />
              ))}
            </ul>
            : <p className="rt-empty">No traits or quirks from this origin path.</p>
        )}

        {tab === 'gear' && (
          <PursePanel purse={extras.purse} onGrant={onGrantThrones}
            onSpend={onSpendThrones} onRefund={onRefundThrones} />
        )}

        {tab === 'gear' && <ArmourPanel armour={armour} tBonus={tBonus} />}

        {tab === 'gear' && (
          career || extras.gear.length
            ? <GearList gear={build.gear} extra={extras.gear}
                hidden={extras.gearDropped}
                onRemove={(v) => onRemoveExtra('gear', v)}
                onDrop={(v) => onAddExtra('gearDropped', v)} />
            : <p className="rt-empty">Choose a career to be issued equipment, or add your own.</p>
        )}

        {tab === 'powers' && (
          <div className="rt-powers">
            {isNavigator ? (
              <div className="rt-psyrow">
                <span className="rt-origin-k">Warp Eye</span>
                <span className="rt-psynote">
                  Not a sanctioned psyker — the third eye works outside the Psy Rating system.
                </span>
              </div>
            ) : (
              <div className="rt-psyrow">
                <span className="rt-origin-k">Psy Rating</span>
                <button className="rt-wmaxb" disabled={psyRating <= 0}
                  onClick={() => onPsyRating(Math.max(0, psyRating - 1))}
                  aria-label="Lower Psy Rating">{'−'}</button>
                <b className="rt-psyval">{psyRating}</b>
                <button className="rt-wmaxb" onClick={() => onPsyRating(psyRating + 1)}
                  aria-label="Raise Psy Rating">+</button>
                {psyRating > 0 && (
                  <span className="rt-psynote">
                    {disciplineSlots(psyRating)} discipline{disciplineSlots(psyRating) > 1 ? 's' : ''}
                    {' · '}Thought Sending {thoughtSendingKm(psyRating)} km
                  </span>
                )}
              </div>
            )}

            {!isNavigator && psyRating > 0 && psyRatingInfo(psyRating) && (
              <div className="rt-entry-d">
                <p>{psyRatingInfo(psyRating).effect}</p>
                <p className="rt-entry-s">{psyRatingInfo(psyRating).risk}</p>
              </div>
            )}

            {psyRating <= 0 && !isNavigator
              ? <p className="rt-empty">Not a psyker. Raise the Psy Rating to record disciplines and powers.</p>
              : allPowers.length
                ? <ul className="rt-list rt-2col">
                  {allPowers.map((p, i) => (
                    <Entry key={i} text={describePower(p)}
                      /* advance-bought powers are refunded from the Advances
                         tab, so only hand-added ones get a remove button */
                      onRemove={extras.powers.includes(p)
                        ? () => onRemoveExtra('powers', p) : undefined} />
                  ))}
                </ul>
                : <p className="rt-empty">
                  {isNavigator ? 'No Warp Eye Powers purchased yet.' : 'No powers recorded yet.'}
                </p>}

            {!isNavigator && psyRating > 0 && (
              <div className="rt-discs">
                <div className="rt-sect-h">Disciplines</div>
                <ul className="rt-list rt-2col">
                  {DISCIPLINES.map((d) => (
                    <Entry key={d.id} text={`${d.name}: ${d.focus} Basic Technique — ${d.basic}: ${d.basicEffect}`} />
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {tab === 'advances' && (
          careerAdvances ? (
            <div className="rt-advances">
              <p className="rt-advsum">
                <b>{spentXp.toLocaleString()}</b> spent of {spendableXp(xp).toLocaleString()} spendable
                {' · '}
                <span className={remaining < 0 ? 'rt-over' : ''}>
                  {remaining < 0
                    ? (-remaining).toLocaleString() + ' over budget'
                    : remaining.toLocaleString() + ' remaining'}
                </span>
                {' · Rank '}{romanRank(charRank)}
              </p>

              <div className="rt-psyrow">
                <span className="rt-origin-k">Spent before this sheet</span>
                <button className="rt-wmaxb" disabled={spentAdj <= 0}
                  onClick={() => onSpentAdj(-50)} aria-label="Reduce XP already spent">{'−'}</button>
                <b className="rt-psyval">{spentAdj.toLocaleString()}</b>
                <button className="rt-wmaxb" onClick={() => onSpentAdj(50)}
                  aria-label="Increase XP already spent">+</button>
                <span className="rt-psynote">
                  XP spent at creation or outside the app. A starting Explorer who
                  already used their allowance records 500 here, leaving nothing.
                </span>
              </div>

              {acolyte && <AptitudePicks acolyte={acolyte} onChoose={onChoose} />}

              <div className="rt-advrank">
                <div className="rt-sect-h">Characteristic Advances</div>
                <ul className="rt-advlist">
                  {CHAR_KEYS.map((k) => {
                    const tier = tierOf(k);
                    if (!tier) return null;
                    const count = extras.charAdvances[k] || 0;
                    const maxed = count >= ADVANCE_LEVELS.length;
                    const nextCost = maxed ? null : advanceCost(tier, ADVANCE_LEVELS[count]);
                    const unaffordable = !maxed && nextCost > remaining;
                    return (
                      <li key={k} className={'rt-adv' + (count > 0 ? ' owned' : '') + (unaffordable ? ' blocked' : '')}>
                        <span className="rt-adv-n">{CHAR_NAMES[k]}</span>
                        <span className="rt-entry-c" data-g={charGroup(k)}>{tier}</span>
                        <span className="rt-adv-c">+{count * ADVANCE_STEP}</span>
                        <button className="rt-wmaxb" disabled={count <= 0}
                          onClick={() => onRefundCharAdvance(k)}
                          aria-label={'Refund a ' + CHAR_NAMES[k] + ' advance'}>{'−'}</button>
                        <button className="rt-adv-b" disabled={maxed || unaffordable}
                          onClick={() => onBuyCharAdvance(k)}>
                          {maxed ? 'Maxed' : `+5 (${nextCost})`}
                        </button>
                        {unaffordable && <span className="rt-adv-p">Not enough XP</span>}
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="rt-advrank">
                <div className="rt-sect-h">Elite Advances (GM-Approved)</div>
                {extras.eliteAdvances.length
                  ? <ul className="rt-advlist">
                    {extras.eliteAdvances.map((a) => (
                      <li key={a.name} className="rt-adv owned">
                        <span className="rt-adv-n">{a.name}</span>
                        <span className="rt-entry-c">{a.type}</span>
                        <span className="rt-adv-c">{a.cost}</span>
                        <button className="rt-adv-b" onClick={() => onRemoveEliteAdvance(a.name)}>
                          Refund
                        </button>
                      </li>
                    ))}
                  </ul>
                  : <p className="rt-empty">
                    Nothing off-table yet. A GM-approved Skill, Talent or Trait costs whatever the GM sets.
                  </p>}
                <button className="rt-addbtn" onClick={() => setAddingElite(true)}>
                  + Add an Elite Advance
                </button>
              </div>

              {altRanks.length > 0 && (
                <div className="rt-advrank">
                  <div className="rt-sect-h">Alternate Career Rank</div>
                  <div className="rt-psyrow">
                    <select className="rt-select" value={altChosen && altTable.length ? altChosen.name : ''}
                      onChange={(e) => onAltRank(e.target.value)} aria-label="Alternate Career Rank">
                      <option value="">None: the career's own ranks</option>
                      {altRanks.map((r) => (
                        <option key={r.name} value={r.name}>{r.name} (from Rank {romanRank(r.minRank)})</option>
                      ))}
                    </select>
                  </div>
                  <p className="rt-psynote">
                    {altChosen && altTable.length
                      ? `${altChosen.blurb} Needs ${altChosen.requires}, and the GM's leave. Taken in place of a rank from Rank ${romanRank(altChosen.minRank)}: what is passed up can be bought later as an Elite Advance at a price the GM sets, which the book suggests is ${altChosen.missed}.`
                      : 'With the GM\u2019s leave an Explorer who meets the requirements can take one of these in place of a rank of the career, and buy from its table instead.'}
                  </p>
                  {altChosen && altTable.length > 0 && altChosen.grants && (
                    <p className="rt-advsum rt-altgrant">{altChosen.grants}</p>
                  )}
                </div>
              )}

              {(acolyte || onTheInquisitionPath(held)) && (
                <LegaturePanel legature={extras.inquisition} held={held} onChange={onInquisition} />
              )}

              {acolyte && (
                <AcolyteAdvances acolyte={acolyte} open={openChoices(career, choices)} onChoose={onChoose}
                  skills={allSkills} talents={allTalents} powers={allPowers} totals={totals}
                  rank={charRank} remaining={remaining} owned={extras.advances}
                  onBuy={onBuyAdvance} onRefund={onRefundAdvance} />
              )}

              {Array.from({ length: MAX_TABLED_RANK }, (_, i) => i + 1).map((r) => {
                const rows = careerAdvances.filter((a) => a.rank === r);
                if (!rows.length) return null;
                const rankLocked = r > charRank;
                return (
                  <div key={r} className={'rt-advrank' + (rankLocked ? ' locked' : '')}>
                    <div className="rt-sect-h">
                      Rank {romanRank(r)}{rankLocked ? ' — not yet reached' : ''}
                    </div>
                    <ul className="rt-advlist">
                      {rows.map((a) => {
                        const st = advanceStatus(a, {
                          rank: charRank, remaining, totals, owned: extras.advances
                        });
                        const why = st.owned ? null
                          : st.lockedByRank ? `Rank ${romanRank(a.rank)} required`
                            : st.unmetChars.length
                              ? 'Needs ' + st.unmetText
                              : st.unaffordable ? 'Not enough XP' : null;
                        return (
                          <li key={a.name}
                            className={'rt-adv' + (st.owned ? ' owned' : '') + (st.blocked ? ' blocked' : '')}>
                            <span className="rt-adv-n">{a.name}</span>
                            <span className="rt-entry-c">{a.type}</span>
                            <span className="rt-adv-c">{a.cost}</span>
                            <button className="rt-adv-b" disabled={st.blocked}
                              onClick={() => (st.owned ? onRefundAdvance(a.name) : onBuyAdvance(a))}>
                              {st.owned ? 'Refund' : 'Buy'}
                            </button>
                            {(why || st.namedPrereqs.length > 0) && (
                              <span className="rt-adv-p">
                                {why || 'Requires ' + st.namedPrereqs.join(', ')}
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}

              {altChosen && altTable.length > 0 && (
                <div className={'rt-advrank' + (altChosen.minRank > charRank ? ' locked' : '')}>
                  <div className="rt-sect-h">
                    {altChosen.name}{altChosen.minRank > charRank ? ' \u2014 not yet reached' : ''}
                  </div>
                  <ul className="rt-advlist">
                    {altTable.map((a) => {
                      const st = advanceStatus(a, { rank: charRank, remaining, totals, owned: extras.advances });
                      const why = st.owned ? null
                        : st.lockedByRank ? `Rank ${romanRank(a.rank)} required`
                          : st.unmetChars.length
                            ? 'Needs ' + st.unmetText
                            : st.unaffordable ? 'Not enough XP' : null;
                      return (
                        <li key={a.name}
                          className={'rt-adv' + (st.owned ? ' owned' : '') + (st.blocked ? ' blocked' : '')}>
                          <span className="rt-adv-n">{a.name}</span>
                          <span className="rt-entry-c">{a.type}</span>
                          <span className="rt-adv-c">{a.cost}</span>
                          <button className="rt-adv-b" disabled={st.blocked}
                            onClick={() => (st.owned ? onRefundAdvance(a.name) : onBuyAdvance(a))}>
                            {st.owned ? 'Refund' : 'Buy'}
                          </button>
                          {(why || st.namedPrereqs.length > 0) && (
                            <span className="rt-adv-p">{why || 'Requires ' + st.namedPrereqs.join(', ')}</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="rt-empty">
              {career
                ? 'No advance table for this career. The eight core careers are covered; alternate and xenos paths are not.'
                : 'Choose a career to see its advance tables.'}
            </p>
          )
        )}

        {tab === 'notes' && (
          allNotes.length
            ? <ul className="rt-list">
              {allNotes.map((v, i) => (
                <li key={i} className="rt-entry">
                  <span className="rt-entry-t">{v}</span>
                  {extras.notes.includes(v) && (
                    <RemoveBtn label={v} onRemove={() => onRemoveExtra('notes', v)} />
                  )}
                </li>
              ))}
            </ul>
            : <p className="rt-empty">Nothing outstanding. Everything resolved on the sheet.</p>
        )}

        {ADD_SOURCES[tab] && (
          <button className="rt-addbtn" onClick={() => setAdding(tab)}>
            + {ADD_SOURCES[tab].title}
          </button>
        )}
        {tab === 'gear' && (
          <button className="rt-addbtn" onClick={() => setAddingAug(true)}>
            + Augmetics &amp; Power Armour
          </button>
        )}
      </div>

      {adding && (
        <AddDialog
          title={ADD_SOURCES[adding].title}
          options={ADD_SOURCES[adding].options}
          existing={listFor(adding)}
          onAdd={(v) => onAddExtra(adding, v)}
          onClose={() => setAdding(null)}
          /* Equipment is acquired, not conjured: the gear tab tests for it
             against Profit Factor. Skills and talents are not bought at all,
             so they keep the plain list. */
          acquire={adding === 'gear'}
          profitFactor={profitFactor}
          onCharge={onProfit}
        />
      )}

      {addingElite && (
        <EliteAdvanceDialog
          onAdd={onAddEliteAdvance}
          careerName={career ? career.name : ''}
          rank={charRank}
          owned={held}
          onClose={() => setAddingElite(false)}
        />
      )}

      {addingAug && (
        <AugmeticDialog
          careerId={career ? career.id : null}
          originId={build.picked.home ? build.picked.home.id : null}
          talents={allTalents}
          gear={allGear}
          purse={extras.purse}
          profitFactor={profitFactor}
          onTake={takeAugmetic}
          onClose={() => setAddingAug(false)}
        />
      )}

      {/* Last child of .rt-dossier on purpose: the print rule hides every
          sibling, so anything added after this would print too. */}
      <PrintSheet
        name={name} career={career} picked={build.picked} extraPicks={build.extraPicks}
        totals={totals} mods={build.mods} ws={ws}
        fate={fatePoints} profit={profitFactor} xp={xp} rank={charRank}
        psyRating={psyRating} corruption={corruption} insanity={insanity} avatar={avatar}
        skills={allSkills} talents={allTalents} traits={allTraits}
        gear={allGear} powers={allPowers} notes={allNotes}
        advances={[...extras.advances, ...extras.eliteAdvances]}
      />
    </div>
  );
}

/* ----------------------------- VOX PANEL ----------------------------- */

const QUICK_LINES = [
  'Praise the Omnissiah. The flesh is weak.',
  'Machine spirit appeased. Systems nominal.',
  'Archeotech signature detected. Do not touch it.',
  'Warp anomaly. All hands, brace.',
  'Your request is noted and denied.'
];

/* ---------------------------- VOIDSHIP PANEL ----------------------------
   The blueprint editor. Hull first, because the hull decides how much Space
   there is and which mounts exist — picking weapons before a hull would mean
   validating against nothing.

   All three budgets are shown at all times and go red the moment they go
   negative, which is the one thing the rules text asks for explicitly: an
   illegal ship should be visibly illegal while you are building it, not on a
   submit. Nothing here blocks an over-budget blueprint — a GM may well allow
   one — but validate() lists every reason it is illegal. */

/* ------------------------------- THE BRIDGE -------------------------------
   Create a table as GM, or join one with the code. Once connected, the shared
   ship is polled and shown live: this is the panel that proves the loop, since
   a GM's event lands on every other screen within one poll.

   The GM pushes their blueprint and running battle up; players read. Writing
   from a station goes through the same patch call, which the server checks
   against the station's fields. */

function BridgePanelBase({ onLore, code, setCode, characterName, charId, shipRole,
  blueprint, homebrew = null, fleet, combat, roster, card, characteristics, charWounds,
  insanity = 0, corruption = 0, onInsanity, onCorruption,
  onDynastyPf, onCrew = null, onClose }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    const el = dialogRef.current;
    if (el && !el.open) el.showModal();
  }, []);
  const close = () => dialogRef.current && dialogRef.current.close();

  const [state, setState] = useState(null);
  const [err, setErr] = useState('');
  // The poll's own trouble, kept apart from an action's. A good poll used to
  // clear `err`, which meant a refused order vanished from the screen within
  // five seconds — the player saw nothing and assumed it had worked.
  const [linkErr, setLinkErr] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [entry, setEntry] = useState('');
  const [dynastyName, setDynastyName] = useState('');
  const [skill, setSkill] = useState(40);
  const [aimed, setAimed] = useState('');
  const [tab, setTab] = useState('bridge');
  const [msgTo, setMsgTo] = useState('');
  const [msgText, setMsgText] = useState('');
  // ---- ground combat ----
  const [gRollTier, setGRollTier] = useState('');
  const [gRollOrigin, setGRollOrigin] = useState('');
  const [gBestiaryPick, setGBestiaryPick] = useState('');
  const [gAtkNpc, setGAtkNpc] = useState('');
  const [gAtkTarget, setGAtkTarget] = useState('');
  const [gAtkDistance, setGAtkDistance] = useState(0);
  const [gAtkSize, setGAtkSize] = useState('average');
  const [gAtkAction, setGAtkAction] = useState('standard_attack');
  const [gAtkArmour, setGAtkArmour] = useState(0);
  const [gAtkTb, setGAtkTb] = useState(0);
  const [gPreview, setGPreview] = useState(null);
  const [gNpcTarget, setGNpcTarget] = useState('');
  const [gNpcAmount, setGNpcAmount] = useState(0);
  const [gSelfAmount, setGSelfAmount] = useState(0);
  const [gResponse, setGResponse] = useState('');
  const [gMyWeapon, setGMyWeapon] = useState('');
  const [gMyDistance, setGMyDistance] = useState(0);
  const [gMyAction, setGMyAction] = useState('standard_attack');
  const [gMyPreview, setGMyPreview] = useState(null);
  // Rounds left and jammed flags, per weapon label. Local to this panel: a
  // clip is a table aid, not shared state, and a fresh weapon starts full.
  const [gAmmo, setGAmmo] = useState({});
  const [gJammed, setGJammed] = useState({});
  const [gCondWho, setGCondWho] = useState('');      // "pc:<charId>" or "npc:<id>"
  const [gCondId, setGCondId] = useState('blood_loss');
  const [gCondRounds, setGCondRounds] = useState(0); // 0 = until cleared
  const revRef = useRef(0);

  // The poll reads the rev through a ref so changing it does not restart the
  // loop — a new interval on every answer would defeat the point of polling.
  useEffect(() => {
    if (!code) return undefined;
    setLinkErr('');
    return pollBridge({
      code,
      getRev: () => revRef.current,
      onState: (s) => {
        if (s.ship) revRef.current = Number(s.ship.rev) || 0;
        setState(s);
        setLinkErr('');
      },
      onError: (e) => setLinkErr(e.message)
    });
  }, [code]);

  const run = async (fn, ok) => {
    setBusy(true); setErr(''); setNote('');
    try {
      const r = await fn();
      if (ok) setNote(ok);
      return r;
    } catch (e) {
      setErr(e.message);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const num = (value, onChange, opts = {}) => (
    <input className="rt-field rt-numin" type="number" value={value}
      min={opts.min ?? 0} max={opts.max} step={opts.step ?? 1}
      onChange={(e) => onChange(parseInt(e.target.value, 10) || 0)} />
  );

  const create = () => run(async () => {
    const r = await createDynasty(dynastyName || 'An unnamed dynasty');
    revRef.current = Number(r.ship?.rev) || 0;
    setState(r);
    setCode(r.dynasty.code);
    return r;
  }, 'Table created. Read the code out to your players.');

  const join = () => run(async () => {
    const r = await joinBridge({
      code: entry.trim().toUpperCase(),
      charId, name: characterName, role: shipRole,
      // Published by its owner: the GM has no way to read the sheet.
      card,
      // Same reasoning, applied to ground combat: the GM cannot read this
      // account's Wounds either, so the current state rides along on join.
      wounds: charWounds
        ? { max: charWounds.max, damage: charWounds.taken, critSoFar: 0 }
        : null
    });
    revRef.current = Number(r.ship?.rev) || 0;
    setState(r);
    setCode(r.dynasty.code);
    return r;
  }, 'Joined.');

  const leave = () => run(async () => {
    await leaveBridge(code);
    setState(null);
    setCode('');
  }, 'Left the table.');

  // The GM's copy is authoritative for the ship as built and the battle in
  // progress, so pushing is one call rather than a merge.
  const push = () => run(async () => {
    const r = await writeBridge({
      code,
      doc: { blueprint, fleet, combat: combatForBridge(combat) },
      vitals: combat.playerVitals || newVitals(blueprint),
      log: 'The GM updated the bridge.'
    });
    revRef.current = Number(r.rev) || revRef.current;
    return r;
  }, 'Pushed to the bridge.');

  // Take one of your station's extended actions: roll, work out what it
  // writes, and send that. The server checks the fields against the station
  // again — this call only decides what to ask for.
  const act = (action) => run(async () => {
    const roll = roll1d100();
    const test = resolveTest(skill, 0, roll);
    if (!test.success) {
      await writeBridge({ code, vitals: {},
        log: `${action.name}: failed on ${roll} against ${skill}.` })
        .catch(() => null);
      setNote(`${action.name}: failed — rolled ${roll} against ${skill}.`);
      return null;
    }
    const outcome = actionOutcome(action.id, test.degrees, ship, {
      targetId: aimed || undefined,
      maxHull: hullById(blueprint.hullId)?.hullIntegrity
    });
    if (outcome.needsTarget) {
      setErr(`${action.name} needs a target. Pick one under "Aimed at".`);
      return null;
    }
    if (!outcome.vitals) {
      setErr(`${action.name} has no effect to apply.`);
      return null;
    }
    const r = await writeBridge({
      code, vitals: outcome.vitals,
      log: `${outcome.log} (rolled ${roll} against ${skill}).`
    });
    revRef.current = Number(r.rev) || revRef.current;
    setNote(outcome.log);
    return r;
  });

  // Done for this phase, or not: the server stamps it with the phase now.
  const toggleReady = (ready) => run(async () => {
    const r = await markReady({ code, ready });
    revRef.current = Number(r.rev) || revRef.current;
    if (r.ship) setState((prev) => ({ ...(prev || null), ship: r.ship }));
    return r;
  });

  // The helm's manoeuvres: a Pilot (Space Craft) test with the ship's
  // Manoeuvrability, rolled here and logged for the GM to move the ship by.
  const manoeuvre = (m) => run(async () => {
    const roll = roll1d100();
    const test = resolveTest(skill, 0, roll);
    const text = test.success
      ? `${m.name}: passed with ${test.degrees} degree${test.degrees === 1 ? '' : 's'} (rolled ${roll} against ${skill}).`
      : `${m.name}: failed by ${test.degrees} degree${test.degrees === 1 ? '' : 's'} (rolled ${roll} against ${skill}).`;
    const r = await writeBridge({ code, vitals: {}, log: text });
    revRef.current = Number(r.rev) || revRef.current;
    setNote(text);
    return r;
  });

  // A GM seats characters from their own roster, one station each. Player
  // seats are one per account; these are one per character, so several from
  // the GM's roster can be aboard at once — and the rest of the roster stays
  // off this bridge.
  const seat = (c, role) => run(async () => {
    const r = await assignNpc({ code, charId: c.id, name: c.name, role });
    setState((prev) => ({ ...(prev || null), dynasty: r.dynasty }));
    return r;
  }, `${c.name} took a station.`);

  const unseat = (c) => run(async () => {
    const r = await unassignNpc({ code, charId: c.id });
    setState((prev) => ({ ...(prev || null), dynasty: r.dynasty }));
    return r;
  }, `${c.name} stood down.`);

  const whisper = () => run(async () => {
    const r = await sendMessage({ code, to: msgTo, text: msgText });
    revRef.current = Number(r.rev) || revRef.current;
    setMsgText('');
    return r;
  }, 'Sent, to that character alone.');

  /* ------------------------------ ground combat ------------------------------
     Everything here fires emitGroundEvent, which the server checks against
     authorizeGroundEvent (lib/bridge.js / groundcombat.js): the GM may always
     act, a player only against their own charId. The client-side checks below
     (isGmHere, charId === m.charId) only grey out a control — same disclaimer
     as every other permission check in this app. */

  const isGmHere = Boolean(state && state.isGm);
  const ship = state && state.ship;
  const dynasty = state && state.dynasty;
  // Hand the crew's published cards up, for the printed templates.
  useEffect(() => { if (onCrew && dynasty) onCrew(dynasty.members || []); }, [onCrew, dynasty]);

  const ground = (ship && ship.combat && ship.combat.ground) || { npcs: [] };
  const playerVitals = (ship && ship.combat && ship.combat.playerVitals) || {};
  const myVitals = playerVitals[charId] || null;

  // The table's Profit Factor, handed back to the sheet so an Acquisition
  // tests against the pooled figure rather than this character's own. Cleared
  // on close, so leaving the table returns the sheet to its own derivation.
  // Deliberately NOT cleared when this dialog unmounts. The dialog is modal,
  // so the sheet and the bridge are never on screen together — clearing on
  // close would mean the pooled figure applied only while the one pane that
  // cannot show it was open. It is cleared when the character leaves the
  // table instead, which is what `leave` sets the code to empty for.
  const sharedPf = (ship && ship.vitals && ship.vitals.profitFactor) || 0;
  useEffect(() => {
    if (onDynastyPf) onDynastyPf(sharedPf || null);
  }, [sharedPf, onDynastyPf]);

  const groundEvent = (event, ok) => run(async () => {
    const r = await emitGroundEvent({ code, event });
    revRef.current = Number(r.rev) || revRef.current;
    // Applying the returned ship is what makes the rev bump above safe.
    // Bumping it alone tells the next poll "I already hold rev N" when this
    // panel does not, so the server answers 204 and the panel never learns
    // what just happened: the hostile sits on the server and the board shows
    // nothing spawned. Same shape as seat()/unseat() applying r.dynasty.
    if (r.ship) setState((prev) => (prev ? { ...prev, ship: r.ship } : prev));
    return r;
  }, ok);

  // GM: roll a fresh hostile from the generator tables and add it straight
  // to the roster, or pin a tier/origin and roll the rest.
  const rollHostile = () => {
    const npc = rollNpc({
      tierId: gRollTier || undefined, originId: gRollOrigin || undefined
    });
    return groundEvent({
      id: 'npc_add', name: npc.name, max: npc.max,
      ws: npc.ws, bs: npc.bs, toughnessBonus: npc.toughnessBonus, armour: npc.armour,
      weapon: npc.weapon, combatRole: npc.combatRole, order: npc.order,
      text: `Rolled ${npc.name} (${npc.originName}, ${npc.tier}) — `
        + `${npc.combatRoleName}, ${npc.weapon || 'unarmed'}.`
    }, `Added ${npc.name} to the roster.`);
  };

  // GM: drop in one of the fixed Section 9 named antagonists as-is.
  const addFromBestiary = () => {
    if (!gBestiaryPick) return;
    const npc = bestiaryToNpc(gBestiaryPick);
    if (!npc) return;
    return groundEvent({
      id: 'npc_add', name: npc.name, max: npc.max,
      ws: npc.ws, bs: npc.bs, toughnessBonus: npc.toughnessBonus, armour: npc.armour,
      weapon: npc.weapon, fear: npc.fear, fearless: npc.fearless, willpower: npc.willpower,
      text: npc.custom
        ? `Added ${npc.name} — no numeric stat block in the source; adjudicate by hand.`
        : `Added ${npc.name} from the bestiary.`
    }, `Added ${npc.name}.`);
  };

  const removeNpc = (npcId, name) => groundEvent(
    { id: 'npc_remove', npcId, text: `${name || 'A hostile'} is removed from the board.` },
    'Removed.'
  );

  // GM: one click rolls the attack roll AND, on a hit, every hit's damage —
  // chained through crits.js's resolveHit so a burst's second and third hits
  // pick up where the first left off (overflow, critSoFar) instead of each
  // being scored against a fresh 0. Armour/TB for the target are typed in
  // by the GM (auto-filled from the published card's Toughness where
  // available) since the crew card carries no gear list to read armour off.
  const gmAttack = () => {
    const npc = ground.npcs.find((n) => n.id === gAtkNpc);
    if (!npc) return;
    const npcWeapon = gcWeaponProfile(npc.weapon);
    if (npcWeapon && !weaponAllowsAction(npcWeapon, gAtkAction)) {
      setErr(`${npc.weapon} cannot fire a ${gcActionById(gAtkAction).name.toLowerCase()}.`);
      return;
    }
    const roll = roll1d100();
    // What the scene hands this shot: the target's Unaware/Surprised/Stunned
    // conditions and the light the map is fought in.
    const sit = situationFor({
      targetConditions: gAtkTarget && playerVitals[gAtkTarget] ? playerVitals[gAtkTarget].conditions : [],
      lighting: ground.map && ground.map.lighting
    });
    const atk = npcAttackRoll(npc, {
      size: gAtkSize, distanceM: gAtkDistance, actionId: gAtkAction, roll, situationIds: sit.ids
    });
    if (!atk) {
      setErr('This NPC has no ws/bs and weapon set — roll or add it through the generator to attack with it.');
      return;
    }
    setGPreview({ ...atk, npc, roll, sit });
  };

  const applyAttack = () => {
    if (!gPreview || !gAtkTarget) return;
    const target = playerVitals[gAtkTarget] || { max: 0, damage: 0, critSoFar: 0 };
    const { totalTaken, critGained } = gPreview.success
      ? resolveHits({
          weapon: gPreview.weapon, hits: gPreview.hits, locationRoll: gPreview.locationRoll,
          armour: Number(gAtkArmour) || 0, toughnessBonus: Number(gAtkTb) || 0,
          wounds: Math.max(0, (target.max || 0) - (target.damage || 0)),
          critSoFar: target.critSoFar || 0,
          resolveHit, hitLocation, damageTypeById, furyTriggered, d
        })
      : { totalTaken: 0, critGained: 0 };

    const name = (dynasty.members.find((m) => m.charId === gAtkTarget) || {}).name || 'the target';
    groundEvent({
      id: 'npc_attack', charId: gAtkTarget, amount: totalTaken, crit: critGained,
      text: gPreview.success
        ? `${gPreview.npc.name} hits ${name} (${gPreview.hits} hit${gPreview.hits === 1 ? '' : 's'}, ${totalTaken} Wounds).`
        : `${gPreview.npc.name} misses ${name} (rolled ${gPreview.roll} vs ${gPreview.total}).`
    }, gPreview.success ? 'Damage applied.' : 'Miss logged.');
    setGPreview(null);
  };

  /* ---- a character's own attack on a hostile ----
     The same two calls the GM's side makes, pointed the other way: the
     character's WS or BS off their own sheet, their weapon out of the crew
     card's gear, and the hostile's own armour and Toughness Bonus off the
     roster. npcAttackRoll takes {ws, bs, weapon}, which is the shape a
     character is in here too, so nothing new resolves the roll. */

  const myWeapons = (card && card.weapons) || [];
  const myAttackChar = { ws: Number(characteristics?.ws), bs: Number(characteristics?.bs),
    weapon: gMyWeapon };

  const rollMyAttack = () => {
    const npc = ground.npcs.find((n) => n.id === gNpcTarget);
    if (!npc || !gMyWeapon) return;
    const myWeapon = gcWeaponProfile(gMyWeapon);
    if (myWeapon && !weaponAllowsAction(myWeapon, gMyAction)) {
      setErr(`${gMyWeapon} cannot fire a ${gcActionById(gMyAction).name.toLowerCase()}.`);
      return;
    }
    const roll = d(100);
    const sit = situationFor({ targetConditions: npc.conditions, lighting: ground.map && ground.map.lighting });
    const atk = npcAttackRoll(myAttackChar, {
      size: npc.size || 'average', distanceM: gMyDistance, actionId: gMyAction, roll,
      situationIds: sit.ids
    });
    if (!atk) {
      setErr('No Weapon Skill or Ballistic Skill on this sheet for that weapon.');
      return;
    }
    // Rounds, jams and overheating (Rogue Trader pp.116, 249). A jammed
    // weapon cannot fire until it is cleared; every shot spends rounds
    // whether or not it hits; an unmodified 96+ (94+ on a burst) jams it and
    // is an automatic miss.
    const w = atk.weapon;
    const cost = ammoCost(w, gMyAction);
    const left = gAmmo[gMyWeapon] != null ? gAmmo[gMyWeapon] : w.clip;
    if (gJammed[gMyWeapon]) { setErr(`${gMyWeapon} is jammed. Clear the jam first (a Full Action and a BS Test).`); return; }
    if (w.clip != null && spendAmmo(left, cost) == null) {
      setErr(`${gMyWeapon} has ${left} round${left === 1 ? '' : 's'}; that needs ${cost}. Reload.`);
      return;
    }
    const jam = jamCheck(w, roll, gMyAction, { craftsmanship: w.quality || 'common', d10: d(10) });
    if (w.clip != null) setGAmmo((a) => ({ ...a, [gMyWeapon]: left - cost }));
    if (jam.jammed) setGJammed((j) => ({ ...j, [gMyWeapon]: true }));
    const jammedMiss = jam.jammed ? { success: false, hits: 0 } : {};
    setGMyPreview({ ...atk, ...jammedMiss, roll, npcId: npc.id, npcName: npc.name, jam, sit,
      overheat: jam.overheated ? overheatResult(w) : null });
  };

  const applyMyAttack = () => {
    if (!gMyPreview) return;
    const npc = ground.npcs.find((n) => n.id === gMyPreview.npcId);
    if (!npc) { setErr('That hostile is no longer on the board.'); return; }
    // Strength Bonus is added to melee damage; a ranged weapon carries its own.
    const strBonus = gMyPreview.weapon.skillType === 'ws'
      ? Math.floor((Number(characteristics?.s) || 0) / 10) : 0;
    const weapon = strBonus
      ? { ...gMyPreview.weapon,
          damage: { ...gMyPreview.weapon.damage, bonus: gMyPreview.weapon.damage.bonus + strBonus } }
      : gMyPreview.weapon;
    const { totalTaken, critGained } = gMyPreview.success
      ? resolveHits({
          weapon, hits: gMyPreview.hits, locationRoll: gMyPreview.locationRoll,
          armour: npc.armour || 0, toughnessBonus: npc.toughnessBonus || 0,
          wounds: Math.max(0, (npc.max || 0) - (npc.damage || 0)),
          critSoFar: npc.critSoFar || 0,
          resolveHit, hitLocation, damageTypeById, furyTriggered, d
        })
      : { totalTaken: 0, critGained: 0 };

    const who = characterName || 'A player';
    groundEvent({
      id: 'npc_damage', npcId: npc.id, amount: totalTaken, crit: critGained,
      charId, attack: gMyPreview.weapon.skillType === 'ws' ? 'melee' : 'ranged',
      text: gMyPreview.success
        ? `${who} hits ${npc.name} with ${gMyPreview.weapon.label} (${gMyPreview.hits} hit${gMyPreview.hits === 1 ? '' : 's'}, ${totalTaken} Wounds).`
        : `${who} misses ${npc.name} (rolled ${gMyPreview.roll} vs ${gMyPreview.total}).`
    }, gMyPreview.success ? 'Damage applied.' : 'Miss logged.');
    setGMyPreview(null);
  };

  // Kept beside the resolver: a weapon with no stats line on file, a called
  // shot the GM has ruled on, or anything else worked out away from the app.
  const hitNpc = () => {
    if (!gNpcTarget) return;
    const npc = ground.npcs.find((n) => n.id === gNpcTarget);
    return groundEvent({
      id: 'npc_damage', npcId: gNpcTarget, amount: Number(gNpcAmount) || 0,
      text: `${characterName || 'A player'} hits ${npc ? npc.name : 'a hostile'} for ${Number(gNpcAmount) || 0}.`
    }, 'Hit logged.');
  };

  const selfDamage = () => groundEvent({
    id: 'player_damage', charId, amount: Number(gSelfAmount) || 0,
    text: `${characterName || 'A player'} takes ${Number(gSelfAmount) || 0} damage.`
  }, 'Applied.');

  const selfHeal = () => groundEvent({
    id: 'player_heal', charId, amount: Number(gSelfAmount) || 0,
    text: `${characterName || 'A player'} recovers ${Number(gSelfAmount) || 0} Wounds.`
  }, 'Healed.');

  // The encounter's clock. Dice are rolled here and sent, the same way the
  // GM's ship attacks roll here rather than on the server.
  const rollGroundInitiative = () => {
    const pcs = ((dynasty && dynasty.members) || [])
      .filter((m) => m.charId && !m.npc)
      .map((m) => ({
        id: m.charId, name: m.name, kind: 'pc',
        // Agility Bonus off the published card where there is one.
        agilityBonus: Math.floor(((m.card && m.card.characteristics
          && m.card.characteristics.ag) || 30) / 10),
        d10: d(10)
      }));
    const hostiles = ground.npcs.map((n) => ({
      id: n.id, name: n.name, kind: 'npc',
      agilityBonus: n.agilityBonus ?? 3, d10: d(10)
    }));
    const combatants = [...pcs, ...hostiles];
    if (!combatants.length) { setErr('Nobody to roll for yet.'); return undefined; }
    return groundEvent({ id: 'ground_initiative', combatants,
      text: 'Initiative: ' + combatants.length + ' in the order.' }, 'Initiative rolled.');
  };

  const advanceGround = () => {
    const order = ground.order || [];
    const wraps = (Number(ground.turn) || 0) + 1 >= order.length;
    return groundEvent({ id: 'ground_advance',
      text: wraps
        ? `Round ${(Number(ground.round) || 1) + 1} begins.`
        : `${(order[(Number(ground.turn) || 0) + 1] || {}).name || 'Next'} is up.` });
  };

  const setCondition = (clear) => {
    if (!gCondWho) return undefined;
    const [kind, id] = gCondWho.split(':');
    const def = GROUND_CONDITIONS.find((c) => c.id === gCondId);
    const who = kind === 'pc'
      ? (((dynasty && dynasty.members) || []).find((m) => m.charId === id) || {}).name
      : (ground.npcs.find((n) => n.id === id) || {}).name;
    const base = kind === 'pc'
      ? { id: 'player_condition', charId: id }
      : { id: 'npc_condition', npcId: id };
    return groundEvent(clear
      ? { ...base, clear: gCondId, text: `${who} is no longer ${def.name}.` }
      : { ...base,
          condition: { id: gCondId, rounds: Number(gCondRounds) || null },
          text: `${who} is ${def.name}`
            + (Number(gCondRounds) ? ` for ${Number(gCondRounds)} rounds.` : '.') });
  };

  const declareResponse = () => {
    if (!gResponse.trim()) return;
    return run(async () => {
      const r = await groundEvent({
        id: 'player_response', charId,
        text: `${characterName || 'A player'} responds: ${gResponse.trim()}`
      });
      setGResponse('');
      return r;
    });
  };

  return (
    <dialog ref={dialogRef} className="rt-framer rt-ship" onClose={onClose}
      aria-label="The bridge">
      <div className="rt-framer-h">
        <span className="rt-framer-t">The bridge</span>
        {onLore && <button type="button" className="rt-opt rt-lorebtn" onClick={onLore}
          title="The rules, without leaving the bridge">Rules</button>}
        <button className="rt-close" onClick={close} aria-label="Close">&times;</button>
      </div>

      {err && <div className="rt-warn"><p>{err}</p></div>}
      {linkErr && <div className="rt-warn"><p>{linkErr}</p></div>}
      {note && <div className="rt-note">{note}</div>}

      {!code ? (
        <>
          <p className="rt-vox-hint">
            One table has one ship and one GM: whoever creates it. Everyone else
            joins with the code and takes a station.
          </p>

          <div className="rt-conds-h">Join a table</div>
          <div className="rt-shiprow">
            <label className="rt-shipfield">
              <span className="rt-der-k">Code</span>
              <input className="rt-field" value={entry} maxLength={8}
                onChange={(e) => setEntry(e.target.value.toUpperCase())}
                placeholder="AB3K9P" />
            </label>
            <button className="rt-btn" disabled={busy || entry.trim().length < 6}
              onClick={join}>Join</button>
          </div>
          {!shipRole && (
            <p className="rt-vox-hint">
              You have no station yet {'—'} pick one under SHIP and your
              terminal will know what you may change.
            </p>
          )}

          <div className="rt-conds-h">Or run one as GM</div>
          <div className="rt-shiprow">
            <label className="rt-shipfield">
              <span className="rt-der-k">Dynasty name</span>
              <input className="rt-field" value={dynastyName}
                onChange={(e) => setDynastyName(e.target.value)}
                placeholder="The Ma’Kao Dynasty" />
            </label>
            <button className="rt-btn ghost" disabled={busy} onClick={create}>Create</button>
          </div>
        </>
      ) : (
        <>
          {isGmHere && (
            <div className="rt-dtabs" role="tablist">
              {[['bridge', 'Bridge'], ['crew', 'Crew']].map(([id, label]) => (
                <button key={id} role="tab" aria-selected={tab === id}
                  className={'rt-dtab' + (tab === id ? ' on' : '')}
                  onClick={() => setTab(id)}>
                  {label}
                  {id === 'crew' && (
                    <span className="rt-dtab-n">
                      {((dynasty && dynasty.members) || []).length}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          <div className="rt-gmturn">
            <span className="rt-der-k">Code</span>
            <b className="rt-gmphase rt-bridgecode">{code}</b>
            <span className="rt-der-k">{isGmHere ? 'You are the GM' : 'Crew'}</span>
            {isGmHere && (
              <button className="rt-opt" disabled={busy} onClick={push}>Push my ship</button>
            )}
            {!isGmHere && (
              <button className="rt-opt" disabled={busy} onClick={leave}>Leave</button>
            )}
          </div>

          {!state && <p className="rt-vox-hint">Connecting{'…'}</p>}

          {dynasty && (
            <>
              <div className="rt-conds-h">{dynasty.name} {'·'} {(dynasty.members || []).length} aboard</div>
              <ul className="rt-list">
                {(dynasty.members || []).map((m, i) => {
                  const r = roleById(m.role);
                  return (
                    <li key={i} className="rt-entry">
                      <span className="rt-entry-t">
                        {m.name}{m.npc ? ' \u00B7 NPC' : ''}
                      </span>
                      <span className="rt-entry-c">{r ? r.name : 'no station'}</span>
                      {r && <div className="rt-entry-d"><p>{r.department}</p></div>}
                    </li>
                  );
                })}
                {(dynasty.members || []).length === 0 && (
                  <li className="rt-entry"><span className="rt-entry-t">
                    Nobody has joined yet.
                  </span></li>
                )}
              </ul>
            </>
          )}

          {/* ---- the GM's crew reference ----
              Every character aboard, with the Secret and Favour the sheet
              volunteered, and a private word to one of them. Cards arrive
              GM-only: redactDynasty strips them for everyone else, so this
              view has no player equivalent. */}
          {isGmHere && tab === 'crew' && (
            <>
              <div className="rt-conds-h">
                The crew {'·'} {((dynasty && dynasty.members) || []).length} aboard
              </div>
              {((dynasty && dynasty.members) || []).length === 0 ? (
                <p className="rt-vox-hint">
                  Nobody aboard yet. Read the code out, or seat an officer from
                  your roster under Bridge.
                </p>
              ) : (
                <ul className="rt-list">
                  {(dynasty.members || []).map((m, i) => {
                    const r = roleById(m.role);
                    const c = m.card;
                    return (
                      <li key={m.charId || i} className="rt-entry">
                        <span className="rt-entry-t">
                          {m.name}{m.npc ? ' \u00B7 NPC' : ''}
                        </span>
                        <span className="rt-entry-c">
                          {r ? r.name : 'no station'}
                        </span>
                        {c ? (
                          <div className="rt-entry-d">
                            <p className="rt-entry-s">
                              {[c.career, c.homeWorld].filter(Boolean).join(' \u00B7 ')}
                              {c.wounds ? ` \u00B7 ${c.wounds} wounds` : ''}
                              {c.fate != null ? ` \u00B7 ${c.fate} fate` : ''}
                            </p>
                            {Object.keys(c.characteristics || {}).length > 0 && (
                              <p className="rt-crewchars">
                                {CHAR_KEYS.filter((k) => c.characteristics[k] != null)
                                  .map((k) => `${CHAR_SHORT[k]} ${c.characteristics[k]}`)
                                  .join('   ')}
                              </p>
                            )}
                            {c.talents && c.talents.length > 0 && (
                              <p><b>Talents</b> {'\u2014'} {c.talents.join(', ')}</p>
                            )}
                            {c.traits && c.traits.length > 0 && (
                              <p><b>Traits</b> {'\u2014'} {c.traits.join(' ')}</p>
                            )}
                            {c.weapons && c.weapons.length > 0 && (
                              <p><b>Weapons</b> {'\u2014'} {c.weapons.join(', ')}</p>
                            )}
                            {c.armour && c.armour.length > 0 && (
                              <p>
                                <b>Armour</b> {'\u2014'} {c.armour.join(', ')}
                                {' '}(AP {c.armour.reduce((sum, label) => sum + (gcArmourProfile(label)?.armour || 0), 0)})
                              </p>
                            )}
                            {c.secret && (
                              <p className="rt-crewsecret">
                                <b>Secret</b> {'\u2014'} {c.secret}
                              </p>
                            )}
                            {c.favour && (
                              <p className="rt-crewfavour">
                                <b>Favour</b> {'\u2014'} {c.favour}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="rt-entry-d">
                            <p className="rt-entry-s">
                              No card published. They joined before this existed,
                              or from an older build {'\u2014'} rejoining the
                              bridge sends one.
                            </p>
                          </div>
                        )}
                        {m.charId && (
                          <button className="rt-opt" disabled={busy}
                            onClick={() => { setMsgTo(m.charId); setTab('crew'); }}>
                            Whisper
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="rt-conds-h">A private word</div>
              <p className="rt-vox-hint">
                Reaches that character alone. The others cannot read it {'\u2014'}
                the server filters every copy by who it is addressed to.
              </p>
              <label className="rt-shipsel">
                <span className="rt-shipsel-k">To</span>
                <select className="rt-sel" value={msgTo}
                  onChange={(e) => setMsgTo(e.target.value)}>
                  <option value="">{'\u2014 choose a character \u2014'}</option>
                  {(dynasty.members || []).filter((m) => m.charId).map((m) => (
                    <option key={m.charId} value={m.charId}>
                      {m.name}{m.npc ? ' (NPC)' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <textarea className="rt-ta" value={msgText} rows={3}
                onChange={(e) => setMsgText(e.target.value)}
                placeholder="The Navigator has been lying to you about the route." />
              <div className="rt-btnrow">
                <button className="rt-btn" disabled={busy || !msgTo || !msgText.trim()}
                  onClick={whisper}>Send</button>
              </div>
            </>
          )}

          {isGmHere && tab === 'bridge' && (
            <>
              <div className="rt-conds-h">Your officers</div>
              <p className="rt-vox-hint">
                Characters from your roster, each at its own station. Assign as
                many as the bridge needs {'—'} the rest of your roster stays
                off it.
              </p>
              {(roster || []).length === 0 ? (
                <p className="rt-vox-hint">
                  Nothing in your roster yet. Save a character and it can take
                  a station here.
                </p>
              ) : (
                <ul className="rt-list">
                  {(roster || []).map((c) => {
                    const seated = ((dynasty && dynasty.members) || [])
                      .find((m) => m.npc && m.charId === c.id);
                    return (
                      <li key={c.id} className="rt-entry">
                        <span className="rt-entry-t">{c.name || 'Unnamed adept'}</span>
                        <span className="rt-entry-c">{c.career || 'No career'}</span>
                        <div className="rt-npcseat">
                          <select className="rt-sel" value={seated ? seated.role : ''}
                            disabled={busy}
                            onChange={(e) => (e.target.value
                              ? seat(c, e.target.value)
                              : (seated ? unseat(c) : null))}>
                            <option value="">{'— not aboard —'}</option>
                            {SHIP_ROLES.map((r) => (
                              <option key={r.id} value={r.id}>{r.name}</option>
                            ))}
                          </select>
                          {seated && (
                            <button className="rt-rm" disabled={busy}
                              onClick={() => unseat(c)}
                              aria-label={'Stand ' + (c.name || 'this officer') + ' down'}>
                              &times;
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}

          {ship && ship.vitals && (
            <>
              <div className="rt-conds-h">The ship {'·'} rev {ship.rev}</div>
              <div className="rt-gmvitals rt-bridgevitals">
                <span>HULL <b>{ship.vitals.hullIntegrity ?? '—'}</b></span>
                <span>MORALE <b>{ship.vitals.morale ?? '—'}</b></span>
                <span>POP <b>{ship.vitals.population ?? '—'}</b></span>
                <span>PHASE <b>{PHASE_LABELS[ship.combat?.phase] || '—'}</b></span>
                <span className={(ship.vitals.corruption ?? 0) >= 75 ? 'rt-corrhot' : ''}>
                  CORRUPTION <b>{ship.vitals.corruption ?? 0}</b>
                </span>
              </div>

              {/* What the fight has done to her, compartment by compartment:
                  the GM's criticals and fires, read off the shared vitals. */}
              {(() => {
                const bp = { ...((ship.blueprint && ship.blueprint.hullId) ? ship.blueprint : blueprint), custom: usableCustom(homebrew) };
                const hull = hullById(bp.hullId, bp);
                if (!hull) return null;
                return (
                  <details className="rt-bridgeplan">
                    <summary className="rt-conds-h" style={{ cursor: 'pointer' }}>Ship plan</summary>
                    <ShipPlan plan={shipPlan({ hull, parts: partsOfBlueprint(bp), vitals: ship.vitals, edits: bp.plan })} title={bp.shipName || hull.name} />
                  </details>
                );
              })()}

              {/* Read-only here — only the GM's dashboard can move these, via
                  the Inquisition/Mechanicus/Navy/Cold Trade standing events. */}
              <div className="rt-conds-h">Dynasty standing</div>
              <div className="rt-gmvitals rt-bridgevitals">
                <span>PROFIT FACTOR <b>{ship.vitals.profitFactor || '\u2014'}</b></span>
                <span>INQUISITION <b>{ship.vitals.repInquisition ?? 50}</b></span>
                <span>MECHANICUS <b>{ship.vitals.repMechanicus ?? 50}</b></span>
                <span>NAVY <b>{ship.vitals.repNavy ?? 50}</b></span>
                <span>COLD TRADE <b>{ship.vitals.repColdTrade ?? 50}</b></span>
              </div>
            </>
          )}

          {/* ---- ground combat ----
              Visible to everyone, not tab-gated: a player needs to see their
              own Wounds and the NPC roster exactly as much as the GM does.
              GM-only controls are the ones authorizeGroundEvent would refuse
              from anyone else — see the comment on that function. */}
          {ship && (
            <>
              <div className="rt-conds-h">Ground combat</div>

              {/* The same strip the GM dashboard uses for the ship's phase —
                  see TurnStrip. The clock is the round rather than the phase,
                  and whoever is up is marked in the order. */}
              <TurnStrip
                label="Round"
                clock={ground.round ? String(ground.round) : 'not started'}
                order={ground.order || []}
                current={ground.order && ground.order.length ? (Number(ground.turn) || 0) : null}
                onAdvance={isGmHere && (ground.order || []).length ? advanceGround : null}
                advanceLabel="Next turn"
                busy={busy}
              >
                {isGmHere && (
                  <button className="rt-opt" disabled={busy} onClick={rollGroundInitiative}>
                    Roll initiative
                  </button>
                )}
                {isGmHere && (
                  <button className="rt-opt" disabled={busy}
                    onClick={() => groundEvent({ id: 'pinning_prompt',
                      text: 'Under fire! Everyone in the kill zone: Hard (-20) Willpower Pinning Test or be Pinned.' },
                    'Pinning test called.')}>
                    Call Pinning Test
                  </button>
                )}
              </TurnStrip>

              {/* The end-of-round tidy-up: what Blood Loss and fire cost, and
                  which conditions ran out, as the round wrapped. */}
              {(ground.between || []).length > 0 && (
                <ul className="rt-list">
                  {ground.between.map((b) => (
                    <li key={b.id} className="rt-entry">
                      <span className="rt-entry-t">{b.name}</span>
                      <span className="rt-entry-c">
                        {b.toll ? `${b.toll} Wound${b.toll === 1 ? '' : 's'}` : ''}
                        {b.toll && b.expired.length ? ' \u00b7 ' : ''}
                        {b.expired.length ? `${b.expired.join(', ')} ended` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {isGmHere && ground.map && (
                <HazardPanel map={ground.map} ground={ground} dynasty={dynasty} busy={busy}
                  groundEvent={groundEvent} code={code} />
              )}

              {!isGmHere && charId && (
                <SpotPanel
                  perception={Number(characteristics?.per) || 0}
                  charId={charId} name={characterName || 'A player'}
                  emit={groundEvent} busy={busy}
                />
              )}
              {!isGmHere && charId && (
                <NervePanel
                  willpower={Number(characteristics?.wp) || 0}
                  charId={charId} name={characterName || 'A player'}
                  conditions={(myVitals && myVitals.conditions) || []}
                  hostiles={ground.npcs}
                  insanity={insanity} corruption={corruption}
                  onInsanity={onInsanity} onCorruption={onCorruption}
                  emit={groundEvent} busy={busy}
                />
              )}

              {myVitals && (
                <div className="rt-gmvitals rt-bridgevitals">
                  <span>YOUR WOUNDS <b>{Math.max(0, myVitals.max - myVitals.damage)}</b>/{myVitals.max}</span>
                  {myVitals.critSoFar > 0 && <span className="rt-corrhot">CRIT <b>{myVitals.critSoFar}</b></span>}
                  <ConditionChips list={myVitals.conditions}
                    onClear={(cid) => groundEvent({ id: 'player_condition', charId, clear: cid,
                      text: `${characterName || 'A player'} is no longer ${cid.replace(/_/g, ' ')}.` })} />
                </div>
              )}
              {!myVitals && charWounds && (
                <p className="rt-vox-hint">
                  Your Wounds publish to the bridge next time you join {'\u2014'}
                  leave and rejoin if you changed them since.
                </p>
              )}

              {charId && (
                <div className="rt-gmmods">
                  <label><span className="rt-der-k">Amount</span>
                    {num(gSelfAmount, setGSelfAmount)}
                  </label>
                  <button className="rt-opt" disabled={busy} onClick={selfDamage}>Take damage</button>
                  <button className="rt-opt" disabled={busy} onClick={selfHeal}>Heal</button>
                </div>
              )}
              {charId && (
                <div className="rt-shiprow">
                  <input className="rt-field" value={gResponse}
                    onChange={(e) => setGResponse(e.target.value)}
                    placeholder="Dodge — rolled 34 against 52." />
                  <button className="rt-btn ghost" disabled={busy || !gResponse.trim()}
                    onClick={declareResponse}>Declare response</button>
                </div>
              )}

              {isGmHere && (() => {
                // MORALE (morale.js, a house rule): who has had enough. A
                // prompt, not a verdict: one tap rolls it, and the log says
                // only whether it held.
                const due = moraleDue(ground.npcs);
                if (!due.length) return null;
                const rollOne = (dd) => {
                  const n = ground.npcs.find((x) => x.id === dd.npcId);
                  const t = n && moraleTest({ npc: n, reason: dd.reason, roll: d(100) });
                  if (!t) return Promise.resolve();
                  return groundEvent({ id: 'npc_morale', npcId: n.id, reason: dd.reason, broke: t.broke, text: moraleLine(n, t) },
                    `${n.name}: ${moraleGmLine(t)}`);
                };
                return (
                  <div className="rt-morale" role="region" aria-label="Morale tests due">
                    <div className="rt-conds-h">Nerve {'\u00B7'} {due.length} due a morale test</div>
                    <ul className="rt-list">
                      {due.map((dd) => (
                        <li key={dd.npcId + dd.reason} className="rt-entry">
                          <span className="rt-entry-t">{dd.name}</span>
                          <span className="rt-entry-c">{moraleReasonById(dd.reason).note}</span>
                          <button type="button" className="rt-opt" disabled={busy}
                            title="Willpower, -10 for losses, -10 more for a Coward. A fail: Fleeing."
                            onClick={() => rollOne(dd)}>Roll morale</button>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })()}

              <div className="rt-conds-h">Hostiles {'\u00B7'} {ground.npcs.length} on the board</div>
              {ground.npcs.length === 0 ? (
                <p className="rt-vox-hint">Nothing spawned yet.</p>
              ) : (
                <ul className="rt-list">
                  {ground.npcs.map((n) => (
                    <li key={n.id} className="rt-entry">
                      <span className="rt-entry-t">{n.name}</span>
                      <span className="rt-entry-c">
                        {Math.max(0, n.max - n.damage)}/{n.max} Wounds
                        {n.critSoFar > 0 ? ' \u00B7 Crit ' + n.critSoFar : ''}
                      </span>
                      {((isGmHere && n.order) || n.fear > 0) && (
                        <p className="rt-entry-s">
                          {isGmHere && n.order && orderById(n.order) ? `Order: ${orderById(n.order).name}` : ''}
                          {isGmHere && n.order && n.fear > 0 ? ' \u00B7 ' : ''}
                          {n.fear > 0 ? `Fear (${n.fear})` : ''}
                        </p>
                      )}
                      {isGmHere && n.order && (
                        <div className="rt-btnrow">
                          {BREAK_TRIGGERS.map((trigger) => (
                            <button key={trigger} className="rt-opt" disabled={busy}
                              title="Break test: does its order hold?"
                              onClick={() => {
                                const t = breakTest({ npc: n, trigger, roll: d(100) });
                                if (!t) return;
                                // The shared log says only what the table can see: that it
                                // held or broke. The roll, the target and the fallback
                                // behaviour are the GM's, shown here and nowhere else.
                                groundEvent({ id: 'gm_note', text: t.skipped
                                  ? `${n.name} stands firm.`
                                  : `${n.name} ${t.holds ? 'holds' : 'breaks'}.` },
                                t.skipped
                                  ? `${n.name} never breaks.`
                                  : `Rolled ${t.roll} vs ${t.target}: ${t.holds ? 'the order holds.' : `it breaks. ${t.fallback}`}`);
                              }}>
                              Break: {trigger.replace('_', ' ')}
                            </button>
                          ))}
                        </div>
                      )}
                      <ConditionChips list={n.conditions}
                        onClear={(cid) => groundEvent({ id: 'npc_condition', npcId: n.id, clear: cid,
                          text: `${n.name} is no longer ${cid.replace(/_/g, ' ')}.` })} />
                      {n.weapon && (
                        <div className="rt-entry-d">
                          <WeaponLine label={n.weapon} />
                          <p className="rt-entry-s">
                            Armour {n.armour ?? 0} {'\u00B7'} TB {n.toughnessBonus ?? 0}
                            {n.ws != null ? ' \u00B7 WS ' + n.ws : ''}
                            {n.bs != null ? ' \u00B7 BS ' + n.bs : ''}
                          </p>
                        </div>
                      )}
                      {isGmHere && (
                        <button className="rt-rm" disabled={busy}
                          onClick={() => removeNpc(n.id, n.name)}
                          aria-label={'Remove ' + n.name}>&times;</button>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {/* Any member may damage an NPC — see GROUND_EVENTS in
                  groundcombat.js: npc_damage needs no character ownership. */}
              {ground.npcs.length > 0 && (
                <>
                  <label className="rt-shipsel">
                    <span className="rt-shipsel-k">Target</span>
                    <select className="rt-sel" value={gNpcTarget}
                      onChange={(e) => setGNpcTarget(e.target.value)}>
                      <option value="">{'\u2014 pick a hostile \u2014'}</option>
                      {ground.npcs.map((n) => (
                        <option key={n.id} value={n.id}>{n.name}</option>
                      ))}
                    </select>
                  </label>
                  {myWeapons.length > 0 && (
                    <>
                      <label className="rt-shipsel">
                        <span className="rt-shipsel-k">Your weapon</span>
                        <select className="rt-sel" value={gMyWeapon}
                          onChange={(e) => { setGMyWeapon(e.target.value); setGMyPreview(null); }}>
                          <option value="">{'\u2014 pick a weapon \u2014'}</option>
                          {myWeapons.map((w) => <option key={w} value={w}>{w}</option>)}
                        </select>
                      </label>
                      {gMyWeapon && <WeaponLine label={gMyWeapon} className="rt-vox-hint" />}
                      {gMyWeapon && (() => {
                        const w = gcWeaponProfile(gMyWeapon);
                        if (!w || w.clip == null) return null;
                        const left = gAmmo[gMyWeapon] != null ? gAmmo[gMyWeapon] : w.clip;
                        return (
                          <div className="rt-btnrow">
                            <span className="rt-vox-hint">
                              Rounds {left}/{w.clip}{gJammed[gMyWeapon] ? ' \u00b7 JAMMED' : ''}
                            </span>
                            <button className="rt-opt" disabled={busy || left === w.clip}
                              onClick={() => { setGAmmo((a) => ({ ...a, [gMyWeapon]: gcReload(w) })); setGMyPreview(null); }}>
                              Reload
                            </button>
                            {gJammed[gMyWeapon] && (
                              <button className="rt-opt" disabled={busy} onClick={() => {
                                const t = clearJam({ bs: Number(characteristics?.bs), roll: d(100) });
                                setNote(t.cleared
                                  ? 'Jam cleared. The weapon needs reloading and its ammo is lost.'
                                  : `Still jammed (rolled ${t.roll} vs ${t.target}). Try again next round.`);
                                if (t.cleared) {
                                  setGJammed((j) => ({ ...j, [gMyWeapon]: false }));
                                  setGAmmo((a) => ({ ...a, [gMyWeapon]: 0 }));
                                }
                              }}>Clear jam (BS Test)</button>
                            )}
                          </div>
                        );
                      })()}
                      <div className="rt-gmmods">
                        <label><span className="rt-der-k">Distance (m)</span>
                          {num(gMyDistance, setGMyDistance)}
                        </label>
                        <label><span className="rt-der-k">Action</span>
                          <select className="rt-sel" value={gMyAction}
                            onChange={(e) => setGMyAction(e.target.value)}>
                            {GROUND_ACTIONS.filter((a) => a.id !== 'reload').map((a) => (
                              <option key={a.id} value={a.id}>{a.name}</option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <div className="rt-btnrow">
                        <button className="rt-btn" disabled={busy || !gNpcTarget || !gMyWeapon}
                          onClick={rollMyAttack}>Roll attack</button>
                      </div>
                      {gMyPreview && (
                        <div>
                          <TargetNumber total={gMyPreview.total} base={gMyPreview.base}
                            parts={gMyPreview.parts} band={gMyPreview.band} roll={gMyPreview.roll}
                            outcome={gMyPreview.jam && gMyPreview.jam.jammed
                              ? 'JAMMED \u2014 automatic miss'
                              : gMyPreview.success
                                ? `hit, ${gMyPreview.hits} hit${gMyPreview.hits === 1 ? '' : 's'} scored`
                                : 'missed'} />
                          {gMyPreview.sit && gMyPreview.sit.labels.length > 0 && (
                            <p className="rt-vox-hint">Scene: {gMyPreview.sit.labels.join(' \u00b7 ')}</p>
                          )}
                          {gMyPreview.jam && gMyPreview.jam.reliableSaved && (
                            <p className="rt-vox-hint">Reliable: it would have jammed, but the d10 saved it. A miss.</p>
                          )}
                          {gMyPreview.overheat && (
                            <p className="rt-vox-hint">
                              Overheats! Take the weapon{'\u2019'}s own damage (no Penetration) to an arm, or drop it as a
                              Free Action. It cannot fire again until the second round after.
                            </p>
                          )}
                          <div className="rt-btnrow">
                            <button className="rt-btn" disabled={busy} onClick={applyMyAttack}>
                              {gMyPreview.success ? 'Roll damage and apply' : 'Log the miss'}
                            </button>
                            <button className="rt-btn ghost" onClick={() => setGMyPreview(null)}>
                              Discard
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  <div className="rt-gmmods">
                    <label><span className="rt-der-k">Damage by hand</span>
                      {num(gNpcAmount, setGNpcAmount)}
                    </label>
                    <button className="rt-opt" disabled={busy || !gNpcTarget} onClick={hitNpc}>
                      Hit it
                    </button>
                  </div>
                </>
              )}

              {isGmHere && (
                <>
                  <div className="rt-conds-h">Conditions</div>
                  <div className="rt-gmmods">
                    <label><span className="rt-der-k">On</span>
                      <select className="rt-sel" value={gCondWho}
                        onChange={(e) => setGCondWho(e.target.value)}>
                        <option value="">{'— who —'}</option>
                        {((dynasty && dynasty.members) || [])
                          .filter((m) => m.charId && !m.npc)
                          .map((m) => (
                            <option key={m.charId} value={'pc:' + m.charId}>{m.name}</option>
                          ))}
                        {ground.npcs.map((n) => (
                          <option key={n.id} value={'npc:' + n.id}>{n.name}</option>
                        ))}
                      </select>
                    </label>
                    <label><span className="rt-der-k">Condition</span>
                      <select className="rt-sel" value={gCondId}
                        onChange={(e) => setGCondId(e.target.value)}>
                        {GROUND_CONDITIONS.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </label>
                    <label><span className="rt-der-k">Rounds</span>
                      {num(gCondRounds, setGCondRounds)}
                    </label>
                  </div>
                  <p className="rt-vox-hint">
                    {(GROUND_CONDITIONS.find((c) => c.id === gCondId) || {}).note}
                    {' '}0 rounds lasts until someone clears it.
                  </p>
                  <div className="rt-btnrow">
                    <button className="rt-btn" disabled={busy || !gCondWho}
                      onClick={() => setCondition(false)}>Apply</button>
                    <button className="rt-btn ghost" disabled={busy || !gCondWho}
                      onClick={() => setCondition(true)}>Clear</button>
                  </div>

                  <div className="rt-conds-h">Spawn a hostile</div>
                  <div className="rt-gmmods">
                    <label><span className="rt-der-k">Tier</span>
                      <select className="rt-sel" value={gRollTier}
                        onChange={(e) => setGRollTier(e.target.value)}>
                        <option value="">{'\u2014 roll \u2014'}</option>
                        {THREAT_TIERS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                    </label>
                    <label><span className="rt-der-k">Origin</span>
                      <select className="rt-sel" value={gRollOrigin}
                        onChange={(e) => setGRollOrigin(e.target.value)}>
                        <option value="">{'\u2014 roll \u2014'}</option>
                        {ORIGINS.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                      </select>
                    </label>
                  </div>
                  <div className="rt-btnrow">
                    <button className="rt-btn" disabled={busy} onClick={rollHostile}>
                      Roll a hostile
                    </button>
                  </div>

                  <label className="rt-shipsel">
                    <span className="rt-shipsel-k">Or pull from the bestiary</span>
                    <select className="rt-sel" value={gBestiaryPick}
                      onChange={(e) => setGBestiaryPick(e.target.value)}>
                      <option value="">{'\u2014 pick a named antagonist \u2014'}</option>
                      {BESTIARY_GROUPS.map((g) => (
                        <optgroup key={g.id} label={g.name}>
                          {byGroup(g.id).map((b) => (
                            <option key={b.name} value={b.name}>{pickerLabel(b)}</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>
                  <div className="rt-btnrow">
                    <button className="rt-btn ghost" disabled={busy || !gBestiaryPick}
                      onClick={addFromBestiary}>
                      Add to the board
                    </button>
                  </div>

                  {ground.npcs.some((n) => n.ws != null || n.bs != null) && (
                    <>
                      <div className="rt-conds-h">Attack a player</div>
                      <label className="rt-shipsel">
                        <span className="rt-shipsel-k">Attacker</span>
                        <select className="rt-sel" value={gAtkNpc}
                          onChange={(e) => setGAtkNpc(e.target.value)}>
                          <option value="">{'\u2014 pick a hostile \u2014'}</option>
                          {ground.npcs.filter((n) => n.ws != null || n.bs != null).map((n) => (
                            <option key={n.id} value={n.id}>{n.name} {'\u2014'} {n.weapon || 'unarmed'}</option>
                          ))}
                        </select>
                      </label>
                      <label className="rt-shipsel">
                        <span className="rt-shipsel-k">Target</span>
                        <select className="rt-sel" value={gAtkTarget}
                          onChange={(e) => {
                            setGAtkTarget(e.target.value);
                            const m = (dynasty.members || []).find((x) => x.charId === e.target.value);
                            const t = m && m.card && m.card.characteristics && m.card.characteristics.t;
                            if (Number.isFinite(t)) setGAtkTb(Math.floor(t / 10));
                            // Armour layers stack in RT's own rules, so a
                            // published list of pieces sums rather than
                            // picking the single highest one.
                            const armourList = (m && m.card && m.card.armour) || [];
                            if (armourList.length) {
                              setGAtkArmour(armourList.reduce(
                                (sum, label) => sum + (gcArmourProfile(label)?.armour || 0), 0
                              ));
                            }
                          }}>
                          <option value="">{'\u2014 pick a character \u2014'}</option>
                          {(dynasty.members || []).filter((m) => m.charId && !m.npc).map((m) => (
                            <option key={m.charId} value={m.charId}>{m.name}</option>
                          ))}
                        </select>
                      </label>
                      <div className="rt-gmmods">
                        <label><span className="rt-der-k">Distance (m)</span>{num(gAtkDistance, setGAtkDistance)}</label>
                        <label><span className="rt-der-k">Size</span>
                          <select className="rt-sel" value={gAtkSize} onChange={(e) => setGAtkSize(e.target.value)}>
                            {GROUND_SIZES.map((sz) => <option key={sz.id} value={sz.id}>{sz.name}</option>)}
                          </select>
                        </label>
                        <label><span className="rt-der-k">Action</span>
                          <select className="rt-sel" value={gAtkAction} onChange={(e) => setGAtkAction(e.target.value)}>
                            {GROUND_ACTIONS.filter((a) => a.type !== 'variable').map((a) => (
                              <option key={a.id} value={a.id}>{a.name}</option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <div className="rt-gmmods">
                        <label><span className="rt-der-k">Target Armour</span>{num(gAtkArmour, setGAtkArmour)}</label>
                        <label><span className="rt-der-k">Target TB</span>{num(gAtkTb, setGAtkTb)}</label>
                      </div>
                      <p className="rt-vox-hint">
                        Armour and TB auto-fill from the published crew card
                        when the character has one on file {'\u2014'} override
                        either if their loadout changed since.
                      </p>

                      <div className="rt-btnrow">
                        <button className="rt-btn" disabled={busy || !gAtkNpc} onClick={gmAttack}>
                          Roll attack
                        </button>
                      </div>

                      {(ground.npcs.find((n) => n.id === gAtkNpc) || {}).weapon && (
                        <WeaponLine className="rt-vox-hint"
                          label={ground.npcs.find((n) => n.id === gAtkNpc).weapon} />
                      )}
                      {gPreview && (
                        <div>
                          <TargetNumber total={gPreview.total} base={gPreview.base}
                            parts={gPreview.parts} band={gPreview.band} roll={gPreview.roll}
                            outcome={gPreview.success
                              ? `hit, ${gPreview.hits} hit${gPreview.hits === 1 ? '' : 's'} scored`
                              : 'missed'} />
                          {gPreview.sit && gPreview.sit.labels.length > 0 && (
                            <p className="rt-vox-hint">Scene: {gPreview.sit.labels.join(' \u00b7 ')}</p>
                          )}
                          <div className="rt-btnrow">
                            <button className="rt-btn" disabled={busy || !gAtkTarget} onClick={applyAttack}>
                              Apply to target
                            </button>
                            <button className="rt-btn ghost" onClick={() => setGPreview(null)}>Discard</button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </>
          )}

          {ship && (ship.fleet || []).length > 0 && (
            <>
              <div className="rt-conds-h">Contacts</div>
              <ul className="rt-list">
                {ship.fleet.map((e, i) => (
                  <li key={e.id || i} className="rt-entry">
                    <span className="rt-entry-t">{e.name || 'Unknown contact'}</span>
                    <span className="rt-entry-c">
                      {e.unscanned ? 'unscanned' : `HULL ${e.vitals?.hullIntegrity ?? '?'}`}
                    </span>
                    {e.unscanned && (
                      <div className="rt-entry-d">
                        <p className="rt-entry-s">
                          No augur reading. An Active Augury reveals its hull,
                          shields and weapons.
                        </p>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}

          {/* ---- the void chart ----
              What the table may see of it: the server has already dropped
              anything hidden and anonymised anything that is only a contact. */}
          {ship && ship.combat && ship.combat.void && ship.combat.void.map && (
            <>
              <div className="rt-conds-h">Void chart</div>
              <VoidMap map={ship.combat.void.map} onChange={() => {}} readOnly fleet={tableFleetOf(ship, blueprint, homebrew)}
                historyKey="table" />
              <p className="rt-entry-s">Tap your ship on the chart to see where each manoeuvre can take her.</p>
            </>
          )}

          {/* ---- the crew votes ----
              An event card the GM put to the table (votes.js): the scene,
              and a button a choice. Tap to vote, tap another to change it.
              The GM sees the tally and still makes the call. */}
          {ship && ship.vote && (() => {
            const v = readVote(ship.vote);
            if (!v) return null;
            const t = voteTally(v);
            const mineV = v.ballots.find((b) => b.charId === charId);
            return (
              <div className="rt-vote" role="region" aria-label="Crew vote">
                <div className="rt-conds-h">The crew decides {'·'} {v.title}</div>
                {v.scene ? <p className="rt-vote-scene">{v.scene}</p> : null}
                <div className="rt-vote-choices">
                  {v.choices.map((label, i) => (
                    <button key={i} type="button" className={'rt-opt' + (mineV && mineV.choice === i ? ' on' : '')}
                      disabled={busy || isGmHere} aria-pressed={Boolean(mineV && mineV.choice === i)}
                      onClick={() => run(async () => {
                        const r = await castCrewVote({ code, choice: i });
                        revRef.current = Number(r.rev) || revRef.current;
                        if (r.ship) setState((prev) => ({ ...(prev || null), ship: r.ship }));
                        return r;
                      })}>
                      {label} <span className="rt-entry-c">{t[i].count ? `\u00b7 ${t[i].count}` : ''}</span>
                    </button>
                  ))}
                </div>
                <p className="rt-entry-s">{isGmHere ? 'Settle it on the event card.' : mineV ? 'Your vote is in. Tap another to change it.' : 'Tap your choice. The GM makes the call.'}</p>
              </div>
            );
          })()}

          {/* ---- a private word from the GM ----
              Only what is addressed to a character this account holds ever
              reaches here: the server filters every copy. */}
          {!isGmHere && ship && (ship.messages || []).length > 0 && (
            <>
              <div className="rt-conds-h">
                From the GM {'·'} for you alone
              </div>
              <ul className="rt-list">
                {ship.messages.map((m) => (
                  <li key={m.id} className="rt-entry rt-whisper">
                    <span className="rt-entry-t">{m.text}</span>
                    <span className="rt-entry-c">
                      {new Date(m.at).toLocaleTimeString()}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {/* ---- handouts ----
              The server sends a player only what is for their character or
              for the whole table, and a picture only when it is opened. */}
          {!isGmHere && ship && (ship.handouts || []).length > 0 && (
            <PlayerHandouts handouts={ship.handouts} code={code} />
          )}

          {/* ---- who is done for this phase ----
              Every seat, done or still at it. A player marks their own; the
              marks lapse by themselves when the phase or the chart's turn
              moves on (ready.js). */}
          {ship && dynasty && (dynasty.members || []).length > 0 && (() => {
            const done = readyNow(ship);
            const isDone = (m) => done.some((r) => r.charId === m.charId);
            const members = dynasty.members || [];
            const mine = members.find((m) => m.charId === charId && !m.npc);
            const phase = (ship.combat && ship.combat.phase) || 'extended';
            return (
              <>
                <div className="rt-conds-h">
                  This phase {'·'} {PHASE_LABELS[phase] || phase} {'·'} {members.filter(isDone).length} of {members.length} done
                </div>
                <ul className="rt-readylist">
                  {members.map((m) => (
                    <li key={m.charId} className={isDone(m) ? 'done' : ''}>
                      <span className="rt-readymark" aria-hidden="true">{isDone(m) ? '\u2713' : '\u2026'}</span>
                      <span>{m.name || 'Officer'}</span>
                      <span className="rt-entry-c">{roleById(m.role)?.name || m.role}{isDone(m) ? '' : ' \u00b7 still at it'}</span>
                    </li>
                  ))}
                </ul>
                {!isGmHere && mine && (
                  <button className={'rt-opt' + (isDone(mine) ? ' on' : '')} disabled={busy}
                    aria-pressed={isDone(mine)} onClick={() => toggleReady(!isDone(mine))}>
                    {isDone(mine) ? 'Done for this phase (tap to undo)' : 'Done for this phase'}
                  </button>
                )}
              </>
            );
          })()}

          {/* ---- the player's own station ---- */}
          {!isGmHere && shipRole && ship && (
            <>
              <div className="rt-conds-h">
                Your station {'·'} {roleById(shipRole)?.name}
              </div>
              <div className="rt-gmmods">
                <label><span className="rt-der-k">Your skill</span>
                  <input className="rt-field rt-numin" type="number" min="0" max="100"
                    value={skill}
                    onChange={(e) => setSkill(parseInt(e.target.value, 10) || 0)} />
                </label>
                <label><span className="rt-der-k">Aimed at</span>
                  <select className="rt-sel" value={aimed}
                    onChange={(e) => setAimed(e.target.value)}>
                    <option value="">{'— no target —'}</option>
                    {(ship.fleet || []).map((e, i) => (
                      <option key={e.id || i} value={e.id}>
                        {e.name || 'Contact'}{e.unscanned ? ' (unscanned)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <ul className="rt-list">
                {EXTENDED_ACTIONS.filter((a) => mayTakeAction(a.id, shipRole)).map((a) => (
                  <li key={a.id} className="rt-entry">
                    <button className="rt-opt" disabled={busy}
                      onClick={() => act(a)}>Roll</button>
                    <span className="rt-entry-t">{a.name}</span>
                    <span className="rt-entry-c">{a.skill}</span>
                    <div className="rt-entry-d"><p>{a.effect}</p></div>
                  </li>
                ))}
              </ul>
              {shipRole === 'helmsman' && (
                <>
                  <div className="rt-conds-h">Manoeuvres {'·'} Pilot (Space Craft) + Manoeuvrability</div>
                  <p className="rt-entry-s">Put the ship{'\u2019'}s Manoeuvrability into Your skill. The result goes to the log; the GM moves the ship.</p>
                  <ul className="rt-list">
                    {MANOEUVRES.map((m) => (
                      <li key={m.id} className="rt-entry">
                        <button className="rt-opt" disabled={busy} onClick={() => manoeuvre(m)}>Roll</button>
                        <span className="rt-entry-t">{m.name}</span>
                        <div className="rt-entry-d"><p>{m.effect}</p></div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}

          {ship && (ship.log || []).length > 0 && (
            <>
              {/* ---- the party's own quest log ----
              Published by the GM. Objectives marked hidden were removed on
              the server before this arrived, so there is nothing here to
              filter — see redactEndeavour in endeavours.js. */}
          {ship && ship.endeavour && (ship.endeavour.missions || []).length > 0 && (() => {
            const end = ship.endeavour;
            const prog = endeavourProgress(end);
            return (
              <>
                <div className="rt-conds-h">
                  {endeavourName(end)}
                  {end.status && end.status !== 'active'
                    ? ' \u00B7 ' + (STATUSES.find((x) => x.id === end.status) || {}).name
                    : ''}
                </div>
                {end.note && <p className="rt-vox-hint">{end.note}</p>}
                <div className="rt-gmvitals rt-bridgevitals">
                  <span>MISSIONS <b>{prog.doneMissions}/{prog.missions}</b></span>
                  <span>OBJECTIVES <b>{prog.doneObjectives}/{prog.objectives}</b></span>
                  {prog.target > 0 && (
                    <span>ACHIEVEMENT <b>{prog.earned}/{prog.target}</b></span>
                  )}
                </div>
                {/* An Inquisition campaign: whose work it is, and the
                    Superiority the debriefings have earned. Subtlety and
                    Legitimacy never arrive here (redactEndeavour). */}
                {end.inquisition && (patronById(end.inquisition.patron) || end.inquisition.patronName) && (
                  <p className="rt-vox-hint">
                    For {patronById(end.inquisition.patron) ? `Inquisitor ${patronById(end.inquisition.patron).name}` : end.inquisition.patronName}
                  </p>
                )}
                {Object.keys(superiorityByFoe(end)).length > 0 && (
                  <p className="rt-vox-hint">
                    Superiority: {Object.entries(superiorityByFoe(end)).map(([f, n]) => `${f} ${n}`).join(' \u00B7 ')}.
                    {' '}{SUPERIORITY_RULE}
                  </p>
                )}
                {end.missions.map((m) => {
                  const mp = missionProgress(m, end.apModifier);
                  return (
                    <div key={m.id}>
                      <div className="rt-conds-h">
                        {missionName(m)}{mp.complete ? ' \u00B7 complete' : ''}
                      </div>
                      {m.note && <p className="rt-vox-hint">{m.note}</p>}
                      <ul className="rt-list">
                        {m.objectives.map((o) => {
                          const done = objectiveComplete(o, end.apModifier);
                          const target = objectiveTarget(o, end.apModifier);
                          return (
                            <li key={o.id} className={'rt-entry' + (done ? ' rt-gmdead' : '')}>
                              <span className="rt-entry-t">
                                {(kindById(o.kind) || {}).name} {'\u00B7'} {objectiveName(o)}
                              </span>
                              <span className="rt-entry-c">
                                {done ? 'done' : (target > 0 ? `${o.earned}/${target} AP` : 'open')}
                              </span>
                              {o.note && (
                                <div className="rt-entry-d"><p>{o.note}</p></div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </>
            );
          })()}

          <div className="rt-conds-h">Bridge log</div>
              <ul className="rt-gmlog">
                {ship.log.map((l, i) => (
                  <li key={i} className={'rt-gmline ' + (l.event ? 'event' : '')}>
                    {l.text}
                  </li>
                ))}
              </ul>
            </>
          )}

          <p className="rt-vox-hint">
            Updating every {Math.round((state?.pollSeconds || 5))} seconds while
            this panel is open.
          </p>
        </>
      )}
    </dialog>
  );
}

/* ------------------------------ GM DASHBOARD ------------------------------
   The GM's side of the bridge: the fleet, the turn, the attack resolver and
   the event emitter.

   NPC ships are hull-backed rather than blueprint-backed. A GM throwing a
   raider at the crew needs it to have Armour, Hull Integrity and a gun, not a
   legal eight-category blueprint — forcing one would make every encounter a
   ship-building exercise. The player's ship is the real blueprint, so the two
   are read through one profile function and everything downstream sees the
   same shape.

   Rolls happen here and the resolution is delegated to voidcombat.js, so what
   the dashboard shows and what a server would compute cannot diverge. */

// The combat-relevant numbers for either kind of ship.
function shipProfile(ship, blueprint, custom, context = {}) {
  if (ship.player) {
    const hull = hullById(blueprint.hullId, blueprint);
    // In combat by definition: this profile exists to resolve an attack.
    // That is what makes Wrothful's berserker fury and Skittish's flinch
    // real rather than printed text.
    const s = stats(blueprint, ship.vitals, { inCombat: true, ...context });
    if (!hull || !s) return null;
    return {
      name: blueprint.shipName || 'Your ship',
      cls: hull.cls,
      armour: s.armour,
      turretRating: s.turrets,
      voidShields: s.voidShields,
      detection: s.detection,
      speed: s.speed,
      maxHull: hull.hullIntegrity,
      weapons: (blueprint.weapons || []).map((w) => w.componentId),
      // Every component aboard, for a critical to land on (shipplan.js).
      parts: partsOfBlueprint(blueprint)
    };
  }
  // An NPC ship is hull-backed and has no blueprint to carry definitions, so
  // the catalogue is passed in.
  const hull = hullById(ship.hullId, custom);
  if (!hull) return null;
  return {
    name: ship.name || hull.name,
    cls: hull.cls,
    armour: hull.armour,
    turretRating: Number.isFinite(ship.turretRating) ? ship.turretRating : hull.turrets,
    voidShields: Number.isFinite(ship.voidShields) ? ship.voidShields : 1,
    detection: hull.detection,
    speed: hull.speed,
    maxHull: hull.hullIntegrity,
    weapons: ship.weapons || [],
    parts: partsOfNpc(ship, custom)
  };
}

/* An NPC ship as the GM adds one, from a hull: one macrocannon battery to
   start with, a full hull, numbered when there are several of the hull.
   Shared by the dashboard's Fleet tab and the void chart, which offers the
   same when its pickers are empty. */
function newNpcShip(hull, fleet) {
  const n = (fleet || []).filter((s) => s.hullId === hull.id).length;
  return {
    id: newId(),
    hullId: hull.id,
    name: n ? `${hull.name} ${n + 1}` : hull.name,
    weapons: ['weap-macrocannon-mars'],
    turretRating: hull.turrets,
    voidShields: 1,
    vitals: { hullIntegrity: hull.hullIntegrity, morale: 100, population: 100 },
    evadingDoS: null
  };
}

/* The players' own ship, for the table's read-only chart: enough for the
   manoeuvre preview (Speed and class) and the terrain notes. Nothing about
   the GM's ships reaches a player's screen this way. */
function tableFleetOf(ship, blueprint, homebrew) {
  try {
    const usable = usableCustom(homebrew);
    const bp = { ...((ship.blueprint && ship.blueprint.hullId) ? ship.blueprint : blueprint), custom: usable };
    const p = shipProfile({ id: 'player', player: true, vitals: ship.vitals || {} }, bp, usable);
    if (!p) return [];
    return [{ id: 'player', name: p.name, side: 'player', cls: p.cls, speed: p.speed, detection: p.detection, turretRating: p.turretRating, weapons: [] }];
  } catch {
    return [];
  }
}

/* What the void chart needs to know about each ship: its name and class, its
   Speed, and how far each weapon reaches. The same profile the gunnery panel
   reads, so the rings on the chart and the range box cannot disagree. Computed
   up here rather than in the GM panel so the chart's own window, which outlives
   that panel, has it too. */
function buildVoidRoster({ fleet, combat, blueprint, homebrew }) {
  try {
    const usable = usableCustom(homebrew);
    const bp = { ...blueprint, custom: usable };
    const onEndeavour = readEndeavours(homebrew && homebrew.endeavours).some((e) => e.status === 'active');
    const player = { id: 'player', player: true, vitals: (combat && combat.playerVitals) || newVitals(blueprint) };
    return [player, ...(fleet || [])].map((s) => {
      const p = shipProfile(s, bp, usable, { inEndeavour: onEndeavour });
      if (!p) return null;
      // One entry per MOUNT, not per kind of gun: two macrocannon batteries, one
      // port and one starboard, fire into different arcs. The player's blueprint
      // says which mount each weapon is in. An NPC carries a bare list, so its
      // weapons are taken to sit in the hull's mounts in order.
      const hull = hullById(s.player ? blueprint.hullId : s.hullId, s.player ? bp : usable);
      const mounted = s.player
        ? (blueprint.weapons || []).map((w) => ({ id: w.componentId, slot: w.slot || null }))
        : (s.weapons || []).map((id, i) => ({
          id, slot: hull && hull.slots && hull.slots.length ? hull.slots[i % hull.slots.length] : null
        }));
      const weapons = [];
      for (const m of mounted) {
        const c = componentById(m.id, usable);
        if (!c || !Number.isFinite(c.range)) continue;
        weapons.push({ id: m.id, name: c.name, range: c.range, slot: m.slot });
      }
      return {
        id: s.id, name: p.name, side: s.player ? 'player' : 'enemy', cls: p.cls,
        speed: p.speed, detection: p.detection, turretRating: p.turretRating, weapons
      };
    }).filter(Boolean);
  } catch {
    return [];
  }
}

// A number per distinct map object, so two states can be compared for "is the
// map the same one" without reading it.
const MAP_STAMPS = new WeakMap();
let mapStampSeq = 0;
function mapStamp(map) {
  if (!map || typeof map !== 'object') return 0;
  if (!MAP_STAMPS.has(map)) MAP_STAMPS.set(map, ++mapStampSeq);
  return MAP_STAMPS.get(map);
}

// A deck's size for the picker: from its map when that is loaded, from the
// index when it is not.
const deckSizeOf = (d) => (d && d.map ? `${d.map.cols}\u00d7${d.map.rows}` : deckSize(d));

/* The gunnery, lifted out of the GM dashboard.

   The dashboard used to own the whole of it: who is shooting whom with what, the
   dice, the damage, the log, and the push to the shared ship. That was fine
   while the only way to fire was its Void combat tab. The void chart can fire
   too, and it lives in a window of its own that outlives the dashboard, so the
   state and the rolls live up here where both can reach them, and the dashboard
   and the chart are two views of one gunnery. `live` is whether a GM surface is
   open, which is when the ship is pushed to the table. */
function useGunnery({ fleet, setFleet, combat, setCombat, blueprint, homebrew, bridgeCode, live }) {
  const endeavours = readEndeavours(homebrew && homebrew.endeavours);

  const [attackerId, setAttackerId] = useState('player');
  const [targetId, setTargetId] = useState('');
  const [weaponId, setWeaponId] = useState('weap-macrocannon-mars');
  const [distance, setDistance] = useState(3);
  const [lockDoS, setLockDoS] = useState(0);
  const [spiritDoS, setSpiritDoS] = useState(0);
  const [bs, setBs] = useState(40);
  const [log, setLog] = useState([]);
  // A shot lined up on the void chart, as the gunnery panel last received it.
  const [fromChart, setFromChart] = useState(null);

  // The player's ship is always in the fleet, derived rather than stored, so
  // it cannot drift from the blueprint the player is editing.
  const playerShip = {
    id: 'player', player: true,
    vitals: combat.playerVitals || newVitals(blueprint)
  };
  const ships = [playerShip, ...fleet];
  const usable = usableCustom(homebrew);
  const bpWithCustom = { ...blueprint, custom: usable };
  // An Endeavour marked under way is the app's answer to "participating in
  // an Endeavour" — the one Adventurous turns on.
  const onEndeavour = endeavours.some((e) => e.status === 'active');
  const profileOf = (s) => shipProfile(s, bpWithCustom, usable,
    { inEndeavour: onEndeavour });
  const byId = (id) => ships.find((s) => s.id === id);

  const say = (entry) => setLog((p) => [{ ...entry, key: newId() }, ...p].slice(0, 30));

  /* ---- publishing ----
     Driven by an effect watching the shared state rather than a call in each
     handler. Every action here mutates fleet or combat, so watching those two
     cannot miss one — where a call per handler is a list to keep in step, and
     the one that gets forgotten is invisible until a player asks why their
     screen is stale.

     Debounced, because a burst of clicks would otherwise be a burst of writes
     against the command budget, and the players only need the settled state. */
  const [pushed, setPushed] = useState(null);
  // The last state actually sent. Guarding on content rather than on "is this
  // the first run" because a first-run flag does not survive StrictMode, which
  // mounts, tears down and mounts again: the ref was already true on the
  // second pass, so opening the panel pushed — the very clobber the guard was
  // there to prevent.
  const lastSent = useRef(null);

  // The newest log line, so the bridge log reads as what the GM just did
  // rather than "the GM updated the bridge". Declared above the effect that
  // closes over it: reading a const from above its declaration is only safe
  // while the read is deferred, and this project has already had one TDZ
  // error blank every screen.
  const logRef = useRef(null);

  useEffect(() => {
    // Only while the GM surface is up: the dashboard, or the chart's own window.
    if (!bridgeCode || !live) return undefined;

    // The map is compared by identity, not by content: stringifying a big
    // one on every paint stroke would cost more than the stroke did.
    const snapshot = JSON.stringify({ fleet, combat: combatSansMap(combat) })
      + '|' + mapStamp(combat && combat.ground && combat.ground.map);
    // Opening the panel is not a change. Remember what was there and send
    // nothing until it differs.
    if (lastSent.current === null) { lastSent.current = snapshot; return undefined; }
    if (lastSent.current === snapshot) return undefined;

    const t = setTimeout(() => {
      writeBridge({
        code: bridgeCode,
        doc: { fleet, combat: combatForBridge(combat) },
        vitals: combat.playerVitals || newVitals(blueprint),
        log: logRef.current
      }).then((r) => {
        lastSent.current = snapshot;
        setPushed({ rev: r.rev, at: Date.now() });
      }).catch((e) => say({ kind: 'miss', text: 'Bridge: ' + e.message }));
    }, 700);
    return () => clearTimeout(t);
  }, [fleet, combat, bridgeCode, live]);

  logRef.current = log.length ? log[0].text : null;

  const setVitals = (id, patch) => {
    if (id === 'player') {
      setCombat({ ...combat, playerVitals: { ...playerShip.vitals, ...patch } });
    } else {
      setFleet(fleet.map((s) => (s.id === id ? { ...s, vitals: { ...s.vitals, ...patch } } : s)));
    }
  };

  /* ---- firing ---- */

  const attacker = byId(attackerId);
  const targetShip = byId(targetId);
  const attackerP = attacker ? profileOf(attacker) : null;
  const targetP = targetShip ? profileOf(targetShip) : null;
  const weapon = componentById(weaponId, usable);

  // What the chart told the gunnery panel, honoured only while the panel still
  // shows the same shot: change the attacker, target or distance by hand and it
  // is no longer the chart's number.
  const chartShot = fromChart && fromChart.attackerId === attackerId
    && fromChart.targetId === targetId && fromChart.distance === distance ? fromChart : null;

  // The target number for one weapon on the current target.
  const hitFor = (wid, w) => (targetP && w ? toHit({
    ballisticSkill: bs,
    weaponId: wid,
    // passed explicitly so a homebrew weapon's range is honoured: toHit
    // resolves ids against the built-ins only
    weaponRange: w.range,
    distanceVU: distance,
    targetClass: targetP.cls,
    lockDoS,
    machineSpiritDoS: spiritDoS,
    evadingDoS: targetShip.evadingDoS,
    crippled: (targetShip.vitals.hullIntegrity || 0) <= 0,
    silhouetted: Boolean(chartShot && chartShot.silhouetted),
    extras: chartShot ? chartShot.parts : []
  }) : null);

  const hit = hitFor(weaponId, weapon);
  // The table's number says it can fire; the chart may say the mount cannot
  // bear, or a planet is in the way. Either one stops the shot.
  const chartBlocks = Boolean(chartShot && chartShot.canFire === false);
  const canShoot = Boolean(hit && hit.canFire && !chartBlocks);

  /* One attack with one weapon against the current target, from the vitals it
     is given rather than the ones on screen, so a broadside can thread each
     weapon's damage into the next. Answers { patch, entries } or null when the
     weapon cannot fire at all. Dice are rolled here so voidcombat stays pure. */
  const strike = (wid, vitalsIn) => {
    const w = componentById(wid, usable);
    const h = hitFor(wid, w);
    if (!attackerP || !targetP || !w || !h || !h.canFire) return null;
    const roll = roll1d100();
    const test = resolveTest(h.target, 0, roll);
    if (!test.success) {
      return { patch: null, entries: [{ kind: 'miss',
        text: `${attackerP.name} missed ${targetP.name} with ${w.name} — rolled ${roll} against ${h.target}.` }] };
    }
    const hits = hitsScored(test.degrees, w.str);
    const rolls = Array.from({ length: hits }, () => d(10));
    const res = resolveAttack({
      weaponId: wid,
      // likewise: the stats travel with the call so homebrew resolves
      weaponClass: w.weaponClass,
      strength: w.str,
      damageBonus: w.damageBonus,
      hits,
      damageRolls: rolls,
      pointBlank: h.pointBlank,
      target: {
        turretRating: targetP.turretRating,
        voidShields: vitalsIn.voidShields ?? targetP.voidShields,
        // Armour Cracked is stored as a penalty rather than rewritten into
        // the hull, so it has to be subtracted at the point of use.
        armour: Math.max(0, targetP.armour - (vitalsIn.armourDamage || 0)),
        hullIntegrity: vitalsIn.hullIntegrity
      }
    });
    const damaged = { ...vitalsIn, hullIntegrity: res.hullIntegrity, voidShields: res.shieldsRemaining };
    // A triggered critical rolls here rather than waiting for the GM to
    // remember the button: the table is the consequence of the hit.
    const crit = res.criticalTriggered ? critOn(damaged, targetP) : null;
    const entries = [{ kind: res.netHullDamage > 0 ? 'hit' : 'soak', roll, test, res, rolls,
      text: `${attackerP.name} → ${targetP.name} (${w.name}): rolled ${roll} against ${h.target}`
        + ` (${test.degrees} DoS), ${res.hitsScored} hits`
        + (res.turretsStop ? `, ${res.turretsStop} shot down` : '')
        + (res.shieldsStop ? `, ${res.shieldsStop} on the shields` : '')
        + `, ${res.combinedDamage} damage less ${res.armourMitigation} armour`
        + ` = ${res.netHullDamage} to the hull.`
        + (res.destroyed ? ' The ship is crippled.' : '') }];
    if (crit) entries.push({ kind: 'critical', text: crit.text });
    return {
      patch: { hullIntegrity: res.hullIntegrity, voidShields: res.shieldsRemaining, ...(crit ? crit.vitals : null) },
      entries
    };
  };

  const fire = () => {
    if (!canShoot || !targetShip) return;
    const r = strike(weaponId, targetShip.vitals);
    if (!r) return;
    if (r.patch) setVitals(targetId, r.patch);
    r.entries.forEach(say);
  };

  // Every weapon named, one after another, on the current target. Each is
  // rolled against the vitals the one before left behind.
  const volley = (weaponIds) => {
    if (!targetShip || !targetP || !attackerP) return;
    let v = targetShip.vitals;
    const entries = [];
    for (const wid of weaponIds || []) {
      const r = strike(wid, v);
      if (!r) continue;
      if (r.patch) v = { ...v, ...r.patch };
      entries.push(...r.entries);
    }
    if (!entries.length) return;
    if (v !== targetShip.vitals) setVitals(targetId, v);
    entries.forEach(say);
  };

  // The target number for a named weapon on the current target, or null when it
  // cannot fire: what the chart prints beside each gun.
  const targetNumber = (wid) => {
    const h = hitFor(wid, componentById(wid, usable));
    return h && h.canFire ? h.target : null;
  };

  // A shot lined up on the void chart: aim the panel the same way.
  const loadShot = (shot) => {
    setAttackerId(shot.attackerId);
    setTargetId(shot.targetId);
    setDistance(shot.distance);
    if (shot.weaponId) setWeaponId(shot.weaponId);
    setFromChart({
      attackerId: shot.attackerId, targetId: shot.targetId, distance: shot.distance,
      silhouetted: Boolean(shot.silhouetted), silhouette: shot.silhouette || null,
      parts: shot.parts || [],
      canFire: shot.canFire !== false, blocked: shot.blocked || null, outOfArc: Boolean(shot.outOfArc)
    });
  };

  /* ---- criticals ----
     The table used to print its own name and stop there, which left the GM
     adjusting Speed and Population by hand. Now the row is applied. Dice are
     rolled here so voidcombat stays pure; `component` is picked here too,
     because only this side knows what the target has bolted on. */

  /* Which component: any aboard that can be hit (the Tenebro-Maze cannot),
     not only the guns, which was all this once knew of; and for Drive
     Damaged, the drive, which used to be a random gun marked offline. The
     ship plan shows where it landed. */
  const critOn = (vitals, profile, roll = d(10)) => {
    const parts = (profile && profile.parts) || [];
    const targets = critTargets(parts);
    const eff = criticalEffect(roll);
    const component = eff && eff.name === 'Drive Damaged' ? driveOf(parts)
      : targets.length ? targets[Math.floor(Math.random() * targets.length)] : null;
    const res = applyCritical(vitals, roll, {
      d5: () => d(5),
      d10: () => d(10),
      d100: () => roll1d100(),
      component,
      base: profile ? { detection: profile.detection, speed: profile.speed } : {}
    });
    if (res.unknown || !res.effect) return null;
    const changes = Object.entries(res.vitals || {})
      .map(([k, v]) => `${k} ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(', ');
    return {
      ...res,
      text: `Critical ${roll} on ${profile ? profile.name : 'the ship'}: `
        + `${res.effect.name} — ${res.effect.effect}`
        + (changes ? ` [${changes}]` : '')
        + (res.notes && res.notes.length ? ` ${res.notes.join(' ')}` : '')
    };
  };

  const rollCritical = () => {
    if (!targetShip || !targetP) return;
    const crit = critOn(targetShip.vitals, targetP);
    if (!crit) return;
    setVitals(targetId, crit.vitals);
    say({ kind: 'critical', text: crit.text });
  };

  /* ---- what the chart does to a hull ----
     A rock a ship sat in the path of, a mine it flew into (voidturn.js): dice
     the chart names, rolled here, armour taken off when it applies. Shields
     are no help against a hull being run through. Every hit lands in one write,
     so two ships struck at the end of the same turn do not overwrite each
     other. `hits` are { shipId, name, why, strike }. */
  const strikesOn = (fleetIn, playerIn, hits) => {
    let nf = fleetIn;
    let pv = playerIn;
    const lines = [];
    for (const h of hits) {
      const roll = rollStrike(h.strike);
      if (!roll) continue;
      const bonus = (h.strike && h.strike.bonus) || 0;
      const rolled = `${h.strike.n}d${h.strike.d}${bonus ? `+${bonus}` : ''} rolled ${roll.rolls.join(' + ')}${bonus ? ` + ${bonus}` : ''} = ${roll.total}`;
      const isPlayer = h.shipId === 'player';
      const ship = isPlayer ? { ...playerShip, vitals: pv || playerShip.vitals } : nf.find((x) => x.id === h.shipId);
      if (!ship) {
        lines.push({ kind: 'event', text: `${h.name} ${h.why}: ${rolled}. Not one of the fleet: take it off by hand.` });
        continue;
      }
      const p = profileOf(ship);
      const armour = roll.armour && p ? Math.max(0, p.armour - (ship.vitals.armourDamage || 0)) : 0;
      const net = Math.max(0, roll.total - armour);
      const hull = Math.max(0, (ship.vitals.hullIntegrity || 0) - net);
      const vit = { ...ship.vitals, hullIntegrity: hull };
      if (isPlayer) pv = vit;
      else nf = nf.map((x) => (x.id === h.shipId ? { ...x, vitals: vit } : x));
      lines.push({ kind: net > 0 ? 'hit' : 'soak',
        text: `${p ? p.name : h.name} ${h.why}: ${rolled}${roll.armour ? (armour ? `, less ${armour} armour` : '') : ', which armour does not stop'}, ${net} to the hull.`
          + (hull <= 0 ? ' The ship is crippled.' : '') });
    }
    return { fleet: nf, playerVitals: pv, lines };
  };
  /* Crew lost to the chart's weather (a radiation burst): Morale and
     Population, halved for a ship whose void shields are up. */
  const crewLoss = (losses) => {
    let nf = fleet;
    let pv = combat.playerVitals;
    for (const h of losses) {
      const isPlayer = h.shipId === 'player';
      const ship = isPlayer ? { ...playerShip, vitals: pv || playerShip.vitals } : nf.find((x) => x.id === h.shipId);
      if (!ship) { say({ kind: 'event', text: `${h.name} ${h.why}: not one of the fleet, so take it off by hand.` }); continue; }
      const shielded = (ship.vitals.voidShields || 0) > 0;
      const m = shielded ? Math.floor(h.morale / 2) : h.morale;
      const p = shielded ? Math.floor(h.population / 2) : h.population;
      const vit = {
        ...ship.vitals,
        morale: Math.max(0, (ship.vitals.morale ?? 100) - m),
        population: Math.max(0, (ship.vitals.population ?? 100) - p)
      };
      if (isPlayer) pv = vit; else nf = nf.map((x) => (x.id === h.shipId ? { ...x, vitals: vit } : x));
      say({ kind: 'hit', text: `${h.name} ${h.why}: ${m} Morale and ${p} Population lost${shielded ? ' (halved by its shields)' : ''}.` });
    }
    if (nf !== fleet) setFleet(nf);
    if (pv !== combat.playerVitals) setCombat((c) => ({ ...c, playerVitals: pv }));
  };

  // Hits from the chart outside the turn's end: a mine flown into.
  const strikeShips = (hits) => {
    const r = strikesOn(fleet, combat.playerVitals, hits);
    if (r.fleet !== fleet) setFleet(r.fleet);
    if (r.playerVitals !== combat.playerVitals) setCombat((c) => ({ ...c, playerVitals: r.playerVitals }));
    r.lines.forEach(say);
  };

  /* ---- the phase moves on ----
     Here rather than in the dashboard, so the void chart's own window can run
     a fight with the dashboard shut. When the turn wraps, void shields come
     back, and the chart's turn ends with it (voidturn.js): riptides carry
     ships, whatever has a course moves along it and strikes what it passes
     over, and turn triggers go off. What a trigger does beyond the chart (a
     sound, a handout, the GM's note) is handed to `onFired`. */
  const advancePhase = ({ onFired = null } = {}) => {
    const next = nextPhase(combat.phase);
    // Void shields absorb one hit PER ROUND, so they come back when the turn
    // wraps. Without this a shield was spent once and gone for the battle,
    // which quietly made every escort far easier to kill than the rules allow.
    const newTurn = next === PHASES[0];
    if (!newTurn) {
      setCombat({ ...combat, phase: next });
      say({ kind: 'phase', text: `Phase: ${PHASE_LABELS[next]}` });
      return;
    }
    let nf = fleet.map((x) => {
      const p = profileOf(x);
      return p ? { ...x, vitals: { ...x.vitals, voidShields: p.voidShields } } : x;
    });
    const pp = profileOf(playerShip);
    let pv = pp ? { ...playerShip.vitals, voidShields: pp.voidShields } : combat.playerVitals;
    let voidNext = combat.void;
    const lines = [];
    let fired = [];
    if (combat.void && combat.void.map) {
      const t = endVoidTurn(combat.void.map);
      voidNext = { ...combat.void, map: t.map };
      for (const d of t.drifted) lines.push({ kind: 'event', text: `${d.name} carried ${Math.round(Math.hypot(d.dx, d.dy))} VU ${d.by ? `by ${d.by}` : 'off course'}.` });
      for (const mt of t.meetings || []) lines.push({ kind: 'event', text: `${mt.names[0]} and ${mt.names[1]} met: a dogfight. Pick either on the chart and roll it.` });
      for (const x of t.struck) if (x.craft === 'assault') lines.push({ kind: 'event', text: `Assault boats reached ${x.name}: up to ${x.times} boarding parties aboard.` });
      const hits = [
        // A squadron strikes once for each craft or torpedo left in it.
        ...t.struck.flatMap((x) => Array.from({ length: Math.max(1, x.times || 1) }, (_, i) => ({
          shipId: x.shipId, name: x.name, strike: x.strike,
          why: x.inside ? `inside the ${x.by}` : x.times ? `struck by ${x.by} (${i + 1} of ${x.times})` : `struck by ${x.by}`
        }))),
        ...t.fired.filter((f) => f.strike).flatMap((f) => f.shipIds.map((id, i) => ({
          shipId: id, name: f.shipNames[i], why: `caught by ${f.name || 'a trap'}`, strike: f.strike })))
      ];
      const r = strikesOn(nf, pv, hits);
      nf = r.fleet; pv = r.playerVitals;
      lines.push(...r.lines);
      fired = t.fired;
      for (const f of fired) lines.push({ kind: 'event', text: `${f.name || 'A trigger'} went off at the end of turn ${t.map.turn}.${f.note ? ' ' + f.note : ''}` });
    }
    setFleet(nf);
    setCombat({ ...combat, phase: next, playerVitals: pv, ...(voidNext ? { void: voidNext } : {}) });
    say({ kind: 'phase', text: `Phase: ${PHASE_LABELS[next]} \u2014 new turn, void shields restored` });
    lines.forEach(say);
    if (fired.length && onFired) onFired(fired);
  };

  return {
    attackerId, setAttackerId, targetId, setTargetId, weaponId, setWeaponId,
    distance, setDistance, lockDoS, setLockDoS, spiritDoS, setSpiritDoS, bs, setBs,
    log, setLog, fromChart, setFromChart, pushed,
    playerShip, ships, usable, bpWithCustom, onEndeavour, profileOf, byId, say, setVitals,
    attacker, attackerP, targetShip, targetP, weapon, chartShot, hit, canShoot, chartBlocks,
    hitFor, targetNumber, strike, fire, volley, critOn, rollCritical, loadShot,
    advancePhase, strikeShips, crewLoss
  };
}

/* What the void chart is given of the gunnery: the numbers it prints and the
   rolls it can make, without the rest. */
const gunSurface = (g) => ({
  hit: g.hit, canShoot: g.canShoot, chartBlocks: g.chartBlocks,
  bs: g.bs, setBs: g.setBs, lockDoS: g.lockDoS, setLockDoS: g.setLockDoS,
  spiritDoS: g.spiritDoS, setSpiritDoS: g.setSpiritDoS,
  attackerId: g.attackerId, targetId: g.targetId,
  targetNumber: g.targetNumber,
  aim: g.loadShot, fire: g.fire, volley: g.volley, rollCritical: g.rollCritical,
  strikeShips: g.strikeShips,
  crewLoss: g.crewLoss,
  log: g.log.slice(0, 12)
});

function GmPanelBase({ printCrew = [], onLore, fleet, setFleet, combat, setCombat, blueprint, setBlueprint = () => {}, onCrewHull = () => {}, bridgeCode,
  homebrew, setHomebrew, mapWindow, setMapWindow, sharedMapTools, mapErr, setMapErr,
  voidRoster = [], voidWindow = false, setVoidWindow = () => {},
  voidWindowErr = '', setVoidWindowErr = () => {}, voidShot = null, setVoidShot = () => {}, gun, voidLib = null, mapLib = null,
  sharedVoidTools = null, voidControls = false, setVoidControls = () => {},
  grounds, onSaveGround, onNeedGroundTexture, groundErr, moveNote,
  decks, deckErr, deckId, openDeck, createDeck, renameDeck, deleteDeck,
  mapView, setMapView, activeMap, setActiveMap, activeMapKey,
  tableHandout = null, setTableHandout = () => {}, triggerProps = {},
  fadeTable = async (fn) => fn(), loadDeck = null, onClose }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    const el = dialogRef.current;
    if (el && !el.open) el.showModal();
  }, []);
  const close = () => dialogRef.current && dialogRef.current.close();

  // The gunnery is shared with the void chart's own window: see useGunnery.
  const {
    attackerId, setAttackerId, targetId, setTargetId, weaponId, setWeaponId,
    distance, setDistance, lockDoS, setLockDoS, spiritDoS, setSpiritDoS, bs, setBs,
    log, setLog, fromChart, setFromChart, pushed,
    playerShip, ships, usable, bpWithCustom, onEndeavour, profileOf, byId, say, setVitals,
    attacker, attackerP, targetShip, targetP, weapon, chartShot, hit, canShoot, chartBlocks,
    fire, volley, critOn, rollCritical
  } = gun;
  /* Whether the map's tools are shown here while the map itself is on the
     projector. The GM's choice, and off by default: it is a second row of
     toolbars, and the map's own window already has one.

     The selection is held HERE while it is on, so the panel and the projected
     map have one tool and one tab between them: picking Cover on the
     dashboard is picking it on the map the table is looking at. */
  const [mapControls, setMapControls] = useState(false);
  // Whether the map library is unfolded on the Battle map tab.
  const [mapLibOpen, setMapLibOpen] = useState(false);
  const [eventId, setEventId] = useState('macro_strike');
  const [eventAmount, setEventAmount] = useState(5);
  const [gmTab, setGmTab] = useState('fleet');
  // The keystone's corners (KeystonePanel), offered while the map has a window.
  const [keystoneOpen, setKeystoneOpen] = useState(false);
  // The last rolled star system. Local to this dashboard: it is reference
  // the GM reads out, not state the table shares. A system a chart was built
  // from is kept with the combat state (never sent to the shared ship), so
  // it comes back with the character.
  const [system, setSystem] = useState((combat.void && combat.void.system) || null);

  /* ---- the encounter library ----
     Stored in the homebrew library (see encounters.js for why), which the
     app already persists to this browser and to the account on change. */
  const encounters = readEncounters(homebrew && homebrew.encounters);
  const [encId, setEncId] = useState(null);
  const [encTier, setEncTier] = useState('heavy');
  const [encOrigin, setEncOrigin] = useState('');
  const [encBestiary, setEncBestiary] = useState('');
  const [assumedParty, setAssumedParty] = useState(4);
  const [lookup, setLookup] = useState('');
  const [lookupType, setLookupType] = useState('');
  const [encNote, setEncNote] = useState('');

  const editing = encounters.find((e) => e.id === encId) || null;

  /* ---- the Endeavour journal ---- */
  const endeavours = readEndeavours(homebrew && homebrew.endeavours);
  const [endId, setEndId] = useState(null);
  const journal = endeavours.find((e) => e.id === endId) || null;

  const saveEndeavours = (list) =>
    setHomebrew({ ...(homebrew || {}), endeavours: list });
  const putEndeavour = (end) => saveEndeavours(
    endeavours.map((e) => (e.id === end.id ? end : e))
  );
  // Every edit below rebuilds the Endeavour whole and hands it back, which
  // keeps the nesting honest: there is one writer, and it writes a shape
  // readEndeavour already understands.
  /* ---- tonight's scenes (scenes.js) ----
     Where the evening has got to is kept by this browser, so a reload in the
     middle of a session comes back to the same scene. */
  const [tonight, setTonightState] = useState(() => {
    try { return readTonight(JSON.parse(localStorage.getItem(TONIGHT_KEY) || 'null')); } catch { return null; }
  });
  const setTonight = (t) => {
    setTonightState(t);
    try { if (t) localStorage.setItem(TONIGHT_KEY, JSON.stringify(t)); else localStorage.removeItem(TONIGHT_KEY); } catch { /* full */ }
  };
  const [sceneNote, setSceneNote] = useState('');
  const sceneSources = {
    decks: ((mapLib && mapLib.decks) || []).map((d) => ({ id: d.id, name: d.name })),
    charts: (voidLib && voidLib.list) || [],
    handouts: readHandouts(homebrew && homebrew.handouts).map((h) => ({ id: h.id, name: handoutLabel(h) })),
    cues: getAmbienceBoard().cues.map((c) => ({ id: c.id, name: c.name }))
  };
  const scenesOf = (endId, missionId) => {
    const end = endeavours.find((e) => e.id === endId);
    const mission = end && end.missions.find((x) => x.id === missionId);
    return { end, mission, scenes: readScenes(mission && mission.scenes) };
  };
  // A scene onto the table: the deck, the chart, the handout under the
  // curtain, then the sound. What could not be found is said, not skipped.
  const runScene = async (endId, missionId, index) => {
    const { scenes } = scenesOf(endId, missionId);
    const sc = scenes[index];
    if (!sc) return;
    setTonight({ endId, missionId, index });
    const missing = [];
    await fadeTable(async () => {
      if (sc.deck && !(mapLib && await mapLib.play(sc.deck))) missing.push('its deck');
      if (sc.chart) {
        if (voidLib && voidLib.list.some((c) => c.id === sc.chart)) voidLib.onOpen(sc.chart);
        else missing.push('its void chart');
      }
      const h = sc.handout ? readHandouts(homebrew && homebrew.handouts).find((x) => x.id === sc.handout) : null;
      if (sc.handout && !h) missing.push('its handout');
      setTableHandout(h || null);
    });
    if (sc.cue && !(await playCue(sc.cue))) missing.push('its sound');
    setSceneNote(missing.length ? `${sc.name || 'This scene'}: ${missing.join(', ')} could not be found.` : '');
  };

  const editMission = (mid, fn) => putEndeavour({
    ...journal,
    missions: journal.missions.map((m) => (m.id === mid ? fn(m) : m))
  });
  const editObjective = (mid, oid, fn) => editMission(mid, (m) => ({
    ...m, objectives: m.objectives.map((o) => (o.id === oid ? fn(o) : o))
  }));

  const saveEncounters = (list) =>
    setHomebrew({ ...(homebrew || {}), encounters: list });
  const upsert = (enc) => saveEncounters(
    encounters.some((e) => e.id === enc.id)
      ? encounters.map((e) => (e.id === enc.id ? enc : e))
      : [...encounters, enc]
  );

  // Who the encounter is weighed against. A live table publishes its Wounds
  // to the shared ship, so those are used when they are there; preparing
  // before anyone has joined, the GM says how many Explorers to assume.
  const partyMembers = (() => {
    const vitals = (combat && combat.playerVitals) || {};
    const live = Object.values(vitals).filter(Boolean).map((v) => ({ vitals: v }));
    return live.length ? live
      : Array.from({ length: Math.max(0, Number(assumedParty) || 0) }, () => ({}));
  })();
  const encDifficulty = editing ? difficulty(editing, partyMembers) : null;

  // Counts on the tabs so a GM can see what they have prepared without
  // opening each one. The fleet counts the opposition, not their own ship.
  // Voidship combat and character combat are different events and are kept
  // apart here. The ship half is the fleet and the gunnery resolver; the
  // character half is prepared under Encounters and RUN from the Bridge,
  // because it needs the live board of hostiles the table can see.
  const [planShipId, setPlanShipId] = useState('player');
  const GM_TABS = [
    { id: 'fleet', label: 'Fleet', count: fleet.length },
    { id: 'void', label: 'Void combat', count: 0 },
    { id: 'voidmap', label: 'Void map', count: combat.void && combat.void.map ? 1 : 0 },
    { id: 'plan', label: 'Ship plan', count: 0 },
    { id: 'events', label: 'Events', count: 0 },
    { id: 'encounters', label: 'Encounters', count: encounters.length },
    { id: 'endeavours', label: 'Endeavours', count: endeavours.length },
    { id: 'map', label: 'Battle map', count: 0 },
    { id: 'systems', label: 'Systems', count: 0 },
    { id: 'handouts', label: 'Handouts', count: readHandouts(homebrew && homebrew.handouts).length },
    { id: 'sound', label: 'Sound', count: 0 }
  ];

  /* ---- the boarding map ----
     Geometry only. The fight is played with miniatures on the table and the
     map is projected under them, so nothing here records who is standing
     where — the models do that, and the ground-combat board holds their
     Wounds and conditions as it already did. */
  const groundState = (combat && combat.ground) || {};
  const battleMap = useMemo(() => readBattleMap(groundState.map), [groundState.map]);
  const setBattleMap = (next) => setCombat({
    ...combat,
    ground: { ...groundState, npcs: groundState.npcs || [], map: next }
  });
  // The window itself is owned by the component above, so neither switching
  // tabs nor closing this dashboard shuts the map the table is playing on.
  const deck = decks.find((d) => d.id === deckId) || null;

  const addHostile = (npc) => {
    if (!editing || editing.hostiles.length >= MAX_HOSTILES) return;
    upsert({ ...editing, hostiles: [...editing.hostiles, readHostile(npc)] });
  };
  const dropHostile = (ix) => {
    if (!editing) return;
    upsert({ ...editing, hostiles: editing.hostiles.filter((_, i) => i !== ix) });
  };

  // Pushed as one npc_add per hostile. Sequential rather than a batch: the
  // board's event is already written and authorised, and a six-hostile
  // encounter is six calls once, not six calls a round.
  const [published, setPublished] = useState('');
  const publishEndeavour = () => {
    if (!journal || !bridgeCode) return undefined;
    setPublished('Publishing\u2026');
    return writeBridge({
      code: bridgeCode, doc: { endeavour: journal },
      log: `The GM published "${endeavourName(journal)}" to the table.`
    })
      .then(() => setPublished('The table can read it.'))
      .catch((e) => setPublished(e.message || 'The bridge refused that.'));
  };

  const startEncounter = () => {
    const enc = newEncounter('Encounter ' + (encounters.length + 1));
    saveEncounters([...encounters, enc]);
    setEncId(enc.id);
    setPushing('');
  };
  const startEndeavour = () => {
    const end = newEndeavour('Endeavour ' + (endeavours.length + 1));
    saveEndeavours([...endeavours, end]);
    setEndId(end.id);
  };

  const [pushing, setPushing] = useState('');
  const pushEncounter = async () => {
    if (!editing || !bridgeCode) return;
    setPushing('Pushing\u2026');
    try {
      for (const h of editing.hostiles) {
        await emitGroundEvent({ code: bridgeCode, event: toNpcAdd(h, editing.name) });
      }
      setPushing(`${editing.hostiles.length} on the board.`);
    } catch (e) {
      setPushing(e.message || 'The bridge refused that.');
    }
  };
  const [eventShip, setEventShip] = useState('player');

  // The chart already aimed the shared gunnery when the shot was lined up;
  // "Use in gunnery" only asks to be taken there.
  useEffect(() => {
    if (!voidShot) return;
    setGmTab('void');
    setVoidShot(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voidShot]);

  // One element of the system rolled on the Systems tab, charted as it stands.
  const chartIt = (zoneId, index) => {
    if (!system) return;
    let m = buildVoidScene(system, [{ zoneId, index }], { size: 'standard' });
    setCombat((c) => ({ ...c, void: { ...(c.void || {}), system, map: m } }));
    setGmTab('voidmap');
  };

  /* ---- fleet ---- */

  const addNpc = (hullId) => {
    const hull = hullById(hullId, usable);
    if (!hull) return;
    setFleet([...fleet, newNpcShip(hull, fleet)]);
  };

  const crewHull = (hullId) => onCrewHull(hullId);

  const dropNpc = (id) => {
    setFleet(fleet.filter((s) => s.id !== id));
    if (targetId === id) setTargetId('');
    if (attackerId === id) setAttackerId('player');
  };

  /* ---- the turn ---- */

  const rollInitiative = () => {
    const order = initiativeOrder(ships.map((s) => {
      const p = profileOf(s);
      return { id: s.id, name: p ? p.name : '?', detection: p ? p.detection : 0, d10: d(10) };
    }));
    setCombat({ ...combat, order: order.map((o) => ({ id: o.id, name: o.name, score: o.score })) });
    say({ kind: 'initiative', text: 'Initiative: ' + order.map((o) => `${o.name} ${o.score}`).join(', ') });
    // Battle stations, if the ambience board has a cue for it.
    const stations = getAmbienceBoard().battleStations;
    if (stations) playCue(stations);
  };

  // The phase, moved on by the gunnery hook so the void chart's own window can
  // do it too; what a turn trigger sets off is handled with the map's.
  const advance = () => gun.advancePhase({ onFired: triggerProps.onTriggers });

  /* ---- events ---- */

  const emit = () => {
    const ship = byId(eventShip);
    if (!ship) return;
    const p = profileOf(ship);
    const { patch, unknown } = applyEvent(ship.vitals, { id: eventId, amount: eventAmount });
    if (unknown) return;
    setVitals(eventShip, patch);
    const ev = GM_EVENTS.find((e) => e.id === eventId);
    say({ kind: 'event',
      text: `${ev.name} on ${p ? p.name : ship.id}: `
        + Object.entries(patch).map(([k, v]) =>
          `${k} ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(', ') });
  };

  const num = (value, onChange, opts = {}) => (
    <input className="rt-field rt-numin" type="number" value={value}
      min={opts.min ?? 0} max={opts.max} step={opts.step ?? 1}
      onChange={(e) => onChange(parseInt(e.target.value, 10) || 0)} />
  );

  return (
    <dialog ref={dialogRef} className="rt-framer rt-ship rt-gm" onClose={onClose}
      aria-label="GM dashboard">
      <div className="rt-framer-h">
        <span className="rt-framer-t">GM dashboard</span>
        {onLore && <button type="button" className="rt-opt rt-lorebtn" onClick={onLore}
          title="The rules, without closing the dashboard">Rules</button>}
        <button className="rt-close" onClick={close} aria-label="Close">&times;</button>
      </div>

      {/* ---- turn ----
          The same strip the bridge's ground combat uses; only the clock
          differs. See TurnStrip. */}
      <TurnStrip
        label="Phase"
        clock={PHASE_LABELS[combat.phase] || PHASE_LABELS.extended}
        order={combat.order || []}
        onAdvance={advance}
        extra={
          <span className={'rt-gmsync' + (bridgeCode ? ' on' : '')}>
            {bridgeCode
              ? `live to ${bridgeCode}${pushed ? ` \u00B7 rev ${pushed.rev}` : '\u2026'}`
              : 'local only'}
          </span>
        }
      >
        <button className="rt-opt" onClick={rollInitiative}>Roll initiative</button>
      </TurnStrip>

      {/* The dashboard outgrew one scroll. The turn strip and the log stay
          put — the clock and the running record are wanted whatever you are
          doing — and everything else is behind a tab. Same tab furniture the
          Dossier and the Bridge already use. */}
      {/* A trigger went off: the GM's note, here unless the battle map in this
          dashboard is showing it already. Never on a table's screen. */}
      {(mapWindow || gmTab !== 'map') && triggerProps.sprung && triggerProps.sprung.length > 0 && (
        <div className="rt-bm-sprung" role="status">
          {triggerProps.sprung.map((f) => (
            <p key={f.id}><strong>{f.name || 'A trigger'}{f.chosen || f.quiet ? '.' : ' went off.'}</strong>
              {f.scene ? <em> {f.scene}</em> : null}
              {f.note && !f.choices ? ' ' + f.note : ''}
              {f.choices ? ` Their choice: ${f.choices.map((c) => c.label).join(' / ')}. Take it on the map.` : ''}</p>
          ))}
          <button type="button" className="rt-btn ghost" onClick={triggerProps.onDismissSprung}>Dismiss</button>
        </div>
      )}

      {tonight && (() => {
        const { mission, scenes } = scenesOf(tonight.endId, tonight.missionId);
        if (!mission || !scenes.length) return null;
        const i = Math.min(tonight.index, scenes.length - 1);
        const sc = scenes[i], nx = scenes[i + 1];
        return (
          <div className="rt-tonight" role="region" aria-label="Tonight's scenes">
            <span className="rt-tonight-at">
              Tonight {'\u00b7'} {mission.name || 'Mission'} {'\u00b7'} scene {i + 1} of {scenes.length}: <strong>{sc.name || 'Untitled'}</strong>
              {sc.note ? <em> {'\u2014'} {sc.note}</em> : null}
            </span>
            <button type="button" className="rt-btn ghost" disabled={i === 0}
              onClick={() => runScene(tonight.endId, tonight.missionId, i - 1)}>Back</button>
            <button type="button" className="rt-btn" disabled={!nx}
              onClick={() => runScene(tonight.endId, tonight.missionId, i + 1)}>
              {nx ? `Next: ${nx.name || 'scene ' + (i + 2)}` : 'The last scene'}
            </button>
            <button type="button" className="rt-btn ghost" onClick={() => { setTonight(null); setSceneNote(''); }}>End the evening</button>
            {sceneNote ? <span className="rt-vox-hint" role="status">{sceneNote}</span> : null}
          </div>
        );
      })()}

      <div className="rt-dtabs" role="tablist">
        {GM_TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={gmTab === t.id}
            className={'rt-dtab' + (gmTab === t.id ? ' on' : '')}
            onClick={() => setGmTab(t.id)}>
            {t.label}
            {t.count ? <span className="rt-dtab-n">{t.count}</span> : null}
          </button>
        ))}
      </div>
      <div className="rt-gmtabbody">
      {gmTab === 'fleet' && (<>

      {/* ---- fleet ---- */}
      <div className="rt-conds-h">Fleet</div>
      <ul className="rt-list">
        {ships.map((s) => {
          const p = profileOf(s);
          if (!p) {
            /* The crew's ship with no hull yet: pick one here as the Ship tab
               would, rather than send the GM to a player's screen for it. */
            if (s.player) {
              return (
                <li key={s.id} className="rt-entry">
                  <label className="rt-shipsel">
                    <span className="rt-shipsel-k">Your ship</span>
                    <select className="rt-sel" value="" aria-label="Your ship's hull"
                      onChange={(e) => { if (e.target.value) crewHull(e.target.value); }}>
                      <option value="">{'— no hull chosen yet: pick one —'}</option>
                      {allHulls(usable).map((h) => (
                        <option key={h.id} value={h.id}>{h.name} ({h.cls})</option>
                      ))}
                    </select>
                  </label>
                </li>
              );
            }
            return (
              <li key={s.id} className="rt-entry">
                <span className="rt-entry-t">{s.name}</span>
              </li>
            );
          }
          const v = s.vitals || {};
          const dead = (v.hullIntegrity || 0) <= 0;
          return (
            <li key={s.id} className={'rt-entry' + (dead ? ' rt-gmdead' : '')}>
              <span className="rt-entry-t">
                {p.name}{s.player ? ' (crew)' : ''}
              </span>
              <span className="rt-entry-c">{p.cls}</span>
              <div className="rt-gmvitals">
                <span>HULL <b>{v.hullIntegrity ?? p.maxHull}</b>/{p.maxHull}</span>
                <span>ARM <b>{p.armour}</b></span>
                <span>SHD <b>{v.voidShields ?? p.voidShields}</b></span>
                <span>TUR <b>{p.turretRating}</b></span>
                <span>MOR <b>{v.morale ?? 100}</b></span>
                <span>POP <b>{v.population ?? 100}</b></span>
                <span className={(v.corruption ?? 0) >= 75 ? 'rt-corrhot' : ''}>
                  CORR <b>{v.corruption ?? 0}</b>
                </span>
                {!s.player && (
                  <label className="rt-gmevade">
                    <input type="checkbox" checked={s.evadingDoS != null}
                      onChange={(e) => setFleet(fleet.map((x) => (x.id === s.id
                        ? { ...x, evadingDoS: e.target.checked ? 1 : null } : x)))} />
                    evading
                  </label>
                )}
                {!s.player && (
                  <button className="rt-rm" onClick={() => dropNpc(s.id)}
                    aria-label={'Remove ' + p.name}>&times;</button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <label className="rt-shipsel">
        <span className="rt-shipsel-k">Add enemy</span>
        <select className="rt-sel" value="" onChange={(e) => addNpc(e.target.value)}>
          <option value="">{'— pick a hull —'}</option>
          {allHulls(usable).map((h) => (
            <option key={h.id} value={h.id}>{h.name} ({h.cls})</option>
          ))}
        </select>
      </label>

      </>)}
      {gmTab === 'void' && (<>
      {/* ---- attack ---- */}
      <div className="rt-conds-h">Ship against ship</div>
      <p className="rt-vox-hint">
        Voidship gunnery: Ballistic Skill and the crew, at ranges in VU. A
        boarding action or a firefight between characters is a different
        event {'\u2014'} prepare it under Encounters, and run it from the
        BRIDGE, where the board the table can see lives.
      </p>
      <label className="rt-shipsel">
        <span className="rt-shipsel-k">Attacker</span>
        <select className="rt-sel" value={attackerId} onChange={(e) => setAttackerId(e.target.value)}>
          {ships.map((s) => {
            const p = profileOf(s);
            return <option key={s.id} value={s.id}>{p ? p.name : s.id}</option>;
          })}
        </select>
      </label>
      <label className="rt-shipsel">
        <span className="rt-shipsel-k">Target</span>
        <select className="rt-sel" value={targetId} onChange={(e) => setTargetId(e.target.value)}>
          <option value="">{'— pick a target —'}</option>
          {ships.filter((s) => s.id !== attackerId).map((s) => {
            const p = profileOf(s);
            return <option key={s.id} value={s.id}>{p ? p.name : s.id}</option>;
          })}
        </select>
      </label>
      <label className="rt-shipsel">
        <span className="rt-shipsel-k">Weapon</span>
        <select className="rt-sel" value={weaponId} onChange={(e) => setWeaponId(e.target.value)}>
          {allComponents(usable).filter((c) => c.category === 'weapon').map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} (Str {c.str}, {damageText(c)}, rng {c.range})
            </option>
          ))}
        </select>
      </label>

      {chartShot && (
        <div className="rt-vm-from">
          <span>From the void chart: {chartShot.distance} VU</span>
          {chartShot.parts.map((pt) => <span key={pt.label}>{pt.label} {pt.value}</span>)}
          {chartShot.silhouetted && <span>Silhouetted against {chartShot.silhouette} +10</span>}
          <button type="button" className="rt-btn ghost" onClick={() => setFromChart(null)}>Clear</button>
        </div>
      )}
      <div className="rt-gmmods">
        <label><span className="rt-der-k">Distance VU</span>{num(distance, setDistance)}</label>
        <label><span className="rt-der-k">BS / crew</span>{num(bs, setBs, { max: 100 })}</label>
        <label><span className="rt-der-k">Lock DoS</span>{num(lockDoS, setLockDoS)}</label>
        <label><span className="rt-der-k">Spirit DoS</span>{num(spiritDoS, setSpiritDoS)}</label>
      </div>

      {hit && (
        hit.canFire
          ? <TargetNumber total={hit.target} base={hit.base} parts={hit.parts} band={hit.band} />
          : <div className="rt-warn"><p>Out of range: {weapon.name} reaches {weapon.range} VU.</p></div>
      )}
      {hit && hit.canFire && chartBlocks && (
        <div className="rt-warn">
          <p>
            {chartShot.blocked ? `${chartShot.blocked} is in the way.` : 'This weapon\u2019s mount cannot bear on the target.'}
            {' '}The void chart will not let it fire. Pick another weapon, or move or turn the ship on the chart.
          </p>
        </div>
      )}

      <div className="rt-btnrow">
        <button className="rt-btn" disabled={!canShoot} onClick={fire}>Fire</button>
        <button className="rt-btn ghost" disabled={!targetP} onClick={rollCritical}>Roll critical</button>
      </div>

      </>)}
      {gmTab === 'plan' && (() => {
        /* THE SHIP PLAN (shipplan.js): any ship in the fight, cut into its
           compartments, with what the criticals have done to each. Marking
           one here writes the ship's vitals the way a critical does, so the
           gunnery, the bridge and the plan all agree. */
        const ship = byId(planShipId) || ships[0] || null;
        if (!ship) return <p className="rt-vox-hint">No ships yet. The crew{'\u2019'}s ship appears once it has a hull on the Ship tab; add enemies on the Fleet tab.</p>;
        const hull = ship.player ? hullById(blueprint.hullId, bpWithCustom) : hullById(ship.hullId, usable);
        const parts = ship.player ? partsOfBlueprint(bpWithCustom) : partsOfNpc(ship, usable);
        const p = profileOf(ship);
        const name = p ? p.name : (ship.name || 'The ship');
        // The GM's own changes to the layout, kept with the ship itself.
        const edits = ship.player ? (blueprint && blueprint.plan) || null : ship.plan || null;
        const setEdits = (next) => {
          if (ship.player) setBlueprint((b) => ({ ...b, plan: next || undefined }));
          else setFleet(fleet.map((f) => (f.id === ship.id ? { ...f, plan: next || undefined } : f)));
        };
        const plan = hull ? shipPlan({ hull, parts, vitals: ship.vitals, edits }) : null;
        const partName = (id) => { const x = parts.find((q) => q.id === id); return x ? (x.category === 'weapon' ? x.name : labelOf(x)) : id; };
        const setStatus = (id, status) => {
          const cs = { ...((ship.vitals && ship.vitals.componentStatus) || {}) };
          if (status === 'working') delete cs[id]; else cs[id] = status;
          setVitals(ship.id, { componentStatus: cs });
          say({ kind: 'event', text: `${name}: ${partName(id)} marked ${status}.` });
        };
        const setFire = (id, on) => {
          const fires = ((ship.vitals && ship.vitals.fires) || []).filter((f) => f && f.location !== id);
          setVitals(ship.id, { fires: on ? [...fires, { id: `fire-${Date.now().toString(36)}`, location: id }] : fires });
          say({ kind: 'event', text: on ? `${name}: fire in the ${partName(id)}.` : `${name}: the fire in the ${partName(id)} is out.` });
        };
        const fires = (ship.vitals && ship.vitals.fires) || [];
        /* A compartment's own deck: found by its name in the library, made by
           the deck generator in the ground it is (compartmentdeck.js). */
        // Found by its name, or by the name it had before the GM renamed it.
        const deckOfRoom = (room) => (mapLib && mapLib.decks.find((dk) => dk.name === deckNameFor(name, room)
          || (room.defaultLabel && dk.name === deckNameFor(name, { label: room.defaultLabel })))) || null;
        const mapOf = (room) => {
          const kind = kindOf(room);
          const size = deckSizeFor(room);
          const ground = (MAP_THEMES.find((t) => t.id === kind.theme) || {}).name || kind.theme;
          return { deck: deckOfRoom(room), hint: `A battle-map deck of it on the ${ground}, about ${size.cols}\u00d7${size.rows} squares, dressed for what it is.` };
        };
        const mapRoom = async (room) => {
          if (!mapLib) return;
          const have = deckOfRoom(room);
          if (have) {
            /* The deck it already has, brought into the state the plan gives
               the compartment now: a fire marked since is burning on it, a
               repair takes the wreckage up (shipstate.js). Untouched when the
               plan has not changed since it was last opened. */
            const map = await mapLib.fetch(have.id);
            if (map) {
              const st = syncCompartment(map, room, { shipName: name });
              if (st.changed) {
                mapLib.putMany([{ id: have.id, name: have.name, map: st.map }]);
                const said = describeLaid(st.laid, st.taken);
                if (said) say({ kind: 'event', text: `${have.name}: ${said}.` });
              }
            }
            if (await mapLib.open(have.id)) setGmTab('map');
            return;
          }
          const made = compartmentDeck(room, { shipName: name });
          mapLib.createFrom({ name: made.name, map: made.map });
          setGmTab('map');
          const laid = describeLaid(made.laid);
          say({ kind: 'event', text: `${made.name}: mapped, ${made.cols}\u00d7${made.rows} squares.${laid ? ' ' + laid + '.' : ''}` });
        };
        /* THE WHOLE SHIP, LINKED (shiplinks.js): a deck for every compartment
           that has none, and on every deck the stairs, lifts, passages and
           shafts to the compartments it touches on the plan, each leading
           to that deck. Laid again, the old links are taken up first. */
        const linkWholeShip = async () => {
          if (!mapLib || !plan) return;
          const have = {};
          for (const room of plan.rooms) {
            const dk = deckOfRoom(room);
            if (!dk) continue;
            const map = await mapLib.fetch(dk.id);
            if (!map) { say({ kind: 'event', text: `${name}: the deck for the ${room.label} could not be read, so nothing was linked. Try again once it opens.` }); return; }
            have[room.key] = { id: dk.id, name: dk.name, map };
          }
          const r = linkShip(plan, { shipName: name, have });
          mapLib.putMany(r.decks.map((dk) => ({ id: dk.id, name: dk.name, map: dk.map })));
          const made = r.decks.filter((dk) => dk.made).length;
          say({ kind: 'event', text: `${name}: ${describeShipLinks(r.plan)}.`
            + (made ? ` ${made} new deck${made === 1 ? '' : 's'} in the library.` : '')
            + ' Every deck\u2019s stairs, lifts and passages lead to the compartment beside it.'
            + (r.midship ? ` A boarding party lands mid-ship, on the ${r.midship.label}.` : '') });
        };
        return (<>
          <div className="rt-sechead">
            <h4>Ship plan</h4>
            <label className="rt-shipsel">
              <span className="rt-shipsel-k">Ship</span>
              <select className="rt-sel" value={ship.id} aria-label="Ship to show" onChange={(e) => setPlanShipId(e.target.value)}>
                {ships.map((sh) => { const q = profileOf(sh); return <option key={sh.id} value={sh.id}>{q ? q.name : (sh.name || sh.id)}{sh.player ? ' (the crew\u2019s)' : ''}</option>; })}
              </select>
            </label>
          </div>
          {plan ? (<>
            <ShipPlan plan={plan} title={`${name}${hull && hull.name !== name ? ` \u00b7 ${hull.name}` : ''}`} editable onStatus={setStatus} onFire={setFire}
              mapOf={mapLib ? mapOf : null} onMap={mapLib ? mapRoom : null} edits={edits} onEdits={setEdits} />
            {mapLib && (
              <div className="rt-btnrow">
                <button type="button" className="rt-btn ghost" onClick={linkWholeShip}
                  title="A battle-map deck for every compartment, and on each the stairs, lifts and bulkhead passages to the ones it touches on the plan: a maintenance shaft wherever one stair would be the only way, an express lift from the bridge to the holds, a one-way drop chute from the gun decks, and the ship's ways in mid-ship on the spine.">
                  Map the whole ship, linked
                </button>
              </div>
            )}
            {fires.length > 0 && (
              <div className="rt-btnrow">
                <button type="button" className="rt-btn ghost" onClick={() => { setVitals(ship.id, { fires: [] }); say({ kind: 'event', text: `${name}: every fire aboard is out.` }); }}>
                  Put out every fire aboard
                </button>
              </div>
            )}
            <p className="rt-vox-hint">
              Criticals land here: a component damaged or destroyed, the drive taken offline, a fire where it starts.
              Mark a compartment by hand when the table decides something the dice did not.
            </p>
          </>) : <p className="rt-vox-hint">{ship.player ? 'The crew\u2019s ship has no hull yet: choose one on the Ship tab.' : 'This ship\u2019s hull is not in the catalogue.'}</p>}
        </>);
      })()}
      {gmTab === 'voidmap' && (<>
        <VoidPanel
          voidState={combat.void}
          onVoidState={(next) => setCombat((c) => ({ ...c, void: next }))}
          roster={voidRoster}
          system={system} setSystem={setSystem}
          windowOpen={voidWindow} windowErr={voidWindowErr}
          sharedTools={sharedVoidTools} controls={voidControls} setControls={setVoidControls}
          onWindow={() => { setVoidWindowErr(''); setVoidWindow(true); }}
          gunnery={gunSurface(gun)} library={voidLib}
          onUseShot={(shot) => { gun.loadShot(shot); setVoidShot({ ...shot, at: Date.now() }); }}
          chartProps={{
            phase: PHASE_LABELS[combat.phase], onAdvance: advance,
            onTriggers: triggerProps.onTriggers, cues: triggerProps.cues || [], handouts: triggerProps.handouts || [],
            onAddShip: addNpc, hulls: allHulls(usable).map((h) => ({ id: h.id, name: h.name, cls: h.cls })),
            onCrewHull: blueprint.hullId ? null : onCrewHull
          }}
        />
      </>)}
      {gmTab === 'events' && (<>
      {/* ---- events ---- */}
      <div className="rt-conds-h">Emit an event</div>
      <p className="rt-vox-hint">
        Applied to the ship's vitals here. Once the bridge is shared, this is
        the call that reaches the crew's terminals.
      </p>
      <label className="rt-shipsel">
        <span className="rt-shipsel-k">Event</span>
        <select className="rt-sel" value={eventId} onChange={(e) => setEventId(e.target.value)}>
          {GM_EVENTS.filter((e) => !['advance_phase', 'enemy_update'].includes(e.id)).map((e) => (
            <option key={e.id} value={e.id}>{e.name} — {e.note}</option>
          ))}
        </select>
      </label>
      <div className="rt-gmmods">
        <label><span className="rt-der-k">On ship</span>
          <select className="rt-sel" value={eventShip} onChange={(e) => setEventShip(e.target.value)}>
            {ships.map((s) => {
              const p = profileOf(s);
              return <option key={s.id} value={s.id}>{p ? p.name : s.id}</option>;
            })}
          </select>
        </label>
        <label><span className="rt-der-k">Amount</span>
          {/* Negative is meaningless to the damage-style events (they clamp
              it to zero internally) but is how a purge, an exorcism, or a
              faction losing favour is expressed for the signed ones below. */}
          {num(eventAmount, setEventAmount, { min: -100 })}
        </label>
      </div>
      <div className="rt-btnrow">
        <button className="rt-btn" onClick={emit}>Emit</button>
      </div>

      </>)}
      {gmTab === 'endeavours' && (<>
      {/* ---- the Endeavour journal ----
          Endeavour -> missions -> objectives. A combat objective can name a
          saved encounter, which is where the two halves of GM prep meet.
          See endeavours.js, including what is deliberately not modelled. */}
      {/* The action sits in the heading rather than beside the field. A
          trailing button stole 106px from the select, so this row's box
          stopped short of every other field on the panel and its dropdown
          chevron sat visibly out of line down the column. */}
      <div className="rt-sechead">
        <span className="rt-conds-h">Endeavours</span>
        {endeavours.length > 0 && (
          <button className="rt-opt" onClick={startEndeavour}>New</button>
        )}
      </div>
      {/* An empty library showed a dropdown with nothing to choose and a
          small New in the heading, which reads as a broken screen rather
          than an empty one. Nothing to pick means no picker. */}
      {endeavours.length === 0 ? (
        <>
          <p className="rt-vox-hint">
            Nothing planned yet. An Endeavour is the campaign itself: a few
            missions, each with objectives worth Achievement Points, and a
            Profit Factor reward when it is done.
          </p>
          <div className="rt-btnrow">
            <button className="rt-btn" onClick={startEndeavour}>
              Start an endeavour
            </button>
          </div>
        </>
      ) : (
        <select className="rt-sel rt-selwide" value={endId || ''}
          onChange={(e) => setEndId(e.target.value || null)}>
          <option value="">{'\u2014 pick an endeavour \u2014'}</option>
          {endeavours.map((e) => (
            <option key={e.id} value={e.id}>
              {endeavourName(e)} {'\u00B7'} {describeEndeavour(e)}
            </option>
          ))}
        </select>
      )}

      {journal && (() => {
        const prog = endeavourProgress(journal);
        return (
          <>
            <div className="rt-shiprow">
              <input className="rt-field" value={journal.name}
                onChange={(e) => putEndeavour({ ...journal, name: e.target.value })}
                placeholder="Name this endeavour" />
              <button className="rt-btn ghost" onClick={() => {
                saveEndeavours(endeavours.filter((e) => e.id !== journal.id));
                setEndId(null);
              }}>Delete</button>
            </div>

            <div className="rt-gmmods">
              <label><span className="rt-der-k">Status</span>
                <select className="rt-sel" value={journal.status}
                  onChange={(e) => putEndeavour({ ...journal, status: e.target.value })}>
                  {STATUSES.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}
                </select>
              </label>
              <label><span className="rt-der-k">Profit Factor on completion</span>
                {num(journal.profitFactorReward,
                  (v) => putEndeavour({ ...journal, profitFactorReward: v }))}
              </label>
              <label><span className="rt-der-k">AP modifier per objective</span>
                {num(journal.apModifier,
                  (v) => putEndeavour({ ...journal, apModifier: v }), { min: -500 })}
              </label>
            </div>
            {journal.apModifier !== 0 && (
              <p className="rt-vox-hint">
                Every objective below needs {journal.apModifier > 0 ? 'another ' : ''}
                {Math.abs(journal.apModifier)} Achievement Points
                {journal.apModifier > 0 ? '' : ' fewer'}
                {' \u2014 a ship with Finances in Arrears carries +50.'}
              </p>
            )}

            <div className="rt-gmvitals">
              <span>MISSIONS <b>{prog.doneMissions}/{prog.missions}</b></span>
              <span>OBJECTIVES <b>{prog.doneObjectives}/{prog.objectives}</b></span>
              {prog.target > 0 && (
                <span>ACHIEVEMENT <b>{prog.earned}/{prog.target}</b></span>
              )}
              {prog.complete && <span className="rt-vox">COMPLETE</span>}
            </div>

            {journal.missions.map((m) => {
              const mp = missionProgress(m, journal.apModifier);
              return (
                <div key={m.id} className="rt-sysout">
                  <div className="rt-shiprow">
                    <input className="rt-field" value={m.name}
                      onChange={(e) => editMission(m.id, (x) => ({ ...x, name: e.target.value }))}
                      placeholder="Mission" />
                    <button className="rt-btn ghost" onClick={() => putEndeavour({
                      ...journal, missions: journal.missions.filter((x) => x.id !== m.id)
                    })}>Drop</button>
                  </div>
                  <p className="rt-vox-hint">
                    {mp.done}/{mp.total} objectives
                    {mp.target > 0 ? ` \u00B7 ${mp.earned}/${mp.target} AP` : ''}
                    {mp.complete ? ' \u00B7 complete' : ''}
                  </p>

                  {m.objectives.length > 0 && (
                    <ul className="rt-list">
                      {m.objectives.map((o) => {
                        const done = objectiveComplete(o, journal.apModifier);
                        const target = objectiveTarget(o, journal.apModifier);
                        const enc = o.encounterId
                          ? encounters.find((x) => x.id === o.encounterId) : null;
                        return (
                          <li key={o.id} className={'rt-entry' + (done ? ' rt-gmdead' : '')}>
                            <span className="rt-entry-t">
                              {(kindById(o.kind) || {}).name} {'\u00B7'} {objectiveName(o)}
                            </span>
                            <span className="rt-entry-c">
                              {target > 0 ? `${o.earned}/${target} AP` : 'no points set'}
                            </span>
                            <div className="rt-entry-d">
                              <div className="rt-gmmods">
                                <label><span className="rt-der-k">Name</span>
                                  <input className="rt-field" value={o.name}
                                    onChange={(e) => editObjective(m.id, o.id,
                                      (x) => ({ ...x, name: e.target.value }))} />
                                </label>
                                <label><span className="rt-der-k">Kind</span>
                                  <select className="rt-sel" value={o.kind}
                                    onChange={(e) => editObjective(m.id, o.id,
                                      (x) => ({ ...x, kind: e.target.value }))}>
                                    {OBJECTIVE_KINDS.map((k) => (
                                      <option key={k.id} value={k.id}>{k.name}</option>
                                    ))}
                                  </select>
                                </label>
                                <label><span className="rt-der-k">Worth</span>
                                  {num(o.achievementPoints, (v) => editObjective(m.id, o.id,
                                    (x) => ({ ...x, achievementPoints: v })), { max: 9999 })}
                                </label>
                                <label><span className="rt-der-k">Earned</span>
                                  {num(o.earned, (v) => editObjective(m.id, o.id,
                                    (x) => ({ ...x, earned: v })), { max: 9999 })}
                                </label>
                              </div>
                              {o.kind === 'combat' && (
                                <label className="rt-shipsel">
                                  <span className="rt-shipsel-k">Encounter</span>
                                  <select className="rt-sel" value={o.encounterId || ''}
                                    onChange={(e) => editObjective(m.id, o.id,
                                      (x) => ({ ...x, encounterId: e.target.value || null }))}>
                                    <option value="">{'\u2014 none \u2014'}</option>
                                    {encounters.map((x) => (
                                      <option key={x.id} value={x.id}>{x.name}</option>
                                    ))}
                                  </select>
                                </label>
                              )}
                              {enc && (
                                <p className="rt-entry-s">
                                  {describeEncounter(enc)}
                                  {' \u00B7 '}
                                  <button className="rt-opt" onClick={() => {
                                    setEncId(enc.id);
                                    setPushing('');
                                  }}>open it</button>
                                </p>
                              )}
                              <label className="rt-gmevade">
                                <input type="checkbox" checked={o.done}
                                  onChange={(e) => editObjective(m.id, o.id,
                                    (x) => ({ ...x, done: e.target.checked }))} />
                                done
                              </label>
                              {/* Stripped on the server before the journal
                                  reaches a player — see redactEndeavour. */}
                              <label className="rt-gmevade">
                                <input type="checkbox" checked={o.hidden}
                                  onChange={(e) => editObjective(m.id, o.id,
                                    (x) => ({ ...x, hidden: e.target.checked }))} />
                                hidden from the party
                              </label>
                              <button className="rt-rm" onClick={() => editMission(m.id,
                                (x) => ({ ...x, objectives: x.objectives.filter((y) => y.id !== o.id) }))}
                                aria-label={'Remove ' + objectiveName(o)}>&times;</button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <div className="rt-btnrow">
                    <button className="rt-opt" onClick={() => editMission(m.id, (x) => ({
                      ...x, objectives: [...x.objectives, newObjective('other', 'New objective')]
                    }))}>Add an objective</button>
                  </div>
                </div>
              );
            })}

            <div className="rt-btnrow">
              <button className="rt-btn" onClick={() => putEndeavour({
                ...journal,
                missions: [...journal.missions,
                  newMission('Mission ' + (journal.missions.length + 1))]
              })}>Add a mission</button>
              <button className="rt-btn ghost" disabled={!bridgeCode}
                onClick={publishEndeavour}>Publish to the table</button>
              {published && <span className="rt-vox-hint">{published}</span>}
            </div>
            <p className="rt-vox-hint">
              {bridgeCode
                ? 'The party reads this one in their own panel. Objectives '
                  + 'marked hidden never leave this machine.'
                : 'Open a bridge to publish this to the table.'}
            </p>

            {/* The campaign between fights: scenario and secret sub-plots,
                the session log with its XP suggestion, and downtime. */}
            <CampaignPanel code={bridgeCode} journal={journal}
              editMission={editMission} putEndeavour={putEndeavour} />

            {/* An Inquisition campaign: the patron, Subtlety, briefings and
                each mission's debriefing. See patrons.js. */}
            <DebriefPanel journal={journal} endeavours={endeavours}
              editMission={editMission} putEndeavour={putEndeavour} />

            {/* The evening in scenes: decks, charts, handouts and sounds in
                order, run from the bar at the top. See scenes.js. */}
            <ScenesPanel journal={journal} editMission={editMission} sources={sceneSources}
              running={tonight && tonight.endId === journal.id ? tonight : null}
              onRun={(mid, i) => runScene(journal.id, mid, i)} />

            {/* What the party finds by working things on the decks: put up
                over the map when they do. See maphandouts.js. */}
            <MapHandoutsPanel journal={journal} editMission={editMission} decks={decks} loadDeck={loadDeck} />
          </>
        );
      })()}

      </>)}
      {gmTab === 'encounters' && (<>
      {/* ---- the encounter builder ----
          A fight assembled before play and weighed against the party, rather
          than spawned a hostile at a time once everyone is already rolling.
          Saved in the homebrew library; see encounters.js. */}
      <div className="rt-sechead">
        <span className="rt-conds-h">Encounters</span>
        {encounters.length > 0 && (
          <button className="rt-opt" onClick={startEncounter}>New</button>
        )}
      </div>
      <p className="rt-vox-hint">
        Character combat: Weapon and Ballistic Skill, at ranges in metres.
        Build a fight here, then push it to the board from the BRIDGE.
      </p>
      {encounters.length === 0 ? (
        <>
          <p className="rt-vox-hint">
            Nothing prepared yet. Build one and it is weighed against the
            party as you fill it, so you know what you are about to throw at
            them before they meet it.
          </p>
          <div className="rt-btnrow">
            <button className="rt-btn" onClick={startEncounter}>
              Build an encounter
            </button>
          </div>
        </>
      ) : (
        <select className="rt-sel rt-selwide" value={encId || ''}
          onChange={(e) => { setEncId(e.target.value || null); setPushing(''); }}>
          <option value="">{'\u2014 pick an encounter \u2014'}</option>
          {encounters.map((e) => (
            <option key={e.id} value={e.id}>{e.name} {'\u00B7'} {describeEncounter(e)}</option>
          ))}
        </select>
      )}

      {system && draftsFromSystem(system).length > 0 && (
        <>
          <p className="rt-vox-hint">
            The system you rolled names places something lives in. Pick one
            and it arrives stocked {'\u2014'} a rolled warband with a leader,
            yours to cut down or build on:
          </p>
          <ul className="rt-addl">
            {draftsFromSystem(system).map((dft) => (
              <li key={dft.id}>
                <button className="rt-addi" onClick={() => {
                  // Stocked on the way in: the point of a draft is a fight
                  // you did not have to assemble. Everything in it can be
                  // dropped or added to afterwards.
                  const stocked = stockDraft(dft);
                  saveEncounters([...encounters, stocked]);
                  setEncId(stocked.id);
                  if (dft.suggest) {
                    setEncTier(dft.suggest.tierId || 'heavy');
                    setEncOrigin(dft.suggest.originId || '');
                  }
                  setPushing('');
                }}>{dft.name}</button>
              </li>
            ))}
          </ul>
        </>
      )}

      {editing && (
        <>
          <div className="rt-shiprow">
            <input className="rt-field" value={editing.name}
              onChange={(e) => upsert({ ...editing, name: e.target.value })}
              placeholder="Name this encounter" />
            <button className="rt-btn ghost" onClick={() => {
              saveEncounters(encounters.filter((e) => e.id !== editing.id));
              setEncId(null);
            }}>Delete</button>
          </div>
          {editing.note && <p className="rt-vox-hint">{editing.note}</p>}

          {/* difficulty */}
          <div className="rt-gmvitals">
            <span>THREAT <b>{encDifficulty ? encDifficulty.threat : 0}</b></span>
            <span>PARTY <b>{encDifficulty ? encDifficulty.party : 0}</b></span>
            {encDifficulty && encDifficulty.band && (
              <span className={encDifficulty.band.id === 'deadly' ? 'rt-corrhot' : ''}>
                {encDifficulty.band.name.toUpperCase()}
                {' '}<b>{encDifficulty.ratio.toFixed(2)}{'\u00D7'}</b>
              </span>
            )}
          </div>
          {encDifficulty && encDifficulty.band && (
            <p className="rt-vox-hint">{encDifficulty.band.note}</p>
          )}
          {encDifficulty && !encDifficulty.band && (
            <p className="rt-warn">
              {encDifficulty.unweighed && !encDifficulty.threat
                ? 'Nothing here is statted yet, so there is no weighing it.'
                : 'Nobody to weigh this against yet.'}
            </p>
          )}
          {/* Anything with no numbers on it — a placeholder from the page
              index, or a bestiary entry the sources leave blank — is left
              out of the reckoning above rather than counted as the one Wound
              it was created with. Saying so matters: a band that silently
              ignored half the fight would read as an answer. */}
          {encDifficulty && encDifficulty.unweighed > 0 && encDifficulty.threat > 0 && (
            <p className="rt-warn">
              {encDifficulty.unweighed} of these carry no numbers and are
              yours to adjudicate, so the band above counts only the rest.
              Fill them in to weigh the whole fight.
            </p>
          )}
          {Object.keys((combat && combat.playerVitals) || {}).length === 0 && (
            <div className="rt-gmmods">
              <label><span className="rt-der-k">Assume a party of</span>
                {num(assumedParty, setAssumedParty, { max: 12 })}
              </label>
              <span className="rt-vox-hint">
                Once the table is aboard, their published Wounds are used instead.
              </span>
            </div>
          )}

          {/* the hostiles */}
          {editing.hostiles.length === 0 ? (
            <p className="rt-vox-hint">Nothing in it yet.</p>
          ) : (
            <ul className="rt-list">
              {editing.hostiles.map((h, i) => (
                <li key={i} className="rt-entry">
                  <span className="rt-entry-t">{h.name}</span>
                  <span className="rt-entry-c">
                    {h.max} Wounds {'\u00B7'} weight {hostileWeight(h)}
                  </span>
                  {h.weapon && (
                    <div className="rt-entry-d"><WeaponLine label={h.weapon} /></div>
                  )}
                  {h.note && (
                    <div className="rt-entry-d">
                      <p className="rt-entry-s">
                        {h.note}{h.custom ? ' \u2014 numbers to be filled in from the book' : ''}
                      </p>
                    </div>
                  )}
                  <button className="rt-rm" onClick={() => dropHostile(i)}
                    aria-label={'Remove ' + h.name}>&times;</button>
                </li>
              ))}
            </ul>
          )}

          {/* adding to it */}
          <div className="rt-gmmods">
            <label><span className="rt-der-k">Tier</span>
              <select className="rt-sel" value={encTier}
                onChange={(e) => setEncTier(e.target.value)}>
                <option value="">{'\u2014 roll \u2014'}</option>
                {THREAT_TIERS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <label><span className="rt-der-k">Origin</span>
              <select className="rt-sel" value={encOrigin}
                onChange={(e) => setEncOrigin(e.target.value)}>
                <option value="">{'\u2014 roll \u2014'}</option>
                {ORIGINS.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </label>
          </div>
          <div className="rt-btnrow">
            <button className="rt-btn"
              disabled={editing.hostiles.length >= MAX_HOSTILES}
              onClick={() => addHostile(rollNpc({
                tierId: encTier || null, originId: encOrigin || null
              }))}>Roll one in</button>
            <button className="rt-btn ghost"
              disabled={editing.hostiles.length + 3 > MAX_HOSTILES}
              onClick={() => {
                const rolled = Array.from({ length: 3 }, () => readHostile(rollNpc({
                  tierId: encTier || null, originId: encOrigin || null
                })));
                upsert({ ...editing, hostiles: [...editing.hostiles, ...rolled] });
              }}>Roll three</button>
          </div>

          {/* ---- the page index ----
              294 creatures from across the Rogue Trader line, as a lookup.
              It carries no numbers on purpose: the source is an index of
              book and page references, so an entry says where a creature is
              printed and arrives on the board as a named placeholder for
              the GM to fill in from the page. See bestiaryindex.js. */}
          <div className="rt-conds-h">Look one up</div>
          <div className="rt-gmmods">
            <label><span className="rt-der-k">Search</span>
              <input className="rt-field" value={lookup}
                onChange={(e) => setLookup(e.target.value)}
                placeholder="Name or affiliation \u2014 rak'gol, eldar, ork\u2026" />
            </label>
            <label><span className="rt-der-k">Type</span>
              <select className="rt-sel" value={lookupType}
                onChange={(e) => setLookupType(e.target.value)}>
                <option value="">{'\u2014 any \u2014'}</option>
                {BESTIARY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
          </div>
          {(lookup.trim() || lookupType) && (() => {
            const hits = searchBestiary(lookup, { type: lookupType || null, limit: 12 });
            if (!hits.length) return <p className="rt-vox-hint">Nothing by that name.</p>;
            return (
              <ul className="rt-list">
                {hits.map((e) => (
                  <li key={e.name} className="rt-entry">
                    <span className="rt-entry-t">{e.name}</span>
                    <span className="rt-entry-c">{e.type} {'\u00B7'} {e.affiliation}</span>
                    <div className="rt-entry-d">
                      <p className="rt-entry-s">{citation(e)}</p>
                      <button className="rt-opt"
                        disabled={!editing || editing.hostiles.length >= MAX_HOSTILES}
                        onClick={() => addHostile(indexToNpc(e.name))}>
                        {editing ? 'Add as a placeholder' : 'Pick an encounter first'}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            );
          })()}
          <p className="rt-vox-hint">
            A lookup, not a stat block {'\u2014'} the source indexes where each
            creature is printed, so one added here arrives named and cited
            with its numbers left for you to type in from the book.
          </p>

          <label className="rt-shipsel">
            <span className="rt-shipsel-k">Or a named antagonist</span>
            <select className="rt-sel" value={encBestiary}
              onChange={(e) => setEncBestiary(e.target.value)}>
              <option value="">{'\u2014 pick one \u2014'}</option>
              {BESTIARY_GROUPS.map((g) => (
                <optgroup key={g.id} label={g.name}>
                  {byGroup(g.id).map((b) => (
                    <option key={b.name} value={b.name}>{pickerLabel(b)}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <div className="rt-btnrow">
            <button className="rt-btn ghost" disabled={!encBestiary}
              onClick={() => addHostile(bestiaryToNpc(encBestiary))}>Add to the encounter</button>
          </div>

          <InquisitionCard onAdd={addHostile} canAdd={Boolean(editing)} />

          {/* onto the board */}
          <div className="rt-btnrow">
            <button className="rt-btn"
              disabled={!bridgeCode || editing.hostiles.length === 0}
              onClick={pushEncounter}>
              Push to the board
            </button>
            {pushing && <span className="rt-vox-hint">{pushing}</span>}
          </div>
          {!bridgeCode && (
            <p className="rt-vox-hint">
              Open a bridge to push an encounter onto the board.
            </p>
          )}
        </>
      )}

      </>)}
      {gmTab === 'map' && (<>
        <div className="rt-sechead">
          <h4>Boarding map</h4>
          <div className="rt-ks-btns">
            {/* The frame straightened for a projector at a slant. Only with the
                window open: it is that window that is warped, and the frame is
                lined up by watching it on the table. */}
            {mapWindow && (
              <button type="button" className={'rt-btn ghost' + (keystoneOpen ? ' on' : '')}
                aria-pressed={keystoneOpen}
                onClick={() => setKeystoneOpen((v) => !v)}
                title="Straighten the projected frame: drag its corners onto the table's">
                Keystone
              </button>
            )}
            <button type="button" className="rt-btn"
              onClick={() => { setMapErr(''); setMapWindow(true); }}
              disabled={mapWindow}>
              {mapWindow ? 'Running in its own window' : 'Open in its own window'}
            </button>
          </div>
        </div>
        {mapWindow && keystoneOpen && <KeystonePanel onClose={() => setKeystoneOpen(false)} />}
        {mapErr ? <p className="rt-warn">{mapErr}</p> : null}
        {groundErr ? <p className="rt-warn">{groundErr}</p> : null}
        {deckErr ? <p className="rt-warn">{deckErr}</p> : null}
        {moveNote ? <p className="rt-bm-hint" role="status">{moveNote}</p> : null}

        {/* A deck is built between sessions and played later, so the library
            and the live map are two different things: designing is done with
            the fog off and every square in view, and publishing is what turns
            a drawing into a game. */}
        <div className="rt-bm-bar">
          <button type="button"
            className={'rt-btn rt-bm-mode' + (mapView === 'design' ? ' on' : '')}
            onClick={() => setMapView('design')}>Design</button>
          <button type="button"
            className={'rt-btn rt-bm-mode' + (mapView === 'live' ? ' on' : '')}
            onClick={() => setMapView('live')}>In play</button>
          {mapLib && (
            <button type="button" className={'rt-btn rt-bm-mode' + (mapLibOpen ? ' on' : '')}
              title="Every saved deck and environment: open, play, rename, copy, delete, save as a file, import"
              onClick={() => setMapLibOpen((v) => !v)}>Library ({decks.length + grounds.length})</button>
          )}
          {mapView === 'design' ? (<>
            <select className="rt-sel" value={deckId || ''}
              onChange={(e) => openDeck(e.target.value || null)}>
              <option value="">{'\u2014 pick a deck \u2014'}</option>
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {(d.name || 'Untitled deck') + (deckSizeOf(d) ? ` (${deckSizeOf(d)})` : '')}
                </option>
              ))}
            </select>
            <button type="button" className="rt-btn" onClick={createDeck}>New deck</button>
            {deck && (<>
              <input className="rt-field" value={deck.name}
                placeholder="Name this deck"
                onChange={(e) => renameDeck(deck.id, e.target.value)} />
              <button type="button" className="rt-btn" disabled={!deck.map} onClick={() => {
                setBattleMap(publishMap(deck));
                setMapView('live');
              }}>Publish for play</button>
              {deck.map && !deck.map.start && (
                <span className="rt-bm-hint" title="Choose one with the flag tool, in the map's toolbar">
                  No starting room chosen: it will open dark.
                </span>
              )}
              {/* Asks first: this is a whole deck's drawing, there is no undo
                  for the library, and the button sits one square away from
                  Publish for play. */}
              <button type="button" className="rt-btn ghost" onClick={() => {
                const name = deck.name || 'Untitled deck';
                if (!window.confirm(
                  `Delete the saved deck \u201c${name}\u201d? This cannot be undone.`)) return;
                deleteDeck(deck.id);
              }}
                title="Remove this deck from your library for good">Delete deck</button>
            </>)}
          </>) : (
            <span className="rt-bm-hint">
              {battleMap.fog
                ? 'Fog is on. Click a door to open it and light what it joins, reveal a room by hand with the fog tool, and sweep with an auspex to ping contacts.'
                : 'No deck published yet \u2014 publish one from Design, or build here directly.'}
            </span>
          )}
        </div>

        {mapLib && (mapLibOpen || (mapView === 'design' && !deck)) && (
          <div className="rt-bm-gen">
            <MapLibrary lib={mapLib} liveMap={activeMap}
              onUseGround={(id) => setActiveMap({ ...activeMap, theme: id, customTexture: null })}
              onClose={mapLibOpen ? () => setMapLibOpen(false) : null} />
          </div>
        )}

        {mapView === 'design' && !deck ? (
          !mapLib && (
            <p className="rt-bm-hint">
              Pick a deck to work on, or start a new one. Decks live in your own library
              and nothing in them reaches the table until you publish.
            </p>
          )
        ) : mapWindow ? (<>
          <div className="rt-bm-bar">
            <p className="rt-bm-hint" style={{ flex: '1 1 auto' }}>
              The map is running in a second window so the dashboard and bridge data stay
              here while you run the encounter. Closing that window brings it back.
            </p>
            {/* The tools, on the GM's own screen, while the only map is on the
                projector. Offered rather than always on: it is a second row of
                toolbars the GM may not want, and the map window has its own. */}
            <button type="button" className={'rt-btn' + (mapControls ? ' on' : '')}
              onClick={() => setMapControls((v) => !v)}
              title="The map's tools here, with no second map: pick a tool, set its options, and the projected map obeys">
              {mapControls ? 'Hide the controls' : 'Show the controls here'}
            </button>
          </div>
          {mapControls && (
            <BattleMap
              controlsOnly
              {...triggerProps}
              shared={sharedMapTools}
              map={activeMap}
              onChange={setActiveMap}
              historyKey={activeMapKey}
              encounters={encounters}
              customThemes={grounds}
              onSaveTheme={onSaveGround}
              onNeedTexture={onNeedGroundTexture}
              library={mapLib}
              crew={printCrew}
            />
          )}
        </>) : (
          // The same map and the same writer the window uses, so a column
          // added in one place is there in the other.
          <BattleMap
            // The same selection the window's copy uses, so popping the map
            // out does not land the GM on a different tool than they left.
            {...triggerProps}
            shared={sharedMapTools}
            map={activeMap}
            onChange={setActiveMap}
            historyKey={activeMapKey}
            encounters={encounters}
            customThemes={grounds}
            onSaveTheme={onSaveGround}
            onNeedTexture={onNeedGroundTexture}
            library={mapLib}
            crew={printCrew}
          />
        )}
      </>)}

      {gmTab === 'handouts' && (
        <HandoutsPanel homebrew={homebrew} setHomebrew={setHomebrew} bridgeCode={bridgeCode}
          showing={tableHandout ? tableHandout.id : null}
          onShow={(h) => setTableHandout(h)} onHide={() => setTableHandout(null)} />
      )}

      {gmTab === 'sound' && <AmbiencePanel />}

      {gmTab === 'systems' && (<>
      {/* ---- the system generator ----
          Stars of Inequity's system generation: the star decides which zones
          are rich and which are starved, and the zone a world lands in
          reaches all the way down into its air and its climate. Rolled on
          the GM's own screen like everything else here — nothing reaches the
          table until it is pushed. */}
      <div className="rt-conds-h">Roll a star system</div>
      <p className="rt-vox-hint">
        A whole system from its star outward: features, zones, and every world
        in detail. Nothing here touches the shared bridge.
      </p>
      <div className="rt-btnrow">
        <button className="rt-btn" onClick={() => setSystem(rollSystem())}>
          Roll a system
        </button>
        {system && (
          <button className="rt-btn ghost" onClick={() => setSystem(null)}>Clear</button>
        )}
      </div>

      {system && (
        <div className="rt-sysout">
          <div className="rt-gmvitals">
            <span>STAR <b>{system.star.type.name}</b></span>
            <span>{describeSystem(system)}</span>
          </div>
          {system.star.detail && <p className="rt-vox-hint">{system.star.detail}</p>}

          <ul className="rt-list">
            {system.features.map((f) => (
              <li key={f.id} className="rt-entry">
                <span className="rt-entry-t">{f.name}</span>
                <div className="rt-entry-d"><p>{f.note}</p></div>
              </li>
            ))}
          </ul>

          {system.zones.map((z) => (
            <div key={z.id}>
              <div className="rt-conds-h">
                {z.name}
                {z.size !== 'normal' ? ' \u00B7 ' + z.size : ''}
              </div>
              {z.elements.length === 0 ? (
                <p className="rt-vox-hint">Empty and barren.</p>
              ) : (
                <ul className="rt-list">
                  {z.elements.map((e, i) => (
                    <li key={i} className="rt-entry">
                      <span className="rt-entry-t">
                        {e.name}
                        {e.intensity > 1 ? ' \u00D7' + e.intensity : ''}
                        {e.homeworld ? ' \u2014 homeworld' : ''}
                      </span>
                      {!['radiation_bursts', 'solar_flares'].includes(e.id) && (
                        <button type="button" className="rt-btn ghost" style={{ marginLeft: 8 }}
                          title="Build a void chart around this and put the fleet on it"
                          onClick={() => chartIt(z.id, i)}>Chart it</button>
                      )}
                      {e.kind === 'site' && e.site && (
                        <>
                          <span className="rt-entry-c">
                            {e.site.origin.name}
                            {e.site.hulks
                              ? ` \u00B7 ${e.site.hulks.length} hulks, ${e.site.salvageable} salvageable`
                              : ` \u00B7 Armour ${e.site.armour}, Hull ${e.site.hullIntegrity}`}
                          </span>
                          <div className="rt-entry-d">
                            {e.site.hulks && (
                              <p>
                                {[...new Set(e.site.hulks.map((h) => h.species.name))].join(', ')}
                              </p>
                            )}
                            {e.site.finds.length === 0 ? (
                              <p>Nothing left worth taking.</p>
                            ) : (
                              <p>
                                {e.site.finds.length} find{e.site.finds.length === 1 ? '' : 's'}
                                {' \u00B7 '}
                                {[...new Set(e.site.finds.map((f) => f.name))].join(' and ')}
                                {' \u00B7 '}
                                {e.site.finds.reduce((n, f) => n + f.abundance, 0)} total abundance
                              </p>
                            )}
                          </div>
                        </>
                      )}
                      {e.kind === 'planet' && (
                        <>
                          <span className="rt-entry-c">{describePlanet(e.planet)}</span>
                          <div className="rt-entry-d">
                            <p>
                              {e.planet.gravity.name}
                              {e.planet.landmasses
                                ? ` \u00B7 ${e.planet.landmasses.continents} continents, ${e.planet.landmasses.islands} islands`
                                : ' \u00B7 no landmasses'}
                              {e.planet.territories
                                ? ` \u00B7 ${e.planet.territories} territor${e.planet.territories === 1 ? 'y' : 'ies'}`
                                : ''}
                            </p>
                            <p>
                              {e.planet.resources.minerals} mineral
                              {e.planet.resources.minerals === 1 ? '' : 's'}
                              {' \u00B7 '}{e.planet.resources.organics} organic
                              {e.planet.resources.organics === 1 ? '' : 's'}
                              {e.planet.resources.exotic ? ' \u00B7 exotic materials' : ''}
                              {e.planet.orbitalFeatures.length
                                ? ' \u00B7 ' + e.planet.orbitalFeatures.map((o) => o.name).join(', ')
                                : ''}
                            </p>
                            {e.planet.resources.caches.map((c, ci) => (
                              <p key={ci}>
                                {c.name}{c.abundance ? ` (abundance ${c.abundance})` : ''}
                              </p>
                            ))}
                            {e.planet.inhabitants && (
                              <p><b>Inhabited</b> {'\u2014'} {e.planet.inhabitants.name}</p>
                            )}
                          </div>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      </>)}
      </div>
      {/* ---- log ---- */}
      {log.length > 0 && (
        <>
          <div className="rt-conds-h">Log</div>
          <ul className="rt-gmlog">
            {log.map((l) => <li key={l.key} className={'rt-gmline ' + l.kind}>{l.text}</li>)}
          </ul>
        </>
      )}
    </dialog>
  );
}


/* ------------------------------ HOMEBREW EDITOR ------------------------------
   Define a hull or a component for the table. Validated as you type and
   refused while it is wrong, because an unvalidated definition does not fail
   loudly — it quietly makes every ship that uses it wrong.

   Kept deliberately plain: number fields and a mount picker, no wizard. */

const BLANK_HULL = {
  id: '', name: '', cls: 'Light Cruiser', speed: 6, manoeuvre: 10, detection: 15,
  armour: 18, hullIntegrity: 50, turrets: 1, space: 50, sp: 45,
  slots: ['prow', 'port', 'starboard'], source: 'Homebrew'
};

const BLANK_COMPONENT = {
  id: '', name: '', category: 'weapon', power: -4, space: 2, sp: 1,
  weaponClass: 'macro', str: 3, damageDice: 1, damageBonus: 2, crit: 5, range: 6,
  note: ''
};

function HomebrewEditor({ homebrew, setHomebrew, err, cloud, note = '', leftCount = 0, onPutBack, onClose }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    const el = dialogRef.current;
    if (el && !el.open) el.showModal();
  }, []);
  const close = () => dialogRef.current && dialogRef.current.close();

  const [kind, setKind] = useState('hull');
  const [hull, setHull] = useState(BLANK_HULL);
  const [comp, setComp] = useState(BLANK_COMPONENT);

  const draft = kind === 'hull' ? hull : comp;
  const setDraft = kind === 'hull' ? setHull : setComp;
  const errors = kind === 'hull' ? validateHull(hull) : validateComponent(comp);

  const add = () => {
    if (errors.length) return;
    const key = kind === 'hull' ? 'hulls' : 'components';
    setHomebrew({ ...homebrew, [key]: [...(homebrew[key] || []), draft] });
    setDraft(kind === 'hull' ? BLANK_HULL : BLANK_COMPONENT);
  };

  const drop = (key, id) => setHomebrew({
    ...homebrew, [key]: (homebrew[key] || []).filter((x) => x.id !== id)
  });

  const num = (field, label, opts = {}) => (
    <label className="rt-brewfield">
      <span className="rt-der-k">{label}</span>
      <input className="rt-field rt-numin" type="number" value={draft[field] ?? 0}
        min={opts.min} step={opts.step ?? 1}
        onChange={(e) => setDraft({ ...draft, [field]: parseInt(e.target.value, 10) || 0 })} />
    </label>
  );

  const text = (field, label, placeholder) => (
    <label className="rt-brewfield wide">
      <span className="rt-der-k">{label}</span>
      <input className="rt-field" value={draft[field] ?? ''} placeholder={placeholder}
        onChange={(e) => setDraft({ ...draft, [field]: e.target.value })} />
    </label>
  );

  const toggleSlot = (slot) => {
    const slots = hull.slots || [];
    // Clicking a mount adds one; clicking it again removes one. A hull may
    // carry several of the same mount, which is why this counts rather than
    // toggles a set.
    setHull({ ...hull, slots: slots.includes(slot)
      ? slots.filter((s, i) => i !== slots.indexOf(slot))
      : [...slots, slot] });
  };

  return (
    <dialog ref={dialogRef} className="rt-framer rt-ship" onClose={onClose}
      aria-label="Homebrew">
      <div className="rt-framer-h">
        <span className="rt-framer-t">Homebrew</span>
        <button className="rt-close" onClick={close} aria-label="Close">&times;</button>
      </div>

      {err && <div className="rt-warn"><p>{err}</p></div>}
      {note && (
        <div className="rt-note" role="status">
          <p>{note}</p>
          {leftCount > 0 && <button type="button" className="rt-opt" onClick={onPutBack}>Put {leftCount === 1 ? 'it' : 'them'} back</button>}
        </div>
      )}

      <p className="rt-vox-hint">
        Hulls and components of your own. They appear alongside the built-ins
        everywhere, and travel with any ship that uses them {'\u2014'} a
        homebrew ship pushed to the bridge arrives complete.
        {' '}
        {cloud
          ? 'Saved to your account, so they follow you to any device.'
          : 'Saved in this browser only. Sign in to reach them elsewhere.'}
      </p>

      <div className="rt-opts">
        <button className={'rt-opt' + (kind === 'hull' ? ' on' : '')}
          onClick={() => setKind('hull')}>Hull</button>
        <button className={'rt-opt' + (kind === 'component' ? ' on' : '')}
          onClick={() => setKind('component')}>Component</button>
      </div>

      <div className="rt-brewgrid">
        {text('id', 'Id', kind === 'hull' ? 'hull-maekao' : 'weap-maekao-battery')}
        {text('name', 'Name', kind === 'hull' ? 'Ma\u2019Kao Pattern' : 'Ma\u2019Kao Battery')}

        {kind === 'hull' ? (
          <>
            <label className="rt-brewfield wide">
              <span className="rt-der-k">Class (sets target size)</span>
              <input className="rt-field" value={hull.cls}
                onChange={(e) => setHull({ ...hull, cls: e.target.value })}
                placeholder="Light Cruiser" />
            </label>
            {num('speed', 'Speed')}
            {num('manoeuvre', 'Manoeuvre')}
            {num('detection', 'Detection')}
            {num('armour', 'Armour', { min: 1 })}
            {num('hullIntegrity', 'Hull Integrity', { min: 1 })}
            {num('turrets', 'Turrets', { min: 0 })}
            {num('space', 'Space', { min: 1 })}
            {num('sp', 'Ship Points', { min: 1 })}
          </>
        ) : (
          <>
            <label className="rt-brewfield wide">
              <span className="rt-der-k">Category</span>
              <select className="rt-sel" value={comp.category}
                onChange={(e) => setComp({ ...comp, category: e.target.value })}>
                {ESSENTIAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{ESSENTIAL_LABELS[c]}</option>
                ))}
                <option value="weapon">Weapon</option>
                <option value="supplemental">Supplemental</option>
              </select>
            </label>
            {num('power', 'Power (negative draws)')}
            {num('space', 'Space', { min: 0 })}
            {num('sp', 'Ship Points', { min: 0 })}
            {comp.category === 'weapon' && (
              <>
                <label className="rt-brewfield wide">
                  <span className="rt-der-k">Weapon class</span>
                  <select className="rt-sel" value={comp.weaponClass}
                    onChange={(e) => setComp({ ...comp, weaponClass: e.target.value })}>
                    {WEAPON_CLASSES.map((w) => (
                      <option key={w} value={w}>{w}</option>
                    ))}
                  </select>
                </label>
                {num('str', 'Strength (caps hits)', { min: 1 })}
                {num('damageBonus', 'Damage bonus', { min: 0 })}
                {num('crit', 'Crit rating', { min: 1 })}
                {num('range', 'Range VU', { min: 1 })}
              </>
            )}
          </>
        )}
      </div>

      {errors.length > 0 ? (
        <div className="rt-warn">{errors.map((e, i) => <p key={i}>{e}</p>)}</div>
      ) : (
        <div className="rt-note">Ready to add.</div>
      )}

      <div className="rt-btnrow">
        <button className="rt-btn" disabled={errors.length > 0} onClick={add}>
          Add {kind}
        </button>
      </div>

      {['hulls', 'components'].map((key) => (
        (homebrew[key] || []).length > 0 && (
          <div key={key}>
            <div className="rt-conds-h">
              Your {key} ({homebrew[key].length})
            </div>
            <ul className="rt-list">
              {homebrew[key].map((x) => {
                const bad = key === 'hulls' ? validateHull(x) : validateComponent(x);
                return (
                  <li key={x.id || Math.random()} className="rt-entry">
                    <span className="rt-entry-t">{x.name || '(unnamed)'}</span>
                    <span className="rt-entry-c">{x.id}</span>
                    <button className="rt-rm" onClick={() => drop(key, x.id)}
                      aria-label={'Remove ' + (x.name || x.id)}>&times;</button>
                    {bad.length > 0 && (
                      <div className="rt-entry-d">
                        <p className="rt-entry-s">
                          Not usable: {bad.join(' ')}
                        </p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )
      ))}
    </dialog>
  );
}

function ShipPanelBase({ blueprint, setBlueprint, homebrew, onEditHomebrew,
  shipRole, setShipRole, careerName, onClose }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    const el = dialogRef.current;
    if (el && !el.open) el.showModal();
  }, []);
  const close = () => dialogRef.current && dialogRef.current.close();

  // Only the entries that validate are attached, so one half-finished
  // definition cannot make every ship using the others illegal. They are
  // attached to the blueprint itself so a ship pushed to the bridge carries
  // its own definitions and needs no catalogue on the other end.
  const usable = usableCustom(homebrew);
  const bp = { ...blueprint, custom: usable };
  const hull = hullById(bp.hullId, bp);
  const { errors, budget: b } = validate(bp);
  const derived = stats(bp);
  const dryNotes = advice(bp);
  const drySteps = constructionSteps(bp);

  // `custom` is derived on every render from the library, so it is stripped
  // before saving: persisting it would freeze a stale copy into the blueprint
  // and later edits to the library would not reach it.
  const set = (patch) => {
    const { custom, ...rest } = { ...bp, ...patch };
    setBlueprint(rest);
  };

  // Changing hull clears the weapons: the mounts it had may not exist on the
  // new one, and silently keeping an unmountable weapon is how a blueprint
  // ends up illegal for a reason nobody can see.
  const pickHull = (hullId) => set({ hullId, weapons: [] });

  const setEssential = (category, id) =>
    set({ essential: { ...bp.essential, [category]: id || undefined } });

  const setWeapon = (slotIx, id) => {
    const weapons = (hull ? hull.slots : []).map((slot, i) => {
      const existing = bp.weapons.find((w) => w.slotIx === i);
      return i === slotIx
        ? (id ? { slotIx: i, slot, componentId: id } : null)
        : (existing || null);
    }).filter(Boolean);
    set({ weapons });
  };

  const toggleSupplemental = (id) => set({
    supplemental: bp.supplemental.includes(id)
      ? bp.supplemental.filter((x) => x !== id)
      : [...bp.supplemental, id]
  });

  const catalogue = allComponents(bp);
  const inCategory = (category) => catalogue.filter((c) => c.category === category);
  const weaponOptions = catalogue.filter((c) => c.category === 'weapon');
  const supplementals = catalogue.filter((c) => c.category === 'supplemental');

  // A station is a suggestion from the career, but any role can be taken:
  // a crew short of players doubles up, and the First Officer is open to all.
  const suggested = rolesForCareer(careerName).map((r) => r.id);
  const role = roleById(shipRole);

  const gauge = (label, used, total, remaining) => (
    <div className={'rt-shipbud' + (remaining < 0 ? ' over' : '')}>
      <div className="rt-der-k top">{label}</div>
      <div className="rt-der-v">{used}<span className="rt-shipbud-t">/{total}</span></div>
      <div className="rt-shipbud-r">
        {remaining < 0 ? `${-remaining} over` : `${remaining} left`}
      </div>
    </div>
  );

  return (
    <dialog ref={dialogRef} className="rt-framer rt-ship" onClose={onClose}
      aria-label="Voidship blueprint">
      <div className="rt-framer-h">
        <span className="rt-framer-t">Voidship blueprint</span>
        <button className="rt-close" onClick={close} aria-label="Close">&times;</button>
      </div>

      <div className="rt-shiprow">
        <label className="rt-shipfield">
          <span className="rt-der-k">Ship name</span>
          <input className="rt-field" value={bp.shipName}
            onChange={(e) => set({ shipName: e.target.value })}
            placeholder="The Apex Predator" />
        </label>
        <label className="rt-shipfield sp">
          <span className="rt-der-k">Dynasty SP</span>
          <input className="rt-field" type="number" min="0" step="5" value={bp.dynastySP}
            onChange={(e) => set({ dynastySP: Math.max(0, parseInt(e.target.value, 10) || 0) })} />
        </label>
      </div>

      <div className="rt-shipbuds">
        {gauge('Ship Points', b.spentSP, b.dynastySP, b.spRemaining)}
        {gauge('Space', b.usedSpace, b.totalSpace, b.spaceRemaining)}
        {gauge('Power', b.usedPower, b.totalPower, b.powerRemaining)}
      </div>

      {errors.length > 0 && (
        <div className="rt-warn">
          {errors.map((e, i) => <p key={i}>{e}</p>)}
        </div>
      )}
      {hull && errors.length === 0 && (
        <div className="rt-note">A legal blueprint. {hull.name} {hull.cls}.</div>
      )}

      {/* Drydock's five steps, so a table new to ship building can see where
          it is. Advice only: nothing here changes what is legal. */}
      <ol className="rt-dd" aria-label="Starship construction steps">
        {drySteps.map((st) => (
          <li key={st.n} className={st.done ? 'done' : ''}>
            <span className="rt-dd-n">{st.done ? '\u2713' : st.n}</span>
            <span className="rt-dd-t">{st.name}</span>
            <span className="rt-dd-d">{st.detail}</span>
          </li>
        ))}
      </ol>
      {dryNotes.length > 0 && (
        <div className="rt-note rt-dd-notes">
          {dryNotes.map((n) => <p key={n.id}>{n.text}</p>)}
        </div>
      )}

      {/* Opened from here, rendered at the app root: a <dialog> nested inside
          another one closed BOTH when the inner was dismissed. */}
      <div className="rt-btnrow">
        <button className="rt-btn ghost" onClick={onEditHomebrew}>
          Homebrew{(usable.hulls.length + usable.components.length) > 0
            ? ` (${usable.hulls.length + usable.components.length})` : ''}
        </button>
      </div>

      <div className="rt-conds-h">Hull</div>
      <div className="rt-cards">
        {allHulls(bp).map((h) => (
          <div key={h.id} className={'rt-card' + (bp.hullId === h.id ? ' sel' : '')}
            onClick={() => pickHull(h.id)}>
            <div className="rt-card-h">
              <span className="rt-card-n">{h.name}</span>
              <span className="rt-entry-c">{h.sp} SP</span>
            </div>
            <p className="rt-card-b">{h.cls} {'·'} {h.source}</p>
            <div className="rt-mods">
              <span className="rt-mod up">Spd {h.speed}</span>
              <span className={'rt-mod ' + (h.manoeuvre >= 0 ? 'up' : 'dn')}>
                Man {h.manoeuvre > 0 ? '+' : ''}{h.manoeuvre}
              </span>
              <span className="rt-mod up">Det +{h.detection}</span>
              <span className="rt-mod up">Arm {h.armour}</span>
              <span className="rt-mod up">HI {h.hullIntegrity}</span>
              <span className="rt-mod up">Turr {h.turrets}</span>
              <span className="rt-mod up">Space {h.space}</span>
            </div>
            {bp.hullId === h.id && (
              <div className="rt-detail" onClick={(e) => e.stopPropagation()}>
                <p className="rt-dl"><b>Mounts</b> {'—'} {h.slots.join(', ')}</p>
              </div>
            )}
          </div>
        ))}
      </div>

      {hull && (
        <>
          {/* Step 3 of starship creation, in the place the rules put it:
              after the hull, before a single Component is bought, because
              some results change what the ship can afford. */}
          <div className="rt-conds-h">The ship{'\u2019'}s personality</div>
          <p className="rt-vox-hint">
            One roll on each table. A result that moves a ship statistic is
            applied to the hull below; the rest {'\u2014'} test modifiers,
            anything that changes in combat, and anything the GM adjudicates
            {' \u2014'} is printed here and left to the table.
          </p>
          <div className="rt-gmmods">
            <label><span className="rt-der-k">Machine Spirit</span>
              <select className="rt-sel" value={bp.history.oddityId || ''}
                onChange={(e) => set({ history: { ...bp.history, oddityId: e.target.value || null } })}>
                <option value="">{'\u2014 unrolled \u2014'}</option>
                {MACHINE_SPIRIT_ODDITIES.map((o) => (
                  <option key={o.id} value={o.id}>{o.roll}. {o.name}</option>
                ))}
              </select>
            </label>
            <label><span className="rt-der-k">Past history</span>
              <select className="rt-sel" value={bp.history.historyId || ''}
                onChange={(e) => set({ history: { ...bp.history, historyId: e.target.value || null } })}>
                <option value="">{'\u2014 unrolled \u2014'}</option>
                {PAST_HISTORIES.map((h) => (
                  <option key={h.id} value={h.id}>{h.roll}. {h.name}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="rt-btnrow">
            <button className="rt-btn" onClick={() => set({ history: rollShipPersonality(() => d(10)) })}>
              Roll both
            </button>
          </div>
          {(bp.history.oddityId || bp.history.historyId) && (
            <ul className="rt-list">
              {[oddityById(bp.history.oddityId), historyById(bp.history.historyId)]
                .filter(Boolean).map((e) => {
                  const applied = describeMods(e.mods);
                  const swings = describeConditional(e);
                  return (
                    <li key={e.id} className="rt-entry">
                      <span className="rt-entry-t">{e.name}</span>
                      <span className="rt-entry-c">
                        {applied || swings || 'no change to the hull'}
                      </span>
                      <div className="rt-entry-d">
                        <p>{e.effect}</p>
                        <p className="rt-entry-s">
                          Core Rulebook p. {e.page}
                          {applied || swings
                            ? ' \u00B7 applied to the hull below'
                            : ' \u00B7 run at the table'}
                          {swings
                            ? ' \u00B7 the figures below are this ship at rest'
                            : ''}
                        </p>
                      </div>
                    </li>
                  );
                })}
            </ul>
          )}

          <div className="rt-conds-h">Crew rating</div>
          <div className="rt-opts">
            {CREW_RATINGS.map((c) => (
              <button key={c.id}
                className={'rt-opt' + (bp.crew === c.id ? ' on' : '')}
                onClick={() => set({ crew: c.id })}>
                {c.name} {c.rating}{c.sp ? ` (${c.sp} SP)` : ''}
              </button>
            ))}
          </div>

          <div className="rt-conds-h">Essential components</div>
          <p className="rt-vox-hint">
            Exactly one of each. A ship missing any of the eight is not
            spaceworthy, whatever its budget says.
          </p>
          <div className="rt-shipsels">
          {ESSENTIAL_CATEGORIES.map((cat) => (
            <label key={cat} className="rt-shipsel">
              <span className="rt-shipsel-k">{ESSENTIAL_LABELS[cat]}</span>
              <select className="rt-sel" value={bp.essential[cat] || ''}
                onChange={(e) => setEssential(cat, e.target.value)}>
                <option value="">{'— none —'}</option>
                {inCategory(cat).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.power > 0 ? `+${c.power}` : c.power} pwr,
                    {' '}{c.space} spc{c.sp ? `, ${c.sp} SP` : ''})
                  </option>
                ))}
              </select>
            </label>
          ))}
          </div>

          <div className="rt-conds-h">Weapons</div>
          <p className="rt-vox-hint">
            One per mount. The {hull.name} has {hull.slots.length}:
            {' '}{hull.slots.join(', ')}.
          </p>
          <div className="rt-shipsels">
          {hull.slots.map((slot, i) => {
            const mounted = bp.weapons.find((w) => w.slotIx === i);
            return (
              <label key={i} className="rt-shipsel">
                <span className="rt-shipsel-k">{slot}</span>
                <select className="rt-sel" value={mounted ? mounted.componentId : ''}
                  onChange={(e) => setWeapon(i, e.target.value)}>
                  <option value="">{'— empty —'}</option>
                  {weaponOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (Str {c.str}, {damageText(c)}, crit {c.crit}, rng {c.range})
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
          </div>

          <div className="rt-conds-h">Supplemental components</div>
          <ul className="rt-list">
            {supplementals.map((c) => (
              <li key={c.id} className="rt-entry">
                <button className={'rt-opt' + (bp.supplemental.includes(c.id) ? ' on' : '')}
                  onClick={() => toggleSupplemental(c.id)}>
                  {bp.supplemental.includes(c.id) ? '✓' : '+'}
                </button>
                <span className="rt-entry-t">{c.name}</span>
                <span className="rt-entry-c">
                  {c.power} pwr {'·'} {c.space} spc {'·'} {c.sp} SP
                </span>
                <div className="rt-entry-d"><p>{c.note}</p></div>
              </li>
            ))}
          </ul>

          {derived && (
            <>
              <div className="rt-conds-h">Final vitals</div>
              <div className="rt-derived">
                <div className="rt-der"><div className="rt-der-v">{derived.speed}</div>
                  <div className="rt-der-k">SPEED</div></div>
                <div className="rt-der"><div className="rt-der-v">
                  {derived.manoeuvre > 0 ? '+' : ''}{derived.manoeuvre}</div>
                  <div className="rt-der-k">MANOEUVRE</div></div>
                <div className="rt-der"><div className="rt-der-v">+{derived.detection}</div>
                  <div className="rt-der-k">DETECTION</div></div>
                <div className="rt-der"><div className="rt-der-v">{derived.armour}</div>
                  <div className="rt-der-k">ARMOUR</div></div>
                <div className="rt-der"><div className="rt-der-v">{derived.hullIntegrity}</div>
                  <div className="rt-der-k">HULL</div></div>
                <div className="rt-der"><div className="rt-der-v">{derived.turrets}</div>
                  <div className="rt-der-k">TURRETS</div></div>
                <div className="rt-der"><div className="rt-der-v">{derived.voidShields}</div>
                  <div className="rt-der-k">SHIELDS</div></div>
                <div className="rt-der"><div className="rt-der-v">{derived.maxMorale}</div>
                  <div className="rt-der-k">MORALE</div></div>
                {/* A Death Cult costs 8 of the crew permanently. Without this
                    tile the only rule that moves Population looked, on this
                    panel, like a rule that did nothing. */}
                <div className="rt-der"><div className="rt-der-v">{derived.maxPopulation}</div>
                  <div className="rt-der-k">CREW</div></div>
              </div>
              {derived.moraleLossReduction > 0 && (
                <p className="rt-vox-hint">
                  Morale loss reduced by {derived.moraleLossReduction}.
                </p>
              )}
            </>
          )}

          {/* Where everything just chosen sits aboard (shipplan.js): the same
              plan the GM marks a critical on, and a boarding action lands in. */}
          <div className="rt-conds-h">Ship plan</div>
          <ShipPlan plan={shipPlan({ hull, parts: partsOfBlueprint(bp), edits: bp.plan })} title={bp.shipName || hull.name}
            edits={bp.plan || null} onEdits={(next) => set({ plan: next || undefined })} />
        </>
      )}

      <div className="rt-conds-h">Your station</div>
      <p className="rt-vox-hint">
        Which department this character commands. It decides what they may
        change on a shared ship{careerName ? `; a ${careerName} usually takes the highlighted one` : ''}.
      </p>
      <label className="rt-shipsel">
        <span className="rt-shipsel-k">Role</span>
        <select className="rt-sel" value={shipRole || ''}
          onChange={(e) => setShipRole(e.target.value)}>
          <option value="">{'— no station —'}</option>
          {/* The Lord-Captain is absent on purpose: the Rogue Trader is the
              GM's character, and the server refuses that station from a
              player. The GM seats it like any other officer. */}
          {playerRoles().map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}{suggested.includes(r.id) ? '  ★' : ''}
            </option>
          ))}
        </select>
      </label>
      {isGmOnlyRole(shipRole) && (
        <div className="rt-warn">
          <p>
            The Lord-Captain is the GM's station {'—'} the Rogue Trader is
            their character. Choose another and rejoin the bridge.
          </p>
        </div>
      )}
      {role && (
        <div className="rt-entry-d">
          <p><b>{role.department}</b></p>
          <p><b>{role.action.name}</b> {'—'} {role.action.test}. {role.action.effect}</p>
          <p className="rt-entry-s">
            May change: {role.fields.includes('*')
              ? 'anything — the Lord-Captain overrides every department'
              : role.fields.join(', ')}
          </p>
        </div>
      )}
    </dialog>
  );
}

function VoxPanel({ vox, text, setText, onClose, careerName }) {
  const meta = PROFILE_META[vox.activeProfile];
  return (
    <>
      <div className="rt-scrim" onClick={onClose} />
      <div className="rt-vox" role="dialog" aria-label="Vox synthesiser">
        <div className="rt-vox-in">
          <div className="rt-vox-h">
            <span className="rt-vox-t">Vox-Synthesiser</span>
            <button className="rt-close" onClick={onClose} aria-label="Close">&times;</button>
          </div>
          <p className="rt-vox-hint">
            Type anything and it plays back through the chosen voice profile.
            {careerName ? ` Currently speaking for your ${careerName}.` : ''}
          </p>

          {!vox.supported && (
            <div className="rt-warn">
              This browser has no speech synthesis. Safari, Chrome and Edge all support it;
              the rest of the builder works regardless.
            </div>
          )}

          <textarea
            className="rt-ta"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Enter transmission text..."
          />

          <div className="rt-quick">
            {QUICK_LINES.map((l) => (
              <button key={l} className="rt-opt" onClick={() => setText(l)}>
                {l.length > 26 ? l.slice(0, 24) + '\u2026' : l}
              </button>
            ))}
          </div>

          <div className="rt-choice-l">VOICE PROFILE</div>
          <div className="rt-opts" style={{ marginBottom: 6 }}>
            {Object.keys(PROFILES).map((p) => (
              <button
                key={p}
                className={'rt-opt' + (vox.activeProfile === p ? ' on' : '')}
                onClick={() => vox.setActiveProfile(p)}
              >{PROFILE_META[p].label}</button>
            ))}
          </div>
          <p className="rt-vox-hint">{meta.hint}</p>

          <div className="rt-sl-l"><span>PITCH</span><span>{vox.pitch.toFixed(2)}</span></div>
          <input className="rt-slider" type="range" min="0" max="2" step="0.05"
            value={vox.pitch} onChange={(e) => vox.setPitch(parseFloat(e.target.value))} />

          <div className="rt-sl-l"><span>RATE</span><span>{vox.rate.toFixed(2)}</span></div>
          <input className="rt-slider" type="range" min="0.4" max="1.6" step="0.05"
            value={vox.rate} onChange={(e) => vox.setRate(parseFloat(e.target.value))} />

          {vox.voices.length > 0 && (
            <select
              className="rt-select"
              value={vox.selectedVoiceName}
              onChange={(e) => vox.setSelectedVoiceName(e.target.value)}
            >
              {vox.voices.map((v) => (
                <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
              ))}
            </select>
          )}

          {vox.speaking
            ? <button className="rt-speak stop" onClick={vox.stop}>CEASE TRANSMISSION</button>
            : <button className="rt-speak" disabled={!vox.supported || !text.trim()}
              onClick={() => vox.speak(text)}>TRANSMIT</button>}
        </div>
      </div>
    </>
  );
}
