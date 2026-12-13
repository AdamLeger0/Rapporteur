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
  yieldNote?: string;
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
  nextRotationStance?: SpeakerStance;
}

export interface GeneralSpeakersActiveSpeaker {
  delegationName: string;
  poisUsed: number;
}

export interface GeneralSpeakersSpokenEntry {
  delegationName: string;
  timestamp: number;
  yieldNote?: string;
}

export interface GeneralSpeakersListState {
  title: string;
  poi: number;
  speakerTimeSeconds: number;
  queue: SpeakerEntry[];
  spokenHistory: GeneralSpeakersSpokenEntry[];
  activeSpeaker: GeneralSpeakersActiveSpeaker | null;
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
  customDisruptiveness?: number;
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
  | 'general-speakers'
  | 'motions';

export type PresetId =
  | 'blank'
  | 'general-assembly'
  | 'legal'
  | 'polsec'
  | 'sochum'
  | 'security-council'
  | 'unccd'
  | 'copuos'
  | 'imo'
  | 'icj';

export type ProjectorScene =
  | 'follow'
  | 'roll-call'
  | 'voting-tally'
  | 'resolution-speakers'
  | 'amendment-speakers'
  | 'general-speakers'
  | 'motions-caucus'
  | 'announcement';

export type ProjectorFontScale = 'compact' | 'standard' | 'large' | 'auditorium';

export interface ProjectorConfig {
  scene: ProjectorScene;
  frozen: boolean;
  blackout: boolean;
  fontScale: ProjectorFontScale;
  showHeader: boolean;
  showQuorumStrip: boolean;
  showPoiAndTimeInStrip: boolean;
  showActiveSpeaker: boolean;
  showTimer: boolean;
  showPoiPips: boolean;
  showSpeakerQueues: boolean;
  showVoteTotals: boolean;
  showIndividualVotes: boolean;
  showRightsQueue: boolean;
  showAnnouncementBanner: boolean;
  bannerText: string;
  holdScreenTitle: string;
  holdScreenSubtitle: string;
}

export interface LiveSpeakerTimerState {
  tab: 'resolution-speakers' | 'amendment-speakers' | 'general-speakers';
  speakerName: string | null;
  remainingSeconds: number;
  durationSeconds: number;
  running: boolean;
}

export interface LiveCaucusTimerState {
  topic: string;
  type: 'moderated_caucus' | 'unmoderated_caucus';
  proposer: string;
  caucusRemaining: number;
  caucusRunning: boolean;
  speakerRemaining: number;
  speakerRunning: boolean;
}

export interface LiveTimerSnapshot {
  speakerTimer: LiveSpeakerTimerState | null;
  caucusTimer: LiveCaucusTimerState | null;
}

export interface ProjectorPayload {
  type: 'RAPPORTEUR_PROJECTOR_SYNC';
  state: CommitteeState;
  activeTab: ActiveTab;
  liveTimers: LiveTimerSnapshot;
  sentAt: number;
}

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
  generalSpeakersList: GeneralSpeakersListState;
  motions: MotionItem[];
  voteHistory: VoteRecord[];
  projectorConfig: ProjectorConfig;
  theme: 'light' | 'dark';
  soundEnabled: boolean;
}
