import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  History,
  Mic,
  Plus,
  SkipForward,
  Trash2,
} from 'lucide-react';
import { COMMITTEE_PRESETS } from '../data/presets';
import { UN_MEMBER_STATES } from '../data/unMemberStates';
import {
  Delegation,
  GeneralSpeakersListState,
  LiveSpeakerTimerState,
  PresetId,
} from '../types/mun';
import { DelegationCombobox } from './DelegationCombobox';
import { SpeakerTimerCard } from './SpeakerTimerCard';

interface GeneralSpeakersViewProps {
  list: GeneralSpeakersListState;
  delegations: Delegation[];
  enableP5Veto: boolean;
  soundEnabled: boolean;
  onUpdateTitle: (title: string) => void;
  onAddSpeaker: (delegationName: string) => void;
  onRemoveSpeaker: (id: string) => void;
  onMoveSpeaker: (id: string, dir: -1 | 1) => void;
  onCallSpeaker: (id?: string) => void;
  onFinishSpeaker: (yieldNote?: string) => void;
  onYieldToDelegate: (targetDelegation: string, yieldNote: string) => void;
  onChangePoisUsed: (poisUsed: number) => void;
  onClearAll: () => void;
  onToggleP5Veto: (enabled: boolean) => void;
  onLoadPreset: (preset: PresetId) => void;
  onTimerSync?: (timer: Omit<LiveSpeakerTimerState, 'tab'>) => void;
}

export const GeneralSpeakersView: React.FC<GeneralSpeakersViewProps> = ({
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
  onYieldToDelegate,
  onChangePoisUsed,
  onClearAll,
  onToggleP5Veto,
  onLoadPreset,
  onTimerSync,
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

  const p5Delegations = useMemo(() => delegations.filter((d) => d.isP5), [delegations]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!speakerName.trim()) return;
    onAddSpeaker(speakerName);
    setSpeakerName('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="panel">
        <div
          className="panel__body"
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
            className="field-input"
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 600,
              fontSize: '1.1rem',
              minWidth: '260px',
              flex: '1 1 260px',
            }}
            value={list.title}
            onChange={(e) => onUpdateTitle(e.target.value)}
            aria-label="General Speaker's List Title"
          />

          <form onSubmit={handleAdd} className="flex-row flex-wrap">
            <DelegationCombobox
              value={speakerName}
              onChange={setSpeakerName}
              onSelect={(picked) => {
                onAddSpeaker(picked);
                setSpeakerName('');
              }}
              candidates={suggestedNames.length > 0 ? suggestedNames : UN_MEMBER_STATES}
              placeholder="Auto-select speaker for GSL..."
              width="225px"
              ariaLabel="Delegation for General Speaker's List"
            />
            <button
              type="submit"
              className="btn btn--primary btn--sm"
              disabled={!speakerName.trim()}
            >
              <Plus size={14} />
              <span>Add to GSL</span>
            </button>
            <button
              type="button"
              className="btn btn--sm"
              onClick={onClearAll}
              disabled={list.queue.length === 0 && !list.activeSpeaker}
            >
              <Trash2 size={13} />
              <span>Clear</span>
            </button>
          </form>
        </div>
      </div>

      <SpeakerTimerCard
        speakerName={list.activeSpeaker?.delegationName ?? null}
        stance="gsl"
        durationSeconds={list.speakerTimeSeconds}
        maxPois={list.poi}
        poisUsed={list.activeSpeaker?.poisUsed ?? 0}
        soundEnabled={soundEnabled}
        yieldCandidates={suggestedNames.length > 0 ? suggestedNames : UN_MEMBER_STATES}
        onChangePoisUsed={onChangePoisUsed}
        onFinishSpeaker={onFinishSpeaker}
        onYieldToDelegate={onYieldToDelegate}
        onCallNext={() => onCallSpeaker()}
        hasNext={list.queue.length > 0}
        emptyHint='Add delegations below and click "Call Next" to open the General Speaker’s List.'
        onTimerSync={onTimerSync}
      />

      <div className="workspace-grid">
        <div className="stance-column">
          <div className="stance-column__header stance-column__header--gsl">
            <div className="flex-row">
              <Mic size={16} />
              <h2 style={{ margin: 0, fontSize: '0.94rem', fontWeight: 700 }}>
                General Speaker&apos;s List
              </h2>
              <span className="tag tag--neutral tabular-nums">{list.queue.length}</span>
            </div>
            <button
              type="button"
              className="btn btn--xs"
              disabled={list.queue.length === 0}
              onClick={() => onCallSpeaker()}
            >
              <SkipForward size={12} />
              <span>Call Next</span>
            </button>
          </div>

          <div className="queue-list">
            {list.queue.length === 0 ? (
              <div
                className="text-muted"
                style={{ textAlign: 'center', padding: '2.5rem 1rem', fontSize: '0.85rem' }}
              >
                The General Speaker&apos;s List is empty.
              </div>
            ) : (
              list.queue.map((item, idx) => (
                <div key={item.id} className="queue-row">
                  <div className="flex-row">
                    <span
                      className="text-muted tabular-nums"
                      style={{ fontSize: '0.78rem', fontWeight: 600, minWidth: '1.4rem' }}
                    >
                      {idx + 1}.
                    </span>
                    <span style={{ fontWeight: 600 }}>{item.delegationName}</span>
                  </div>
                  <div className="queue-row__actions">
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

        <aside className="workspace-sidebar">
          <div className="panel">
            <div className="panel__header">
              <h3 className="panel__title">Procedural &amp; Presets</h3>
            </div>
            <div
              className="panel__body"
              style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
            >
              <label className="flex-row justify-between" style={{ cursor: 'pointer' }}>
                <span style={{ fontWeight: 600 }}>P5 Veto Tracking</span>
                <input
                  type="checkbox"
                  checked={enableP5Veto}
                  onChange={(e) => onToggleP5Veto(e.target.checked)}
                />
              </label>

              <div className="text-muted" style={{ fontSize: '0.8rem' }}>
                When enabled, an Against vote from any delegation flagged <strong>P5</strong>{' '}
                triggers a Veto in Roll Call &amp; Voting.
              </div>

              <div className="flex-row flex-wrap">
                {p5Delegations.length > 0 ? (
                  p5Delegations.map((d) => (
                    <span key={d.id} className="tag tag--gsl">
                      {d.name}
                    </span>
                  ))
                ) : (
                  <span className="text-muted" style={{ fontSize: '0.8rem' }}>
                    No P5 members flagged in current roster.
                  </span>
                )}
              </div>

              <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '0.75rem' }}>
                <div className="ledger-label" style={{ marginBottom: '0.45rem' }}>
                  Switch Committee Preset
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  {COMMITTEE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className="btn btn--sm"
                      style={{ justifyContent: 'space-between' }}
                      onClick={() => onLoadPreset(preset.id)}
                    >
                      <span>{preset.label}</span>
                      <span className="text-muted" style={{ fontSize: '0.72rem' }}>
                        {preset.code}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {list.spokenHistory.length > 0 && (
            <div className="panel">
              <div className="panel__header">
                <h3 className="panel__title">
                  <History size={15} />
                  <span>Spoken History</span>
                </h3>
              </div>
              <div className="panel__body flex-row flex-wrap">
                {list.spokenHistory.slice(0, 12).map((h, i) => (
                  <span key={`${h.delegationName}_${i}`} className="tag tag--gsl">
                    {h.delegationName}
                    {h.yieldNote ? ` · ${h.yieldNote}` : ''}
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
