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
import {
  Delegation,
  SpeakerEntry,
  SpeakerStance,
  StanceSpeakersListState,
} from '../types/mun';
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
  onFinishSpeaker: () => void;
  onChangePoisUsed: (poisUsed: number) => void;
  onClearAll: () => void;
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
  onChangePoisUsed,
  onClearAll,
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

  // Next overall speaker across FOR -> AGAINST -> TO
  const nextAutoStance: SpeakerStance | null =
    list.forList.length > 0
      ? 'for'
      : list.againstList.length > 0
        ? 'against'
        : list.toList.length > 0
          ? 'to'
          : null;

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
      {/* Top Toolbar Card */}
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
          <div className="flex-row flex-wrap" style={{ flex: '1 1 280px' }}>
            <input
              type="text"
              className="slds-input"
              style={{ fontWeight: 700, fontSize: '1rem', minWidth: '250px', flex: '1 1 240px' }}
              value={list.title}
              onChange={(e) => onUpdateTitle(e.target.value)}
              aria-label="Speakers List Title"
            />
          </div>

          <div className="flex-row flex-wrap">
            <input
              type="text"
              list="present-delegations-datalist"
              className="slds-input"
              style={{ width: '215px' }}
              placeholder="Select or type delegation..."
              value={selectedName}
              onChange={(e) => setSelectedName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && selectedName.trim()) {
                  e.preventDefault();
                  handleQuickAdd('for');
                }
              }}
            />
            <datalist id="present-delegations-datalist">
              {(presentNames.length > 0 ? presentNames : allNames).map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>

            <button
              type="button"
              className="slds-pill-btn slds-pill-btn--success slds-pill-btn--sm"
              disabled={!selectedName.trim()}
              onClick={() => handleQuickAdd('for')}
            >
              <Plus size={14} />
              <span>FOR</span>
            </button>
            <button
              type="button"
              className="slds-pill-btn slds-pill-btn--danger slds-pill-btn--sm"
              disabled={!selectedName.trim()}
              onClick={() => handleQuickAdd('against')}
            >
              <Plus size={14} />
              <span>AGAINST</span>
            </button>
            <button
              type="button"
              className="slds-pill-btn slds-pill-btn--warning slds-pill-btn--sm"
              disabled={!selectedName.trim()}
              onClick={() => handleQuickAdd('to')}
            >
              <Plus size={14} />
              <span>TO</span>
            </button>

            <button
              type="button"
              className="slds-pill-btn slds-pill-btn--sm"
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

      {/* Active Speaker Timer */}
      <SpeakerTimerCard
        speakerName={list.activeSpeaker?.delegationName ?? null}
        stance={list.activeSpeaker?.stance ?? 'for'}
        durationSeconds={list.speakerTimeSeconds}
        maxPois={list.poi}
        poisUsed={list.activeSpeaker?.poisUsed ?? 0}
        soundEnabled={soundEnabled}
        onChangePoisUsed={onChangePoisUsed}
        onFinishSpeaker={onFinishSpeaker}
        onCallNext={nextAutoStance ? () => onCallSpeaker(nextAutoStance) : undefined}
        hasNext={nextAutoStance !== null}
        emptyHint='Click "Call Next" on any FOR, AGAINST, or TO column to bring a speaker to the floor.'
      />

      {/* 3-Column FOR / AGAINST / TO Board */}
      <div className="stance-board">
        {columns.map((col) => (
          <div key={col.stance} className="stance-column">
            <div className={`stance-column__header ${col.headerClass}`}>
              <div className="flex-row">
                <strong style={{ fontSize: '0.95rem', letterSpacing: '0.03em' }}>
                  {col.label}
                </strong>
                <span className="slds-badge slds-badge--neutral tabular-nums">
                  {col.items.length}
                </span>
              </div>
              <button
                type="button"
                className="slds-pill-btn slds-pill-btn--xs"
                disabled={col.items.length === 0}
                onClick={() => onCallSpeaker(col.stance)}
              >
                <SkipForward size={12} />
                <span>Call Next</span>
              </button>
            </div>

            <div className="speaker-queue-list">
              {col.items.length === 0 ? (
                <div
                  className="text-muted"
                  style={{ textAlign: 'center', padding: '2rem 0.5rem', fontSize: '0.82rem' }}
                >
                  No speakers queued for {col.label}.
                </div>
              ) : (
                col.items.map((item, idx) => (
                  <div key={item.id} className="speaker-item">
                    <div className="flex-row" style={{ minWidth: 0 }}>
                      <span
                        className="text-muted tabular-nums"
                        style={{ fontSize: '0.76rem', fontWeight: 700, minWidth: '1.2rem' }}
                      >
                        {idx + 1}.
                      </span>
                      <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {item.delegationName}
                      </span>
                    </div>

                    <div className="speaker-item-actions">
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

      {/* Spoken History Strip */}
      {list.spokenHistory.length > 0 && (
        <div className="cosmos-card">
          <div className="cosmos-card__body flex-row flex-wrap">
            <span className="flex-row text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
              <History size={14} />
              Recently Spoken:
            </span>
            {list.spokenHistory.slice(0, 12).map((entry, idx) => (
              <span
                key={`${entry.delegationName}_${entry.timestamp}_${idx}`}
                className={`slds-badge ${
                  entry.stance === 'for'
                    ? 'slds-badge--success'
                    : entry.stance === 'against'
                      ? 'slds-badge--error'
                      : 'slds-badge--warning'
                }`}
              >
                {entry.delegationName} ({entry.stance.toUpperCase()})
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
