import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  History,
  Play,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { AttendanceStatus, CommitteeState, VoteChoice } from '../types/mun';
import { calculateVoteTallies } from '../utils/calculations';

interface RollCallViewProps {
  state: CommitteeState;
  onSetAttendance: (id: string, attendance: AttendanceStatus) => void;
  onSetAllAttendance: (attendance: AttendanceStatus) => void;
  onSetVote: (id: string, vote: VoteChoice) => void;
  onToggleP5: (id: string) => void;
  onAddDelegation: (name: string) => void;
  onRemoveDelegation: (id: string) => void;
  onResetVotes: () => void;
  onRecordVote: (title: string) => void;
  onClearHistory: () => void;
}

const VOTE_LABELS: Record<Exclude<VoteChoice, null>, string> = {
  for: 'For',
  for_with_rights: 'For w/ R',
  against: 'Against',
  against_with_rights: 'Against w/ R',
  abstain: 'Abstain',
  abstain_with_rights: 'Abstain w/ R',
  pass: 'Pass',
};

export const RollCallView: React.FC<RollCallViewProps> = ({
  state,
  onSetAttendance,
  onSetAllAttendance,
  onSetVote,
  onToggleP5,
  onAddDelegation,
  onRemoveDelegation,
  onResetVotes,
  onRecordVote,
  onClearHistory,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | AttendanceStatus>('all');
  const [newDelName, setNewDelName] = useState('');
  const [voteTitle, setVoteTitle] = useState('');
  const [guidedIndex, setGuidedIndex] = useState<number | null>(null);

  const tally = useMemo(
    () => calculateVoteTallies(state.delegations, state.importantQuestion, state.enableP5Veto),
    [state.delegations, state.importantQuestion, state.enableP5Veto]
  );

  const filteredDelegations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.delegations.filter((d) => {
      if (filter !== 'all' && d.attendance !== filter) return false;
      if (q && !d.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [state.delegations, search, filter]);

  // Eligible delegations for Guided Roll Call Vote: unvoted first, then Passes (Round 2)
  const guidedQueue = useMemo(() => {
    const eligible = state.delegations.filter((d) => d.attendance !== 'absent');
    const round1 = eligible.filter((d) => d.vote === null);
    const round2 = eligible.filter((d) => d.vote === 'pass');
    return [...round1, ...round2];
  }, [state.delegations]);

  const activeGuidedDel =
    guidedIndex !== null && guidedQueue.length > 0 ? guidedQueue[0] : null;

  useEffect(() => {
    if (guidedIndex !== null && guidedQueue.length === 0) {
      setGuidedIndex(null);
    }
  }, [guidedIndex, guidedQueue.length]);

  // Keyboard shortcuts during Guided Roll Call Vote
  useEffect(() => {
    if (guidedIndex === null || !activeGuidedDel) return;
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const key = e.key.toLowerCase();
      const canAbstain =
        !(state.enforcePVNoAbstain && activeGuidedDel.attendance === 'present_and_voting');

      if (key === 'f') {
        e.preventDefault();
        onSetVote(activeGuidedDel.id, e.shiftKey ? 'for_with_rights' : 'for');
      } else if (key === 'a') {
        e.preventDefault();
        onSetVote(activeGuidedDel.id, e.shiftKey ? 'against_with_rights' : 'against');
      } else if (key === 'b' && canAbstain) {
        e.preventDefault();
        onSetVote(activeGuidedDel.id, e.shiftKey ? 'abstain_with_rights' : 'abstain');
      } else if (key === 'p' && activeGuidedDel.vote !== 'pass') {
        e.preventDefault();
        onSetVote(activeGuidedDel.id, 'pass');
      } else if (key === 'escape') {
        setGuidedIndex(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [guidedIndex, activeGuidedDel, state.enforcePVNoAbstain, onSetVote]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDelName.trim()) return;
    onAddDelegation(newDelName);
    setNewDelName('');
  };

  const progressPct =
    tally.requiredToPass > 0
      ? Math.min(100, Math.round((tally.totalFor / tally.requiredToPass) * 100))
      : 0;

  return (
    <div className="roll-call-grid">
      {/* Main Table Card */}
      <div className="cosmos-card">
        <div className="cosmos-card__header">
          <h2 className="cosmos-card__title">
            Member States Roll Call &amp; Voting
            <span className="slds-badge slds-badge--neutral tabular-nums">
              {state.delegations.length} Total
            </span>
          </h2>

          <div className="flex-row flex-wrap">
            <button
              type="button"
              className={`slds-pill-btn slds-pill-btn--sm ${
                guidedIndex !== null ? 'slds-pill-btn--danger' : 'slds-pill-btn--brand'
              }`}
              disabled={tally.totalPresent === 0}
              onClick={() => setGuidedIndex((v) => (v === null ? 0 : null))}
            >
              {guidedIndex !== null ? <X size={14} /> : <Play size={14} />}
              <span>{guidedIndex !== null ? 'Stop Guided Vote' : 'Guided Roll Call Vote'}</span>
            </button>

            <button
              type="button"
              className="slds-pill-btn slds-pill-btn--sm"
              onClick={() => onSetAllAttendance('present')}
            >
              All Present
            </button>
            <button
              type="button"
              className="slds-pill-btn slds-pill-btn--sm"
              onClick={() => onSetAllAttendance('absent')}
            >
              All Absent
            </button>
          </div>
        </div>

        {/* Guided Roll Call Bar */}
        {guidedIndex !== null && activeGuidedDel && (
          <div className="guided-banner" role="region" aria-label="Guided Roll Call Vote">
            <div>
              <div className="flex-row" style={{ marginBottom: '0.2rem' }}>
                <span className="slds-badge slds-badge--info">
                  {activeGuidedDel.vote === 'pass' ? 'Round 2 (Passed)' : 'Round 1'}
                </span>
                <span className="text-muted" style={{ fontSize: '0.78rem' }}>
                  {guidedQueue.length} remaining
                </span>
              </div>
              <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{activeGuidedDel.name}</div>
              <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                Shortcuts: <code>F</code> For · <code>Shift+F</code> For w/ R · <code>A</code>{' '}
                Against · <code>Shift+A</code> Against w/ R · <code>B</code> Abstain ·{' '}
                <code>P</code> Pass
              </div>
            </div>

            <div className="flex-row flex-wrap">
              <button
                type="button"
                className="slds-pill-btn slds-pill-btn--success slds-pill-btn--sm"
                onClick={() => onSetVote(activeGuidedDel.id, 'for')}
              >
                For (F)
              </button>
              <button
                type="button"
                className="slds-pill-btn slds-pill-btn--sm"
                onClick={() => onSetVote(activeGuidedDel.id, 'for_with_rights')}
              >
                For w/ Rights
              </button>
              <button
                type="button"
                className="slds-pill-btn slds-pill-btn--danger slds-pill-btn--sm"
                onClick={() => onSetVote(activeGuidedDel.id, 'against')}
              >
                Against (A)
              </button>
              <button
                type="button"
                className="slds-pill-btn slds-pill-btn--sm"
                onClick={() => onSetVote(activeGuidedDel.id, 'against_with_rights')}
              >
                Against w/ Rights
              </button>
              <button
                type="button"
                className="slds-pill-btn slds-pill-btn--warning slds-pill-btn--sm"
                disabled={
                  state.enforcePVNoAbstain &&
                  activeGuidedDel.attendance === 'present_and_voting'
                }
                onClick={() => onSetVote(activeGuidedDel.id, 'abstain')}
              >
                Abstain (B)
              </button>
              {activeGuidedDel.vote !== 'pass' && (
                <button
                  type="button"
                  className="slds-pill-btn slds-pill-btn--sm"
                  onClick={() => onSetVote(activeGuidedDel.id, 'pass')}
                >
                  Pass (P)
                </button>
              )}
            </div>
          </div>
        )}

        {/* Filter & Add Toolbar */}
        <div
          className="cosmos-card__body"
          style={{
            borderBottom: '1px solid var(--slds-g-color-border-1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <div className="flex-row flex-wrap">
            <div style={{ position: 'relative' }}>
              <Search
                size={14}
                style={{
                  position: 'absolute',
                  left: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--slds-g-color-on-surface-3)',
                }}
              />
              <input
                type="text"
                className="slds-input"
                style={{ paddingLeft: '2rem', width: '210px' }}
                placeholder="Search Member State..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="flex-row" style={{ gap: '0.3rem' }}>
              {(
                [
                  ['all', 'All'],
                  ['present', 'Present'],
                  ['present_and_voting', 'P & V'],
                  ['absent', 'Absent'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`slds-pill-btn slds-pill-btn--xs ${
                    filter === key ? 'is-selected' : ''
                  }`}
                  onClick={() => setFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleAdd} className="flex-row">
            <input
              type="text"
              className="slds-input"
              style={{ width: '185px' }}
              placeholder="Add delegation..."
              value={newDelName}
              onChange={(e) => setNewDelName(e.target.value)}
            />
            <button type="submit" className="slds-pill-btn slds-pill-btn--brand slds-pill-btn--sm">
              <Plus size={14} />
              <span>Add</span>
            </button>
          </form>
        </div>

        {/* Data Table */}
        <div className="slds-table-wrap">
          <table className="slds-table">
            <thead>
              <tr>
                <th>Member State</th>
                <th>Attendance</th>
                <th>Voting Results</th>
                <th style={{ width: '48px' }}></th>
              </tr>
            </thead>
            <tbody>
              {filteredDelegations.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', padding: '2rem' }} className="text-muted">
                    No Member States match the current filter.
                  </td>
                </tr>
              ) : (
                filteredDelegations.map((del) => {
                  const isAbsent = del.attendance === 'absent';
                  const isPV = del.attendance === 'present_and_voting';
                  const abstainDisabled = isAbsent || (state.enforcePVNoAbstain && isPV);
                  const isGuidedTarget = activeGuidedDel?.id === del.id;

                  return (
                    <tr
                      key={del.id}
                      className={`${isAbsent ? 'is-absent' : ''} ${
                        isGuidedTarget ? 'is-active-guided' : ''
                      }`}
                    >
                      <td>
                        <div className="flex-row" style={{ gap: '0.45rem' }}>
                          <span style={{ fontWeight: 600 }}>{del.name}</span>
                          {state.enableP5Veto && (
                            <button
                              type="button"
                              onClick={() => onToggleP5(del.id)}
                              className={`slds-badge ${
                                del.isP5 ? 'slds-badge--gold' : 'slds-badge--neutral'
                              }`}
                              style={{ border: 'none', cursor: 'pointer' }}
                              title="Toggle P5 Veto power"
                            >
                              {del.isP5 ? 'P5' : '+P5'}
                            </button>
                          )}
                        </div>
                      </td>

                      <td>
                        <div className="segmented-group" role="group" aria-label={`Attendance for ${del.name}`}>
                          <button
                            type="button"
                            className={`segmented-btn ${
                              del.attendance === 'present' ? 'is-present' : ''
                            }`}
                            onClick={() => onSetAttendance(del.id, 'present')}
                          >
                            Present
                          </button>
                          <button
                            type="button"
                            className={`segmented-btn ${
                              del.attendance === 'present_and_voting' ? 'is-pv' : ''
                            }`}
                            onClick={() => onSetAttendance(del.id, 'present_and_voting')}
                          >
                            P &amp; V
                          </button>
                          <button
                            type="button"
                            className={`segmented-btn ${
                              del.attendance === 'absent' ? 'is-absent' : ''
                            }`}
                            onClick={() => onSetAttendance(del.id, 'absent')}
                          >
                            Absent
                          </button>
                        </div>
                      </td>

                      <td>
                        {isAbsent ? (
                          <span className="text-muted" style={{ fontSize: '0.78rem' }}>
                            Absent — ineligible to vote
                          </span>
                        ) : (
                          <div className="vote-pill-row">
                            <button
                              type="button"
                              className={`vote-chip ${del.vote === 'for' ? 'is-for' : ''}`}
                              onClick={() =>
                                onSetVote(del.id, del.vote === 'for' ? null : 'for')
                              }
                            >
                              For
                            </button>
                            <button
                              type="button"
                              className={`vote-chip ${
                                del.vote === 'for_with_rights' ? 'is-for' : ''
                              }`}
                              onClick={() =>
                                onSetVote(
                                  del.id,
                                  del.vote === 'for_with_rights' ? null : 'for_with_rights'
                                )
                              }
                            >
                              For w/ R
                            </button>
                            <button
                              type="button"
                              className={`vote-chip ${del.vote === 'against' ? 'is-against' : ''}`}
                              onClick={() =>
                                onSetVote(del.id, del.vote === 'against' ? null : 'against')
                              }
                            >
                              Ag
                            </button>
                            <button
                              type="button"
                              className={`vote-chip ${
                                del.vote === 'against_with_rights' ? 'is-against' : ''
                              }`}
                              onClick={() =>
                                onSetVote(
                                  del.id,
                                  del.vote === 'against_with_rights'
                                    ? null
                                    : 'against_with_rights'
                                )
                              }
                            >
                              Ag w/ R
                            </button>
                            <button
                              type="button"
                              disabled={abstainDisabled}
                              title={
                                abstainDisabled && isPV
                                  ? 'Present & Voting delegations cannot abstain'
                                  : 'Abstain'
                              }
                              className={`vote-chip ${del.vote === 'abstain' ? 'is-abstain' : ''}`}
                              onClick={() =>
                                onSetVote(del.id, del.vote === 'abstain' ? null : 'abstain')
                              }
                            >
                              Ab
                            </button>
                            <button
                              type="button"
                              disabled={abstainDisabled}
                              className={`vote-chip ${
                                del.vote === 'abstain_with_rights' ? 'is-abstain' : ''
                              }`}
                              onClick={() =>
                                onSetVote(
                                  del.id,
                                  del.vote === 'abstain_with_rights'
                                    ? null
                                    : 'abstain_with_rights'
                                )
                              }
                            >
                              Ab w/ R
                            </button>
                            <button
                              type="button"
                              className={`vote-chip ${del.vote === 'pass' ? 'is-pass' : ''}`}
                              onClick={() =>
                                onSetVote(del.id, del.vote === 'pass' ? null : 'pass')
                              }
                            >
                              Pass
                            </button>
                          </div>
                        )}
                      </td>

                      <td>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => onRemoveDelegation(del.id)}
                          title={`Remove ${del.name}`}
                          aria-label={`Remove ${del.name}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right Sidebar */}
      <aside className="roll-call-sidebar">
        {/* Voting Results Card */}
        <div className="cosmos-card">
          <div className="cosmos-card__header">
            <h3 className="cosmos-card__title">Voting Results</h3>
            <button
              type="button"
              className="slds-pill-btn slds-pill-btn--xs"
              onClick={onResetVotes}
              disabled={tally.totalCast === 0 && tally.totalPass === 0}
            >
              <RotateCcw size={12} />
              <span>Reset Votes</span>
            </button>
          </div>
          <div className="cosmos-card__body">
            {/* Outcome Banner */}
            <div style={{ marginBottom: '0.85rem' }}>
              {tally.outcome === 'vetoed' && (
                <div
                  className="slds-badge slds-badge--error"
                  style={{ width: '100%', justifyContent: 'center', padding: '0.45rem' }}
                >
                  <ShieldAlert size={14} />
                  VETOED BY {tally.vetoedBy.join(', ')}
                </div>
              )}
              {tally.outcome === 'passed' && (
                <div
                  className="slds-badge slds-badge--success"
                  style={{ width: '100%', justifyContent: 'center', padding: '0.45rem' }}
                >
                  <CheckCircle2 size={14} />
                  PASSED ({tally.totalFor} / {tally.requiredToPass} Req.)
                </div>
              )}
              {tally.outcome === 'failed' && (
                <div
                  className="slds-badge slds-badge--error"
                  style={{ width: '100%', justifyContent: 'center', padding: '0.45rem' }}
                >
                  FAILED ({tally.totalFor} / {tally.requiredToPass} Req.)
                </div>
              )}
              {tally.outcome === 'in_progress' && (
                <div
                  className="slds-badge slds-badge--info"
                  style={{ width: '100%', justifyContent: 'center', padding: '0.45rem' }}
                >
                  VOTING IN PROGRESS ({tally.remainingToVote + tally.totalPass} Left)
                </div>
              )}
              {tally.outcome === 'pending' && (
                <div
                  className="slds-badge slds-badge--neutral"
                  style={{ width: '100%', justifyContent: 'center', padding: '0.45rem' }}
                >
                  AWAITING VOTES ({tally.requiredToPass} Req. to Pass)
                </div>
              )}

              <div className="timer-progress-track" style={{ marginTop: '0.55rem' }}>
                <div
                  className="timer-progress-fill"
                  style={{
                    width: `${progressPct}%`,
                    backgroundColor:
                      tally.outcome === 'vetoed' || tally.outcome === 'failed'
                        ? 'var(--slds-g-color-error-1)'
                        : tally.totalFor >= tally.requiredToPass && tally.requiredToPass > 0
                          ? 'var(--slds-g-color-success-1)'
                          : 'var(--slds-g-color-accent-1)',
                  }}
                />
              </div>
            </div>

            <div className="stat-row">
              <span>Total For</span>
              <strong className="tabular-nums" style={{ color: 'var(--slds-g-color-success-1)' }}>
                {tally.totalFor}
              </strong>
            </div>
            <div className="stat-row">
              <span>Total Against</span>
              <strong className="tabular-nums" style={{ color: 'var(--slds-g-color-error-1)' }}>
                {tally.totalAgainst}
              </strong>
            </div>
            <div className="stat-row">
              <span>Abstain</span>
              <strong className="tabular-nums" style={{ color: 'var(--slds-g-color-warning-1)' }}>
                {tally.totalAbstain}
              </strong>
            </div>
            <div className="stat-row">
              <span>Total Cast</span>
              <strong className="tabular-nums">{tally.totalCast}</strong>
            </div>
            <div className="stat-row">
              <span>Threshold ({state.importantQuestion ? '2/3rd IQ' : 'Majority'})</span>
              <strong className="tabular-nums">{tally.requiredToPass}</strong>
            </div>

            {/* Record Vote Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onRecordVote(voteTitle);
                setVoteTitle('');
              }}
              style={{ marginTop: '0.85rem', display: 'flex', gap: '0.45rem' }}
            >
              <input
                type="text"
                className="slds-input"
                style={{ flex: 1 }}
                placeholder="Motion / Resolution title..."
                value={voteTitle}
                onChange={(e) => setVoteTitle(e.target.value)}
              />
              <button
                type="submit"
                className="slds-pill-btn slds-pill-btn--brand slds-pill-btn--sm"
                disabled={tally.totalCast === 0}
              >
                Log Vote
              </button>
            </form>
          </div>
        </div>

        {/* Rights of Explanation Queue */}
        {tally.rightsQueue.length > 0 && (
          <div className="cosmos-card">
            <div className="cosmos-card__header">
              <h3 className="cosmos-card__title">
                Rights of Explanation
                <span className="slds-badge slds-badge--info">{tally.rightsQueue.length}</span>
              </h3>
            </div>
            <div className="cosmos-card__body" style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {tally.rightsQueue.map((item) => (
                <div key={item.id} className="speaker-item">
                  <span style={{ fontWeight: 600 }}>{item.name}</span>
                  <span
                    className={`slds-badge ${
                      item.vote.startsWith('for')
                        ? 'slds-badge--success'
                        : item.vote.startsWith('against')
                          ? 'slds-badge--error'
                          : 'slds-badge--warning'
                    }`}
                  >
                    {VOTE_LABELS[item.vote]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* WUMUN Legend Card */}
        <div className="cosmos-card">
          <div className="cosmos-card__header">
            <h3 className="cosmos-card__title">WUMUN Voting Key &amp; Notes</h3>
          </div>
          <div className="cosmos-card__body" style={{ fontSize: '0.82rem', display: 'grid', gap: '0.35rem' }}>
            <div>
              <strong>for</strong> = For · <strong>f with r</strong> = For With Rights
            </div>
            <div>
              <strong>ag</strong> = Against · <strong>agr</strong> = Against With Rights
            </div>
            <div>
              <strong>ab</strong> = Abstain · <strong>IQ</strong> = Important Question (2/3rd)
            </div>
            <div className="text-muted" style={{ marginTop: '0.2rem' }}>
              {state.enforcePVNoAbstain
                ? 'Present & Voting (P & V) delegations cannot abstain.'
                : 'Abstentions allowed for all present delegations.'}
            </div>
          </div>
        </div>

        {/* Vote History */}
        {state.voteHistory.length > 0 && (
          <div className="cosmos-card">
            <div className="cosmos-card__header">
              <h3 className="cosmos-card__title">
                <History size={15} />
                <span>Vote History</span>
              </h3>
              <button
                type="button"
                className="slds-pill-btn slds-pill-btn--xs"
                onClick={onClearHistory}
              >
                Clear
              </button>
            </div>
            <div className="cosmos-card__body" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {state.voteHistory.map((rec) => (
                <div
                  key={rec.id}
                  style={{
                    padding: '0.55rem 0.7rem',
                    borderRadius: 'var(--slds-g-radius-border-2)',
                    backgroundColor: 'var(--slds-g-color-surface-container-2)',
                    border: '1px solid var(--slds-g-color-border-1)',
                  }}
                >
                  <div className="flex-row justify-between">
                    <strong style={{ fontSize: '0.85rem' }}>{rec.title}</strong>
                    <span
                      className={`slds-badge ${
                        rec.vetoed || !rec.passed ? 'slds-badge--error' : 'slds-badge--success'
                      }`}
                    >
                      {rec.vetoed ? 'Vetoed' : rec.passed ? 'Passed' : 'Failed'}
                    </span>
                  </div>
                  <div className="text-muted tabular-nums" style={{ fontSize: '0.76rem', marginTop: '0.2rem' }}>
                    For {rec.totalFor} · Ag {rec.totalAgainst} · Ab {rec.totalAbstain} (Req:{' '}
                    {rec.requiredToPass}
                    {rec.importantQuestion ? ' IQ' : ''})
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
