import * as XLSX from 'xlsx';
import {
  AttendanceStatus,
  CommitteeState,
  Delegation,
  SpeakerEntry,
  VoteChoice,
} from '../types/mun';
import { createBlankCommitteePreset } from '../data/presets';
import {
  calculateVoteTallies,
  countAttendance,
  createId,
  parseTimeInput,
} from './calculations';

export interface ExportResult {
  filename: string;
  exportedAt: string;
}

function makeExportStamp(date: Date): { fileStamp: string; displayTime: string } {
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return {
    fileStamp: `${y}${m}${d}_${hh}${mm}${ss}`,
    displayTime: `${y}-${m}-${d} ${hh}:${mm}:${ss}`,
  };
}

function sanitizeFilenameBase(committeeName: string): string {
  const base = (committeeName || 'MUN_Committee')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return base || 'MUN_Committee';
}

const VOTE_TO_EXCEL: Record<Exclude<VoteChoice, null>, string> = {
  for: 'For',
  for_with_rights: 'For With Rights',
  against: 'Against',
  against_with_rights: 'Against With Rights',
  abstain: 'Abstain',
  abstain_with_rights: 'Abstain With Rights',
  pass: 'Pass',
};

function excelVoteToChoice(raw: unknown): VoteChoice {
  if (raw == null) return null;
  const val = String(raw).trim().toLowerCase();
  if (!val) return null;
  if (val === 'for') return 'for';
  if (val === 'for with rights' || val === 'f with r') return 'for_with_rights';
  if (val === 'against' || val === 'ag') return 'against';
  if (val === 'against with rights' || val === 'agr') return 'against_with_rights';
  if (val === 'abstain' || val === 'ab') return 'abstain';
  if (val === 'abstain with rights') return 'abstain_with_rights';
  if (val === 'pass') return 'pass';
  return null;
}

function isTruthyCell(raw: unknown): boolean {
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number') return raw !== 0;
  if (typeof raw === 'string') {
    const s = raw.trim().toLowerCase();
    return s === 'true' || s === 'yes' || s === 'x' || s === '1';
  }
  return false;
}

export function exportCommitteeToExcel(state: CommitteeState): ExportResult {
  const wb = XLSX.utils.book_new();

  // 1. Roll Call Sheet (matches WUMUN Roll Call layout + formulas)
  const rollRows: (string | number | boolean | { f: string })[][] = [];
  const totalRows = Math.max(state.delegations.length + 1, 22);

  for (let i = 0; i < totalRows; i++) {
    rollRows.push(new Array(9).fill(''));
  }

  rollRows[0] = [
    'Member State',
    'Present',
    'Present and Voting',
    'Absent',
    'Voting Results:',
    '',
    '',
    '',
    'Notes:',
  ];

  state.delegations.forEach((del, idx) => {
    const r = idx + 1;
    rollRows[r][0] = del.name;
    rollRows[r][1] = del.attendance === 'present';
    rollRows[r][2] = del.attendance === 'present_and_voting';
    rollRows[r][3] = del.attendance === 'absent';
    rollRows[r][4] = del.vote ? VOTE_TO_EXCEL[del.vote] : '';
  });

  rollRows[1][8] = 'IQ= Important Question';
  rollRows[2][6] = 'Present : ';
  rollRows[2][7] = { f: 'COUNTIF(B$2:B1044, TRUE)+COUNTIF(C$2:C1044, TRUE)' };
  rollRows[3][6] = 'Majority: ';
  rollRows[3][7] = { f: 'IF($H$3 = 0, 0, ROUNDUP($H$3/2 + 0.5,0))' };
  rollRows[3][8] = '(place a "x" if yes)';
  rollRows[4][6] = '2/3rd: ';
  rollRows[4][7] = { f: 'ROUNDUP($H$3 * 2/3,0)' };
  rollRows[4][8] = 'for dels to know what the vote requires';
  rollRows[5][6] = 'IQ: ';
  rollRows[5][7] = state.importantQuestion;
  rollRows[6][6] = 'POI: ';
  rollRows[6][7] = state.rollCallPoi;
  rollRows[7][6] = "Speaker's Time: ";
  rollRows[7][7] = state.rollCallSpeakerTimeSeconds;

  rollRows[10][6] = 'ag = against';
  rollRows[11][6] = 'agr = against with rights';
  rollRows[12][6] = 'for = for';
  rollRows[13][6] = 'f with r = for with rights';
  rollRows[14][6] = 'ab = abstain';

  rollRows[16][6] = 'Total For:';
  rollRows[16][7] = {
    f: 'COUNTIF($E$2:$E1044, "For") + COUNTIF($E$2:$E1044, "For With Rights")',
  };
  rollRows[17][6] = 'Total Against:';
  rollRows[17][7] = {
    f: 'COUNTIF($E$2:$E1044, "Against") + COUNTIF($E$2:$E1044, "Against With Rights")',
  };
  rollRows[18][6] = 'Abstain:';
  rollRows[18][7] = {
    f: 'COUNTIF($E$2:$E1044, "Abstain") + COUNTIF($E$2:$E1044, "Abstain With Rights")',
  };
  rollRows[19][6] = 'Total:';
  rollRows[19][7] = { f: 'SUM(H17:H19)' };

  const wsRoll = XLSX.utils.aoa_to_sheet(rollRows);
  wsRoll['!merges'] = [
    { s: { r: 10, c: 6 }, e: { r: 10, c: 7 } },
    { s: { r: 11, c: 6 }, e: { r: 11, c: 7 } },
    { s: { r: 12, c: 6 }, e: { r: 12, c: 7 } },
    { s: { r: 13, c: 6 }, e: { r: 13, c: 7 } },
    { s: { r: 14, c: 6 }, e: { r: 14, c: 7 } },
  ];
  wsRoll['!cols'] = [
    { wch: 22 },
    { wch: 10 },
    { wch: 18 },
    { wch: 10 },
    { wch: 20 },
    { wch: 4 },
    { wch: 16 },
    { wch: 10 },
    { wch: 32 },
  ];
  XLSX.utils.book_append_sheet(wb, wsRoll, 'Roll Call');

  const buildStanceSheet = (
    title: string,
    forList: SpeakerEntry[],
    againstList: SpeakerEntry[],
    toList: SpeakerEntry[],
    poi: number,
    speakerTimeSeconds: number
  ) => {
    const maxLen = Math.max(forList.length, againstList.length, toList.length, 5);
    const rows: (string | number | boolean | { f: string })[][] = [];
    for (let i = 0; i < maxLen + 3; i++) {
      rows.push(new Array(7).fill(''));
    }

    rows[0][0] = title;
    rows[0][6] = 'Notes:';
    rows[1][0] = 'FOR';
    rows[1][1] = 'AGAINST';
    rows[1][2] = 'TO';
    rows[1][4] = 'Present : ';
    rows[1][5] = { f: "'Roll Call'!$H$3" };
    rows[1][6] = 'IQ= Important Question';

    rows[2][4] = 'Majority: ';
    rows[2][5] = { f: "'Roll Call'!$H$4" };
    rows[3][4] = '2/3rd: ';
    rows[3][5] = { f: "'Roll Call'!$H$5" };
    rows[4][4] = 'IQ: ';
    rows[4][5] = { f: "'Roll Call'!$H$6" };
    rows[5][4] = 'POI: ';
    rows[5][5] = poi;
    rows[6][4] = "Speaker's Time: ";
    rows[6][5] = speakerTimeSeconds;

    for (let i = 0; i < maxLen; i++) {
      const r = i + 2;
      if (forList[i]) rows[r][0] = forList[i].delegationName;
      if (againstList[i]) rows[r][1] = againstList[i].delegationName;
      if (toList[i]) rows[r][2] = toList[i].delegationName;
    }

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 2 } }];
    ws['!cols'] = [
      { wch: 20 },
      { wch: 20 },
      { wch: 20 },
      { wch: 4 },
      { wch: 16 },
      { wch: 10 },
      { wch: 26 },
    ];
    return ws;
  };

  XLSX.utils.book_append_sheet(
    wb,
    buildStanceSheet(
      state.resolutionList.title,
      state.resolutionList.forList,
      state.resolutionList.againstList,
      state.resolutionList.toList,
      state.resolutionList.poi,
      state.resolutionList.speakerTimeSeconds
    ),
    'Resolution Speakers List'
  );

  XLSX.utils.book_append_sheet(
    wb,
    buildStanceSheet(
      state.amendmentList.title,
      state.amendmentList.forList,
      state.amendmentList.againstList,
      state.amendmentList.toList,
      state.amendmentList.poi,
      state.amendmentList.speakerTimeSeconds
    ),
    'Amendment Speakers List'
  );

  // 4. General Speakers List Sheet
  const gslMax = Math.max(state.generalSpeakersList.queue.length + 1, 7);
  const gslRows: (string | number | boolean | { f: string })[][] = [];
  for (let i = 0; i < gslMax; i++) {
    gslRows.push(new Array(5).fill(''));
  }
  gslRows[0][0] = state.generalSpeakersList.title;
  gslRows[0][2] = 'Present : ';
  gslRows[0][3] = { f: "'Roll Call'!$H$3" };
  gslRows[0][4] = 'Notes:';

  gslRows[1][2] = 'Majority: ';
  gslRows[1][3] = { f: "'Roll Call'!$H$4" };
  gslRows[1][4] = 'IQ= Important Question';

  gslRows[2][2] = '2/3rd: ';
  gslRows[2][3] = { f: "'Roll Call'!$H$5" };

  gslRows[3][2] = 'IQ: ';
  gslRows[3][3] = { f: "'Roll Call'!$H$6" };

  gslRows[4][2] = 'POI: ';
  gslRows[4][3] = state.generalSpeakersList.poi;

  gslRows[5][2] = "Speaker's Time: ";
  gslRows[5][3] = `${state.generalSpeakersList.speakerTimeSeconds} secs`;

  state.generalSpeakersList.queue.forEach((sp, idx) => {
    gslRows[idx + 1][0] = sp.delegationName;
  });

  const wsGsl = XLSX.utils.aoa_to_sheet(gslRows);
  wsGsl['!cols'] = [
    { wch: 24 },
    { wch: 4 },
    { wch: 16 },
    { wch: 12 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, wsGsl, 'General Speakers List');

  const now = new Date();
  const { fileStamp, displayTime } = makeExportStamp(now);
  const safeName = sanitizeFilenameBase(state.committeeName);
  const filename = `${safeName}_Rapporteur_${fileStamp}.xlsx`;
  XLSX.writeFile(wb, filename);
  return { filename, exportedAt: displayTime };
}

function getSheetRows(ws: XLSX.WorkSheet): unknown[][] {
  return XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' }) as unknown[][];
}

function extractSpeakersFromStanceSheet(ws: XLSX.WorkSheet) {
  const rows = getSheetRows(ws);
  const title = String(rows[0]?.[0] || '').trim();
  const forList: SpeakerEntry[] = [];
  const againstList: SpeakerEntry[] = [];
  const toList: SpeakerEntry[] = [];
  let poi = 2;
  let speakerTimeSeconds = 20;

  let headerRowIdx = 1;
  for (let r = 0; r < Math.min(rows.length, 5); r++) {
    const c0 = String(rows[r]?.[0] || '').trim().toUpperCase();
    const c1 = String(rows[r]?.[1] || '').trim().toUpperCase();
    if (c0 === 'FOR' || c1 === 'AGAINST') {
      headerRowIdx = r;
      break;
    }
  }

  for (let r = headerRowIdx + 1; r < rows.length; r++) {
    const row = rows[r] || [];
    const fName = String(row[0] || '').trim();
    const aName = String(row[1] || '').trim();
    const tName = String(row[2] || '').trim();
    if (fName) forList.push({ id: createId('sp'), delegationName: fName, addedAt: Date.now() + r });
    if (aName) againstList.push({ id: createId('sp'), delegationName: aName, addedAt: Date.now() + r });
    if (tName) toList.push({ id: createId('sp'), delegationName: tName, addedAt: Date.now() + r });
  }

  for (let r = 0; r < Math.min(rows.length, 15); r++) {
    const row = rows[r] || [];
    for (let c = 0; c < row.length - 1; c++) {
      const label = String(row[c] || '').trim().toLowerCase();
      if (label.startsWith('poi')) {
        const parsed = parseInt(String(row[c + 1] || '0'), 10);
        if (!Number.isNaN(parsed)) poi = Math.max(0, parsed);
      } else if (label.includes("speaker's time") || label.includes('speaker time')) {
        const parsed = parseTimeInput(row[c + 1] as string | number);
        if (parsed > 0) speakerTimeSeconds = parsed;
      }
    }
  }

  return { title, forList, againstList, toList, poi, speakerTimeSeconds };
}

export async function importCommitteeFromExcel(
  file: File,
  currentState: CommitteeState
): Promise<CommitteeState> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const next: CommitteeState = {
    ...currentState,
    delegations: [],
    resolutionList: { ...currentState.resolutionList, forList: [], againstList: [], toList: [], activeSpeaker: null },
    amendmentList: { ...currentState.amendmentList, forList: [], againstList: [], toList: [], activeSpeaker: null },
    generalSpeakersList: { ...currentState.generalSpeakersList, queue: [], activeSpeaker: null },
  };

  const rollSheetName =
    wb.SheetNames.find((n) => n.toLowerCase().includes('roll call')) || wb.SheetNames[0];
  if (rollSheetName) {
    const rows = getSheetRows(wb.Sheets[rollSheetName]);
    const headerRow = rows[0] || [];
    const isWumunRollCall = String(headerRow[0] || '')
      .trim()
      .toLowerCase()
      .includes('member');

    const startRow = isWumunRollCall ? 1 : 0;
    const delegations: Delegation[] = [];

    for (let r = startRow; r < rows.length; r++) {
      const row = rows[r] || [];
      const name = String(row[0] || '').trim();
      if (!name) continue;
      if (name.toLowerCase() === 'member state' || name.toLowerCase() === 'country') continue;

      let attendance: AttendanceStatus = 'absent';
      if (isWumunRollCall) {
        const isPresent = isTruthyCell(row[1]);
        const isPV = isTruthyCell(row[2]);
        const isAbsent = isTruthyCell(row[3]);
        if (isPV) attendance = 'present_and_voting';
        else if (isPresent) attendance = 'present';
        else if (isAbsent) attendance = 'absent';
      } else {
        attendance = 'present';
      }

      const vote = isWumunRollCall ? excelVoteToChoice(row[4]) : null;
      const isP5 = [
        'china',
        'france',
        'russian federation',
        'russia',
        'uk',
        'united kingdom',
        'united states',
        'usa',
      ].includes(name.toLowerCase());
      delegations.push({
        id: createId('del'),
        name,
        attendance,
        vote: attendance === 'absent' ? null : vote,
        isP5,
      });
    }

    next.delegations = delegations;

    for (let r = 0; r < Math.min(rows.length, 15); r++) {
      const row = rows[r] || [];
      for (let c = 0; c < row.length - 1; c++) {
        const label = String(row[c] || '').trim().toLowerCase();
        if (label.startsWith('iq')) {
          next.importantQuestion = isTruthyCell(row[c + 1]);
        } else if (label.startsWith('poi')) {
          const val = parseInt(String(row[c + 1] || '0'), 10);
          if (!Number.isNaN(val)) next.rollCallPoi = Math.max(0, val);
        } else if (label.includes("speaker's time") || label.includes('speaker time')) {
          next.rollCallSpeakerTimeSeconds = parseTimeInput(row[c + 1] as string | number);
        }
      }
    }
  }

  const resSheetName = wb.SheetNames.find((n) => n.toLowerCase().includes('resolution'));
  if (resSheetName) {
    const parsed = extractSpeakersFromStanceSheet(wb.Sheets[resSheetName]);
    next.resolutionList = {
      ...next.resolutionList,
      title: parsed.title || 'Resolution Speakers List',
      forList: parsed.forList,
      againstList: parsed.againstList,
      toList: parsed.toList,
      poi: parsed.poi,
      speakerTimeSeconds: parsed.speakerTimeSeconds,
    };
  }

  const amdSheetName = wb.SheetNames.find((n) => n.toLowerCase().includes('amendment'));
  if (amdSheetName) {
    const parsed = extractSpeakersFromStanceSheet(wb.Sheets[amdSheetName]);
    next.amendmentList = {
      ...next.amendmentList,
      title: parsed.title || 'Amendment Speakers List',
      forList: parsed.forList,
      againstList: parsed.againstList,
      toList: parsed.toList,
      poi: parsed.poi,
      speakerTimeSeconds: parsed.speakerTimeSeconds,
    };
  }

  const gslSheetName = wb.SheetNames.find(
    (n) =>
      n.toLowerCase().includes('general speaker') ||
      n.toLowerCase().includes('security council')
  );
  if (gslSheetName) {
    const rows = getSheetRows(wb.Sheets[gslSheetName]);
    const title = String(rows[0]?.[0] || "General Speaker's List").trim();
    const queue: SpeakerEntry[] = [];
    for (let r = 1; r < rows.length; r++) {
      const name = String(rows[r]?.[0] || '').trim();
      if (name) {
        queue.push({ id: createId('gsl'), delegationName: name, addedAt: Date.now() + r });
      }
    }
    let poi = 2;
    let speakerTimeSeconds = 30;
    for (let r = 0; r < Math.min(rows.length, 15); r++) {
      const row = rows[r] || [];
      for (let c = 0; c < row.length - 1; c++) {
        const label = String(row[c] || '').trim().toLowerCase();
        if (label.startsWith('poi')) {
          const val = parseInt(String(row[c + 1] || '0'), 10);
          if (!Number.isNaN(val)) poi = Math.max(0, val);
        } else if (label.includes("speaker's time") || label.includes('speaker time')) {
          const parsed = parseTimeInput(row[c + 1] as string | number);
          if (parsed > 0) speakerTimeSeconds = parsed;
        }
      }
    }
    next.generalSpeakersList = {
      ...next.generalSpeakersList,
      title,
      queue,
      poi,
      speakerTimeSeconds,
    };
  }

  return next;
}

export function exportCommitteeToJson(state: CommitteeState): ExportResult {
  const now = new Date();
  const { fileStamp, displayTime } = makeExportStamp(now);
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = sanitizeFilenameBase(state.committeeName);
  const filename = `${safeName}_Backup_${fileStamp}.json`;
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return { filename, exportedAt: displayTime };
}

export function buildMinutesText(state: CommitteeState): string {
  const now = new Date();
  const { displayTime } = makeExportStamp(now);
  const att = countAttendance(state.delegations);
  const tally = calculateVoteTallies(
    state.delegations,
    state.importantQuestion,
    state.enableP5Veto
  );

  const fmtQueue = (entries: SpeakerEntry[]) =>
    entries.length === 0
      ? '(empty)'
      : entries.map((e, i) => `${i + 1}. ${e.delegationName}`).join(', ');

  const lines: string[] = [
    '============================================================',
    'RAPPORTEUR SESSION MINUTES',
    `Committee: ${state.committeeName} (${state.sessionLabel})`,
    `Exported:  ${displayTime}`,
    '============================================================',
    `Present: ${att.totalPresent} (${att.presentOnly} Present, ${att.presentAndVoting} P&V, ${att.absent} Absent)`,
  ];

  if (tally.totalAbstain > 0) {
    lines.push(
      `Effective Voting (excl. ${tally.totalAbstain} Abstentions): ${tally.effectiveVoting}`
    );
  }
  lines.push(
    `Simple Majority: ${tally.simpleMajority} | 2/3rd Majority: ${tally.twoThirds} | IQ: ${state.importantQuestion ? 'YES' : 'NO'} | P5 Veto: ${state.enableP5Veto ? 'ON' : 'OFF'}`
  );
  lines.push('');
  lines.push(
    `CURRENT VOTE TALLY: For=${tally.totalFor} Against=${tally.totalAgainst} Abstain=${tally.totalAbstain} (${tally.outcome.toUpperCase()})`
  );
  lines.push('');
  lines.push('VOTE HISTORY:');
  if (state.voteHistory.length === 0) {
    lines.push('  (none recorded)');
  } else {
    for (const v of state.voteHistory) {
      const status = v.vetoed ? 'VETOED' : v.passed ? 'PASSED' : 'FAILED';
      lines.push(
        `  - ${v.title} -> ${status} (For ${v.totalFor}, Ag ${v.totalAgainst}, Ab ${v.totalAbstain}, Req ${v.requiredToPass})`
      );
    }
  }
  lines.push('');
  lines.push('SPEAKERS LISTS & RECENTLY SPOKEN:');
  lines.push(
    `  GSL Floor: ${state.generalSpeakersList.activeSpeaker ? state.generalSpeakersList.activeSpeaker.delegationName : '(Open)'}`
  );
  lines.push(`  GSL Queue: ${fmtQueue(state.generalSpeakersList.queue)}`);
  lines.push(
    `  GSL Recent: ${
      state.generalSpeakersList.spokenHistory.length === 0
        ? '(none)'
        : state.generalSpeakersList.spokenHistory
            .map((h) => (h.yieldNote ? `${h.delegationName} (${h.yieldNote})` : h.delegationName))
            .join(', ')
    }`
  );
  lines.push(
    `  Resolution Floor: ${
      state.resolutionList.activeSpeaker
        ? `${state.resolutionList.activeSpeaker.delegationName} [${state.resolutionList.activeSpeaker.stance.toUpperCase()}]`
        : '(Open)'
    }`
  );
  lines.push(`    FOR: ${fmtQueue(state.resolutionList.forList)}`);
  lines.push(`    AGAINST: ${fmtQueue(state.resolutionList.againstList)}`);
  lines.push(`    TO: ${fmtQueue(state.resolutionList.toList)}`);
  lines.push(
    `  Amendment Floor: ${
      state.amendmentList.activeSpeaker
        ? `${state.amendmentList.activeSpeaker.delegationName} [${state.amendmentList.activeSpeaker.stance.toUpperCase()}]`
        : '(Open)'
    }`
  );
  lines.push(`    FOR: ${fmtQueue(state.amendmentList.forList)}`);
  lines.push(`    AGAINST: ${fmtQueue(state.amendmentList.againstList)}`);
  lines.push(`    TO: ${fmtQueue(state.amendmentList.toList)}`);
  lines.push('');
  lines.push('MOTIONS SUMMARY:');
  if (state.motions.length === 0) {
    lines.push('  (none)');
  } else {
    for (const m of state.motions) {
      lines.push(
        `  - [${m.status.toUpperCase()}] [${m.type.toUpperCase()}] ${m.topic} (${m.proposer})`
      );
    }
  }

  return lines.join('\n');
}

export function exportMinutesToTxt(state: CommitteeState): ExportResult {
  const now = new Date();
  const { fileStamp, displayTime } = makeExportStamp(now);
  const safeName = sanitizeFilenameBase(state.committeeName);
  const filename = `${safeName}_Minutes_${fileStamp}.txt`;
  const blob = new Blob([buildMinutesText(state)], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return { filename, exportedAt: displayTime };
}

export function parseCommitteeFromJson(raw: string): CommitteeState {
  const parsed = JSON.parse(raw) as Partial<CommitteeState> & {
    securityCouncilList?: CommitteeState['generalSpeakersList'];
  };
  const fallback = createBlankCommitteePreset();
  if (!parsed || !Array.isArray(parsed.delegations)) {
    throw new Error('Invalid Rapporteur backup JSON: missing delegations list.');
  }
  return {
    ...fallback,
    ...parsed,
    resolutionList: { ...fallback.resolutionList, ...parsed.resolutionList },
    amendmentList: { ...fallback.amendmentList, ...parsed.amendmentList },
    generalSpeakersList: {
      ...fallback.generalSpeakersList,
      ...(parsed.generalSpeakersList || parsed.securityCouncilList),
    },
    motions: Array.isArray(parsed.motions) ? parsed.motions : [],
    voteHistory: Array.isArray(parsed.voteHistory) ? parsed.voteHistory : [],
  };
}
