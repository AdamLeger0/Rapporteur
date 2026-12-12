import { CommitteeState, Delegation, PresetId, ProjectorConfig } from '../types/mun';
import { createId } from '../utils/calculations';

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
  holdScreenSubtitle: 'Please stand by for the Chair to resume session.',
};

const P5_NAMES = new Set([
  'china',
  'france',
  'russian federation',
  'united kingdom',
  'united states',
]);

function makeDelegations(names: string[], prefix: string): Delegation[] {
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
    sessionLabel: 'Blank Session',
    delegations: [],
    enableP5Veto: false,
    gslSeconds: 30,
  });
}

export function createGeneralAssemblyPreset(): CommitteeState {
  const members = [
    'Argentina',
    'Australia',
    'Brazil',
    'Canada',
    'China',
    'Costa Rica',
    'DRC',
    'Egypt',
    'France',
    'Germany',
    'India',
    'Indonesia',
    'Israel',
    'Italy',
    'Jamaica',
    'Japan',
    'Mexico',
    'Mozambique',
    'Netherlands',
    'Nigeria',
    'Poland',
    'Republic of Korea',
    'Russian Federation',
    'Saudi Arabia',
    'Sierra Leone',
    'South Africa',
    'Turkiye',
    'Ukraine',
    'United Kingdom',
    'United States',
  ];

  return makeBaseCommittee({
    committeeName: 'General Assembly',
    sessionLabel: 'UN General Assembly Plenary',
    delegations: makeDelegations(members, 'ga'),
    enableP5Veto: false,
    gslSeconds: 60,
  });
}

export function createSocialHumanitarianPreset(): CommitteeState {
  const members = [
    'Argentina',
    'Australia',
    'Bangladesh',
    'Brazil',
    'Canada',
    'Colombia',
    'Costa Rica',
    'DRC',
    'Egypt',
    'Ethiopia',
    'France',
    'Germany',
    'India',
    'Indonesia',
    'Italy',
    'Japan',
    'Jordan',
    'Kenya',
    'Mexico',
    'Netherlands',
    'Norway',
    'Philippines',
    'Poland',
    'South Africa',
  ];

  return makeBaseCommittee({
    committeeName: 'Social Humanitarian',
    sessionLabel: 'Third Committee (SOCHUM)',
    delegations: makeDelegations(members, 'sochum'),
    enableP5Veto: false,
    gslSeconds: 60,
  });
}

export function createLegalCommitteePreset(): CommitteeState {
  const members = [
    'Australia',
    'Austria',
    'Belgium',
    'Brazil',
    'Canada',
    'Chile',
    'China',
    'Egypt',
    'Finland',
    'France',
    'Germany',
    'India',
    'Ireland',
    'Italy',
    'Japan',
    'Mexico',
    'Netherlands',
    'New Zealand',
    'Nigeria',
    'Republic of Korea',
    'Russian Federation',
    'Singapore',
    'South Africa',
    'Switzerland',
  ];

  return makeBaseCommittee({
    committeeName: 'Legal Committee',
    sessionLabel: 'Sixth Committee (Legal)',
    delegations: makeDelegations(members, 'legal'),
    enableP5Veto: false,
    gslSeconds: 60,
  });
}

export function createSecurityCouncilPreset(): CommitteeState {
  const members = [
    'Algeria',
    'China',
    'Denmark',
    'France',
    'Greece',
    'Guyana',
    'Pakistan',
    'Panama',
    'Republic of Korea',
    'Russian Federation',
    'Sierra Leone',
    'Slovenia',
    'Somalia',
    'United Kingdom',
    'United States',
  ];

  return makeBaseCommittee({
    committeeName: 'Security Council',
    sessionLabel: 'UN Security Council',
    delegations: makeDelegations(members, 'unsc'),
    enableP5Veto: true,
    gslSeconds: 30,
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
    code: 'Preset A',
    label: 'General Assembly',
    subtitle: '30 Member States · 60s GSL · Standard Plenary',
  },
  {
    id: 'social-humanitarian',
    code: 'Preset B',
    label: 'Social Humanitarian',
    subtitle: '24 Member States · 60s GSL · Third Committee (SOCHUM)',
  },
  {
    id: 'legal-committee',
    code: 'Preset C',
    label: 'Legal Committee',
    subtitle: '24 Member States · 60s GSL · Sixth Committee (Legal)',
  },
  {
    id: 'security-council',
    code: 'Preset D',
    label: 'Security Council',
    subtitle: '15 Member States · 30s GSL · P5 Veto Enabled',
  },
];

export function buildPresetState(preset: PresetId): CommitteeState {
  switch (preset) {
    case 'general-assembly':
      return createGeneralAssemblyPreset();
    case 'social-humanitarian':
      return createSocialHumanitarianPreset();
    case 'legal-committee':
      return createLegalCommitteePreset();
    case 'security-council':
      return createSecurityCouncilPreset();
    case 'blank':
    default:
      return createBlankCommitteePreset();
  }
}
