import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Maximize2, X } from 'lucide-react';
import {
  ActiveTab,
  LiveCaucusTimerState,
  LiveSpeakerTimerState,
  LiveTimerSnapshot,
  ProjectorPayload,
} from './types/mun';
import { useCommitteeStore } from './store/useCommitteeStore';
import { exportCommitteeToExcel, exportMinutesToTxt, ExportResult } from './utils/excel';
import { openProjectorOnSecondScreen } from './utils/secondScreen';
import {
  broadcastProjectorPayload,
  loadCachedProjectorPayload,
  PROJECTOR_CHANNEL_NAME,
  subscribeProjectorPayload,
} from './utils/projectorSync';
import { AppHeader } from './components/AppHeader';
import { HighlightsPanel } from './components/HighlightsPanel';
import { RollCallView } from './components/RollCallView';
import { StanceSpeakersView } from './components/StanceSpeakersView';
import { GeneralSpeakersView } from './components/GeneralSpeakersView';
import { MotionsCaucusView } from './components/MotionsCaucusView';
import { ProjectorModal } from './components/ProjectorModal';
import { ProjectorDisplay } from './components/ProjectorDisplay';
import { ProjectorControlDrawer } from './components/ProjectorControlDrawer';
import { CommitteeSettingsModal } from './components/CommitteeSettingsModal';

const ProjectorWindowApp: React.FC = () => {
  const [payload, setPayload] = useState<ProjectorPayload | null>(() =>
    loadCachedProjectorPayload()
  );

  useEffect(() => {
    const unsubscribe = subscribeProjectorPayload((next) => {
      setPayload(next);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (payload?.state.theme) {
      document.documentElement.setAttribute('data-theme', payload.state.theme);
    }
  }, [payload?.state.theme]);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Browser may block fullscreen without direct gesture
    }
  };

  return (
    <div className="projector-stage">
      <div className="projector-chrome">
        <button type="button" className="btn btn--sm" onClick={handleToggleFullscreen}>
          <Maximize2 size={14} />
          <span>Fullscreen</span>
        </button>
        <button type="button" className="btn btn--sm" onClick={() => window.close()}>
          <X size={14} />
          <span>Close</span>
        </button>
      </div>

      {payload ? (
        <ProjectorDisplay
          state={payload.state}
          activeTab={payload.activeTab}
          liveTimers={payload.liveTimers}
        />
      ) : (
        <div className="projector-hold-box">
          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '2.4rem',
              fontWeight: 700,
              marginBottom: '0.5rem',
            }}
          >
            Rapporteur Second Screen Ready
          </div>
          <div className="text-muted" style={{ fontSize: '1.15rem' }}>
            Waiting for live committee data from the Rapporteur console...
          </div>
        </div>
      )}
    </div>
  );
};

const MainConsoleApp: React.FC = () => {
  const store = useCommitteeStore();
  const { state } = store;

  const [activeTab, setActiveTab] = useState<ActiveTab>('roll-call');
  const [inTabPreviewOpen, setInTabPreviewOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportToast, setExportToast] = useState<(ExportResult & { kind: string }) | null>(null);

  const projectorWindowRef = useRef<Window | null>(null);
  const [projectorConnected, setProjectorConnected] = useState(false);
  const [screenStatusLabel, setScreenStatusLabel] = useState('Not launched');

  const [speakerTimer, setSpeakerTimer] = useState<LiveSpeakerTimerState | null>(null);
  const [caucusTimer, setCaucusTimer] = useState<LiveCaucusTimerState | null>(null);

  const liveTimers: LiveTimerSnapshot = {
    speakerTimer,
    caucusTimer,
  };

  // Track whether the second screen window is still open
  useEffect(() => {
    const interval = window.setInterval(() => {
      const win = projectorWindowRef.current;
      if (win && win.closed) {
        projectorWindowRef.current = null;
        setProjectorConnected(false);
        setScreenStatusLabel('Second screen closed');
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const pushSyncNow = useCallback(
    (force = false) => {
      if (state.projectorConfig.frozen && !force) {
        return;
      }
      broadcastProjectorPayload(
        {
          type: 'RAPPORTEUR_PROJECTOR_SYNC',
          state,
          activeTab,
          liveTimers: { speakerTimer, caucusTimer },
          sentAt: Date.now(),
        },
        projectorWindowRef.current
      );
    },
    [state, activeTab, speakerTimer, caucusTimer]
  );

  // Sync automatically whenever state/tab/timers change (unless frozen)
  useEffect(() => {
    pushSyncNow(false);
  }, [pushSyncNow]);

  // Force push immediately when frozen/blackout/config itself changes so the hold/freeze state takes effect
  useEffect(() => {
    broadcastProjectorPayload(
      {
        type: 'RAPPORTEUR_PROJECTOR_SYNC',
        state,
        activeTab,
        liveTimers: { speakerTimer, caucusTimer },
        sentAt: Date.now(),
      },
      projectorWindowRef.current
    );
  }, [state.projectorConfig]);

  // Respond immediately when a newly opened #projector window announces readiness
  useEffect(() => {
    const handleReadyMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'RAPPORTEUR_PROJECTOR_READY') {
        setProjectorConnected(true);
        pushSyncNow(true);
      }
    };
    window.addEventListener('message', handleReadyMessage);

    let ch: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(PROJECTOR_CHANNEL_NAME);
      ch.addEventListener('message', handleReadyMessage);
    }

    return () => {
      window.removeEventListener('message', handleReadyMessage);
      ch?.close();
    };
  }, [pushSyncNow]);

  const handleLaunchSecondScreen = useCallback(async () => {
    setDrawerOpen(true);
    const result = await openProjectorOnSecondScreen(projectorWindowRef.current);
    if (result.popupBlocked || !result.win) {
      setProjectorConnected(false);
      setScreenStatusLabel('Popup blocked — using In-Tab Preview');
      setInTabPreviewOpen(true);
      return;
    }
    projectorWindowRef.current = result.win;
    setProjectorConnected(true);
    setScreenStatusLabel(result.targetLabel);
    pushSyncNow(true);
  }, [pushSyncNow]);

  // Alt+P launches/focuses the second screen & opens Display Controls; Ctrl+Z reverts last action
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        void handleLaunchSecondScreen();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
        if (store.canUndo) {
          e.preventDefault();
          store.undo();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleLaunchSecondScreen, store]);

  const handleResolutionTimerSync = useCallback(
    (t: Omit<LiveSpeakerTimerState, 'tab'>) => {
      setSpeakerTimer({ ...t, tab: 'resolution-speakers' });
    },
    []
  );

  const handleAmendmentTimerSync = useCallback(
    (t: Omit<LiveSpeakerTimerState, 'tab'>) => {
      setSpeakerTimer({ ...t, tab: 'amendment-speakers' });
    },
    []
  );

  const handleGslTimerSync = useCallback(
    (t: Omit<LiveSpeakerTimerState, 'tab'>) => {
      setSpeakerTimer({ ...t, tab: 'general-speakers' });
    },
    []
  );

  const handleChangePoiForTab = (nextPoi: number) => {
    if (activeTab === 'resolution-speakers') {
      store.updateStanceListMeta('resolutionList', { poi: nextPoi });
    } else if (activeTab === 'amendment-speakers') {
      store.updateStanceListMeta('amendmentList', { poi: nextPoi });
    } else if (activeTab === 'general-speakers') {
      store.updateGeneralSpeakersMeta({ poi: nextPoi });
    } else {
      store.setRollCallPoi(nextPoi);
    }
  };

  const handleChangeSpeakerTimeForTab = (nextSeconds: number) => {
    if (activeTab === 'resolution-speakers') {
      store.updateStanceListMeta('resolutionList', { speakerTimeSeconds: nextSeconds });
    } else if (activeTab === 'amendment-speakers') {
      store.updateStanceListMeta('amendmentList', { speakerTimeSeconds: nextSeconds });
    } else if (activeTab === 'general-speakers') {
      store.updateGeneralSpeakersMeta({ speakerTimeSeconds: nextSeconds });
    } else {
      store.setRollCallSpeakerTime(nextSeconds);
    }
  };

  useEffect(() => {
    if (!exportToast) return;
    const timer = window.setTimeout(() => setExportToast(null), 7500);
    return () => window.clearTimeout(timer);
  }, [exportToast]);

  const handleExportExcel = () => {
    const res = exportCommitteeToExcel(state);
    setExportToast({ ...res, kind: 'Excel Workbook (.xlsx)' });
  };

  const handleExportMinutes = () => {
    const res = exportMinutesToTxt(state);
    setExportToast({ ...res, kind: 'Session Minutes (.txt)' });
  };

  return (
    <div className="app-shell">
      <AppHeader
        state={state}
        activeTab={activeTab}
        projectorConnected={projectorConnected}
        canUndo={store.canUndo}
        undoCount={store.undoCount}
        onUndo={store.undo}
        onSelectTab={setActiveTab}
        onToggleTheme={store.toggleTheme}
        onToggleSound={store.toggleSound}
        onLaunchSecondScreen={() => void handleLaunchSecondScreen()}
        onOpenDisplayControls={() => setDrawerOpen((v) => !v)}
        onOpenSettings={() => setSettingsOpen(true)}
        onExportExcel={handleExportExcel}
        onExportMinutes={handleExportMinutes}
      />

      {exportToast && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            right: '1.25rem',
            bottom: '1.25rem',
            zIndex: 80,
            maxWidth: '420px',
            backgroundColor: 'var(--surface-elevated)',
            border: '1px solid var(--accent-primary)',
            borderLeft: '4px solid var(--tone-for)',
            borderRadius: 'var(--radius-sm)',
            padding: '0.75rem 0.9rem',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.18)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.65rem',
          }}
        >
          <CheckCircle2 size={18} style={{ color: 'var(--tone-for)', flexShrink: 0, marginTop: '2px' }} />
          <div style={{ flex: 1, minWidth: 0, fontSize: '0.84rem' }}>
            <div style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>
              {exportToast.kind} Downloaded
            </div>
            <div className="tabular-nums" style={{ color: 'var(--ink-secondary)', wordBreak: 'break-all' }}>
              File: <strong>{exportToast.filename}</strong>
            </div>
            <div className="text-muted tabular-nums" style={{ fontSize: '0.78rem', marginTop: '0.15rem' }}>
              Saved at {exportToast.exportedAt} · Browser Downloads folder
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Dismiss download notification"
            onClick={() => setExportToast(null)}
          >
            <X size={14} />
          </button>
        </div>
      )}

      <main className="main-container">
        <HighlightsPanel
          state={state}
          activeTab={activeTab}
          onToggleIQ={store.toggleImportantQuestion}
          onChangePoi={handleChangePoiForTab}
          onChangeSpeakerTime={handleChangeSpeakerTimeForTab}
        />

        {activeTab === 'roll-call' && (
          <RollCallView
            state={state}
            onSetAttendance={store.setDelegationAttendance}
            onSetAllAttendance={store.setAllAttendance}
            onSetVote={store.setDelegationVote}
            onToggleP5={store.toggleDelegationP5}
            onAddDelegation={store.addDelegation}
            onAddDelegationsBatch={store.addDelegationsBatch}
            onRemoveDelegation={store.removeDelegation}
            onResetVotes={store.resetAllVotes}
            onRecordVote={store.recordCurrentVote}
            onClearHistory={store.clearVoteHistory}
            onLoadPreset={store.loadPreset}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {activeTab === 'resolution-speakers' && (
          <StanceSpeakersView
            list={state.resolutionList}
            delegations={state.delegations}
            soundEnabled={state.soundEnabled}
            onUpdateTitle={(title) => store.updateStanceListMeta('resolutionList', { title })}
            onAddSpeaker={(stance, name) =>
              store.addStanceSpeaker('resolutionList', stance, name)
            }
            onRemoveSpeaker={(stance, id) =>
              store.removeStanceSpeaker('resolutionList', stance, id)
            }
            onMoveSpeaker={(stance, id, dir) =>
              store.moveStanceSpeaker('resolutionList', stance, id, dir)
            }
            onCallSpeaker={(stance, id) =>
              store.callStanceSpeaker('resolutionList', stance, id)
            }
            onFinishSpeaker={(yieldNote) =>
              store.finishStanceSpeaker('resolutionList', yieldNote)
            }
            onYieldToDelegate={(target, yieldNote) =>
              store.yieldStanceSpeakerToDelegate('resolutionList', target, yieldNote)
            }
            onChangePoisUsed={(pois) => store.setStancePoisUsed('resolutionList', pois)}
            onClearAll={() => store.clearStanceList('resolutionList')}
            onTimerSync={handleResolutionTimerSync}
          />
        )}

        {activeTab === 'amendment-speakers' && (
          <StanceSpeakersView
            list={state.amendmentList}
            delegations={state.delegations}
            soundEnabled={state.soundEnabled}
            onUpdateTitle={(title) => store.updateStanceListMeta('amendmentList', { title })}
            onAddSpeaker={(stance, name) =>
              store.addStanceSpeaker('amendmentList', stance, name)
            }
            onRemoveSpeaker={(stance, id) =>
              store.removeStanceSpeaker('amendmentList', stance, id)
            }
            onMoveSpeaker={(stance, id, dir) =>
              store.moveStanceSpeaker('amendmentList', stance, id, dir)
            }
            onCallSpeaker={(stance, id) =>
              store.callStanceSpeaker('amendmentList', stance, id)
            }
            onFinishSpeaker={(yieldNote) =>
              store.finishStanceSpeaker('amendmentList', yieldNote)
            }
            onYieldToDelegate={(target, yieldNote) =>
              store.yieldStanceSpeakerToDelegate('amendmentList', target, yieldNote)
            }
            onChangePoisUsed={(pois) => store.setStancePoisUsed('amendmentList', pois)}
            onClearAll={() => store.clearStanceList('amendmentList')}
            onTimerSync={handleAmendmentTimerSync}
          />
        )}

        {activeTab === 'general-speakers' && (
          <GeneralSpeakersView
            list={state.generalSpeakersList}
            delegations={state.delegations}
            enableP5Veto={state.enableP5Veto}
            soundEnabled={state.soundEnabled}
            onUpdateTitle={(title) => store.updateGeneralSpeakersMeta({ title })}
            onAddSpeaker={store.addGeneralSpeakersEntry}
            onRemoveSpeaker={store.removeGeneralSpeakersEntry}
            onMoveSpeaker={store.moveGeneralSpeakersEntry}
            onCallSpeaker={store.callGeneralSpeakersEntry}
            onFinishSpeaker={(yieldNote) => store.finishGeneralSpeakersEntry(yieldNote)}
            onYieldToDelegate={(target, yieldNote) =>
              store.yieldGeneralSpeakerToDelegate(target, yieldNote)
            }
            onChangePoisUsed={store.setGeneralSpeakersPoisUsed}
            onClearAll={store.clearGeneralSpeakersList}
            onToggleP5Veto={store.setEnableP5Veto}
            onLoadPreset={store.loadPreset}
            onTimerSync={handleGslTimerSync}
          />
        )}

        {activeTab === 'motions' && (
          <MotionsCaucusView
            motions={state.motions}
            delegations={state.delegations}
            soundEnabled={state.soundEnabled}
            onAddMotion={store.addMotion}
            onSetMotionStatus={store.setMotionStatus}
            onRemoveMotion={store.removeMotion}
            onClearDecidedMotions={store.clearDecidedMotions}
            onClearMotions={store.clearMotions}
            onCaucusSync={setCaucusTimer}
          />
        )}
      </main>

      <ProjectorControlDrawer
        open={drawerOpen}
        config={state.projectorConfig}
        connected={projectorConnected}
        screenStatusLabel={screenStatusLabel}
        onClose={() => setDrawerOpen(false)}
        onLaunchSecondScreen={() => void handleLaunchSecondScreen()}
        onOpenInTabPreview={() => setInTabPreviewOpen(true)}
        onUpdateConfig={store.updateProjectorConfig}
        onResetConfig={store.resetProjectorConfig}
      />

      <ProjectorModal
        open={inTabPreviewOpen}
        state={state}
        activeTab={activeTab}
        liveTimers={liveTimers}
        onClose={() => setInTabPreviewOpen(false)}
      />

      <CommitteeSettingsModal
        open={settingsOpen}
        state={state}
        onClose={() => setSettingsOpen(false)}
        onUpdateInfo={store.setCommitteeInfo}
        onSetEnforcePV={store.setEnforcePVNoAbstain}
        onSetEnableP5={store.setEnableP5Veto}
        onBulkSetDelegations={store.bulkSetDelegations}
        onLoadPreset={store.loadPreset}
        onReplaceState={store.replaceState}
      />
    </div>
  );
};

export const App: React.FC = () => {
  const [isProjectorRoute, setIsProjectorRoute] = useState(
    () => typeof window !== 'undefined' && window.location.hash === '#projector'
  );

  useEffect(() => {
    const onHash = () => setIsProjectorRoute(window.location.hash === '#projector');
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  return isProjectorRoute ? <ProjectorWindowApp /> : <MainConsoleApp />;
};

export default App;
