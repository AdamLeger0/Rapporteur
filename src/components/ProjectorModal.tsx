import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { ActiveTab, CommitteeState } from '../types/mun';
import { calculateVoteTallies, formatTime } from '../utils/calculations';

interface ProjectorModalProps {
  open: boolean;
  state: CommitteeState;
  activeTab: ActiveTab;
  onClose: () => void;
}

export const ProjectorModal: React.FC<ProjectorModalProps> = ({
  open,
  state,
  activeTab,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const tally = calculateVoteTallies(
    state.delegations,
    state.importantQuestion,
    state.enableP5Veto
  );

  const stanceData =
    activeTab === 'amendment-speakers' ? state.amendmentList : state.resolutionList;

  return (
    <div className="projector-overlay" role="dialog" aria-modal="true" aria-label="Delegate Projector View">
      <div className="flex-row justify-between" style={{ marginBottom: '1.25rem' }}>
        <div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>{state.committeeName}</div>
          <div className="text-muted" style={{ fontSize: '1rem' }}>
            {state.sessionLabel}
          </div>
        </div>
        <button type="button" className="slds-pill-btn" onClick={onClose}>
          <X size={16} />
          <span>Exit Projector (Esc)</span>
        </button>
      </div>

      {/* Large Quorum & Thresholds Strip */}
      <div className="highlights-panel" style={{ marginBottom: '1.25rem' }}>
        <div className="highlight-cell">
          <span className="highlight-label">Present</span>
          <span className="highlight-value tabular-nums" style={{ fontSize: '2rem' }}>
            {tally.totalPresent}
          </span>
        </div>
        <div className={`highlight-cell ${!state.importantQuestion ? 'is-highlighted' : ''}`}>
          <span className="highlight-label">Majority</span>
          <span className="highlight-value tabular-nums" style={{ fontSize: '2rem' }}>
            {tally.simpleMajority}
          </span>
        </div>
        <div className={`highlight-cell ${state.importantQuestion ? 'is-iq-active' : ''}`}>
          <span className="highlight-label">2/3rd</span>
          <span className="highlight-value tabular-nums" style={{ fontSize: '2rem' }}>
            {tally.twoThirds}
          </span>
        </div>
        <div className={`highlight-cell ${state.importantQuestion ? 'is-iq-active' : ''}`}>
          <span className="highlight-label">Important Question</span>
          <span className="highlight-value" style={{ fontSize: '1.5rem' }}>
            {state.importantQuestion ? 'YES (2/3rd)' : 'NO'}
          </span>
        </div>
        <div className="highlight-cell">
          <span className="highlight-label">POI</span>
          <span className="highlight-value tabular-nums" style={{ fontSize: '2rem' }}>
            {activeTab === 'security-council'
              ? state.securityCouncilList.poi
              : activeTab === 'resolution-speakers' || activeTab === 'amendment-speakers'
                ? stanceData.poi
                : state.rollCallPoi}
          </span>
        </div>
        <div className="highlight-cell">
          <span className="highlight-label">Speaker&apos;s Time</span>
          <span className="highlight-value tabular-nums" style={{ fontSize: '2rem' }}>
            {formatTime(
              activeTab === 'security-council'
                ? state.securityCouncilList.speakerTimeSeconds
                : activeTab === 'resolution-speakers' || activeTab === 'amendment-speakers'
                  ? stanceData.speakerTimeSeconds
                  : state.rollCallSpeakerTimeSeconds
            )}
          </span>
        </div>
      </div>

      {/* Body based on active tab */}
      {(activeTab === 'resolution-speakers' || activeTab === 'amendment-speakers') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', flex: 1 }}>
          <div className="cosmos-card" style={{ padding: '1.25rem 1.5rem' }}>
            <div className="text-muted" style={{ fontSize: '0.9rem', fontWeight: 700 }}>
              {stanceData.title} — CURRENT SPEAKER
            </div>
            <div style={{ fontSize: '2.4rem', fontWeight: 800, marginTop: '0.25rem' }}>
              {stanceData.activeSpeaker ? (
                <>
                  {stanceData.activeSpeaker.delegationName}{' '}
                  <span className="slds-badge slds-badge--info" style={{ fontSize: '1rem' }}>
                    {stanceData.activeSpeaker.stance.toUpperCase()}
                  </span>
                </>
              ) : (
                <span className="text-muted">Floor Open</span>
              )}
            </div>
          </div>

          <div className="stance-board" style={{ flex: 1 }}>
            <div className="stance-column">
              <div className="stance-column__header stance-column__header--for">
                <strong style={{ fontSize: '1.2rem' }}>FOR ({stanceData.forList.length})</strong>
              </div>
              <div className="speaker-queue-list" style={{ fontSize: '1.15rem' }}>
                {stanceData.forList.map((s, i) => (
                  <div key={s.id} className="speaker-item">
                    <strong>
                      {i + 1}. {s.delegationName}
                    </strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="stance-column">
              <div className="stance-column__header stance-column__header--against">
                <strong style={{ fontSize: '1.2rem' }}>
                  AGAINST ({stanceData.againstList.length})
                </strong>
              </div>
              <div className="speaker-queue-list" style={{ fontSize: '1.15rem' }}>
                {stanceData.againstList.map((s, i) => (
                  <div key={s.id} className="speaker-item">
                    <strong>
                      {i + 1}. {s.delegationName}
                    </strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="stance-column">
              <div className="stance-column__header stance-column__header--to">
                <strong style={{ fontSize: '1.2rem' }}>TO ({stanceData.toList.length})</strong>
              </div>
              <div className="speaker-queue-list" style={{ fontSize: '1.15rem' }}>
                {stanceData.toList.map((s, i) => (
                  <div key={s.id} className="speaker-item">
                    <strong>
                      {i + 1}. {s.delegationName}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'security-council' && (
        <div className="cosmos-card" style={{ padding: '1.5rem', flex: 1 }}>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '1rem' }}>
            {state.securityCouncilList.title}
          </div>
          {state.securityCouncilList.activeSpeaker && (
            <div style={{ fontSize: '2.4rem', fontWeight: 800, marginBottom: '1.25rem' }}>
              Floor: {state.securityCouncilList.activeSpeaker.delegationName}
            </div>
          )}
          <div className="speaker-queue-list" style={{ fontSize: '1.2rem' }}>
            {state.securityCouncilList.queue.length === 0 ? (
              <div className="text-muted">General Speaker&apos;s List is empty.</div>
            ) : (
              state.securityCouncilList.queue.map((s, i) => (
                <div key={s.id} className="speaker-item">
                  <strong>
                    {i + 1}. {s.delegationName}
                  </strong>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {(activeTab === 'roll-call' || activeTab === 'motions') && (
        <div
          className="cosmos-card"
          style={{
            padding: '2rem',
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '1rem',
          }}
        >
          <div className="highlight-cell">
            <span className="highlight-label">Total For</span>
            <span
              className="highlight-value tabular-nums"
              style={{ fontSize: '3rem', color: 'var(--slds-g-color-success-1)' }}
            >
              {tally.totalFor}
            </span>
          </div>
          <div className="highlight-cell">
            <span className="highlight-label">Total Against</span>
            <span
              className="highlight-value tabular-nums"
              style={{ fontSize: '3rem', color: 'var(--slds-g-color-error-1)' }}
            >
              {tally.totalAgainst}
            </span>
          </div>
          <div className="highlight-cell">
            <span className="highlight-label">Abstain</span>
            <span
              className="highlight-value tabular-nums"
              style={{ fontSize: '3rem', color: 'var(--slds-g-color-warning-1)' }}
            >
              {tally.totalAbstain}
            </span>
          </div>
          <div className="highlight-cell is-highlighted">
            <span className="highlight-label">Required ({state.importantQuestion ? '2/3rd' : 'Maj.'})</span>
            <span className="highlight-value tabular-nums" style={{ fontSize: '3rem' }}>
              {tally.requiredToPass}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
