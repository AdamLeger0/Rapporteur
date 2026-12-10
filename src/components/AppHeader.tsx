import React from 'react';
import {
  FileSpreadsheet,
  Gavel,
  Globe2,
  ListChecks,
  MessageSquare,
  Moon,
  MonitorPlay,
  Settings,
  Shield,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ActiveTab, CommitteeState } from '../types/mun';
import { countAttendance } from '../utils/calculations';

interface AppHeaderProps {
  state: CommitteeState;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onToggleTheme: () => void;
  onToggleSound: () => void;
  onOpenProjector: () => void;
  onOpenSettings: () => void;
  onExportExcel: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  state,
  activeTab,
  onSelectTab,
  onToggleTheme,
  onToggleSound,
  onOpenProjector,
  onOpenSettings,
  onExportExcel,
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
  const scCount = state.securityCouncilList.queue.length;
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
      id: 'security-council',
      label: 'Security Council',
      icon: <Shield size={15} />,
      badge: scCount,
    },
    {
      id: 'motions',
      label: 'Motions & Caucuses',
      icon: <Globe2 size={15} />,
      badge: pendingMotions > 0 ? pendingMotions : undefined,
    },
  ];

  return (
    <header className="slds-global-header">
      <div className="slds-global-header__top">
        <div className="brand-cluster">
          <div className="brand-emblem" aria-hidden="true">
            <Globe2 size={20} />
          </div>
          <div className="brand-meta">
            <div className="brand-title-row">
              <span className="brand-app-name">Rapporteur</span>
              <span className="brand-committee-chip">{state.committeeName}</span>
            </div>
            <span className="brand-session-subtitle">{state.sessionLabel}</span>
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="slds-pill-btn slds-pill-btn--brand"
            onClick={onOpenProjector}
            title="Delegate Projector View (Alt+P)"
          >
            <MonitorPlay size={15} />
            <span>Projector View</span>
          </button>

          <button
            type="button"
            className="slds-pill-btn"
            onClick={onExportExcel}
            title="Export committee workbook to .xlsx"
          >
            <FileSpreadsheet size={15} />
            <span>Export .xlsx</span>
          </button>

          <button
            type="button"
            className="slds-pill-btn"
            onClick={onToggleSound}
            aria-label={state.soundEnabled ? 'Mute timer chime' : 'Enable timer chime'}
            title={state.soundEnabled ? 'Timer Chime: On' : 'Timer Chime: Off'}
          >
            {state.soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>

          <button
            type="button"
            className="slds-pill-btn"
            onClick={onToggleTheme}
            aria-label={state.theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            title={state.theme === 'light' ? 'Cosmos Light' : 'Cosmos Dark'}
          >
            {state.theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          </button>

          <button
            type="button"
            className="slds-pill-btn"
            onClick={onOpenSettings}
            title="Committee settings, presets & Excel import"
          >
            <Settings size={15} />
            <span>Settings</span>
          </button>
        </div>
      </div>

      <nav className="slds-nav-bar" aria-label="Committee Sections">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`slds-nav-tab ${activeTab === t.id ? 'is-active' : ''}`}
            onClick={() => onSelectTab(t.id)}
          >
            {t.icon}
            <span>{t.label}</span>
            {t.badge !== undefined && <span className="nav-count-badge tabular-nums">{t.badge}</span>}
          </button>
        ))}
      </nav>
    </header>
  );
};
