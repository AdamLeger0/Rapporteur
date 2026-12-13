import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { UN_MEMBER_STATES, normalizeMemberStateName } from '../data/unMemberStates';
import { Delegation, LiveCaucusTimerState, MotionItem, MotionType } from '../types/mun';
import { formatTime, getMotionDisruptivenessRank, sortMotionsByDisruptiveness } from '../utils/calculations';
import { playTimerChime } from '../utils/sound';
import { DelegationCombobox } from './DelegationCombobox';

interface MotionsCaucusViewProps {
  motions: MotionItem[];
  delegations: Delegation[];
  soundEnabled: boolean;
  onAddMotion: (motion: Omit<MotionItem, 'id' | 'status' | 'createdAt'>) => void;
  onSetMotionStatus: (id: string, status: 'pending' | 'passed' | 'failed') => void;
  onRemoveMotion: (id: string) => void;
  onClearDecidedMotions: () => void;
  onClearMotions: () => void;
  onCaucusSync?: (caucus: LiveCaucusTimerState | null) => void;
}

const MOTION_TYPE_LABELS: Record<MotionType, string> = {
  unmoderated_caucus: 'Unmoderated Caucus',
  moderated_caucus: 'Moderated Caucus',
  closure_of_debate: 'Closure of Debate',
  move_to_voting: 'Move to Voting Procedure',
  table_debate: 'Table Debate',
  set_speaker_time: 'Set Speaker Time',
  custom: 'Custom Motion',
};

export const MotionsCaucusView: React.FC<MotionsCaucusViewProps> = ({
  motions,
  delegations,
  soundEnabled,
  onAddMotion,
  onSetMotionStatus,
  onRemoveMotion,
  onClearDecidedMotions,
  onClearMotions,
  onCaucusSync,
}) => {
  const [type, setType] = useState<MotionType>('moderated_caucus');
  const [proposer, setProposer] = useState('');
  const [topic, setTopic] = useState('');
  const [totalMins, setTotalMins] = useState(10);
  const [speakingSecs, setSpeakingSecs] = useState(60);
  const [customDisruptiveness, setCustomDisruptiveness] = useState(5);

  const [activeCaucus, setActiveCaucus] = useState<MotionItem | null>(null);
  const [caucusRemaining, setCaucusRemaining] = useState(0);
  const [caucusRunning, setCaucusRunning] = useState(false);
  const [speakerRemaining, setSpeakerRemaining] = useState(0);
  const [speakerRunning, setSpeakerRunning] = useState(false);

  const presentNames = useMemo(
    () =>
      delegations
        .filter((d) => d.attendance !== 'absent')
        .map((d) => d.name)
        .sort((a, b) => a.localeCompare(b)),
    [delegations]
  );

  const sortedMotions = useMemo(() => sortMotionsByDisruptiveness(motions), [motions]);

  useEffect(() => {
    if (!caucusRunning) return;
    const id = window.setInterval(() => {
      setCaucusRemaining((prev) => {
        if (prev <= 1) {
          setCaucusRunning(false);
          setSpeakerRunning(false);
          if (soundEnabled) playTimerChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [caucusRunning, soundEnabled]);

  useEffect(() => {
    if (!speakerRunning) return;
    const id = window.setInterval(() => {
      setSpeakerRemaining((prev) => {
        if (prev <= 1) {
          setSpeakerRunning(false);
          if (soundEnabled) playTimerChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [speakerRunning, soundEnabled]);

  useEffect(() => {
    if (!activeCaucus || (activeCaucus.type !== 'moderated_caucus' && activeCaucus.type !== 'unmoderated_caucus')) {
      onCaucusSync?.(null);
      return;
    }
    onCaucusSync?.({
      topic: activeCaucus.topic,
      type: activeCaucus.type,
      proposer: activeCaucus.proposer,
      caucusRemaining,
      caucusRunning,
      speakerRemaining,
      speakerRunning,
    });
  }, [
    activeCaucus,
    caucusRemaining,
    caucusRunning,
    speakerRemaining,
    speakerRunning,
    onCaucusSync,
  ]);

  const isCaucusType = type === 'moderated_caucus' || type === 'unmoderated_caucus';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const defaultTopic = MOTION_TYPE_LABELS[type];
    const cleanProposer = proposer.trim() ? normalizeMemberStateName(proposer) : 'Chair';
    onAddMotion({
      type,
      proposer: cleanProposer,
      topic: topic.trim() || defaultTopic,
      totalSeconds: isCaucusType ? Math.max(1, totalMins) * 60 : undefined,
      speakingSeconds: type === 'moderated_caucus' ? Math.max(5, speakingSecs) : undefined,
      customDisruptiveness: type === 'custom' ? Math.max(1, Math.min(10, customDisruptiveness)) : undefined,
    });
    setTopic('');
    setProposer('');
  };

  const handlePassMotion = (m: MotionItem) => {
    onSetMotionStatus(m.id, 'passed');
    if (m.type === 'moderated_caucus' || m.type === 'unmoderated_caucus') {
      setActiveCaucus(m);
      setCaucusRemaining(m.totalSeconds ?? 600);
      setCaucusRunning(false);
      setSpeakerRemaining(m.speakingSeconds ?? 60);
      setSpeakerRunning(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {activeCaucus && (
        <div className="timer-panel" style={{ borderLeftColor: 'var(--accent-signal)' }}>
          <div style={{ flex: '1 1 240px' }}>
            <div className="flex-row" style={{ marginBottom: '0.25rem' }}>
              <span className="tag tag--gsl">
                Active {MOTION_TYPE_LABELS[activeCaucus.type]}
              </span>
              <span className="text-muted" style={{ fontSize: '0.78rem' }}>
                Proposed by {activeCaucus.proposer}
              </span>
            </div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.35rem', fontWeight: 600 }}>
              {activeCaucus.topic}
            </div>
          </div>

          <div className="flex-row flex-wrap" style={{ gap: '1.5rem' }}>
            <div>
              <div className="ledger-label">Total Caucus Time</div>
              <div className="timer-digits">{formatTime(caucusRemaining)}</div>
              <div className="flex-row" style={{ marginTop: '0.35rem' }}>
                <button
                  type="button"
                  className="btn btn--primary btn--xs"
                  onClick={() => setCaucusRunning((r) => !r)}
                >
                  {caucusRunning ? <Pause size={12} /> : <Play size={12} />}
                  <span>{caucusRunning ? 'Pause' : 'Start'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn--xs"
                  onClick={() => {
                    setCaucusRunning(false);
                    setCaucusRemaining(activeCaucus.totalSeconds ?? 600);
                  }}
                >
                  <RotateCcw size={12} />
                </button>
              </div>
            </div>

            {activeCaucus.type === 'moderated_caucus' && (
              <div>
                <div className="ledger-label">Speaker Time</div>
                <div className="timer-digits">{formatTime(speakerRemaining)}</div>
                <div className="flex-row" style={{ marginTop: '0.35rem' }}>
                  <button
                    type="button"
                    className="btn btn--primary btn--xs"
                    onClick={() => setSpeakerRunning((r) => !r)}
                  >
                    {speakerRunning ? <Pause size={12} /> : <Play size={12} />}
                    <span>{speakerRunning ? 'Pause' : 'Start'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--xs"
                    onClick={() => {
                      setSpeakerRunning(false);
                      setSpeakerRemaining(activeCaucus.speakingSeconds ?? 60);
                    }}
                  >
                    Next Speaker
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              className="btn btn--sm"
              onClick={() => {
                setCaucusRunning(false);
                setSpeakerRunning(false);
                setActiveCaucus(null);
              }}
            >
              End Caucus
            </button>
          </div>
        </div>
      )}

      <div className="workspace-grid">
        <div className="panel">
          <div className="panel__header">
            <h2 className="panel__title">
              Motions Queue (Ordered by Disruptiveness)
              <span className="tag tag--neutral tabular-nums">{sortedMotions.length}</span>
            </h2>
            <div className="flex-row">
              <button
                type="button"
                className="btn btn--xs"
                disabled={!sortedMotions.some((m) => m.status !== 'pending')}
                onClick={onClearDecidedMotions}
              >
                Clear Decided
              </button>
              <button
                type="button"
                className="btn btn--xs"
                disabled={sortedMotions.length === 0}
                onClick={onClearMotions}
              >
                Clear All
              </button>
            </div>
          </div>

          <div className="panel__body" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {sortedMotions.length === 0 ? (
              <div className="text-muted" style={{ textAlign: 'center', padding: '2.25rem 1rem' }}>
                No motions on the floor. Use the form on the right to introduce a motion or caucus.
              </div>
            ) : (
              sortedMotions.map((m, idx) => (
                <div
                  key={m.id}
                  className="queue-row"
                  style={{ padding: '0.75rem 0.9rem', alignItems: 'center', flexWrap: 'wrap' }}
                >
                  <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                    <div className="flex-row flex-wrap" style={{ marginBottom: '0.2rem' }}>
                      <span className="text-muted tabular-nums" style={{ fontWeight: 700 }}>
                        #{idx + 1}
                      </span>
                      <span className="tag tag--gsl">{MOTION_TYPE_LABELS[m.type]}</span>
                      <span className="tag tag--neutral tabular-nums">
                        Rank {getMotionDisruptivenessRank(m)}
                      </span>
                      <span
                        className={`tag ${
                          m.status === 'passed'
                            ? 'tag--for'
                            : m.status === 'failed'
                              ? 'tag--against'
                              : 'tag--neutral'
                        }`}
                      >
                        {m.status}
                      </span>
                    </div>
                    <div style={{ fontWeight: 700 }}>{m.topic}</div>
                    <div className="text-muted" style={{ fontSize: '0.78rem' }}>
                      Proposer: <strong>{m.proposer}</strong>
                      {m.totalSeconds ? ` · Total: ${Math.round(m.totalSeconds / 60)}m` : ''}
                      {m.speakingSeconds ? ` · Speaking: ${m.speakingSeconds}s` : ''}
                    </div>
                  </div>

                  <div className="flex-row">
                    <button
                      type="button"
                      className="btn btn--for btn--xs"
                      onClick={() => handlePassMotion(m)}
                    >
                      <CheckCircle2 size={13} />
                      <span>Pass</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn--against btn--xs"
                      onClick={() => onSetMotionStatus(m.id, 'failed')}
                    >
                      <XCircle size={13} />
                      <span>Fail</span>
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onRemoveMotion(m.id)}
                      title="Delete motion"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <aside className="panel">
          <div className="panel__header">
            <h3 className="panel__title">
              <Clock size={15} />
              <span>Propose Motion</span>
            </h3>
          </div>
          <form
            onSubmit={handleSubmit}
            className="panel__body"
            style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
          >
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.25rem' }}>
                Motion Type
              </label>
              <select
                className="field-select"
                style={{ width: '100%' }}
                value={type}
                onChange={(e) => setType(e.target.value as MotionType)}
              >
                {Object.entries(MOTION_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.25rem' }}>
                Proposing Delegation
              </label>
              <DelegationCombobox
                value={proposer}
                onChange={setProposer}
                candidates={presentNames.length > 0 ? presentNames : UN_MEMBER_STATES}
                placeholder="Auto-select delegation (e.g. UK, DRC)..."
                width="100%"
                ariaLabel="Proposing Delegation"
              />
            </div>

            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.25rem' }}>
                Topic / Details
              </label>
              <input
                type="text"
                className="field-input"
                style={{ width: '100%' }}
                placeholder="e.g. Humanitarian Corridors"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              />
            </div>

            {isCaucusType && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                <div>
                  <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.25rem' }}>
                    Total (minutes)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    className="field-input"
                    style={{ width: '100%' }}
                    value={totalMins}
                    onChange={(e) => setTotalMins(Math.max(1, Number(e.target.value) || 1))}
                  />
                </div>
                {type === 'moderated_caucus' && (
                  <div>
                    <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.25rem' }}>
                      Speaking (secs)
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={300}
                      step={5}
                      className="field-input"
                      style={{ width: '100%' }}
                      value={speakingSecs}
                      onChange={(e) => setSpeakingSecs(Math.max(5, Number(e.target.value) || 30))}
                    />
                  </div>
                )}
              </div>
            )}

            {type === 'custom' && (
              <div>
                <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.25rem' }}>
                  Disruptiveness Rank (1 = Lowest, 10 = Highest)
                </label>
                <div className="flex-row">
                  <input
                    type="number"
                    min={1}
                    max={10}
                    className="field-input"
                    style={{ width: '90px' }}
                    value={customDisruptiveness}
                    onChange={(e) =>
                      setCustomDisruptiveness(
                        Math.max(1, Math.min(10, Number(e.target.value) || 1))
                      )
                    }
                  />
                  <span className="text-muted" style={{ fontSize: '0.76rem' }}>
                    Unmod=6 · Mod=5 · Close/Vote=4 · Table=3
                  </span>
                </div>
              </div>
            )}

            <button type="submit" className="btn btn--primary">
              <Plus size={15} />
              <span>Add Motion to Floor</span>
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
};
