import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  History,
  Mic,
  Plus,
  Shield,
  SkipForward,
  Trash2,
} from 'lucide-react';
import { Delegation, SecurityCouncilListState } from '../types/mun';
import { SpeakerTimerCard } from './SpeakerTimerCard';

interface SecurityCouncilViewProps {
  list: SecurityCouncilListState;
  delegations: Delegation[];
  enableP5Veto: boolean;
  soundEnabled: boolean;
  onUpdateTitle: (title: string) => void;
  onAddSpeaker: (delegationName: string) => void;
  onRemoveSpeaker: (id: string) => void;
  onMoveSpeaker: (id: string, dir: -1 | 1) => void;
  onCallSpeaker: (id?: string) => void;
  onFinishSpeaker: () => void;
  onChangePoisUsed: (poisUsed: number) => void;
  onClearAll: () => void;
  onToggleP5Veto: (enabled: boolean) => void;
  onLoadSc15Preset: () => void;
}

export const SecurityCouncilView: React.FC<SecurityCouncilViewProps> = ({
  list,
  delegations,
  enableP5Veto,
  soundEnabled,
  onUpdateTitle,
  onAddSpeaker,
  onRemoveSpeaker,
  onMoveSpeaker,
  onCallSpeaker,
  onFinishSpeaker,
  onChangePoisUsed,
  onClearAll,
  onToggleP5Veto,
  onLoadSc15Preset,
}) => {
  const [speakerName, setSpeakerName] = useState('');

  const suggestedNames = useMemo(
    () =>
      delegations
        .filter((d) => d.attendance !== 'absent')
        .map((d) => d.name)
        .sort((a, b) => a.localeCompare(b)),
    [delegations]
  );

  const p5Delegations = useMemo(
    () => delegations.filter((d) => d.isP5),
    [delegations]
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!speakerName.trim()) return;
    onAddSpeaker(speakerName);
    setSpeakerName('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Top Toolbar */}
      <div className="cosmos-card">
        <div
          className="cosmos-card__body"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.85rem',
            flexWrap: 'wrap',
          }}
        >
          <input
            type="text"
            className="slds-input"
            style={{ fontWeight: 700, fontSize: '1rem', minWidth: '260px', flex: '1 1 260px' }}
            value={list.title}
            onChange={(e) => onUpdateTitle(e.target.value)}
            aria-label="Security Council List Title"
          />

          <form onSubmit={handleAdd} className="flex-row flex-wrap">
            <input
              type="text"
              list="sc-delegations-datalist"
              className="slds-input"
              style={{ width: '220px' }}
              placeholder="Add speaker to GSL..."
              value={speakerName}
              onChange={(e) => setSpeakerName(e.target.value)}
            />
            <datalist id="sc-delegations-datalist">
              {suggestedNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            <button
              type="submit"
              className="slds-pill-btn slds-pill-btn--brand slds-pill-btn--sm"
              disabled={!speakerName.trim()}
            >
              <Plus size={14} />
              <span>Add to GSL</span>
            </button>
            <button
              type="button"
              className="slds-pill-btn slds-pill-btn--sm"
              onClick={onClearAll}
              disabled={list.queue.length === 0 && !list.activeSpeaker}
            >
              <Trash2 size={13} />
              <span>Clear</span>
            </button>
          </form>
        </div>
      </div>

      {/* Speaker Timer Card */}
      <SpeakerTimerCard
        speakerName={list.activeSpeaker?.delegationName ?? null}
        stance="gsl"
        durationSeconds={list.speakerTimeSeconds}
        maxPois={list.poi}
        poisUsed={list.activeSpeaker?.poisUsed ?? 0}
        soundEnabled={soundEnabled}
        onChangePoisUsed={onChangePoisUsed}
        onFinishSpeaker={onFinishSpeaker}
        onCallNext={() => onCallSpeaker()}
        hasNext={list.queue.length > 0}
        emptyHint="Add Security Council delegations below and click Call Next to begin."
      />

      <div className="roll-call-grid">
        {/* General Speakers List Queue */}
        <div className="stance-column">
          <div className="stance-column__header stance-column__header--gold">
            <div className="flex-row">
              <Shield size={16} />
              <strong>General Speaker&apos;s List</strong>
              <span className="slds-badge slds-badge--neutral tabular-nums">
                {list.queue.length}
              </span>
            </div>
            <button
              type="button"
              className="slds-pill-btn slds-pill-btn--xs"
              disabled={list.queue.length === 0}
              onClick={() => onCallSpeaker()}
            >
              <SkipForward size={12} />
              <span>Call Next</span>
            </button>
          </div>

          <div className="speaker-queue-list">
            {list.queue.length === 0 ? (
              <div
                className="text-muted"
                style={{ textAlign: 'center', padding: '2.5rem 1rem', fontSize: '0.85rem' }}
              >
                The Security Council General Speaker&apos;s List is empty.
              </div>
            ) : (
              list.queue.map((item, idx) => (
                <div key={item.id} className="speaker-item">
                  <div className="flex-row">
                    <span
                      className="text-muted tabular-nums"
                      style={{ fontSize: '0.78rem', fontWeight: 700, minWidth: '1.4rem' }}
                    >
                      {idx + 1}.
                    </span>
                    <span style={{ fontWeight: 600 }}>{item.delegationName}</span>
                  </div>
                  <div className="speaker-item-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onCallSpeaker(item.id)}
                      title="Call speaker now"
                    >
                      <Mic size={12} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      disabled={idx === 0}
                      onClick={() => onMoveSpeaker(item.id, -1)}
                      title="Move up"
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      disabled={idx === list.queue.length - 1}
                      onClick={() => onMoveSpeaker(item.id, 1)}
                      title="Move down"
                    >
                      <ArrowDown size={12} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onRemoveSpeaker(item.id)}
                      title="Remove"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Security Council Rules & P5 Sidebar */}
        <aside className="roll-call-sidebar">
          <div className="cosmos-card">
            <div className="cosmos-card__header">
              <h3 className="cosmos-card__title">Security Council Controls</h3>
            </div>
            <div className="cosmos-card__body" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <label className="flex-row justify-between" style={{ cursor: 'pointer' }}>
                <span style={{ fontWeight: 600 }}>P5 Veto Tracking</span>
                <input
                  type="checkbox"
                  checked={enableP5Veto}
                  onChange={(e) => onToggleP5Veto(e.target.checked)}
                />
              </label>

              <div className="text-muted" style={{ fontSize: '0.82rem' }}>
                When enabled, an Against vote from any delegation marked <strong>P5</strong>{' '}
                automatically triggers a Veto in Roll Call &amp; Voting.
              </div>

              <div className="flex-row flex-wrap">
                {p5Delegations.length > 0 ? (
                  p5Delegations.map((d) => (
                    <span key={d.id} className="slds-badge slds-badge--gold">
                      {d.name}
                    </span>
                  ))
                ) : (
                  <span className="text-muted" style={{ fontSize: '0.8rem' }}>
                    No P5 members flagged in current roster.
                  </span>
                )}
              </div>

              <button
                type="button"
                className="slds-pill-btn slds-pill-btn--sm"
                onClick={onLoadSc15Preset}
              >
                Load 15-Member UNSC Preset
              </button>
            </div>
          </div>

          {list.spokenHistory.length > 0 && (
            <div className="cosmos-card">
              <div className="cosmos-card__header">
                <h3 className="cosmos-card__title">
                  <History size={15} />
                  <span>Spoken History</span>
                </h3>
              </div>
              <div className="cosmos-card__body flex-row flex-wrap">
                {list.spokenHistory.slice(0, 12).map((h, i) => (
                  <span key={`${h.delegationName}_${i}`} className="slds-badge slds-badge--gold">
                    {h.delegationName}
                  </span>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
