import React, { useEffect, useState } from 'react';
import { ActiveTab } from './types/mun';
import { useCommitteeStore } from './store/useCommitteeStore';
import { exportCommitteeToExcel } from './utils/excel';
import { AppHeader } from './components/AppHeader';
import { HighlightsPanel } from './components/HighlightsPanel';
import { RollCallView } from './components/RollCallView';
import { StanceSpeakersView } from './components/StanceSpeakersView';
import { SecurityCouncilView } from './components/SecurityCouncilView';
import { MotionsCaucusView } from './components/MotionsCaucusView';
import { ProjectorModal } from './components/ProjectorModal';
import { CommitteeSettingsModal } from './components/CommitteeSettingsModal';

export const App: React.FC = () => {
  const store = useCommitteeStore();
  const { state } = store;

  const [activeTab, setActiveTab] = useState<ActiveTab>('roll-call');
  const [projectorOpen, setProjectorOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Alt+P toggles Projector Mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setProjectorOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleChangePoiForTab = (nextPoi: number) => {
    if (activeTab === 'resolution-speakers') {
      store.updateStanceListMeta('resolutionList', { poi: nextPoi });
    } else if (activeTab === 'amendment-speakers') {
      store.updateStanceListMeta('amendmentList', { poi: nextPoi });
    } else if (activeTab === 'security-council') {
      store.updateSecurityCouncilMeta({ poi: nextPoi });
    } else {
      store.setRollCallPoi(nextPoi);
    }
  };

  const handleChangeSpeakerTimeForTab = (nextSeconds: number) => {
    if (activeTab === 'resolution-speakers') {
      store.updateStanceListMeta('resolutionList', { speakerTimeSeconds: nextSeconds });
    } else if (activeTab === 'amendment-speakers') {
      store.updateStanceListMeta('amendmentList', { speakerTimeSeconds: nextSeconds });
    } else if (activeTab === 'security-council') {
      store.updateSecurityCouncilMeta({ speakerTimeSeconds: nextSeconds });
    } else {
      store.setRollCallSpeakerTime(nextSeconds);
    }
  };

  return (
    <div className="app-shell">
      <AppHeader
        state={state}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onToggleTheme={store.toggleTheme}
        onToggleSound={store.toggleSound}
        onOpenProjector={() => setProjectorOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onExportExcel={() => exportCommitteeToExcel(state)}
      />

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
            onRemoveDelegation={store.removeDelegation}
            onResetVotes={store.resetAllVotes}
            onRecordVote={store.recordCurrentVote}
            onClearHistory={store.clearVoteHistory}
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
            onFinishSpeaker={() => store.finishStanceSpeaker('resolutionList')}
            onChangePoisUsed={(pois) => store.setStancePoisUsed('resolutionList', pois)}
            onClearAll={() => store.clearStanceList('resolutionList')}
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
            onFinishSpeaker={() => store.finishStanceSpeaker('amendmentList')}
            onChangePoisUsed={(pois) => store.setStancePoisUsed('amendmentList', pois)}
            onClearAll={() => store.clearStanceList('amendmentList')}
          />
        )}

        {activeTab === 'security-council' && (
          <SecurityCouncilView
            list={state.securityCouncilList}
            delegations={state.delegations}
            enableP5Veto={state.enableP5Veto}
            soundEnabled={state.soundEnabled}
            onUpdateTitle={(title) => store.updateSecurityCouncilMeta({ title })}
            onAddSpeaker={store.addSecurityCouncilSpeaker}
            onRemoveSpeaker={store.removeSecurityCouncilSpeaker}
            onMoveSpeaker={store.moveSecurityCouncilSpeaker}
            onCallSpeaker={store.callSecurityCouncilSpeaker}
            onFinishSpeaker={store.finishSecurityCouncilSpeaker}
            onChangePoisUsed={store.setSecurityCouncilPoisUsed}
            onClearAll={store.clearSecurityCouncilList}
            onToggleP5Veto={store.setEnableP5Veto}
            onLoadSc15Preset={() => store.loadPreset('sc15')}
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
            onClearMotions={store.clearMotions}
          />
        )}
      </main>

      <ProjectorModal
        open={projectorOpen}
        state={state}
        activeTab={activeTab}
        onClose={() => setProjectorOpen(false)}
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

export default App;
