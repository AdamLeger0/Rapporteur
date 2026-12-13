import React, { useState } from 'react';
import { AlertTriangle, Clock, HelpCircle, Minus, Plus, Users } from 'lucide-react';
import { ActiveTab, CommitteeState } from '../types/mun';
import {
  calculateVoteTallies,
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

const TIME_PRESETS = [
  { secs: 15, label: '15s' },
  { secs: 30, label: '30s' },
  { secs: 60, label: '1:00' },
  { secs: 90, label: '1:30' },
  { secs: 120, label: '2:00' },
];

export const HighlightsPanel: React.FC<HighlightsPanelProps> = ({
  state,
  activeTab,
  onToggleIQ,
  onChangePoi,
  onChangeSpeakerTime,
}) => {
  const attendance = countAttendance(state.delegations);
  const tally = calculateVoteTallies(
    state.delegations,
    state.importantQuestion,
    state.enableP5Veto
  );
  const simpleMajority = tally.simpleMajority;
  const twoThirds = tally.twoThirds;

  const currentPoi =
    activeTab === 'resolution-speakers'
      ? state.resolutionList.poi
      : activeTab === 'amendment-speakers'
        ? state.amendmentList.poi
        : activeTab === 'general-speakers'
          ? state.generalSpeakersList.poi
          : state.rollCallPoi;

  const currentSpeakerTime =
    activeTab === 'resolution-speakers'
      ? state.resolutionList.speakerTimeSeconds
      : activeTab === 'amendment-speakers'
        ? state.amendmentList.speakerTimeSeconds
        : activeTab === 'general-speakers'
          ? state.generalSpeakersList.speakerTimeSeconds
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
    <section className="highlights-ledger" aria-label="Live Committee Quorum and Debate Parameters">
      <div className="ledger-cell">
        <span className="ledger-label">
          <Users size={12} />
          Present
        </span>
        <span className="ledger-value tabular-nums">{attendance.totalPresent}</span>
        <span className="ledger-sub tabular-nums">
          {attendance.presentOnly} Present · {attendance.presentAndVoting} P&amp;V
        </span>
      </div>

      <div className={`ledger-cell ${!state.importantQuestion ? 'is-highlighted' : ''}`}>
        <span className="ledger-label">Simple Majority</span>
        <span className="ledger-value tabular-nums">{simpleMajority}</span>
        {tally.totalAbstain > 0 && (
          <span className="ledger-sub tabular-nums">
            Voting base: {tally.effectiveVoting} (-{tally.totalAbstain} abs)
          </span>
        )}
      </div>

      <div className={`ledger-cell ${state.importantQuestion ? 'is-iq-active' : ''}`}>
        <span className="ledger-label">2/3rd Majority</span>
        <span className="ledger-value tabular-nums">{twoThirds}</span>
        {tally.totalAbstain > 0 && (
          <span className="ledger-sub tabular-nums">
            Voting base: {tally.effectiveVoting} (-{tally.totalAbstain} abs)
          </span>
        )}
      </div>

      <div className={`ledger-cell ${state.importantQuestion ? 'is-iq-active' : ''}`}>
        <span className="ledger-label">
          <AlertTriangle size={12} />
          Important Question
        </span>
        <div style={{ marginTop: '0.15rem' }}>
          <button
            type="button"
            className={`btn btn--sm ${state.importantQuestion ? 'btn--warning' : ''}`}
            onClick={onToggleIQ}
          >
            {state.importantQuestion ? 'YES — 2/3rd' : 'NO — Majority'}
          </button>
        </div>
      </div>

      <div className="ledger-cell">
        <span className="ledger-label">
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
          <span className="ledger-value tabular-nums" style={{ minWidth: '1.6rem', textAlign: 'center' }}>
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
      </div>

      <div className="ledger-cell">
        <span className="ledger-label">
          <Clock size={12} />
          Speaker&apos;s Time
        </span>
        {editingTime ? (
          <div className="flex-row" style={{ marginTop: '0.15rem', gap: '0.25rem' }}>
            <input
              type="text"
              className="field-input"
              style={{ width: '92px', height: '28px', padding: '0 0.45rem' }}
              value={timeDraft}
              placeholder="1:45 or 90"
              autoFocus
              onChange={(e) => setTimeDraft(e.target.value)}
              onBlur={commitTimeDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitTimeDraft();
                if (e.key === 'Escape') setEditingTime(false);
              }}
            />
            <button type="button" className="btn btn--xs btn--primary" onMouseDown={commitTimeDraft}>
              Set
            </button>
          </div>
        ) : (
          <div className="flex-row" style={{ gap: '0.45rem' }}>
            <button
              type="button"
              onClick={() => {
                setTimeDraft(formatTime(currentSpeakerTime));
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
              title="Click to enter any custom speaker time (e.g. 1:45, 90, 2m 15s)"
            >
              <span className="ledger-value tabular-nums">
                {currentSpeakerTime > 0 ? formatTime(currentSpeakerTime) : '0:00'}
              </span>
            </button>
            <button
              type="button"
              className="vote-chip"
              style={{ height: '22px', padding: '0 0.4rem' }}
              onClick={() => {
                setTimeDraft(formatTime(currentSpeakerTime));
                setEditingTime(true);
              }}
            >
              Custom
            </button>
          </div>
        )}
        <div className="flex-row flex-wrap" style={{ gap: '0.2rem', marginTop: '0.15rem' }}>
          {TIME_PRESETS.map((p) => (
            <button
              key={p.secs}
              type="button"
              className={`vote-chip ${currentSpeakerTime === p.secs ? 'is-pass' : ''}`}
              style={{ height: '20px', padding: '0 0.36rem', fontSize: '0.68rem' }}
              onClick={() => onChangeSpeakerTime(p.secs)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
