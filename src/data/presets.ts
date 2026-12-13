import { CommitteeState, Delegation, PresetId, ProjectorConfig } from '../types/mun';
import { createId } from '../utils/calculations';
import {
  WUMUN_51_ALL,
  WUMUN_51_COPUOS,
  WUMUN_51_ICJ,
  WUMUN_51_IMO,
  WUMUN_51_SC,
  WUMUN_51_UNCCD,
} from './wumun51';

export const DEFAULT_PROJECTOR_CONFIG: ProjectorConfig = {
  scene: 'follow',
  frozen: false,
  blackout: false,
  fontScale: 'standard',
  showHeader: true,
  showQuorumStrip: true,
  showPoiAndTimeInStrip: true,
  showActiveSpeaker: true,
  showTimer: true,
  showPoiPips: true,
  showSpeakerQueues: true,
  showVoteTotals: true,
  showIndividualVotes: false,
  showRightsQueue: true,
  showAnnouncementBanner: false,
  bannerText: '',
  holdScreenTitle: 'Committee in Recess',
  holdScreenSubtitle: 'Session will resume shortly.',
};

const P5_NAMES = new Set([
  'china',
  'france',
  'russian federation',
  'united kingdom',
  'united states',
  'united states of america',
]);

function makeDelegations(names: readonly string[], prefix: string): Delegation[] {
  return [...names]
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({
      id: createId(prefix),
      name,
      attendance: 'present',
      vote: null,
      isP5: P5_NAMES.has(name.toLowerCase()),
    }));
}

function makeBaseCommittee(overrides: {
  committeeName: string;
  sessionLabel: string;
  delegations: Delegation[];
  enableP5Veto?: boolean;
  gslSeconds?: number;
}): CommitteeState {
  return {
    committeeName: overrides.committeeName,
    sessionLabel: overrides.sessionLabel,
    importantQuestion: false,
    rollCallPoi: 0,
    rollCallSpeakerTimeSeconds: 0,
    enforcePVNoAbstain: true,
    enableP5Veto: overrides.enableP5Veto ?? false,
    delegations: overrides.delegations,
    resolutionList: {
      title: 'Resolution Speakers List',
      poi: 2,
      speakerTimeSeconds: 20,
      forList: [],
      againstList: [],
      toList: [],
      spokenHistory: [],
      activeSpeaker: null,
    },
    amendmentList: {
      title: 'Amendment Speakers List',
      poi: 1,
      speakerTimeSeconds: 15,
      forList: [],
      againstList: [],
      toList: [],
      spokenHistory: [],
      activeSpeaker: null,
    },
    generalSpeakersList: {
      title: "General Speaker's List",
      poi: 2,
      speakerTimeSeconds: overrides.gslSeconds ?? 30,
      queue: [],
      spokenHistory: [],
      activeSpeaker: null,
    },
    motions: [],
    voteHistory: [],
    projectorConfig: { ...DEFAULT_PROJECTOR_CONFIG },
    theme: 'light',
    soundEnabled: true,
  };
}

export function createBlankCommitteePreset(): CommitteeState {
  return makeBaseCommittee({
    committeeName: 'Untitled Committee',
    sessionLabel: 'WUMUN 51',
    delegations: [],
    enableP5Veto: false,
    gslSeconds: 30,
  });
}

export function createGeneralAssemblyPreset(): CommitteeState {
  return makeBaseCommittee({
    committeeName: 'General Assembly',
    sessionLabel: 'WUMUN 51 · Plenary',
    delegations: makeDelegations(WUMUN_51_ALL, 'ga'),
    enableP5Veto: false,
    gslSeconds: 60,
  });
}

export function createLegalCommitteePreset(): CommitteeState {
  return makeBaseCommittee({
    committeeName: 'Legal Committee',
    sessionLabel: 'WUMUN 51 · Sixth Committee',
    delegations: makeDelegations(WUMUN_51_ALL, 'legal'),
    enableP5Veto: false,
    gslSeconds: 60,
  });
}

export function createPolSecPreset(): CommitteeState {
  return makeBaseCommittee({
    committeeName: 'Political & Security',
    sessionLabel: 'WUMUN 51 · PolSec',
    delegations: makeDelegations(WUMUN_51_ALL, 'polsec'),
    enableP5Veto: false,
    gslSeconds: 60,
  });
}

export function createSocialHumanitarianPreset(): CommitteeState {
  return makeBaseCommittee({
    committeeName: 'Social & Humanitarian',
    sessionLabel: 'WUMUN 51 · SocHum',
    delegations: makeDelegations(WUMUN_51_ALL, 'sochum'),
    enableP5Veto: false,
    gslSeconds: 60,
  });
}

export function createSecurityCouncilPreset(): CommitteeState {
  return makeBaseCommittee({
    committeeName: 'Security Council',
    sessionLabel: 'WUMUN 51 · Security Council',
    delegations: makeDelegations(WUMUN_51_SC, 'sc'),
    enableP5Veto: true,
    gslSeconds: 30,
  });
}

export function createUnccdPreset(): CommitteeState {
  return makeBaseCommittee({
    committeeName: 'UNCCD',
    sessionLabel: 'WUMUN 51 · Combat Desertification',
    delegations: makeDelegations(WUMUN_51_UNCCD, 'unccd'),
    enableP5Veto: false,
    gslSeconds: 45,
  });
}

export function createCopuosPreset(): CommitteeState {
  return makeBaseCommittee({
    committeeName: 'COPUOS',
    sessionLabel: 'WUMUN 51 · Outer Space',
    delegations: makeDelegations(WUMUN_51_COPUOS, 'copuos'),
    enableP5Veto: false,
    gslSeconds: 45,
  });
}

export function createImoPreset(): CommitteeState {
  return makeBaseCommittee({
    committeeName: 'IMO',
    sessionLabel: 'WUMUN 51 · Maritime Organization',
    delegations: makeDelegations(WUMUN_51_IMO, 'imo'),
    enableP5Veto: false,
    gslSeconds: 45,
  });
}

export function createIcjPreset(): CommitteeState {
  return makeBaseCommittee({
    committeeName: 'International Court of Justice',
    sessionLabel: 'WUMUN 51 · ICJ',
    delegations: makeDelegations(WUMUN_51_ICJ, 'icj'),
    enableP5Veto: false,
    gslSeconds: 60,
  });
}

export interface CommitteePresetOption {
  id: PresetId;
  code: string;
  label: string;
  subtitle: string;
}

export const COMMITTEE_PRESETS: CommitteePresetOption[] = [
  {
    id: 'general-assembly',
    code: 'GA',
    label: 'General Assembly',
    subtitle: '80 Member States · 60s GSL',
  },
  {
    id: 'legal',
    code: 'LEGAL',
    label: 'Legal Committee',
    subtitle: '80 Member States · 60s GSL',
  },
  {
    id: 'polsec',
    code: 'POLSEC',
    label: 'Political & Security',
    subtitle: '80 Member States · 60s GSL',
  },
  {
    id: 'sochum',
    code: 'SOCHUM',
    label: 'Social & Humanitarian',
    subtitle: '80 Member States · 60s GSL',
  },
  {
    id: 'security-council',
    code: 'SC',
    label: 'Security Council',
    subtitle: '15 Member States · 30s GSL · P5 Veto',
  },
  {
    id: 'unccd',
    code: 'UNCCD',
    label: 'UNCCD',
    subtitle: '40 Member States · 45s GSL',
  },
  {
    id: 'copuos',
    code: 'COPUOS',
    label: 'COPUOS',
    subtitle: '38 Member States · 45s GSL',
  },
  {
    id: 'imo',
    code: 'IMO',
    label: 'IMO',
    subtitle: '40 Member States · 45s GSL',
  },
  {
    id: 'icj',
    code: 'ICJ',
    label: 'International Court of Justice',
    subtitle: '15 Member States · 60s GSL',
  },
];

export function buildPresetState(preset: PresetId): CommitteeState {
  switch (preset) {
    case 'general-assembly':
      return createGeneralAssemblyPreset();
    case 'legal':
      return createLegalCommitteePreset();
    case 'polsec':
      return createPolSecPreset();
    case 'sochum':
      return createSocialHumanitarianPreset();
    case 'security-council':
      return createSecurityCouncilPreset();
    case 'unccd':
      return createUnccdPreset();
    case 'copuos':
      return createCopuosPreset();
    case 'imo':
      return createImoPreset();
    case 'icj':
      return createIcjPreset();
    case 'blank':
    default:
      return createBlankCommitteePreset();
  }
}
