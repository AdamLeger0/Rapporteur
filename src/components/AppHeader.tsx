import React from 'react';
import {
  FileSpreadsheet,
  FileText,
  Gavel,
  Globe2,
  ListChecks,
  MessageSquare,
  Mic,
  Moon,
  Settings,
  SlidersHorizontal,
  Sun,
  Tv2,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ActiveTab, CommitteeState } from '../types/mun';
import { countAttendance } from '../utils/calculations';

interface AppHeaderProps {
  state: CommitteeState;
  activeTab: ActiveTab;
  projectorConnected: boolean;
  canUndo: boolean;
  undoCount: number;
  onUndo: () => void;
  onSelectTab: (tab: ActiveTab) => void;
  onToggleTheme: () => void;
  onToggleSound: () => void;
  onLaunchSecondScreen: () => void;
  onOpenDisplayControls: () => void;
  onOpenSettings: () => void;
  onExportExcel: () => void;
  onExportMinutes: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  state,
  activeTab,
  projectorConnected,
  canUndo,
  undoCount,
  onUndo,
  onSelectTab,
  onToggleTheme,
  onToggleSound,
  onLaunchSecondScreen,
  onOpenDisplayControls,
  onOpenSettings,
  onExportExcel,
  onExportMinutes,
}) => {
  const attendance = countAttendance(state.delegations);
  const resCount =
    state.resolutionList.forList.length +
    state.resolutionList.againstList.length +
    state.resolutionList.toList.length;
  const amdCount =
    state.amendmentList.forList.length +
    state.amendmentList.againstList.length +
    state.amendmentList.toList.length;
  const gslCount = state.generalSpeakersList.queue.length;
  const pendingMotions = state.motions.filter((m) => m.status === 'pending').length;

  const tabs: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      id: 'roll-call',
      label: 'Roll Call & Voting',
      icon: <ListChecks size={15} />,
      badge: attendance.totalPresent,
    },
    {
      id: 'resolution-speakers',
      label: 'Resolution Speakers',
      icon: <MessageSquare size={15} />,
      badge: resCount,
    },
    {
      id: 'amendment-speakers',
      label: 'Amendment Speakers',
      icon: <Gavel size={15} />,
      badge: amdCount,
    },
    {
      id: 'general-speakers',
      label: "General Speaker's List",
      icon: <Mic size={15} />,
      badge: gslCount,
    },
    {
      id: 'motions',
      label: 'Motions & Caucuses',
      icon: <Globe2 size={15} />,
      badge: pendingMotions > 0 ? pendingMotions : undefined,
    },
  ];

  const cfg = state.projectorConfig;

  return (
    <header className="masthead">
      <div className="masthead__top">
        <div className="brand-cluster">
          <span className="brand-wordmark">Rapporteur</span>
          <span className="brand-divider" aria-hidden="true" />
          <div className="committee-heading-group">
            <h1 className="committee-title">{state.committeeName}</h1>
            <span className="committee-session">{state.sessionLabel}</span>
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn"
            disabled={!canUndo}
            onClick={onUndo}
            title={canUndo ? `Revert last action (${undoCount} saved · Ctrl+Z)` : 'Nothing to undo'}
          >
            <Undo2 size={15} />
            <span>Undo</span>
          </button>

          <button
            type="button"
            className="btn btn--primary"
            onClick={onLaunchSecondScreen}
            title="Launch projection on second screen (Alt+P)"
          >
            {projectorConnected && (
              <span
                className={`live-dot ${
                  cfg.blackout ? 'is-blackout' : cfg.frozen ? 'is-frozen' : ''
                }`}
              />
            )}
            <Tv2 size={15} />
            <span>{projectorConnected ? 'Second Screen Live' : 'Second Screen'}</span>
          </button>

          <button
            type="button"
            className="btn"
            onClick={onOpenDisplayControls}
            title="Customize what is shown on the projected screen"
          >
            <SlidersHorizontal size={15} />
            <span>Display Controls</span>
          </button>

          <button
            type="button"
            className="btn"
            onClick={onExportMinutes}
            title="Download session minutes (.txt) to Downloads folder"
          >
            <FileText size={15} />
            <span>Minutes .txt</span>
          </button>

          <button
            type="button"
            className="btn"
            onClick={onExportExcel}
            title="Export committee workbook to .xlsx"
          >
            <FileSpreadsheet size={15} />
            <span>Export .xlsx</span>
          </button>

          <button
            type="button"
            className="btn"
            onClick={onToggleSound}
            aria-label={state.soundEnabled ? 'Mute timer chime' : 'Enable timer chime'}
            title={state.soundEnabled ? 'Timer Chime: On' : 'Timer Chime: Off'}
          >
            {state.soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>

          <button
            type="button"
            className="btn"
            onClick={onToggleTheme}
            aria-label={state.theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            title={state.theme === 'light' ? 'Archival White' : 'Obsidian Dark'}
          >
            {state.theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          </button>

          <button
            type="button"
            className="btn"
            onClick={onOpenSettings}
            title="Committee settings, presets & Excel import"
          >
            <Settings size={15} />
            <span>Settings</span>
          </button>
        </div>
      </div>

      <nav className="masthead__nav" aria-label="Committee Sections">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`nav-tab ${activeTab === t.id ? 'is-active' : ''}`}
            onClick={() => onSelectTab(t.id)}
          >
            {t.icon}
            <span>{t.label}</span>
            {t.badge !== undefined && <span className="nav-count tabular-nums">{t.badge}</span>}
          </button>
        ))}
      </nav>
    </header>
  );
};
