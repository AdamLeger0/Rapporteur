import React, { useEffect, useState } from 'react';
import { ActiveTab, CommitteeState, LiveTimerSnapshot } from '../types/mun';
import {
  calculateVoteTallies,
  formatTime,
  sortMotionsByDisruptiveness,
} from '../utils/calculations';
import { resolveProjectedScene } from '../utils/secondScreen';

interface ProjectorDisplayProps {
  state: CommitteeState;
  activeTab: ActiveTab;
  liveTimers: LiveTimerSnapshot;
}

const VOTE_LABELS: Record<string, string> = {
  for: 'For',
  for_with_rights: 'For w/ R',
  against: 'Against',
  against_with_rights: 'Against w/ R',
  abstain: 'Abstain',
  abstain_with_rights: 'Abstain w/ R',
  pass: 'Pass',
};

export const ProjectorDisplay: React.FC<ProjectorDisplayProps> = ({
  state,
  activeTab,
  liveTimers,
}) => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const dateTimeStr = now.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const cfg = state.projectorConfig;
  const resolvedScene = resolveProjectedScene(cfg.scene, activeTab);
  const tally = calculateVoteTallies(
    state.delegations,
    state.importantQuestion,
    state.enableP5Veto
  );

  const scaleClass = `proj-scale-${cfg.fontScale}`;

  // Hold / Announcement Screen
  if (cfg.blackout || resolvedScene === 'announcement') {
    return (
      <div className={scaleClass} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', flex: 1 }}>
        {cfg.showHeader && (
          <div className="flex-row justify-between flex-wrap">
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '2.1em', fontWeight: 700 }}>
                {state.committeeName}
              </div>
              <div className="text-muted" style={{ fontSize: '1.05em' }}>
                {state.sessionLabel}
              </div>
            </div>
            <span className="tabular-nums text-muted" style={{ fontSize: '0.95em' }}>
              {dateTimeStr}
            </span>
          </div>
        )}

        <div className="projector-hold-box">
          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '2.9em',
              fontWeight: 700,
              color: 'var(--ink-primary)',
              marginBottom: '0.5rem',
            }}
          >
            {cfg.holdScreenTitle || 'Committee in Recess'}
          </div>
          <div className="text-muted" style={{ fontSize: '1.35em', maxWidth: '46ch' }}>
            {cfg.holdScreenSubtitle}
          </div>
          {cfg.showAnnouncementBanner && cfg.bannerText.trim() && (
            <div className="projector-banner" style={{ marginTop: '1.5rem' }}>
              {cfg.bannerText}
            </div>
          )}
        </div>

        {cfg.showQuorumStrip && (
          <div className="highlights-ledger">
            <div className="ledger-cell">
              <span className="ledger-label">Present</span>
              <span className="ledger-value tabular-nums">{tally.totalPresent}</span>
            </div>
            <div className={`ledger-cell ${!state.importantQuestion ? 'is-highlighted' : ''}`}>
              <span className="ledger-label">Simple Majority</span>
              <span className="ledger-value tabular-nums">{tally.simpleMajority}</span>
            </div>
            <div className={`ledger-cell ${state.importantQuestion ? 'is-iq-active' : ''}`}>
              <span className="ledger-label">2/3rd Majority</span>
              <span className="ledger-value tabular-nums">{tally.twoThirds}</span>
            </div>
            <div className={`ledger-cell ${state.importantQuestion ? 'is-iq-active' : ''}`}>
              <span className="ledger-label">Important Question</span>
              <span className="ledger-value" style={{ fontSize: '1.25em' }}>
                {state.importantQuestion ? 'YES (2/3rd)' : 'NO'}
              </span>
            </div>
            <div className="ledger-cell">
              <span className="ledger-label">Status</span>
              <span className="ledger-value" style={{ fontSize: '1.15em' }}>
                Stand By
              </span>
            </div>
            <div className="ledger-cell">
              <span className="ledger-label">Committee</span>
              <span className="ledger-value" style={{ fontSize: '1.05em' }}>
                {state.committeeName}
              </span>
            </div>
          </div>
        )}
      </div>
    );
  }

  const stanceData =
    resolvedScene === 'amendment-speakers' ? state.amendmentList : state.resolutionList;

  const stripPoi =
    resolvedScene === 'general-speakers'
      ? state.generalSpeakersList.poi
      : resolvedScene === 'resolution-speakers' || resolvedScene === 'amendment-speakers'
        ? stanceData.poi
        : state.rollCallPoi;

  const stripTime =
    resolvedScene === 'general-speakers'
      ? state.generalSpeakersList.speakerTimeSeconds
      : resolvedScene === 'resolution-speakers' || resolvedScene === 'amendment-speakers'
        ? stanceData.speakerTimeSeconds
        : state.rollCallSpeakerTimeSeconds;

  // Determine live speaker timer matching the projected scene
  const speakerTimerMatchesScene =
    liveTimers.speakerTimer &&
    liveTimers.speakerTimer.tab === resolvedScene;

  const renderActiveSpeakerBox = (
    title: string,
    speakerName: string | null,
    stanceLabel: string | null,
    poisUsed: number,
    maxPois: number,
    defaultDuration: number
  ) => {
    if (!cfg.showActiveSpeaker && !cfg.showTimer) return null;
    const remaining = speakerTimerMatchesScene
      ? liveTimers.speakerTimer!.remainingSeconds
      : defaultDuration;
    const duration = speakerTimerMatchesScene
      ? liveTimers.speakerTimer!.durationSeconds
      : defaultDuration;

    return (
      <div
        className="timer-panel"
        style={{
          padding: '1.25rem 1.5rem',
          borderLeftColor:
            remaining === 0 && duration > 0 ? 'var(--tone-against)' : 'var(--accent-signal)',
        }}
      >
        {cfg.showActiveSpeaker && (
          <div style={{ flex: '1 1 300px' }}>
            <div className="ledger-label">{title} — CURRENT FLOOR SPEAKER</div>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '2.3em',
                fontWeight: 700,
                marginTop: '0.2rem',
              }}
            >
              {speakerName ? (
                <>
                  {speakerName}{' '}
                  {stanceLabel && (
                    <span className="tag tag--gsl" style={{ fontSize: '0.45em', verticalAlign: 'middle' }}>
                      {stanceLabel}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-muted">Floor Open</span>
              )}
            </div>

            {cfg.showPoiPips && speakerName && maxPois > 0 && (
              <div className="flex-row" style={{ marginTop: '0.5rem' }}>
                <span className="text-muted" style={{ fontWeight: 600 }}>
                  POIs ({poisUsed}/{maxPois}):
                </span>
                <div className="poi-pips">
                  {Array.from({ length: maxPois }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`poi-pip ${idx < poisUsed ? 'is-used' : ''}`}
                      style={{ cursor: 'default' }}
                    >
                      {idx + 1}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {cfg.showTimer && (
          <div style={{ minWidth: '180px', textAlign: 'right' }}>
            <div className="ledger-label" style={{ justifyContent: 'flex-end' }}>
              Speaker Timer
            </div>
            <div className="timer-digits" style={{ fontSize: '3em' }}>
              {formatTime(remaining)}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={scaleClass} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', flex: 1 }}>
      {/* Header */}
      {cfg.showHeader && (
        <div className="flex-row justify-between flex-wrap">
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '2.05em', fontWeight: 700 }}>
              {state.committeeName}
            </div>
            <div className="text-muted" style={{ fontSize: '1em' }}>
              {state.sessionLabel}
            </div>
          </div>
          <div className="flex-row">
            {cfg.frozen && <span className="tag tag--to">Frozen</span>}
            <span className="tabular-nums text-muted" style={{ fontSize: '0.95em' }}>
              {dateTimeStr}
            </span>
          </div>
        </div>
      )}

      {/* Optional Announcement Banner */}
      {cfg.showAnnouncementBanner && cfg.bannerText.trim() && (
        <div className="projector-banner">{cfg.bannerText}</div>
      )}

      {/* Quorum & Threshold Strip */}
      {cfg.showQuorumStrip && (
        <div
          className="highlights-ledger"
          style={{
            gridTemplateColumns: cfg.showPoiAndTimeInStrip
              ? undefined
              : 'repeat(4, minmax(0, 1fr))',
          }}
        >
          <div className="ledger-cell">
            <span className="ledger-label">Present</span>
            <span className="ledger-value tabular-nums" style={{ fontSize: '1.85em' }}>
              {tally.totalPresent}
            </span>
          </div>
          <div className={`ledger-cell ${!state.importantQuestion ? 'is-highlighted' : ''}`}>
            <span className="ledger-label">Majority</span>
            <span className="ledger-value tabular-nums" style={{ fontSize: '1.85em' }}>
              {tally.simpleMajority}
            </span>
          </div>
          <div className={`ledger-cell ${state.importantQuestion ? 'is-iq-active' : ''}`}>
            <span className="ledger-label">2/3rd</span>
            <span className="ledger-value tabular-nums" style={{ fontSize: '1.85em' }}>
              {tally.twoThirds}
            </span>
          </div>
          <div className={`ledger-cell ${state.importantQuestion ? 'is-iq-active' : ''}`}>
            <span className="ledger-label">Important Question</span>
            <span className="ledger-value" style={{ fontSize: '1.35em' }}>
              {state.importantQuestion ? 'YES (2/3rd)' : 'NO'}
            </span>
          </div>
          {cfg.showPoiAndTimeInStrip && (
            <>
              <div className="ledger-cell">
                <span className="ledger-label">POI</span>
                <span className="ledger-value tabular-nums" style={{ fontSize: '1.85em' }}>
                  {stripPoi}
                </span>
              </div>
              <div className="ledger-cell">
                <span className="ledger-label">Speaker&apos;s Time</span>
                <span className="ledger-value tabular-nums" style={{ fontSize: '1.85em' }}>
                  {formatTime(stripTime)}
                </span>
              </div>
            </>
          )}
        </div>
      )}

      {/* Resolution / Amendment Speakers Scene */}
      {(resolvedScene === 'resolution-speakers' || resolvedScene === 'amendment-speakers') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', flex: 1 }}>
          {renderActiveSpeakerBox(
            stanceData.title,
            stanceData.activeSpeaker?.delegationName ?? null,
            stanceData.activeSpeaker?.stance.toUpperCase() ?? null,
            stanceData.activeSpeaker?.poisUsed ?? 0,
            stanceData.poi,
            stanceData.speakerTimeSeconds
          )}

          {cfg.showSpeakerQueues && (
            <div className="stance-board" style={{ flex: 1 }}>
              <div className="stance-column">
                <div className="stance-column__header stance-column__header--for">
                  <strong style={{ fontSize: '1.1em' }}>FOR ({stanceData.forList.length})</strong>
                </div>
                <div className="queue-list" style={{ fontSize: '1.1em' }}>
                  {stanceData.forList.map((s, i) => (
                    <div key={s.id} className="queue-row">
                      <strong>
                        {i + 1}. {s.delegationName}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>

              <div className="stance-column">
                <div className="stance-column__header stance-column__header--against">
                  <strong style={{ fontSize: '1.1em' }}>
                    AGAINST ({stanceData.againstList.length})
                  </strong>
                </div>
                <div className="queue-list" style={{ fontSize: '1.1em' }}>
                  {stanceData.againstList.map((s, i) => (
                    <div key={s.id} className="queue-row">
                      <strong>
                        {i + 1}. {s.delegationName}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>

              <div className="stance-column">
                <div className="stance-column__header stance-column__header--to">
                  <strong style={{ fontSize: '1.1em' }}>TO ({stanceData.toList.length})</strong>
                </div>
                <div className="queue-list" style={{ fontSize: '1.1em' }}>
                  {stanceData.toList.map((s, i) => (
                    <div key={s.id} className="queue-row">
                      <strong>
                        {i + 1}. {s.delegationName}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* General Speaker's List Scene */}
      {resolvedScene === 'general-speakers' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', flex: 1 }}>
          {renderActiveSpeakerBox(
            state.generalSpeakersList.title,
            state.generalSpeakersList.activeSpeaker?.delegationName ?? null,
            'GSL',
            state.generalSpeakersList.activeSpeaker?.poisUsed ?? 0,
            state.generalSpeakersList.poi,
            state.generalSpeakersList.speakerTimeSeconds
          )}

          {cfg.showSpeakerQueues && (
            <div className="stance-column" style={{ flex: 1 }}>
              <div className="stance-column__header stance-column__header--gsl">
                <strong style={{ fontSize: '1.15em' }}>
                  {state.generalSpeakersList.title} ({state.generalSpeakersList.queue.length})
                </strong>
              </div>
              <div className="queue-list" style={{ fontSize: '1.15em' }}>
                {state.generalSpeakersList.queue.length === 0 ? (
                  <div className="text-muted">General Speaker&apos;s List is empty.</div>
                ) : (
                  state.generalSpeakersList.queue.map((s, i) => (
                    <div key={s.id} className="queue-row">
                      <strong>
                        {i + 1}. {s.delegationName}
                      </strong>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Roll Call / Live Voting Tally Scene */}
      {(resolvedScene === 'roll-call' || resolvedScene === 'voting-tally') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', flex: 1 }}>
          {cfg.showVoteTotals && (
            <div
              className="highlights-ledger"
              style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}
            >
              <div className="ledger-cell">
                <span className="ledger-label">Total For</span>
                <span
                  className="ledger-value tabular-nums"
                  style={{ fontSize: '2.7em', color: 'var(--tone-for)' }}
                >
                  {tally.totalFor}
                </span>
              </div>
              <div className="ledger-cell">
                <span className="ledger-label">Total Against</span>
                <span
                  className="ledger-value tabular-nums"
                  style={{ fontSize: '2.7em', color: 'var(--tone-against)' }}
                >
                  {tally.totalAgainst}
                </span>
              </div>
              <div className="ledger-cell">
                <span className="ledger-label">Abstain</span>
                <span
                  className="ledger-value tabular-nums"
                  style={{ fontSize: '2.7em', color: 'var(--tone-to)' }}
                >
                  {tally.totalAbstain}
                </span>
              </div>
              <div className="ledger-cell is-highlighted">
                <span className="ledger-label">
                  Required ({state.importantQuestion ? '2/3rd' : 'Maj.'})
                </span>
                <span className="ledger-value tabular-nums" style={{ fontSize: '2.7em' }}>
                  {tally.requiredToPass}
                </span>
                <span className="ledger-sub" style={{ fontWeight: 700 }}>
                  {tally.outcome.replace('_', ' ').toUpperCase()}
                </span>
              </div>
            </div>
          )}

          {cfg.showRightsQueue && tally.rightsQueue.length > 0 && (
            <div className="panel">
              <div className="panel__header">
                <h3 className="panel__title">Rights of Explanation ({tally.rightsQueue.length})</h3>
              </div>
              <div className="panel__body flex-row flex-wrap">
                {tally.rightsQueue.map((item) => (
                  <span
                    key={item.id}
                    className={`tag ${
                      item.vote.startsWith('for')
                        ? 'tag--for'
                        : item.vote.startsWith('against')
                          ? 'tag--against'
                          : 'tag--to'
                    }`}
                    style={{ fontSize: '0.88em', padding: '0.28rem 0.65rem' }}
                  >
                    {item.name} — {VOTE_LABELS[item.vote] ?? item.vote}
                  </span>
                ))}
              </div>
            </div>
          )}

          {cfg.showIndividualVotes && (
            <div className="panel" style={{ flex: 1 }}>
              <div className="panel__header">
                <h3 className="panel__title">Delegation Roll Call &amp; Votes</h3>
              </div>
              <div
                className="panel__body"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                  gap: '0.5rem',
                }}
              >
                {state.delegations.map((d) => (
                  <div key={d.id} className="queue-row">
                    <span style={{ fontWeight: 600 }}>{d.name}</span>
                    {d.attendance === 'absent' ? (
                      <span className="tag tag--neutral">Absent</span>
                    ) : d.vote ? (
                      <span
                        className={`tag ${
                          d.vote.startsWith('for')
                            ? 'tag--for'
                            : d.vote.startsWith('against')
                              ? 'tag--against'
                              : d.vote === 'pass'
                                ? 'tag--gsl'
                                : 'tag--to'
                        }`}
                      >
                        {VOTE_LABELS[d.vote] ?? d.vote}
                      </span>
                    ) : (
                      <span className="tag tag--neutral">
                        {d.attendance === 'present_and_voting' ? 'P&V' : 'Present'}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Motions & Caucus Scene */}
      {resolvedScene === 'motions-caucus' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', flex: 1 }}>
          {liveTimers.caucusTimer && (
            <div className="timer-panel" style={{ borderLeftColor: 'var(--accent-signal)' }}>
              <div style={{ flex: '1 1 280px' }}>
                <div className="ledger-label">
                  Active {liveTimers.caucusTimer.type.replace('_', ' ')} ·{' '}
                  {liveTimers.caucusTimer.proposer}
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: '2.1em', fontWeight: 700 }}>
                  {liveTimers.caucusTimer.topic}
                </div>
              </div>

              {cfg.showTimer && (
                <div className="flex-row" style={{ gap: '2rem' }}>
                  <div>
                    <div className="ledger-label">Total Remaining</div>
                    <div className="timer-digits" style={{ fontSize: '2.8em' }}>
                      {formatTime(liveTimers.caucusTimer.caucusRemaining)}
                    </div>
                  </div>
                  {liveTimers.caucusTimer.type === 'moderated_caucus' && (
                    <div>
                      <div className="ledger-label">Speaker Remaining</div>
                      <div className="timer-digits" style={{ fontSize: '2.8em' }}>
                        {formatTime(liveTimers.caucusTimer.speakerRemaining)}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="panel" style={{ flex: 1 }}>
            <div className="panel__header">
              <h3 className="panel__title">Motions on the Floor</h3>
            </div>
            <div className="panel__body" style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {state.motions.length === 0 ? (
                <div className="text-muted">No motions currently on the floor.</div>
              ) : (
                sortMotionsByDisruptiveness(state.motions).map((m, idx) => (
                  <div key={m.id} className="queue-row" style={{ padding: '0.75rem 1rem' }}>
                    <div>
                      <strong>
                        #{idx + 1} · {m.topic}
                      </strong>
                      <div className="text-muted" style={{ fontSize: '0.85em' }}>
                        {m.proposer}
                        {m.totalSeconds ? ` · ${Math.round(m.totalSeconds / 60)}m` : ''}
                        {m.speakingSeconds ? ` · ${m.speakingSeconds}s` : ''}
                      </div>
                    </div>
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
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
