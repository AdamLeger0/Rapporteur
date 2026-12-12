import React from 'react';
import {
  EyeOff,
  MonitorPlay,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Tv2,
  X,
} from 'lucide-react';
import {
  ProjectorConfig,
  ProjectorFontScale,
  ProjectorScene,
} from '../types/mun';

interface ProjectorControlDrawerProps {
  open: boolean;
  config: ProjectorConfig;
  connected: boolean;
  screenStatusLabel: string;
  onClose: () => void;
  onLaunchSecondScreen: () => void;
  onOpenInTabPreview: () => void;
  onUpdateConfig: (partial: Partial<ProjectorConfig>) => void;
  onResetConfig: () => void;
}

const SCENES: Array<{ id: ProjectorScene; label: string }> = [
  { id: 'follow', label: 'Follow Active Tab' },
  { id: 'voting-tally', label: 'Live Voting Tally' },
  { id: 'roll-call', label: 'Roll Call & Votes' },
  { id: 'resolution-speakers', label: 'Resolution Speakers' },
  { id: 'amendment-speakers', label: 'Amendment Speakers' },
  { id: 'general-speakers', label: "General Speaker's List" },
  { id: 'motions-caucus', label: 'Motions & Caucus' },
  { id: 'announcement', label: 'Hold / Announcement' },
];

const FONT_SCALES: Array<{ id: ProjectorFontScale; label: string }> = [
  { id: 'compact', label: 'Compact' },
  { id: 'standard', label: 'Standard' },
  { id: 'large', label: 'Large' },
  { id: 'auditorium', label: 'Auditorium' },
];

export const ProjectorControlDrawer: React.FC<ProjectorControlDrawerProps> = ({
  open,
  config,
  connected,
  screenStatusLabel,
  onClose,
  onLaunchSecondScreen,
  onOpenInTabPreview,
  onUpdateConfig,
  onResetConfig,
}) => {
  if (!open) return null;

  const widgetToggles: Array<{ key: keyof ProjectorConfig; label: string }> = [
    { key: 'showHeader', label: 'Committee Header & Session' },
    { key: 'showQuorumStrip', label: 'Quorum & Majority Strip' },
    { key: 'showPoiAndTimeInStrip', label: 'POI & Speaker Time in Strip' },
    { key: 'showActiveSpeaker', label: 'Active Floor Speaker' },
    { key: 'showTimer', label: 'Live Countdown Timer' },
    { key: 'showPoiPips', label: 'POI Pips on Active Speaker' },
    { key: 'showSpeakerQueues', label: 'Speaker Queues (FOR/AG/TO/GSL)' },
    { key: 'showVoteTotals', label: 'Live Vote Totals & Outcome' },
    { key: 'showIndividualVotes', label: 'Individual Delegation Votes Grid' },
    { key: 'showRightsQueue', label: 'Rights of Explanation Queue' },
  ];

  return (
    <div className="drawer-backdrop" role="dialog" aria-label="Projection Display Controls">
      <div className="drawer-panel">
        <div className="panel__header">
          <div className="flex-row">
            <span
              className={`live-dot ${
                config.blackout ? 'is-blackout' : config.frozen ? 'is-frozen' : ''
              }`}
              style={{ opacity: connected ? 1 : 0.35 }}
            />
            <h2 className="panel__title">Projection Controls</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close panel">
            <X size={16} />
          </button>
        </div>

        <div className="drawer-body">
          {/* Second-Screen Connection & Actions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
            <div className="text-muted" style={{ fontSize: '0.8rem' }}>
              Status: <strong>{connected ? screenStatusLabel : 'Second screen not open'}</strong>
            </div>

            <div className="flex-row flex-wrap">
              <button
                type="button"
                className="btn btn--primary"
                style={{ flex: 1 }}
                onClick={onLaunchSecondScreen}
              >
                <Tv2 size={15} />
                <span>{connected ? 'Focus Second Screen' : 'Launch Second Screen'}</span>
              </button>
              <button
                type="button"
                className="btn"
                onClick={onOpenInTabPreview}
                title="Preview inside current window"
              >
                <MonitorPlay size={15} />
                <span>In-Tab</span>
              </button>
            </div>

            <div className="flex-row flex-wrap">
              <button
                type="button"
                className={`btn btn--sm ${config.frozen ? 'btn--warning' : ''}`}
                style={{ flex: 1 }}
                onClick={() => onUpdateConfig({ frozen: !config.frozen })}
              >
                {config.frozen ? <PlayCircle size={14} /> : <PauseCircle size={14} />}
                <span>{config.frozen ? 'Resume Live Sync' : 'Freeze Display'}</span>
              </button>
              <button
                type="button"
                className={`btn btn--sm ${config.blackout ? 'btn--against' : ''}`}
                style={{ flex: 1 }}
                onClick={() => onUpdateConfig({ blackout: !config.blackout })}
              >
                <EyeOff size={14} />
                <span>{config.blackout ? 'Resume View' : 'Hold / Recess Screen'}</span>
              </button>
            </div>
          </div>

          {/* Scene Selector */}
          <div className="drawer-section">
            <div className="ledger-label">Displayed View (Scene)</div>
            <div className="scene-grid">
              {SCENES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`btn btn--sm ${config.scene === s.id ? 'is-selected' : ''}`}
                  style={{ justifyContent: 'flex-start' }}
                  onClick={() => onUpdateConfig({ scene: s.id })}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Text Scale */}
          <div className="drawer-section">
            <div className="ledger-label">Projector Text Scale</div>
            <div className="flex-row flex-wrap">
              {FONT_SCALES.map((fs) => (
                <button
                  key={fs.id}
                  type="button"
                  className={`btn btn--xs ${config.fontScale === fs.id ? 'is-selected' : ''}`}
                  onClick={() => onUpdateConfig({ fontScale: fs.id })}
                >
                  {fs.label}
                </button>
              ))}
            </div>
          </div>

          {/* Granular Element Toggles */}
          <div className="drawer-section">
            <div className="flex-row justify-between">
              <span className="ledger-label">Visible Elements on Projector</span>
              <button type="button" className="btn btn--xs" onClick={onResetConfig}>
                <RotateCcw size={11} />
                <span>Reset</span>
              </button>
            </div>

            {widgetToggles.map((w) => (
              <label key={w.key} className="toggle-row">
                <span>{w.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(config[w.key])}
                  onChange={(e) => onUpdateConfig({ [w.key]: e.target.checked })}
                />
              </label>
            ))}
          </div>

          {/* Live Announcement Banner & Hold Screen Copy */}
          <div className="drawer-section">
            <label className="toggle-row">
              <span className="ledger-label">Show Announcement Banner</span>
              <input
                type="checkbox"
                checked={config.showAnnouncementBanner}
                onChange={(e) =>
                  onUpdateConfig({ showAnnouncementBanner: e.target.checked })
                }
              />
            </label>
            <input
              type="text"
              className="field-input"
              placeholder="e.g. Voting Procedure begins in 2 minutes"
              value={config.bannerText}
              onChange={(e) => onUpdateConfig({ bannerText: e.target.value })}
            />

            <div className="ledger-label" style={{ marginTop: '0.4rem' }}>
              Hold / Recess Screen Text
            </div>
            <input
              type="text"
              className="field-input"
              placeholder="Hold screen title"
              value={config.holdScreenTitle}
              onChange={(e) => onUpdateConfig({ holdScreenTitle: e.target.value })}
            />
            <input
              type="text"
              className="field-input"
              placeholder="Hold screen subtitle"
              value={config.holdScreenSubtitle}
              onChange={(e) => onUpdateConfig({ holdScreenSubtitle: e.target.value })}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
