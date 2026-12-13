import { useCallback, useEffect, useState } from 'react';
import {
  AttendanceStatus,
  CommitteeState,
  MotionItem,
  PresetId,
  ProjectorConfig,
  SpeakerStance,
  VoteChoice,
  VoteRecord,
} from '../types/mun';
import {
  buildPresetState,
  createBlankCommitteePreset,
  DEFAULT_PROJECTOR_CONFIG,
} from '../data/presets';
import { normalizeMemberStateName } from '../data/unMemberStates';
import {
  calculateVoteTallies,
  createId,
  getNextRotationStanceAfter,
} from '../utils/calculations';

const STORAGE_KEY = 'rapporteur_wumun_state_v2';
const MAX_UNDO_HISTORY = 40;

function loadInitialState(): CommitteeState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CommitteeState>;
      const base = createBlankCommitteePreset();
      if (parsed && Array.isArray(parsed.delegations)) {
        return {
          ...base,
          ...parsed,
          resolutionList: { ...base.resolutionList, ...parsed.resolutionList },
          amendmentList: { ...base.amendmentList, ...parsed.amendmentList },
          generalSpeakersList: { ...base.generalSpeakersList, ...parsed.generalSpeakersList },
          projectorConfig: { ...DEFAULT_PROJECTOR_CONFIG, ...parsed.projectorConfig },
          motions: Array.isArray(parsed.motions) ? parsed.motions : [],
          voteHistory: Array.isArray(parsed.voteHistory) ? parsed.voteHistory : [],
        };
      }
    }
  } catch {
    // Ignore storage errors and fall back to blank committee
  }
  return createBlankCommitteePreset();
}

export function useCommitteeStore() {
  const [state, setState] = useState<CommitteeState>(loadInitialState);
  const [undoStack, setUndoStack] = useState<CommitteeState[]>([]);

  const commitState = useCallback(
    (updater: (prev: CommitteeState) => CommitteeState) => {
      setState((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        setUndoStack((hist) => [...hist.slice(-(MAX_UNDO_HISTORY - 1)), prev]);
        return next;
      });
    },
    []
  );

  const undo = useCallback(() => {
    setUndoStack((hist) => {
      if (hist.length === 0) return hist;
      const previous = hist[hist.length - 1];
      setState(previous);
      return hist.slice(0, -1);
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
  }, [state.theme]);

  const setCommitteeInfo = useCallback(
    (committeeName: string, sessionLabel: string) => {
      commitState((prev) => ({ ...prev, committeeName, sessionLabel }));
    },
    [commitState]
  );

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'light' ? 'dark' : 'light',
    }));
  }, []);

  const toggleSound = useCallback(() => {
    setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  const toggleImportantQuestion = useCallback(() => {
    commitState((prev) => ({ ...prev, importantQuestion: !prev.importantQuestion }));
  }, [commitState]);

  const setEnforcePVNoAbstain = useCallback(
    (enforcePVNoAbstain: boolean) => {
      commitState((prev) => ({
        ...prev,
        enforcePVNoAbstain,
        delegations: enforcePVNoAbstain
          ? prev.delegations.map((d) =>
              d.attendance === 'present_and_voting' &&
              (d.vote === 'abstain' || d.vote === 'abstain_with_rights')
                ? { ...d, vote: null }
                : d
            )
          : prev.delegations,
      }));
    },
    [commitState]
  );

  const setEnableP5Veto = useCallback(
    (enableP5Veto: boolean) => {
      commitState((prev) => ({ ...prev, enableP5Veto }));
    },
    [commitState]
  );

  const setRollCallPoi = useCallback(
    (poi: number) => {
      commitState((prev) => ({ ...prev, rollCallPoi: Math.max(0, poi) }));
    },
    [commitState]
  );

  const setRollCallSpeakerTime = useCallback(
    (seconds: number) => {
      commitState((prev) => ({ ...prev, rollCallSpeakerTimeSeconds: Math.max(0, seconds) }));
    },
    [commitState]
  );

  // Roll Call Delegation actions
  const setDelegationAttendance = useCallback(
    (id: string, attendance: AttendanceStatus) => {
      commitState((prev) => ({
        ...prev,
        delegations: prev.delegations.map((d) => {
          if (d.id !== id) return d;
          let nextVote = d.vote;
          if (attendance === 'absent') {
            nextVote = null;
          } else if (
            attendance === 'present_and_voting' &&
            prev.enforcePVNoAbstain &&
            (d.vote === 'abstain' || d.vote === 'abstain_with_rights')
          ) {
            nextVote = null;
          }
          return { ...d, attendance, vote: nextVote };
        }),
      }));
    },
    [commitState]
  );

  const setAllAttendance = useCallback(
    (attendance: AttendanceStatus) => {
      commitState((prev) => ({
        ...prev,
        delegations: prev.delegations.map((d) => ({
          ...d,
          attendance,
          vote:
            attendance === 'absent'
              ? null
              : attendance === 'present_and_voting' &&
                  prev.enforcePVNoAbstain &&
                  (d.vote === 'abstain' || d.vote === 'abstain_with_rights')
                ? null
                : d.vote,
        })),
      }));
    },
    [commitState]
  );

  const setDelegationVote = useCallback(
    (id: string, vote: VoteChoice) => {
      commitState((prev) => ({
        ...prev,
        delegations: prev.delegations.map((d) => {
          if (d.id !== id || d.attendance === 'absent') return d;
          if (
            d.attendance === 'present_and_voting' &&
            prev.enforcePVNoAbstain &&
            (vote === 'abstain' || vote === 'abstain_with_rights')
          ) {
            return d;
          }
          return { ...d, vote };
        }),
      }));
    },
    [commitState]
  );

  const toggleDelegationP5 = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        delegations: prev.delegations.map((d) =>
          d.id === id ? { ...d, isP5: !d.isP5 } : d
        ),
      }));
    },
    [commitState]
  );

  const addDelegation = useCallback(
    (name: string, attendance: AttendanceStatus = 'present') => {
      const normalized = normalizeMemberStateName(name);
      if (!normalized) return;
      commitState((prev) => {
        if (prev.delegations.some((d) => d.name.toLowerCase() === normalized.toLowerCase())) {
          return prev;
        }
        const isP5 = [
          'china',
          'france',
          'russian federation',
          'united kingdom',
          'united states',
        ].includes(normalized.toLowerCase());
        const nextList = [
          ...prev.delegations,
          {
            id: createId('del'),
            name: normalized,
            attendance,
            vote: null,
            isP5,
          },
        ].sort((a, b) => a.name.localeCompare(b.name));
        return { ...prev, delegations: nextList };
      });
    },
    [commitState]
  );

  const addDelegationsBatch = useCallback(
    (names: string[], attendance: AttendanceStatus = 'present') => {
      commitState((prev) => {
        const existing = new Set(prev.delegations.map((d) => d.name.toLowerCase()));
        const additions = [];
        for (const raw of names) {
          const normalized = normalizeMemberStateName(raw);
          if (!normalized || existing.has(normalized.toLowerCase())) continue;
          existing.add(normalized.toLowerCase());
          const isP5 = [
            'china',
            'france',
            'russian federation',
            'united kingdom',
            'united states',
          ].includes(normalized.toLowerCase());
          additions.push({
            id: createId('del'),
            name: normalized,
            attendance,
            vote: null,
            isP5,
          });
        }
        if (additions.length === 0) return prev;
        const nextList = [...prev.delegations, ...additions].sort((a, b) =>
          a.name.localeCompare(b.name)
        );
        return { ...prev, delegations: nextList };
      });
    },
    [commitState]
  );

  const removeDelegation = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        delegations: prev.delegations.filter((d) => d.id !== id),
      }));
    },
    [commitState]
  );

  const bulkSetDelegations = useCallback(
    (rawNames: string) => {
      const lines = rawNames
        .split(/\r?\n/)
        .map((s) => normalizeMemberStateName(s))
        .filter(Boolean);
      const unique = Array.from(new Set(lines)).sort((a, b) => a.localeCompare(b));
      commitState((prev) => ({
        ...prev,
        delegations: unique.map((name) => ({
          id: createId('del'),
          name,
          attendance: 'present',
          vote: null,
          isP5: [
            'china',
            'france',
            'russian federation',
            'united kingdom',
            'united states',
          ].includes(name.toLowerCase()),
        })),
      }));
    },
    [commitState]
  );

  const resetAllVotes = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      delegations: prev.delegations.map((d) => ({ ...d, vote: null })),
    }));
  }, [commitState]);

  const recordCurrentVote = useCallback(
    (title: string) => {
      commitState((prev) => {
        const tally = calculateVoteTallies(
          prev.delegations,
          prev.importantQuestion,
          prev.enableP5Veto
        );
        const record: VoteRecord = {
          id: createId('vote'),
          title: title.trim() || `Vote #${prev.voteHistory.length + 1}`,
          timestamp: Date.now(),
          importantQuestion: prev.importantQuestion,
          requiredToPass: tally.requiredToPass,
          totalPresent: tally.totalPresent,
          totalFor: tally.totalFor,
          totalAgainst: tally.totalAgainst,
          totalAbstain: tally.totalAbstain,
          passed: tally.outcome === 'passed',
          vetoed: tally.outcome === 'vetoed',
        };
        return {
          ...prev,
          voteHistory: [record, ...prev.voteHistory],
        };
      });
    },
    [commitState]
  );

  const clearVoteHistory = useCallback(() => {
    commitState((prev) => ({ ...prev, voteHistory: [] }));
  }, [commitState]);

  // Stance Speakers Lists (Resolution & Amendment)
  const updateStanceListMeta = useCallback(
    (
      listKey: 'resolutionList' | 'amendmentList',
      updates: Partial<{ title: string; poi: number; speakerTimeSeconds: number }>
    ) => {
      commitState((prev) => ({
        ...prev,
        [listKey]: {
          ...prev[listKey],
          ...updates,
          poi: updates.poi !== undefined ? Math.max(0, updates.poi) : prev[listKey].poi,
          speakerTimeSeconds:
            updates.speakerTimeSeconds !== undefined
              ? Math.max(1, updates.speakerTimeSeconds)
              : prev[listKey].speakerTimeSeconds,
        },
      }));
    },
    [commitState]
  );

  const addStanceSpeaker = useCallback(
    (listKey: 'resolutionList' | 'amendmentList', stance: SpeakerStance, delegationName: string) => {
      const normalized = normalizeMemberStateName(delegationName);
      if (!normalized) return;
      const colKey = stance === 'for' ? 'forList' : stance === 'against' ? 'againstList' : 'toList';
      commitState((prev) => ({
        ...prev,
        [listKey]: {
          ...prev[listKey],
          [colKey]: [
            ...prev[listKey][colKey],
            { id: createId('sp'), delegationName: normalized, addedAt: Date.now() },
          ],
        },
      }));
    },
    [commitState]
  );

  const removeStanceSpeaker = useCallback(
    (listKey: 'resolutionList' | 'amendmentList', stance: SpeakerStance, id: string) => {
      const colKey = stance === 'for' ? 'forList' : stance === 'against' ? 'againstList' : 'toList';
      commitState((prev) => ({
        ...prev,
        [listKey]: {
          ...prev[listKey],
          [colKey]: prev[listKey][colKey].filter((s) => s.id !== id),
        },
      }));
    },
    [commitState]
  );

  const moveStanceSpeaker = useCallback(
    (
      listKey: 'resolutionList' | 'amendmentList',
      stance: SpeakerStance,
      id: string,
      direction: -1 | 1
    ) => {
      const colKey = stance === 'for' ? 'forList' : stance === 'against' ? 'againstList' : 'toList';
      commitState((prev) => {
        const arr = [...prev[listKey][colKey]];
        const idx = arr.findIndex((s) => s.id === id);
        if (idx < 0) return prev;
        const target = idx + direction;
        if (target < 0 || target >= arr.length) return prev;
        [arr[idx], arr[target]] = [arr[target], arr[idx]];
        return {
          ...prev,
          [listKey]: { ...prev[listKey], [colKey]: arr },
        };
      });
    },
    [commitState]
  );

  const callStanceSpeaker = useCallback(
    (listKey: 'resolutionList' | 'amendmentList', stance: SpeakerStance, id?: string) => {
      const colKey = stance === 'for' ? 'forList' : stance === 'against' ? 'againstList' : 'toList';
      commitState((prev) => {
        const list = prev[listKey];
        const col = list[colKey];
        if (col.length === 0) return prev;
        const targetIdx = id ? col.findIndex((s) => s.id === id) : 0;
        if (targetIdx < 0) return prev;
        const picked = col[targetIdx];
        const remaining = col.filter((_, i) => i !== targetIdx);
        const nextHistory = list.activeSpeaker
          ? [
              {
                delegationName: list.activeSpeaker.delegationName,
                stance: list.activeSpeaker.stance,
                timestamp: Date.now(),
              },
              ...list.spokenHistory,
            ].slice(0, 30)
          : list.spokenHistory;

        return {
          ...prev,
          [listKey]: {
            ...list,
            [colKey]: remaining,
            spokenHistory: nextHistory,
            activeSpeaker: {
              delegationName: picked.delegationName,
              stance,
              poisUsed: 0,
            },
            nextRotationStance: getNextRotationStanceAfter(stance),
          },
        };
      });
    },
    [commitState]
  );

  const finishStanceSpeaker = useCallback(
    (listKey: 'resolutionList' | 'amendmentList', yieldNote?: string) => {
      commitState((prev) => {
        const list = prev[listKey];
        if (!list.activeSpeaker) return prev;
        return {
          ...prev,
          [listKey]: {
            ...list,
            activeSpeaker: null,
            spokenHistory: [
              {
                delegationName: list.activeSpeaker.delegationName,
                stance: list.activeSpeaker.stance,
                timestamp: Date.now(),
                yieldNote,
              },
              ...list.spokenHistory,
            ].slice(0, 30),
          },
        };
      });
    },
    [commitState]
  );

  const yieldStanceSpeakerToDelegate = useCallback(
    (
      listKey: 'resolutionList' | 'amendmentList',
      targetDelegationName: string,
      yieldNote?: string
    ) => {
      const targetName = normalizeMemberStateName(targetDelegationName);
      if (!targetName) return;
      commitState((prev) => {
        const list = prev[listKey];
        if (!list.activeSpeaker) return prev;
        const lower = targetName.toLowerCase();
        const currentStance = list.activeSpeaker.stance;
        const nextHistory = [
          {
            delegationName: list.activeSpeaker.delegationName,
            stance: currentStance,
            timestamp: Date.now(),
            yieldNote: yieldNote || `Yielded to ${targetName}`,
          },
          ...list.spokenHistory,
        ].slice(0, 30);

        return {
          ...prev,
          [listKey]: {
            ...list,
            forList: list.forList.filter((s) => s.delegationName.toLowerCase() !== lower),
            againstList: list.againstList.filter((s) => s.delegationName.toLowerCase() !== lower),
            toList: list.toList.filter((s) => s.delegationName.toLowerCase() !== lower),
            spokenHistory: nextHistory,
            activeSpeaker: {
              delegationName: targetName,
              stance: currentStance,
              poisUsed: 0,
            },
          },
        };
      });
    },
    [commitState]
  );

  const setStancePoisUsed = useCallback(
    (listKey: 'resolutionList' | 'amendmentList', poisUsed: number) => {
      commitState((prev) => {
        const active = prev[listKey].activeSpeaker;
        if (!active) return prev;
        return {
          ...prev,
          [listKey]: {
            ...prev[listKey],
            activeSpeaker: { ...active, poisUsed: Math.max(0, poisUsed) },
          },
        };
      });
    },
    [commitState]
  );

  const clearStanceList = useCallback(
    (listKey: 'resolutionList' | 'amendmentList') => {
      commitState((prev) => ({
        ...prev,
        [listKey]: {
          ...prev[listKey],
          forList: [],
          againstList: [],
          toList: [],
          activeSpeaker: null,
          nextRotationStance: 'for',
        },
      }));
    },
    [commitState]
  );

  // General Speaker's List
  const updateGeneralSpeakersMeta = useCallback(
    (updates: Partial<{ title: string; poi: number; speakerTimeSeconds: number }>) => {
      commitState((prev) => ({
        ...prev,
        generalSpeakersList: {
          ...prev.generalSpeakersList,
          ...updates,
          poi:
            updates.poi !== undefined ? Math.max(0, updates.poi) : prev.generalSpeakersList.poi,
          speakerTimeSeconds:
            updates.speakerTimeSeconds !== undefined
              ? Math.max(1, updates.speakerTimeSeconds)
              : prev.generalSpeakersList.speakerTimeSeconds,
        },
      }));
    },
    [commitState]
  );

  const addGeneralSpeakersEntry = useCallback(
    (delegationName: string) => {
      const normalized = normalizeMemberStateName(delegationName);
      if (!normalized) return;
      commitState((prev) => ({
        ...prev,
        generalSpeakersList: {
          ...prev.generalSpeakersList,
          queue: [
            ...prev.generalSpeakersList.queue,
            { id: createId('gsl'), delegationName: normalized, addedAt: Date.now() },
          ],
        },
      }));
    },
    [commitState]
  );

  const removeGeneralSpeakersEntry = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        generalSpeakersList: {
          ...prev.generalSpeakersList,
          queue: prev.generalSpeakersList.queue.filter((s) => s.id !== id),
        },
      }));
    },
    [commitState]
  );

  const moveGeneralSpeakersEntry = useCallback(
    (id: string, direction: -1 | 1) => {
      commitState((prev) => {
        const arr = [...prev.generalSpeakersList.queue];
        const idx = arr.findIndex((s) => s.id === id);
        if (idx < 0) return prev;
        const target = idx + direction;
        if (target < 0 || target >= arr.length) return prev;
        [arr[idx], arr[target]] = [arr[target], arr[idx]];
        return {
          ...prev,
          generalSpeakersList: { ...prev.generalSpeakersList, queue: arr },
        };
      });
    },
    [commitState]
  );

  const callGeneralSpeakersEntry = useCallback(
    (id?: string) => {
      commitState((prev) => {
        const gsl = prev.generalSpeakersList;
        if (gsl.queue.length === 0) return prev;
        const idx = id ? gsl.queue.findIndex((s) => s.id === id) : 0;
        if (idx < 0) return prev;
        const picked = gsl.queue[idx];
        const remaining = gsl.queue.filter((_, i) => i !== idx);
        const nextHistory = gsl.activeSpeaker
          ? [
              { delegationName: gsl.activeSpeaker.delegationName, timestamp: Date.now() },
              ...gsl.spokenHistory,
            ].slice(0, 30)
          : gsl.spokenHistory;
        return {
          ...prev,
          generalSpeakersList: {
            ...gsl,
            queue: remaining,
            spokenHistory: nextHistory,
            activeSpeaker: { delegationName: picked.delegationName, poisUsed: 0 },
          },
        };
      });
    },
    [commitState]
  );

  const finishGeneralSpeakersEntry = useCallback(
    (yieldNote?: string) => {
      commitState((prev) => {
        const gsl = prev.generalSpeakersList;
        if (!gsl.activeSpeaker) return prev;
        return {
          ...prev,
          generalSpeakersList: {
            ...gsl,
            activeSpeaker: null,
            spokenHistory: [
              {
                delegationName: gsl.activeSpeaker.delegationName,
                timestamp: Date.now(),
                yieldNote,
              },
              ...gsl.spokenHistory,
            ].slice(0, 30),
          },
        };
      });
    },
    [commitState]
  );

  const yieldGeneralSpeakerToDelegate = useCallback(
    (targetDelegationName: string, yieldNote?: string) => {
      const targetName = normalizeMemberStateName(targetDelegationName);
      if (!targetName) return;
      commitState((prev) => {
        const gsl = prev.generalSpeakersList;
        if (!gsl.activeSpeaker) return prev;
        const lower = targetName.toLowerCase();
        return {
          ...prev,
          generalSpeakersList: {
            ...gsl,
            queue: gsl.queue.filter((s) => s.delegationName.toLowerCase() !== lower),
            spokenHistory: [
              {
                delegationName: gsl.activeSpeaker.delegationName,
                timestamp: Date.now(),
                yieldNote: yieldNote || `Yielded to ${targetName}`,
              },
              ...gsl.spokenHistory,
            ].slice(0, 30),
            activeSpeaker: { delegationName: targetName, poisUsed: 0 },
          },
        };
      });
    },
    [commitState]
  );

  const setGeneralSpeakersPoisUsed = useCallback(
    (poisUsed: number) => {
      commitState((prev) => {
        if (!prev.generalSpeakersList.activeSpeaker) return prev;
        return {
          ...prev,
          generalSpeakersList: {
            ...prev.generalSpeakersList,
            activeSpeaker: {
              ...prev.generalSpeakersList.activeSpeaker,
              poisUsed: Math.max(0, poisUsed),
            },
          },
        };
      });
    },
    [commitState]
  );

  const clearGeneralSpeakersList = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      generalSpeakersList: {
        ...prev.generalSpeakersList,
        queue: [],
        activeSpeaker: null,
      },
    }));
  }, [commitState]);

  // Motions
  const addMotion = useCallback(
    (motion: Omit<MotionItem, 'id' | 'status' | 'createdAt'>) => {
      commitState((prev) => ({
        ...prev,
        motions: [
          ...prev.motions,
          {
            ...motion,
            id: createId('mot'),
            status: 'pending',
            createdAt: Date.now(),
          },
        ],
      }));
    },
    [commitState]
  );

  const setMotionStatus = useCallback(
    (id: string, status: 'pending' | 'passed' | 'failed') => {
      commitState((prev) => ({
        ...prev,
        motions: prev.motions.map((m) => (m.id === id ? { ...m, status } : m)),
      }));
    },
    [commitState]
  );

  const removeMotion = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        motions: prev.motions.filter((m) => m.id !== id),
      }));
    },
    [commitState]
  );

  const clearDecidedMotions = useCallback(() => {
    commitState((prev) => ({
      ...prev,
      motions: prev.motions.filter((m) => m.status === 'pending'),
    }));
  }, [commitState]);

  const clearMotions = useCallback(() => {
    commitState((prev) => ({ ...prev, motions: [] }));
  }, [commitState]);

  // Projector Configuration
  const updateProjectorConfig = useCallback((partial: Partial<ProjectorConfig>) => {
    setState((prev) => ({
      ...prev,
      projectorConfig: { ...prev.projectorConfig, ...partial },
    }));
  }, []);

  const resetProjectorConfig = useCallback(() => {
    setState((prev) => ({
      ...prev,
      projectorConfig: { ...DEFAULT_PROJECTOR_CONFIG },
    }));
  }, []);

  // Presets & Import
  const loadPreset = useCallback(
    (preset: PresetId) => {
      commitState((prev) => {
        const next = buildPresetState(preset);
        return {
          ...next,
          projectorConfig: prev.projectorConfig,
          theme: prev.theme,
          soundEnabled: prev.soundEnabled,
        };
      });
    },
    [commitState]
  );

  const replaceState = useCallback(
    (next: CommitteeState) => {
      commitState(() => next);
    },
    [commitState]
  );

  return {
    state,
    canUndo: undoStack.length > 0,
    undoCount: undoStack.length,
    undo,
    setCommitteeInfo,
    toggleTheme,
    toggleSound,
    toggleImportantQuestion,
    setEnforcePVNoAbstain,
    setEnableP5Veto,
    setRollCallPoi,
    setRollCallSpeakerTime,
    setDelegationAttendance,
    setAllAttendance,
    setDelegationVote,
    toggleDelegationP5,
    addDelegation,
    addDelegationsBatch,
    removeDelegation,
    bulkSetDelegations,
    resetAllVotes,
    recordCurrentVote,
    clearVoteHistory,
    updateStanceListMeta,
    addStanceSpeaker,
    removeStanceSpeaker,
    moveStanceSpeaker,
    callStanceSpeaker,
    finishStanceSpeaker,
    yieldStanceSpeakerToDelegate,
    setStancePoisUsed,
    clearStanceList,
    updateGeneralSpeakersMeta,
    addGeneralSpeakersEntry,
    removeGeneralSpeakersEntry,
    moveGeneralSpeakersEntry,
    callGeneralSpeakersEntry,
    finishGeneralSpeakersEntry,
    yieldGeneralSpeakerToDelegate,
    setGeneralSpeakersPoisUsed,
    clearGeneralSpeakersList,
    addMotion,
    setMotionStatus,
    removeMotion,
    clearDecidedMotions,
    clearMotions,
    updateProjectorConfig,
    resetProjectorConfig,
    loadPreset,
    replaceState,
  };
}
