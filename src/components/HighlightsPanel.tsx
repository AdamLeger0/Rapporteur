import React, { useState } from 'react';
import { AlertTriangle, Clock, HelpCircle, Minus, Plus, Users } from 'lucide-react';
import { ActiveTab, CommitteeState } from '../types/mun';
import {
  calculateSimpleMajority,
  calculateTwoThirds,
  countAttendance,
  formatTime,
  parseTimeInput,
} from '../utils/calculations';

interface HighlightsPanelProps {
  state: CommitteeState;
  activeTab: ActiveTab;
  onToggleIQ: () => void;
  onChangePoi: (nextPoi: number) => void;
  onChangeSpeakerTime: (nextSeconds: number) => void;
}

const TIME_PRESETS = [15, 20, 30, 45, 60, 90];

export const HighlightsPanel: React.FC<HighlightsPanelProps> = ({
  state,
  activeTab,
  onToggleIQ,
  onChangePoi,
  onChangeSpeakerTime,
}) => {
  const attendance = countAttendance(state.delegations);
  const simpleMajority = calculateSimpleMajority(attendance.totalPresent);
  const twoThirds = calculateTwoThirds(attendance.totalPresent);

  const currentPoi =
    activeTab === 'resolution-speakers'
      ? state.resolutionList.poi
      : activeTab === 'amendment-speakers'
        ? state.amendmentList.poi
        : activeTab === 'security-council'
          ? state.securityCouncilList.poi
          : state.rollCallPoi;

  const currentSpeakerTime =
    activeTab === 'resolution-speakers'
      ? state.resolutionList.speakerTimeSeconds
      : activeTab === 'amendment-speakers'
        ? state.amendmentList.speakerTimeSeconds
        : activeTab === 'security-council'
          ? state.securityCouncilList.speakerTimeSeconds
          : state.rollCallSpeakerTimeSeconds;

  const [editingTime, setEditingTime] = useState(false);
  const [timeDraft, setTimeDraft] = useState('');

  const commitTimeDraft = () => {
    const parsed = parseTimeInput(timeDraft);
    if (parsed > 0 || timeDraft.trim() === '0') {
      onChangeSpeakerTime(parsed);
    }
    setEditingTime(false);
  };

  return (
    <section className="highlights-panel" aria-label="Live Committee Quorum and Debate Parameters">
      <div className="highlight-cell">
        <span className="highlight-label">
          <Users size={12} />
          Present
        </span>
        <span className="highlight-value tabular-nums">{attendance.totalPresent}</span>
        <span className="highlight-sub tabular-nums">
          {attendance.presentOnly} Present · {attendance.presentAndVoting} P&amp;V
        </span>
      </div>

      <div className={`highlight-cell ${!state.importantQuestion ? 'is-highlighted' : ''}`}>
        <span className="highlight-label">Simple Majority</span>
        <span className="highlight-value tabular-nums">{simpleMajority}</span>
        <span className="highlight-sub">
          {!state.importantQuestion ? 'Active threshold' : 'Procedural votes'}
        </span>
      </div>

      <div className={`highlight-cell ${state.importantQuestion ? 'is-iq-active' : ''}`}>
        <span className="highlight-label">2/3rd Majority</span>
        <span className="highlight-value tabular-nums">{twoThirds}</span>
        <span className="highlight-sub">
          {state.importantQuestion ? 'Active (IQ)' : 'If IQ invoked'}
        </span>
      </div>

      <div className={`highlight-cell ${state.importantQuestion ? 'is-iq-active' : ''}`}>
        <span className="highlight-label">
          <AlertTriangle size={12} />
          Important Question
        </span>
        <div style={{ marginTop: '0.15rem' }}>
          <button
            type="button"
            className={`slds-pill-btn slds-pill-btn--sm ${
              state.importantQuestion ? 'slds-pill-btn--warning' : ''
            }`}
            onClick={onToggleIQ}
          >
            {state.importantQuestion ? 'YES — 2/3rd Req.' : 'NO — Simple Maj.'}
          </button>
        </div>
        <span className="highlight-sub">Click to toggle IQ</span>
      </div>

      <div className="highlight-cell">
        <span className="highlight-label">
          <HelpCircle size={12} />
          POIs Allowed
        </span>
        <div className="flex-row" style={{ marginTop: '0.15rem' }}>
          <button
            type="button"
            className="icon-btn"
            aria-label="Decrease POIs"
            onClick={() => onChangePoi(Math.max(0, currentPoi - 1))}
            disabled={currentPoi <= 0}
          >
            <Minus size={13} />
          </button>
          <span className="highlight-value tabular-nums" style={{ minWidth: '1.6rem', textAlign: 'center' }}>
            {currentPoi}
          </span>
          <button
            type="button"
            className="icon-btn"
            aria-label="Increase POIs"
            onClick={() => onChangePoi(currentPoi + 1)}
          >
            <Plus size={13} />
          </button>
        </div>
        <span className="highlight-sub">For active tab</span>
      </div>

      <div className="highlight-cell">
        <span className="highlight-label">
          <Clock size={12} />
          Speaker&apos;s Time
        </span>
        {editingTime ? (
          <div className="flex-row" style={{ marginTop: '0.15rem' }}>
            <input
              type="text"
              className="slds-input"
              style={{ width: '78px', height: '28px', padding: '0 0.45rem' }}
              value={timeDraft}
              placeholder="e.g. 30"
              autoFocus
              onChange={(e) => setTimeDraft(e.target.value)}
              onBlur={commitTimeDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitTimeDraft();
                if (e.key === 'Escape') setEditingTime(false);
              }}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setTimeDraft(String(currentSpeakerTime));
              setEditingTime(true);
            }}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              textAlign: 'left',
              cursor: 'pointer',
              color: 'inherit',
            }}
            title="Click to edit speaker time (seconds or MM:SS)"
          >
            <span className="highlight-value tabular-nums">
              {currentSpeakerTime > 0 ? formatTime(currentSpeakerTime) : '0:00'}
            </span>
          </button>
        )}
        <div className="flex-row flex-wrap" style={{ gap: '0.2rem', marginTop: '0.15rem' }}>
          {TIME_PRESETS.slice(0, 4).map((sec) => (
            <button
              key={sec}
              type="button"
              className={`vote-chip ${currentSpeakerTime === sec ? 'is-pass' : ''}`}
              style={{ height: '20px', padding: '0 0.38rem', fontSize: '0.68rem' }}
              onClick={() => onChangeSpeakerTime(sec)}
            >
              {sec}s
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
