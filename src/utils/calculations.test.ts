import { describe, expect, it } from 'vitest';
import {
  createBlankCommitteePreset,
  createCopuosPreset,
  createGeneralAssemblyPreset,
  createIcjPreset,
  createImoPreset,
  createLegalCommitteePreset,
  createPolSecPreset,
  createSecurityCouncilPreset,
  createSocialHumanitarianPreset,
  createUnccdPreset,
  DEFAULT_PROJECTOR_CONFIG,
} from '../data/presets';
import {
  filterMemberStates,
  normalizeMemberStateName,
  UN_MEMBER_STATES,
} from '../data/unMemberStates';
import {
  resolveProjectedScene,
  selectPreferredProjectorScreen,
} from './secondScreen';
import {
  calculateSimpleMajority,
  calculateTwoThirds,
  calculateVoteTallies,
  countAttendance,
  formatTime,
  getNextRotationStanceAfter,
  parseTimeInput,
  resolveNextStanceInRotation,
  sortMotionsByDisruptiveness,
} from './calculations';
import { Delegation, MotionItem } from '../types/mun';

describe('Committee Presets & Blank Committee Default', () => {
  it('starts with a completely blank committee by default', () => {
    const blank = createBlankCommitteePreset();
    const attendance = countAttendance(blank.delegations);

    expect(blank.committeeName).toBe('Untitled Committee');
    expect(blank.delegations).toHaveLength(0);
    expect(attendance.totalPresent).toBe(0);
    expect(calculateSimpleMajority(attendance.totalPresent)).toBe(0);
    expect(calculateTwoThirds(attendance.totalPresent)).toBe(0);
    expect(blank.enableP5Veto).toBe(false);
  });

  it('provides all nine WUMUN 51 committees with exact Winthrop member state allocations', () => {
    const ga = createGeneralAssemblyPreset();
    const legal = createLegalCommitteePreset();
    const polsec = createPolSecPreset();
    const sochum = createSocialHumanitarianPreset();
    const sc = createSecurityCouncilPreset();
    const unccd = createUnccdPreset();
    const copuos = createCopuosPreset();
    const imo = createImoPreset();
    const icj = createIcjPreset();

    expect(UN_MEMBER_STATES).toHaveLength(193);
    expect(new Set(UN_MEMBER_STATES).size).toBe(193);

    expect(ga.committeeName).toBe('General Assembly');
    expect(ga.delegations).toHaveLength(80);
    expect(legal.delegations).toHaveLength(80);
    expect(polsec.delegations).toHaveLength(80);
    expect(sochum.delegations).toHaveLength(80);

    expect(sc.committeeName).toBe('Security Council');
    expect(sc.delegations).toHaveLength(15);
    expect(sc.delegations.filter((d) => d.isP5)).toHaveLength(5);
    expect(sc.enableP5Veto).toBe(true);
    expect(sc.generalSpeakersList.speakerTimeSeconds).toBe(30);

    expect(unccd.delegations).toHaveLength(40);
    expect(copuos.delegations).toHaveLength(38);
    expect(imo.delegations).toHaveLength(40);
    expect(icj.delegations).toHaveLength(15);
  });
});

describe('WUMUN Quorum & Majority Calculations', () => {
  it('matches the WUMUN workbook formula (11 present -> Majority 6, 2/3rd 8) and edge cases', () => {
    expect(calculateSimpleMajority(11)).toBe(6);
    expect(calculateTwoThirds(11)).toBe(8);

    expect(calculateSimpleMajority(0)).toBe(0);
    expect(calculateTwoThirds(0)).toBe(0);

    expect(calculateSimpleMajority(1)).toBe(1);
    expect(calculateTwoThirds(1)).toBe(1);

    expect(calculateSimpleMajority(3)).toBe(2);
    expect(calculateTwoThirds(3)).toBe(2);

    expect(calculateSimpleMajority(6)).toBe(4);
    expect(calculateTwoThirds(6)).toBe(4);

    expect(calculateSimpleMajority(9)).toBe(5);
    expect(calculateTwoThirds(9)).toBe(6);

    expect(calculateSimpleMajority(10)).toBe(6);
    expect(calculateTwoThirds(10)).toBe(7);

    expect(calculateSimpleMajority(12)).toBe(7);
    expect(calculateTwoThirds(12)).toBe(8);

    expect(calculateSimpleMajority(15)).toBe(8);
    expect(calculateTwoThirds(15)).toBe(10);

    expect(calculateSimpleMajority(21)).toBe(11);
    expect(calculateTwoThirds(21)).toBe(14);
  });
});

describe('Vote Tallying, Rights of Explanation, IQ, and P5 Veto', () => {
  const sampleDelegations: Delegation[] = [
    { id: '1', name: 'China', attendance: 'present', vote: 'for', isP5: true },
    { id: '2', name: 'France', attendance: 'present_and_voting', vote: 'for_with_rights', isP5: true },
    { id: '3', name: 'Germany', attendance: 'present', vote: 'against' },
    { id: '4', name: 'Mexico', attendance: 'present_and_voting', vote: 'against_with_rights' },
    { id: '5', name: 'Sierra Leone', attendance: 'present', vote: 'abstain' },
    { id: '6', name: 'Turkiye', attendance: 'present', vote: 'abstain_with_rights' },
    { id: '7', name: 'Yemen', attendance: 'present', vote: 'for' },
    { id: '8', name: 'Costa Rica', attendance: 'absent', vote: 'for' },
  ];

  it('counts For + For With Rights, Against + Against With Rights, Abstain + Abstain With Rights, ignores Absent, and reduces thresholds by abstentions', () => {
    const res = calculateVoteTallies(sampleDelegations, false, false);
    expect(res.totalPresent).toBe(7);
    expect(res.effectiveVoting).toBe(5);
    expect(res.simpleMajority).toBe(3);
    expect(res.twoThirds).toBe(4);
    expect(res.requiredToPass).toBe(3);
    expect(res.totalFor).toBe(3);
    expect(res.totalAgainst).toBe(2);
    expect(res.totalAbstain).toBe(2);
    expect(res.totalCast).toBe(7);
    expect(res.outcome).toBe('passed');
    expect(res.rightsQueue.map((r) => r.name)).toEqual(['France', 'Mexico', 'Turkiye']);
  });

  it('reduces majority and 2/3rds thresholds by abstentions and fails ties or all-abstain votes', () => {
    const tenPresentFourAbstain: Delegation[] = Array.from({ length: 10 }, (_, idx) => ({
      id: String(idx + 1),
      name: `State ${idx + 1}`,
      attendance: 'present',
      vote: idx < 4 ? 'for' : idx < 6 ? 'against' : 'abstain',
    }));
    const simpleRes = calculateVoteTallies(tenPresentFourAbstain, false, false);
    expect(simpleRes.totalPresent).toBe(10);
    expect(simpleRes.effectiveVoting).toBe(6);
    expect(simpleRes.simpleMajority).toBe(4);
    expect(simpleRes.outcome).toBe('passed');

    const iqRes = calculateVoteTallies(tenPresentFourAbstain, true, false);
    expect(iqRes.twoThirds).toBe(4);
    expect(iqRes.requiredToPass).toBe(4);
    expect(iqRes.outcome).toBe('passed');

    const allAbstain: Delegation[] = Array.from({ length: 5 }, (_, idx) => ({
      id: `a${idx}`,
      name: `Abs ${idx}`,
      attendance: 'present',
      vote: 'abstain',
    }));
    const absRes = calculateVoteTallies(allAbstain, false, false);
    expect(absRes.effectiveVoting).toBe(0);
    expect(absRes.requiredToPass).toBe(0);
    expect(absRes.outcome).toBe('failed');
  });

  it('switches threshold between simple majority and 2/3rds when Important Question is toggled', () => {
    const sevenPresentFourForThreeAgainst: Delegation[] = [
      { id: '1', name: 'A', attendance: 'present', vote: 'for' },
      { id: '2', name: 'B', attendance: 'present', vote: 'for' },
      { id: '3', name: 'C', attendance: 'present', vote: 'for' },
      { id: '4', name: 'D', attendance: 'present', vote: 'for' },
      { id: '5', name: 'E', attendance: 'present', vote: 'against' },
      { id: '6', name: 'F', attendance: 'present', vote: 'against' },
      { id: '7', name: 'G', attendance: 'present', vote: 'against' },
    ];
    expect(calculateVoteTallies(sevenPresentFourForThreeAgainst, false, false).outcome).toBe('passed');
    expect(calculateVoteTallies(sevenPresentFourForThreeAgainst, true, false).outcome).toBe('failed');
  });

  it('flags in_progress when votes remain or passes are pending, and vetoed when P5 votes against', () => {
    const withPass: Delegation[] = [
      { id: '1', name: 'UK', attendance: 'present', vote: 'pass', isP5: true },
      { id: '2', name: 'Germany', attendance: 'present', vote: 'for' },
    ];
    expect(calculateVoteTallies(withPass, false, true).outcome).toBe('in_progress');

    const withVeto: Delegation[] = [
      { id: '1', name: 'UK', attendance: 'present', vote: 'against_with_rights', isP5: true },
      { id: '2', name: 'Germany', attendance: 'present', vote: 'for' },
      { id: '3', name: 'Poland', attendance: 'present', vote: 'for' },
    ];
    const vetoRes = calculateVoteTallies(withVeto, false, true);
    expect(vetoRes.outcome).toBe('vetoed');
    expect(vetoRes.vetoedBy).toEqual(['UK']);
  });
});

describe('Time Utilities and Motion Disruptiveness Sorting', () => {
  it('formats and parses time strings', () => {
    expect(formatTime(20)).toBe('0:20');
    expect(formatTime(90)).toBe('1:30');
    expect(parseTimeInput('30 secs')).toBe(30);
    expect(parseTimeInput('1:15')).toBe(75);
    expect(parseTimeInput('2:45')).toBe(165);
    expect(parseTimeInput('2m 10s')).toBe(130);
    expect(parseTimeInput(45)).toBe(45);
  });

  it('sorts motions from most disruptive to least disruptive, honoring custom disruptiveness rank', () => {
    const motions: MotionItem[] = [
      {
        id: 'm1',
        type: 'moderated_caucus',
        proposer: 'Germany',
        topic: 'Topic A',
        totalSeconds: 600,
        speakingSeconds: 60,
        status: 'pending',
        createdAt: 1,
      },
      {
        id: 'm2',
        type: 'unmoderated_caucus',
        proposer: 'Mexico',
        topic: 'Drafting',
        totalSeconds: 600,
        status: 'pending',
        createdAt: 2,
      },
      {
        id: 'm3',
        type: 'moderated_caucus',
        proposer: 'UK',
        topic: 'Topic B',
        totalSeconds: 900,
        speakingSeconds: 45,
        status: 'pending',
        createdAt: 3,
      },
      {
        id: 'm4',
        type: 'custom',
        proposer: 'France',
        topic: 'Dais Point of Order',
        customDisruptiveness: 8,
        status: 'pending',
        createdAt: 4,
      },
    ];

    const sorted = sortMotionsByDisruptiveness(motions);
    expect(sorted.map((m) => m.id)).toEqual(['m4', 'm2', 'm3', 'm1']);
  });
});

describe('Second-Screen Targeting & Projector Scene Resolution', () => {
  it('prefers non-primary screen when selecting a second display', () => {
    const screens = [
      { label: 'Built-in Retina', isPrimary: true, availLeft: 0 },
      { label: 'HDMI Projector', isPrimary: false, availLeft: 1920 },
    ];
    expect(selectPreferredProjectorScreen(screens)?.label).toBe('HDMI Projector');
    expect(selectPreferredProjectorScreen([screens[0]])).toBeNull();
    expect(selectPreferredProjectorScreen([])).toBeNull();
  });

  it('resolves follow scene to the active tab and preserves explicit scene overrides', () => {
    expect(resolveProjectedScene('follow', 'roll-call')).toBe('roll-call');
    expect(resolveProjectedScene('follow', 'resolution-speakers')).toBe('resolution-speakers');
    expect(resolveProjectedScene('follow', 'amendment-speakers')).toBe('amendment-speakers');
    expect(resolveProjectedScene('follow', 'general-speakers')).toBe('general-speakers');
    expect(resolveProjectedScene('follow', 'motions')).toBe('motions-caucus');

    expect(resolveProjectedScene('voting-tally', 'general-speakers')).toBe('voting-tally');
    expect(resolveProjectedScene('announcement', 'roll-call')).toBe('announcement');
    expect(DEFAULT_PROJECTOR_CONFIG.scene).toBe('follow');
    expect(DEFAULT_PROJECTOR_CONFIG.showIndividualVotes).toBe(false);
  });

  it('normalizes UN aliases and ranks auto-select delegation matches cleanly', () => {
    expect(normalizeMemberStateName('uk')).toBe('United Kingdom');
    expect(normalizeMemberStateName('usa')).toBe('United States');
    expect(normalizeMemberStateName('drc')).toBe('Democratic Republic of the Congo');
    expect(normalizeMemberStateName('turkey')).toBe('Turkiye');

    expect(filterMemberStates('uk')[0]).toBe('United Kingdom');
    expect(filterMemberStates('drc')[0]).toBe('Democratic Republic of the Congo');
    expect(filterMemberStates('rok')[0]).toBe('Republic of Korea');
  });

  it('rotates Resolution/Amendment speaker advancement For -> Against -> To -> For', () => {
    const forEntry = [{ id: 'f1', delegationName: 'France', addedAt: 1 }];
    const agEntry = [{ id: 'a1', delegationName: 'Brazil', addedAt: 2 }];
    const toEntry = [{ id: 't1', delegationName: 'Japan', addedAt: 3 }];

    expect(
      resolveNextStanceInRotation({
        forList: forEntry,
        againstList: agEntry,
        toList: toEntry,
        nextRotationStance: 'for',
      })
    ).toBe('for');
    expect(getNextRotationStanceAfter('for')).toBe('against');
    expect(getNextRotationStanceAfter('against')).toBe('to');
    expect(getNextRotationStanceAfter('to')).toBe('for');

    expect(
      resolveNextStanceInRotation({
        forList: forEntry,
        againstList: [],
        toList: toEntry,
        nextRotationStance: 'against',
      })
    ).toBe('to');
  });
});
