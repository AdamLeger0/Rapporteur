import { CommitteeState, Delegation, SpeakerEntry } from '../types/mun';
import { createId } from '../utils/calculations';

function makeSpeakers(names: string[], prefix: string): SpeakerEntry[] {
  const base = Date.now();
  return names.map((delegationName, idx) => ({
    id: `${prefix}_${idx}_${delegationName.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    delegationName,
    addedAt: base + idx,
  }));
}

export function createWumun261Preset(): CommitteeState {
  const delegations: Delegation[] = [
    { id: 'del_costa_rica', name: 'Costa Rica', attendance: 'absent', vote: null },
    { id: 'del_drc', name: 'DRC', attendance: 'present_and_voting', vote: null },
    { id: 'del_germany', name: 'Germany', attendance: 'present', vote: null },
    { id: 'del_israel', name: 'Israel', attendance: 'absent', vote: null },
    { id: 'del_italy', name: 'Italy', attendance: 'absent', vote: null },
    { id: 'del_jamaica', name: 'Jamaica', attendance: 'absent', vote: null },
    { id: 'del_mexico', name: 'Mexico', attendance: 'present_and_voting', vote: null },
    { id: 'del_mozambique', name: 'Mozambique', attendance: 'absent', vote: null },
    { id: 'del_netherlands', name: 'Netherlands', attendance: 'present', vote: null },
    { id: 'del_poland', name: 'Poland', attendance: 'present', vote: null },
    { id: 'del_rok', name: 'Republic of Korea', attendance: 'absent', vote: null },
    {
      id: 'del_russia',
      name: 'Russian Federation',
      attendance: 'present_and_voting',
      vote: null,
      isP5: true,
    },
    { id: 'del_samoa', name: 'Samoa', attendance: 'absent', vote: null },
    { id: 'del_saudi_arabia', name: 'Saudi Arabia', attendance: 'absent', vote: null },
    { id: 'del_sierra_leone', name: 'Sierra Leone', attendance: 'present', vote: null },
    { id: 'del_south_africa', name: 'South Africa', attendance: 'absent', vote: null },
    { id: 'del_turkiye', name: 'Turkiye', attendance: 'present', vote: null },
    {
      id: 'del_uk',
      name: 'UK',
      attendance: 'present_and_voting',
      vote: null,
      isP5: true,
    },
    { id: 'del_ukraine', name: 'Ukraine', attendance: 'present', vote: null },
    { id: 'del_vietnam', name: 'Vietnam', attendance: 'absent', vote: null },
    { id: 'del_yemen', name: 'Yemen', attendance: 'present_and_voting', vote: null },
  ];

  return {
    committeeName: 'WUMUN Committee',
    sessionLabel: 'Session 261 / Topic 260',
    importantQuestion: false,
    rollCallPoi: 0,
    rollCallSpeakerTimeSeconds: 0,
    enforcePVNoAbstain: true,
    enableP5Veto: false,
    delegations,
    resolutionList: {
      title: 'Resolution Speakers List 260',
      poi: 2,
      speakerTimeSeconds: 20,
      forList: makeSpeakers(['Yemen', 'United Kingdom'], 'res_for'),
      againstList: makeSpeakers(['Mexico', 'Turkiye', 'DRC'], 'res_ag'),
      toList: makeSpeakers(['Russia', 'Germany', 'Sierra Leone', 'Poland'], 'res_to'),
      spokenHistory: [],
      activeSpeaker: null,
    },
    amendmentList: {
      title: 'Amendment Speakers List 260',
      poi: 1,
      speakerTimeSeconds: 15,
      forList: makeSpeakers(['Sierra Leone', 'Germany', 'UK'], 'amd_for'),
      againstList: makeSpeakers(['Turkiye', 'Mexico', 'Poland', 'Yemen'], 'amd_ag'),
      toList: makeSpeakers(['Ukraine', 'DRC', 'Russia'], 'amd_to'),
      spokenHistory: [],
      activeSpeaker: null,
    },
    securityCouncilList: {
      title: 'Security Council — General Speaker\'s List',
      poi: 2,
      speakerTimeSeconds: 30,
      queue: [],
      spokenHistory: [],
      activeSpeaker: null,
    },
    motions: [],
    voteHistory: [],
    theme: 'light',
    soundEnabled: true,
  };
}

export function createSecurityCouncil15Preset(): CommitteeState {
  const members: Array<{ name: string; isP5?: boolean }> = [
    { name: 'Algeria' },
    { name: 'China', isP5: true },
    { name: 'Denmark' },
    { name: 'France', isP5: true },
    { name: 'Greece' },
    { name: 'Guyana' },
    { name: 'Pakistan' },
    { name: 'Panama' },
    { name: 'Republic of Korea' },
    { name: 'Russian Federation', isP5: true },
    { name: 'Sierra Leone' },
    { name: 'Slovenia' },
    { name: 'Somalia' },
    { name: 'United Kingdom', isP5: true },
    { name: 'United States', isP5: true },
  ];

  const delegations: Delegation[] = members.map((m) => ({
    id: createId('sc'),
    name: m.name,
    attendance: 'present',
    vote: null,
    isP5: m.isP5,
  }));

  return {
    committeeName: 'UN Security Council',
    sessionLabel: 'WUMUN Security Council',
    importantQuestion: false,
    rollCallPoi: 2,
    rollCallSpeakerTimeSeconds: 30,
    enforcePVNoAbstain: true,
    enableP5Veto: true,
    delegations,
    resolutionList: {
      title: 'Draft Resolution Speakers List',
      poi: 2,
      speakerTimeSeconds: 30,
      forList: [],
      againstList: [],
      toList: [],
      spokenHistory: [],
      activeSpeaker: null,
    },
    amendmentList: {
      title: 'Amendment Speakers List',
      poi: 1,
      speakerTimeSeconds: 20,
      forList: [],
      againstList: [],
      toList: [],
      spokenHistory: [],
      activeSpeaker: null,
    },
    securityCouncilList: {
      title: 'Security Council — General Speaker\'s List',
      poi: 2,
      speakerTimeSeconds: 30,
      queue: makeSpeakers(['United States', 'China', 'France'], 'sc_gsl'),
      spokenHistory: [],
      activeSpeaker: null,
    },
    motions: [],
    voteHistory: [],
    theme: 'light',
    soundEnabled: true,
  };
}

export function createEmptyCommitteePreset(): CommitteeState {
  return {
    committeeName: 'New MUN Committee',
    sessionLabel: 'Session 1',
    importantQuestion: false,
    rollCallPoi: 2,
    rollCallSpeakerTimeSeconds: 60,
    enforcePVNoAbstain: true,
    enableP5Veto: false,
    delegations: [],
    resolutionList: {
      title: 'Resolution Speakers List',
      poi: 2,
      speakerTimeSeconds: 30,
      forList: [],
      againstList: [],
      toList: [],
      spokenHistory: [],
      activeSpeaker: null,
    },
    amendmentList: {
      title: 'Amendment Speakers List',
      poi: 1,
      speakerTimeSeconds: 20,
      forList: [],
      againstList: [],
      toList: [],
      spokenHistory: [],
      activeSpeaker: null,
    },
    securityCouncilList: {
      title: 'Security Council — General Speaker\'s List',
      poi: 2,
      speakerTimeSeconds: 30,
      queue: [],
      spokenHistory: [],
      activeSpeaker: null,
    },
    motions: [],
    voteHistory: [],
    theme: 'light',
    soundEnabled: true,
  };
}
