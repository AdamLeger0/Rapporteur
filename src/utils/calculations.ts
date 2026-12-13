import {
  Delegation,
  MotionItem,
  MotionType,
  SpeakerStance,
  StanceSpeakersListState,
  VoteChoice,
} from '../types/mun';

export interface AttendanceCounts {
  presentOnly: number;
  presentAndVoting: number;
  absent: number;
  totalPresent: number;
}

export interface VoteTallyResult {
  totalPresent: number;
  effectiveVoting: number;
  simpleMajority: number;
  twoThirds: number;
  requiredToPass: number;
  totalFor: number;
  totalAgainst: number;
  totalAbstain: number;
  totalPass: number;
  totalCast: number;
  eligibleToVote: number;
  remainingToVote: number;
  rightsQueue: Array<{
    id: string;
    name: string;
    vote: Exclude<VoteChoice, null>;
  }>;
  vetoedBy: string[];
  outcome: 'vetoed' | 'passed' | 'failed' | 'in_progress' | 'pending';
}

export function countAttendance(delegations: Delegation[]): AttendanceCounts {
  let presentOnly = 0;
  let presentAndVoting = 0;
  let absent = 0;

  for (const del of delegations) {
    if (del.attendance === 'present') {
      presentOnly += 1;
    } else if (del.attendance === 'present_and_voting') {
      presentAndVoting += 1;
    } else {
      absent += 1;
    }
  }

  return {
    presentOnly,
    presentAndVoting,
    absent,
    totalPresent: presentOnly + presentAndVoting,
  };
}

/**
 * Mirrors WUMUN Excel formula: =IF($H$3 = 0, 0, ROUNDUP($H$3/2 + 0.5, 0))
 * Simple majority is strictly more than half of present delegations.
 */
export function calculateSimpleMajority(totalPresent: number): number {
  if (totalPresent <= 0) return 0;
  return Math.floor(totalPresent / 2) + 1;
}

/**
 * Mirrors WUMUN Excel formula: =ROUNDUP($H$3 * 2/3, 0)
 * Exact integer ceiling of (2 * totalPresent) / 3 without floating-point drift.
 */
export function calculateTwoThirds(totalPresent: number): number {
  if (totalPresent <= 0) return 0;
  return Math.floor((totalPresent * 2 + 2) / 3);
}

export function isVoteWithRights(vote: VoteChoice): boolean {
  return (
    vote === 'for_with_rights' ||
    vote === 'against_with_rights' ||
    vote === 'abstain_with_rights'
  );
}

export function calculateVoteTallies(
  delegations: Delegation[],
  importantQuestion: boolean,
  enableP5Veto: boolean
): VoteTallyResult {
  const attendance = countAttendance(delegations);
  const totalPresent = attendance.totalPresent;

  let totalFor = 0;
  let totalAgainst = 0;
  let totalAbstain = 0;
  let totalPass = 0;
  let remainingToVote = 0;

  const rightsQueue: VoteTallyResult['rightsQueue'] = [];
  const vetoedBy: string[] = [];

  for (const del of delegations) {
    if (del.attendance === 'absent') {
      continue;
    }

    const vote = del.vote;
    if (vote === null) {
      remainingToVote += 1;
      continue;
    }

    if (vote === 'for' || vote === 'for_with_rights') {
      totalFor += 1;
    } else if (vote === 'against' || vote === 'against_with_rights') {
      totalAgainst += 1;
      if (enableP5Veto && del.isP5) {
        vetoedBy.push(del.name);
      }
    } else if (vote === 'abstain' || vote === 'abstain_with_rights') {
      totalAbstain += 1;
    } else if (vote === 'pass') {
      totalPass += 1;
    }

    if (isVoteWithRights(vote)) {
      rightsQueue.push({ id: del.id, name: del.name, vote });
    }
  }

  // Abstentions are excluded from the voting pool, reducing required majorities
  const effectiveVoting = Math.max(0, totalPresent - totalAbstain);
  const simpleMajority = calculateSimpleMajority(effectiveVoting);
  const twoThirds = calculateTwoThirds(effectiveVoting);
  const requiredToPass = importantQuestion ? twoThirds : simpleMajority;

  const totalCast = totalFor + totalAgainst + totalAbstain;
  const eligibleToVote = totalPresent;

  let outcome: VoteTallyResult['outcome'] = 'pending';
  if (totalPresent === 0 || (totalCast === 0 && totalPass === 0)) {
    outcome = 'pending';
  } else if (vetoedBy.length > 0) {
    outcome = 'vetoed';
  } else if (remainingToVote > 0 || totalPass > 0) {
    outcome = 'in_progress';
  } else if (effectiveVoting > 0 && totalFor >= requiredToPass) {
    outcome = 'passed';
  } else {
    outcome = 'failed';
  }

  return {
    totalPresent,
    effectiveVoting,
    simpleMajority,
    twoThirds,
    requiredToPass,
    totalFor,
    totalAgainst,
    totalAbstain,
    totalPass,
    totalCast,
    eligibleToVote,
    remainingToVote,
    rightsQueue,
    vetoedBy,
    outcome,
  };
}

const STANCE_ROTATION: SpeakerStance[] = ['for', 'against', 'to'];

export function getNextRotationStanceAfter(stance: SpeakerStance): SpeakerStance {
  const idx = STANCE_ROTATION.indexOf(stance);
  return STANCE_ROTATION[(idx + 1) % STANCE_ROTATION.length];
}

export function resolveNextStanceInRotation(
  list: Pick<StanceSpeakersListState, 'forList' | 'againstList' | 'toList' | 'nextRotationStance'>
): SpeakerStance | null {
  const start = list.nextRotationStance ?? 'for';
  const startIdx = Math.max(0, STANCE_ROTATION.indexOf(start));
  const listsByStance: Record<SpeakerStance, number> = {
    for: list.forList.length,
    against: list.againstList.length,
    to: list.toList.length,
  };
  for (let offset = 0; offset < STANCE_ROTATION.length; offset++) {
    const candidate = STANCE_ROTATION[(startIdx + offset) % STANCE_ROTATION.length];
    if (listsByStance[candidate] > 0) {
      return candidate;
    }
  }
  return null;
}

export function formatTime(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Parses strings like "30", "30 secs", "1:30", "2m 15s", "2 min" into seconds.
 */
export function parseTimeInput(raw: string | number | undefined | null): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(0, Math.round(raw));
  }
  if (raw == null) return 0;
  const str = String(raw).trim().toLowerCase();
  if (!str) return 0;

  // MM:SS format
  const colonMatch = str.match(/^(\d+)\s*:\s*(\d{1,2})$/);
  if (colonMatch) {
    const mins = parseInt(colonMatch[1], 10);
    const secs = parseInt(colonMatch[2], 10);
    return Math.max(0, mins * 60 + secs);
  }

  // "2m 30s" or "2m"
  const minSecMatch = str.match(/(\d+)\s*m(?:in(?:ute)?s?)?(?:\s*(\d+)\s*s(?:ec(?:ond)?s?)?)?/);
  if (minSecMatch) {
    const mins = parseInt(minSecMatch[1], 10);
    const secs = minSecMatch[2] ? parseInt(minSecMatch[2], 10) : 0;
    return Math.max(0, mins * 60 + secs);
  }

  // Plain integer or "30 secs"
  const numMatch = str.match(/(\d+)/);
  if (numMatch) {
    return Math.max(0, parseInt(numMatch[1], 10));
  }

  return 0;
}

const MOTION_DISRUPTIVENESS_RANK: Record<MotionType, number> = {
  unmoderated_caucus: 6,
  moderated_caucus: 5,
  closure_of_debate: 4,
  move_to_voting: 4,
  table_debate: 3,
  set_speaker_time: 2,
  custom: 1,
};

export function getMotionDisruptivenessRank(motion: MotionItem): number {
  if (
    typeof motion.customDisruptiveness === 'number' &&
    Number.isFinite(motion.customDisruptiveness) &&
    motion.customDisruptiveness > 0
  ) {
    return motion.customDisruptiveness;
  }
  return MOTION_DISRUPTIVENESS_RANK[motion.type];
}

export function sortMotionsByDisruptiveness(motions: MotionItem[]): MotionItem[] {
  return [...motions].sort((a, b) => {
    const rankDiff = getMotionDisruptivenessRank(b) - getMotionDisruptivenessRank(a);
    if (rankDiff !== 0) return rankDiff;
    const totalDiff = (b.totalSeconds ?? 0) - (a.totalSeconds ?? 0);
    if (totalDiff !== 0) return totalDiff;
    return a.createdAt - b.createdAt;
  });
}

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}
