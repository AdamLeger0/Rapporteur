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
import { calculateVoteTallies, createId } from '../utils/calculations';

const STORAGE_KEY = 'rapporteur_wumun_state_v2';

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

  const setCommitteeInfo = useCallback((committeeName: string, sessionLabel: string) => {
    setState((prev) => ({ ...prev, committeeName, sessionLabel }));
  }, []);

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
    setState((prev) => ({ ...prev, importantQuestion: !prev.importantQuestion }));
  }, []);

  const setEnforcePVNoAbstain = useCallback((enforcePVNoAbstain: boolean) => {
    setState((prev) => ({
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
  }, []);

  const setEnableP5Veto = useCallback((enableP5Veto: boolean) => {
    setState((prev) => ({ ...prev, enableP5Veto }));
  }, []);

  const setRollCallPoi = useCallback((poi: number) => {
    setState((prev) => ({ ...prev, rollCallPoi: Math.max(0, poi) }));
  }, []);

  const setRollCallSpeakerTime = useCallback((seconds: number) => {
    setState((prev) => ({ ...prev, rollCallSpeakerTimeSeconds: Math.max(0, seconds) }));
  }, []);

  // Roll Call Delegation actions
  const setDelegationAttendance = useCallback((id: string, attendance: AttendanceStatus) => {
    setState((prev) => ({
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
  }, []);

  const setAllAttendance = useCallback((attendance: AttendanceStatus) => {
    setState((prev) => ({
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
  }, []);

  const setDelegationVote = useCallback((id: string, vote: VoteChoice) => {
    setState((prev) => ({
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
  }, []);

  const toggleDelegationP5 = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      delegations: prev.delegations.map((d) =>
        d.id === id ? { ...d, isP5: !d.isP5 } : d
      ),
    }));
  }, []);

  const addDelegation = useCallback((name: string, attendance: AttendanceStatus = 'present') => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setState((prev) => {
      if (prev.delegations.some((d) => d.name.toLowerCase() === trimmed.toLowerCase())) {
        return prev;
      }
      const nextList = [
        ...prev.delegations,
        {
          id: createId('del'),
          name: trimmed,
          attendance,
          vote: null,
        },
      ].sort((a, b) => a.name.localeCompare(b.name));
      return { ...prev, delegations: nextList };
    });
  }, []);

  const removeDelegation = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      delegations: prev.delegations.filter((d) => d.id !== id),
    }));
  }, []);

  const bulkSetDelegations = useCallback((rawNames: string) => {
    const lines = rawNames
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const unique = Array.from(new Set(lines)).sort((a, b) => a.localeCompare(b));
    setState((prev) => ({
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
          'russia',
          'uk',
          'united kingdom',
          'united states',
          'usa',
        ].includes(name.toLowerCase()),
      })),
    }));
  }, []);

  const resetAllVotes = useCallback(() => {
    setState((prev) => ({
      ...prev,
      delegations: prev.delegations.map((d) => ({ ...d, vote: null })),
    }));
  }, []);

  const recordCurrentVote = useCallback((title: string) => {
    setState((prev) => {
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
  }, []);

  const clearVoteHistory = useCallback(() => {
    setState((prev) => ({ ...prev, voteHistory: [] }));
  }, []);

  // Stance Speakers Lists (Resolution & Amendment)
  const updateStanceListMeta = useCallback(
    (
      listKey: 'resolutionList' | 'amendmentList',
      updates: Partial<{ title: string; poi: number; speakerTimeSeconds: number }>
    ) => {
      setState((prev) => ({
        ...prev,
        [listKey]: {
          ...prev[listKey],
          ...updates,
          poi: updates.poi !== undefined ? Math.max(0, updates.poi) : prev[listKey].poi,
          speakerTimeSeconds:
            updates.speakerTimeSeconds !== undefined
              ? Math.max(5, updates.speakerTimeSeconds)
              : prev[listKey].speakerTimeSeconds,
        },
      }));
    },
    []
  );

  const addStanceSpeaker = useCallback(
    (listKey: 'resolutionList' | 'amendmentList', stance: SpeakerStance, delegationName: string) => {
      const trimmed = delegationName.trim();
      if (!trimmed) return;
      const colKey = stance === 'for' ? 'forList' : stance === 'against' ? 'againstList' : 'toList';
      setState((prev) => ({
        ...prev,
        [listKey]: {
          ...prev[listKey],
          [colKey]: [
            ...prev[listKey][colKey],
            { id: createId('sp'), delegationName: trimmed, addedAt: Date.now() },
          ],
        },
      }));
    },
    []
  );

  const removeStanceSpeaker = useCallback(
    (listKey: 'resolutionList' | 'amendmentList', stance: SpeakerStance, id: string) => {
      const colKey = stance === 'for' ? 'forList' : stance === 'against' ? 'againstList' : 'toList';
      setState((prev) => ({
        ...prev,
        [listKey]: {
          ...prev[listKey],
          [colKey]: prev[listKey][colKey].filter((s) => s.id !== id),
        },
      }));
    },
    []
  );

  const moveStanceSpeaker = useCallback(
    (
      listKey: 'resolutionList' | 'amendmentList',
      stance: SpeakerStance,
      id: string,
      direction: -1 | 1
    ) => {
      const colKey = stance === 'for' ? 'forList' : stance === 'against' ? 'againstList' : 'toList';
      setState((prev) => {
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
    []
  );

  const callStanceSpeaker = useCallback(
    (listKey: 'resolutionList' | 'amendmentList', stance: SpeakerStance, id?: string) => {
      const colKey = stance === 'for' ? 'forList' : stance === 'against' ? 'againstList' : 'toList';
      setState((prev) => {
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
          },
        };
      });
    },
    []
  );

  const finishStanceSpeaker = useCallback((listKey: 'resolutionList' | 'amendmentList') => {
    setState((prev) => {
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
            },
            ...list.spokenHistory,
          ].slice(0, 30),
        },
      };
    });
  }, []);

  const setStancePoisUsed = useCallback(
    (listKey: 'resolutionList' | 'amendmentList', poisUsed: number) => {
      setState((prev) => {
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
    []
  );

  const clearStanceList = useCallback((listKey: 'resolutionList' | 'amendmentList') => {
    setState((prev) => ({
      ...prev,
      [listKey]: {
        ...prev[listKey],
        forList: [],
        againstList: [],
        toList: [],
        activeSpeaker: null,
      },
    }));
  }, []);

  // General Speaker's List
  const updateGeneralSpeakersMeta = useCallback(
    (updates: Partial<{ title: string; poi: number; speakerTimeSeconds: number }>) => {
      setState((prev) => ({
        ...prev,
        generalSpeakersList: {
          ...prev.generalSpeakersList,
          ...updates,
          poi:
            updates.poi !== undefined ? Math.max(0, updates.poi) : prev.generalSpeakersList.poi,
          speakerTimeSeconds:
            updates.speakerTimeSeconds !== undefined
              ? Math.max(5, updates.speakerTimeSeconds)
              : prev.generalSpeakersList.speakerTimeSeconds,
        },
      }));
    },
    []
  );

  const addGeneralSpeakersEntry = useCallback((delegationName: string) => {
    const trimmed = delegationName.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      generalSpeakersList: {
        ...prev.generalSpeakersList,
        queue: [
          ...prev.generalSpeakersList.queue,
          { id: createId('gsl'), delegationName: trimmed, addedAt: Date.now() },
        ],
      },
    }));
  }, []);

  const removeGeneralSpeakersEntry = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      generalSpeakersList: {
        ...prev.generalSpeakersList,
        queue: prev.generalSpeakersList.queue.filter((s) => s.id !== id),
      },
    }));
  }, []);

  const moveGeneralSpeakersEntry = useCallback((id: string, direction: -1 | 1) => {
    setState((prev) => {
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
  }, []);

  const callGeneralSpeakersEntry = useCallback((id?: string) => {
    setState((prev) => {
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
  }, []);

  const finishGeneralSpeakersEntry = useCallback(() => {
    setState((prev) => {
      const gsl = prev.generalSpeakersList;
      if (!gsl.activeSpeaker) return prev;
      return {
        ...prev,
        generalSpeakersList: {
          ...gsl,
          activeSpeaker: null,
          spokenHistory: [
            { delegationName: gsl.activeSpeaker.delegationName, timestamp: Date.now() },
            ...gsl.spokenHistory,
          ].slice(0, 30),
        },
      };
    });
  }, []);

  const setGeneralSpeakersPoisUsed = useCallback((poisUsed: number) => {
    setState((prev) => {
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
  }, []);

  const clearGeneralSpeakersList = useCallback(() => {
    setState((prev) => ({
      ...prev,
      generalSpeakersList: {
        ...prev.generalSpeakersList,
        queue: [],
        activeSpeaker: null,
      },
    }));
  }, []);

  // Motions
  const addMotion = useCallback(
    (motion: Omit<MotionItem, 'id' | 'status' | 'createdAt'>) => {
      setState((prev) => ({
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
    []
  );

  const setMotionStatus = useCallback((id: string, status: 'pending' | 'passed' | 'failed') => {
    setState((prev) => ({
      ...prev,
      motions: prev.motions.map((m) => (m.id === id ? { ...m, status } : m)),
    }));
  }, []);

  const removeMotion = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      motions: prev.motions.filter((m) => m.id !== id),
    }));
  }, []);

  const clearMotions = useCallback(() => {
    setState((prev) => ({ ...prev, motions: [] }));
  }, []);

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
  const loadPreset = useCallback((preset: PresetId) => {
    setState((prev) => {
      const next = buildPresetState(preset);
      return {
        ...next,
        projectorConfig: prev.projectorConfig,
        theme: prev.theme,
        soundEnabled: prev.soundEnabled,
      };
    });
  }, []);

  const replaceState = useCallback((next: CommitteeState) => {
    setState(next);
  }, []);

  return {
    state,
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
    setStancePoisUsed,
    clearStanceList,
    updateGeneralSpeakersMeta,
    addGeneralSpeakersEntry,
    removeGeneralSpeakersEntry,
    moveGeneralSpeakersEntry,
    callGeneralSpeakersEntry,
    finishGeneralSpeakersEntry,
    setGeneralSpeakersPoisUsed,
    clearGeneralSpeakersList,
    addMotion,
    setMotionStatus,
    removeMotion,
    clearMotions,
    updateProjectorConfig,
    resetProjectorConfig,
    loadPreset,
    replaceState,
  };
}
