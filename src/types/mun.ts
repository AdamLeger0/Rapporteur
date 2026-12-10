export type AttendanceStatus = 'present' | 'present_and_voting' | 'absent';

export type VoteChoice =
  | 'for'
  | 'for_with_rights'
  | 'against'
  | 'against_with_rights'
  | 'abstain'
  | 'abstain_with_rights'
  | 'pass'
  | null;

export interface Delegation {
  id: string;
  name: string;
  attendance: AttendanceStatus;
  vote: VoteChoice;
  isP5?: boolean;
}

export type SpeakerStance = 'for' | 'against' | 'to';

export interface SpeakerEntry {
  id: string;
  delegationName: string;
  addedAt: number;
}

export interface StanceActiveSpeaker {
  delegationName: string;
  stance: SpeakerStance;
  poisUsed: number;
}

export interface StanceSpokenEntry {
  delegationName: string;
  stance: SpeakerStance;
  timestamp: number;
}

export interface StanceSpeakersListState {
  title: string;
  poi: number;
  speakerTimeSeconds: number;
  forList: SpeakerEntry[];
  againstList: SpeakerEntry[];
  toList: SpeakerEntry[];
  spokenHistory: StanceSpokenEntry[];
  activeSpeaker: StanceActiveSpeaker | null;
}

export interface SecurityCouncilActiveSpeaker {
  delegationName: string;
  poisUsed: number;
}

export interface SecurityCouncilSpokenEntry {
  delegationName: string;
  timestamp: number;
}

export interface SecurityCouncilListState {
  title: string;
  poi: number;
  speakerTimeSeconds: number;
  queue: SpeakerEntry[];
  spokenHistory: SecurityCouncilSpokenEntry[];
  activeSpeaker: SecurityCouncilActiveSpeaker | null;
}

export type MotionType =
  | 'moderated_caucus'
  | 'unmoderated_caucus'
  | 'set_speaker_time'
  | 'move_to_voting'
  | 'table_debate'
  | 'closure_of_debate'
  | 'custom';

export interface MotionItem {
  id: string;
  type: MotionType;
  proposer: string;
  topic: string;
  totalSeconds?: number;
  speakingSeconds?: number;
  status: 'pending' | 'passed' | 'failed';
  createdAt: number;
}

export interface VoteRecord {
  id: string;
  title: string;
  timestamp: number;
  importantQuestion: boolean;
  requiredToPass: number;
  totalPresent: number;
  totalFor: number;
  totalAgainst: number;
  totalAbstain: number;
  passed: boolean;
  vetoed?: boolean;
}

export type ActiveTab =
  | 'roll-call'
  | 'resolution-speakers'
  | 'amendment-speakers'
  | 'security-council'
  | 'motions';

export interface CommitteeState {
  committeeName: string;
  sessionLabel: string;
  importantQuestion: boolean;
  rollCallPoi: number;
  rollCallSpeakerTimeSeconds: number;
  enforcePVNoAbstain: boolean;
  enableP5Veto: boolean;
  delegations: Delegation[];
  resolutionList: StanceSpeakersListState;
  amendmentList: StanceSpeakersListState;
  securityCouncilList: SecurityCouncilListState;
  motions: MotionItem[];
  voteHistory: VoteRecord[];
  theme: 'light' | 'dark';
  soundEnabled: boolean;
}
