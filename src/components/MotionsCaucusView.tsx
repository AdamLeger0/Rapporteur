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
import { Delegation, MotionItem, MotionType } from '../types/mun';
import { formatTime, sortMotionsByDisruptiveness } from '../utils/calculations';
import { playTimerChime } from '../utils/sound';

interface MotionsCaucusViewProps {
  motions: MotionItem[];
  delegations: Delegation[];
  soundEnabled: boolean;
  onAddMotion: (motion: Omit<MotionItem, 'id' | 'status' | 'createdAt'>) => void;
  onSetMotionStatus: (id: string, status: 'pending' | 'passed' | 'failed') => void;
  onRemoveMotion: (id: string) => void;
  onClearMotions: () => void;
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
  onClearMotions,
}) => {
  const [type, setType] = useState<MotionType>('moderated_caucus');
  const [proposer, setProposer] = useState('');
  const [topic, setTopic] = useState('');
  const [totalMins, setTotalMins] = useState(10);
  const [speakingSecs, setSpeakingSecs] = useState(60);

  // Active caucus timer state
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

  const isCaucusType = type === 'moderated_caucus' || type === 'unmoderated_caucus';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const defaultTopic = MOTION_TYPE_LABELS[type];
    onAddMotion({
      type,
      proposer: proposer.trim() || 'Chair',
      topic: topic.trim() || defaultTopic,
      totalSeconds: isCaucusType ? Math.max(1, totalMins) * 60 : undefined,
      speakingSeconds: type === 'moderated_caucus' ? Math.max(5, speakingSecs) : undefined,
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
      {/* Active Caucus Timer Banner */}
      {activeCaucus && (
        <div
          className="timer-card"
          style={{ borderColor: 'var(--slds-g-color-border-accent)' }}
        >
          <div style={{ flex: '1 1 240px' }}>
            <div className="flex-row" style={{ marginBottom: '0.25rem' }}>
              <span className="slds-badge slds-badge--info">
                Active {MOTION_TYPE_LABELS[activeCaucus.type]}
              </span>
              <span className="text-muted" style={{ fontSize: '0.78rem' }}>
                Proposed by {activeCaucus.proposer}
              </span>
            </div>
            <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{activeCaucus.topic}</div>
          </div>

          <div className="flex-row flex-wrap" style={{ gap: '1.5rem' }}>
            <div>
              <div className="highlight-label">Total Caucus Time</div>
              <div className="timer-digits">{formatTime(caucusRemaining)}</div>
              <div className="flex-row" style={{ marginTop: '0.35rem' }}>
                <button
                  type="button"
                  className="slds-pill-btn slds-pill-btn--brand slds-pill-btn--xs"
                  onClick={() => setCaucusRunning((r) => !r)}
                >
                  {caucusRunning ? <Pause size={12} /> : <Play size={12} />}
                  <span>{caucusRunning ? 'Pause' : 'Start'}</span>
                </button>
                <button
                  type="button"
                  className="slds-pill-btn slds-pill-btn--xs"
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
                <div className="highlight-label">Speaker Time</div>
                <div className="timer-digits">{formatTime(speakerRemaining)}</div>
                <div className="flex-row" style={{ marginTop: '0.35rem' }}>
                  <button
                    type="button"
                    className="slds-pill-btn slds-pill-btn--brand slds-pill-btn--xs"
                    onClick={() => setSpeakerRunning((r) => !r)}
                  >
                    {speakerRunning ? <Pause size={12} /> : <Play size={12} />}
                    <span>{speakerRunning ? 'Pause' : 'Start'}</span>
                  </button>
                  <button
                    type="button"
                    className="slds-pill-btn slds-pill-btn--xs"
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
              className="slds-pill-btn slds-pill-btn--sm"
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

      <div className="roll-call-grid">
        {/* Motions Queue */}
        <div className="cosmos-card">
          <div className="cosmos-card__header">
            <h2 className="cosmos-card__title">
              Motions Queue (Ordered by Disruptiveness)
              <span className="slds-badge slds-badge--neutral">{sortedMotions.length}</span>
            </h2>
            <button
              type="button"
              className="slds-pill-btn slds-pill-btn--xs"
              disabled={sortedMotions.length === 0}
              onClick={onClearMotions}
            >
              Clear All
            </button>
          </div>

          <div className="cosmos-card__body" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {sortedMotions.length === 0 ? (
              <div className="text-muted" style={{ textAlign: 'center', padding: '2.25rem 1rem' }}>
                No motions on the floor. Use the form on the right to introduce a motion or caucus.
              </div>
            ) : (
              sortedMotions.map((m, idx) => (
                <div
                  key={m.id}
                  className="speaker-item"
                  style={{ padding: '0.75rem 0.9rem', alignItems: 'center', flexWrap: 'wrap' }}
                >
                  <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                    <div className="flex-row flex-wrap" style={{ marginBottom: '0.2rem' }}>
                      <span className="text-muted tabular-nums" style={{ fontWeight: 700 }}>
                        #{idx + 1}
                      </span>
                      <span className="slds-badge slds-badge--info">
                        {MOTION_TYPE_LABELS[m.type]}
                      </span>
                      <span
                        className={`slds-badge ${
                          m.status === 'passed'
                            ? 'slds-badge--success'
                            : m.status === 'failed'
                              ? 'slds-badge--error'
                              : 'slds-badge--neutral'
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
                      className="slds-pill-btn slds-pill-btn--success slds-pill-btn--xs"
                      onClick={() => handlePassMotion(m)}
                    >
                      <CheckCircle2 size={13} />
                      <span>Pass</span>
                    </button>
                    <button
                      type="button"
                      className="slds-pill-btn slds-pill-btn--danger slds-pill-btn--xs"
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

        {/* Propose Motion Form */}
        <aside className="cosmos-card">
          <div className="cosmos-card__header">
            <h3 className="cosmos-card__title">
              <Clock size={15} />
              <span>Propose Motion</span>
            </h3>
          </div>
          <form
            onSubmit={handleSubmit}
            className="cosmos-card__body"
            style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
          >
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.25rem' }}>
                Motion Type
              </label>
              <select
                className="slds-select"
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
              <input
                type="text"
                list="motions-delegations-list"
                className="slds-input"
                style={{ width: '100%' }}
                placeholder="e.g. Germany"
                value={proposer}
                onChange={(e) => setProposer(e.target.value)}
              />
              <datalist id="motions-delegations-list">
                {presentNames.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
            </div>

            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.25rem' }}>
                Topic / Details
              </label>
              <input
                type="text"
                className="slds-input"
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
                    className="slds-input"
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
                      className="slds-input"
                      style={{ width: '100%' }}
                      value={speakingSecs}
                      onChange={(e) => setSpeakingSecs(Math.max(5, Number(e.target.value) || 30))}
                    />
                  </div>
                )}
              </div>
            )}

            <button type="submit" className="slds-pill-btn slds-pill-btn--brand">
              <Plus size={15} />
              <span>Add Motion to Floor</span>
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
};
