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
import { UN_MEMBER_STATES } from '../data/unMemberStates';
import { resolveNextStanceInRotation } from '../utils/calculations';
import {
  Delegation,
  LiveSpeakerTimerState,
  SpeakerEntry,
  SpeakerStance,
  StanceSpeakersListState,
} from '../types/mun';
import { DelegationCombobox } from './DelegationCombobox';
import { SpeakerTimerCard } from './SpeakerTimerCard';

interface StanceSpeakersViewProps {
  list: StanceSpeakersListState;
  delegations: Delegation[];
  soundEnabled: boolean;
  onUpdateTitle: (title: string) => void;
  onAddSpeaker: (stance: SpeakerStance, delegationName: string) => void;
  onRemoveSpeaker: (stance: SpeakerStance, id: string) => void;
  onMoveSpeaker: (stance: SpeakerStance, id: string, dir: -1 | 1) => void;
  onCallSpeaker: (stance: SpeakerStance, id?: string) => void;
  onFinishSpeaker: (yieldNote?: string) => void;
  onYieldToDelegate: (targetDelegation: string, yieldNote: string) => void;
  onChangePoisUsed: (poisUsed: number) => void;
  onClearAll: () => void;
  onTimerSync?: (timer: Omit<LiveSpeakerTimerState, 'tab'>) => void;
}

export const StanceSpeakersView: React.FC<StanceSpeakersViewProps> = ({
  list,
  delegations,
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
  onTimerSync,
}) => {
  const [selectedName, setSelectedName] = useState('');

  const presentNames = useMemo(
    () =>
      delegations
        .filter((d) => d.attendance !== 'absent')
        .map((d) => d.name)
        .sort((a, b) => a.localeCompare(b)),
    [delegations]
  );

  const allNames = useMemo(
    () => delegations.map((d) => d.name).sort((a, b) => a.localeCompare(b)),
    [delegations]
  );

  const handleQuickAdd = (stance: SpeakerStance) => {
    const trimmed = selectedName.trim();
    if (!trimmed) return;
    onAddSpeaker(stance, trimmed);
    setSelectedName('');
  };

  const nextAutoStance = resolveNextStanceInRotation(list);

  const columns: Array<{
    stance: SpeakerStance;
    label: string;
    headerClass: string;
    items: SpeakerEntry[];
  }> = [
    {
      stance: 'for',
      label: 'FOR',
      headerClass: 'stance-column__header--for',
      items: list.forList,
    },
    {
      stance: 'against',
      label: 'AGAINST',
      headerClass: 'stance-column__header--against',
      items: list.againstList,
    },
    {
      stance: 'to',
      label: 'TO',
      headerClass: 'stance-column__header--to',
      items: list.toList,
    },
  ];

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
          <div className="flex-row flex-wrap" style={{ flex: '1 1 280px' }}>
            <input
              type="text"
              className="field-input"
              style={{
                fontFamily: 'var(--font-display)',
                fontWeight: 600,
                fontSize: '1.1rem',
                minWidth: '250px',
                flex: '1 1 240px',
              }}
              value={list.title}
              onChange={(e) => onUpdateTitle(e.target.value)}
              aria-label="Speakers List Title"
            />
          </div>

          <div className="flex-row flex-wrap">
            <DelegationCombobox
              value={selectedName}
              onChange={setSelectedName}
              candidates={
                presentNames.length > 0
                  ? presentNames
                  : allNames.length > 0
                    ? allNames
                    : UN_MEMBER_STATES
              }
              placeholder="Auto-select delegation..."
              width="220px"
              ariaLabel="Delegation for speakers list"
            />

            <button
              type="button"
              className="btn btn--for btn--sm"
              disabled={!selectedName.trim()}
              onClick={() => handleQuickAdd('for')}
            >
              <Plus size={14} />
              <span>FOR</span>
            </button>
            <button
              type="button"
              className="btn btn--against btn--sm"
              disabled={!selectedName.trim()}
              onClick={() => handleQuickAdd('against')}
            >
              <Plus size={14} />
              <span>AGAINST</span>
            </button>
            <button
              type="button"
              className="btn btn--warning btn--sm"
              disabled={!selectedName.trim()}
              onClick={() => handleQuickAdd('to')}
            >
              <Plus size={14} />
              <span>TO</span>
            </button>

            <button
              type="button"
              className="btn btn--sm"
              onClick={onClearAll}
              disabled={
                list.forList.length === 0 &&
                list.againstList.length === 0 &&
                list.toList.length === 0 &&
                !list.activeSpeaker
              }
            >
              <Trash2 size={13} />
              <span>Clear</span>
            </button>
          </div>
        </div>
      </div>

      <SpeakerTimerCard
        speakerName={list.activeSpeaker?.delegationName ?? null}
        stance={list.activeSpeaker?.stance ?? 'for'}
        durationSeconds={list.speakerTimeSeconds}
        maxPois={list.poi}
        poisUsed={list.activeSpeaker?.poisUsed ?? 0}
        soundEnabled={soundEnabled}
        yieldCandidates={
          presentNames.length > 0
            ? presentNames
            : allNames.length > 0
              ? allNames
              : UN_MEMBER_STATES
        }
        onChangePoisUsed={onChangePoisUsed}
        onFinishSpeaker={onFinishSpeaker}
        onYieldToDelegate={onYieldToDelegate}
        onCallNext={nextAutoStance ? () => onCallSpeaker(nextAutoStance) : undefined}
        hasNext={nextAutoStance !== null}
        emptyHint='Click "Call Next" on any FOR, AGAINST, or TO column to bring a speaker to the floor.'
        onTimerSync={onTimerSync}
      />

      <div className="stance-board">
        {columns.map((col) => (
          <div key={col.stance} className="stance-column">
            <div className={`stance-column__header ${col.headerClass}`}>
              <div className="flex-row">
                <h2 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 700, letterSpacing: '0.04em' }}>
                  {col.label}
                </h2>
                <span className="tag tag--neutral tabular-nums">{col.items.length}</span>
                {nextAutoStance === col.stance && (
                  <span className="tag tag--gsl" title="Default For → Against → To rotation">
                    Next
                  </span>
                )}
              </div>
              <button
                type="button"
                className="btn btn--xs"
                disabled={col.items.length === 0}
                onClick={() => onCallSpeaker(col.stance)}
              >
                <SkipForward size={12} />
                <span>Call Next</span>
              </button>
            </div>

            <div className="queue-list">
              {col.items.length === 0 ? (
                <div
                  className="text-muted"
                  style={{ textAlign: 'center', padding: '2rem 0.5rem', fontSize: '0.82rem' }}
                >
                  No speakers queued for {col.label}.
                </div>
              ) : (
                col.items.map((item, idx) => (
                  <div key={item.id} className="queue-row">
                    <div className="flex-row" style={{ minWidth: 0 }}>
                      <span
                        className="text-muted tabular-nums"
                        style={{ fontSize: '0.76rem', fontWeight: 600, minWidth: '1.35rem' }}
                      >
                        {idx + 1}.
                      </span>
                      <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {item.delegationName}
                      </span>
                    </div>

                    <div className="queue-row__actions">
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onCallSpeaker(col.stance, item.id)}
                        title="Give floor now"
                        aria-label={`Call ${item.delegationName} to speak`}
                      >
                        <Mic size={12} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        disabled={idx === 0}
                        onClick={() => onMoveSpeaker(col.stance, item.id, -1)}
                        title="Move up"
                        aria-label="Move up"
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        disabled={idx === col.items.length - 1}
                        onClick={() => onMoveSpeaker(col.stance, item.id, 1)}
                        title="Move down"
                        aria-label="Move down"
                      >
                        <ArrowDown size={12} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onRemoveSpeaker(col.stance, item.id)}
                        title="Remove from queue"
                        aria-label={`Remove ${item.delegationName}`}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ))}
      </div>

      {list.spokenHistory.length > 0 && (
        <div className="panel">
          <div className="panel__body flex-row flex-wrap">
            <span className="flex-row text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
              <History size={14} />
              Recently Spoken:
            </span>
            {list.spokenHistory.slice(0, 12).map((entry, idx) => (
              <span
                key={`${entry.delegationName}_${entry.timestamp}_${idx}`}
                className={`tag ${
                  entry.stance === 'for'
                    ? 'tag--for'
                    : entry.stance === 'against'
                      ? 'tag--against'
                      : 'tag--to'
                }`}
              >
                {entry.delegationName} ({entry.stance.toUpperCase()}
                {entry.yieldNote ? ` · ${entry.yieldNote}` : ''})
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
