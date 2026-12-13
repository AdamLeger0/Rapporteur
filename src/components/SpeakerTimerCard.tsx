import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw, SkipForward, CornerDownRight } from 'lucide-react';
import { SpeakerStance } from '../types/mun';
import { formatTime, parseTimeInput } from '../utils/calculations';
import { playTimerChime, playWarningBeep } from '../utils/sound';
import { DelegationCombobox } from './DelegationCombobox';

interface SpeakerTimerCardProps {
  speakerName: string | null;
  stance?: SpeakerStance | 'gsl';
  durationSeconds: number;
  maxPois: number;
  poisUsed: number;
  soundEnabled: boolean;
  yieldCandidates?: readonly string[];
  onChangePoisUsed: (poisUsed: number) => void;
  onFinishSpeaker: (yieldNote?: string) => void;
  onYieldToDelegate?: (targetDelegation: string, yieldNote: string) => void;
  onCallNext?: () => void;
  hasNext?: boolean;
  emptyHint?: string;
  onTimerSync?: (info: {
    speakerName: string | null;
    remainingSeconds: number;
    durationSeconds: number;
    running: boolean;
  }) => void;
}

export const SpeakerTimerCard: React.FC<SpeakerTimerCardProps> = ({
  speakerName,
  stance = 'gsl',
  durationSeconds,
  maxPois,
  poisUsed,
  soundEnabled,
  yieldCandidates = [],
  onChangePoisUsed,
  onFinishSpeaker,
  onYieldToDelegate,
  onCallNext,
  hasNext = false,
  emptyHint = 'Select a delegation from the list below or click "Call Next" to give them the floor.',
  onTimerSync,
}) => {
  const [remaining, setRemaining] = useState(durationSeconds);
  const [activeDuration, setActiveDuration] = useState(durationSeconds);
  const [running, setRunning] = useState(false);
  const [customTimeInput, setCustomTimeInput] = useState('');
  const [yieldMenuOpen, setYieldMenuOpen] = useState(false);
  const [yieldTarget, setYieldTarget] = useState('');

  const prevSpeakerRef = useRef<string | null>(speakerName);
  const preserveRemainingOnNextChangeRef = useRef<number | null>(null);
  const warningPlayedRef = useRef(false);
  const chimePlayedRef = useRef(false);

  useEffect(() => {
    if (prevSpeakerRef.current !== speakerName) {
      prevSpeakerRef.current = speakerName;
      setYieldMenuOpen(false);
      setYieldTarget('');
      if (preserveRemainingOnNextChangeRef.current !== null) {
        const transferred = preserveRemainingOnNextChangeRef.current;
        preserveRemainingOnNextChangeRef.current = null;
        setRemaining(transferred);
        setActiveDuration(Math.max(transferred, 1));
      } else {
        setRemaining(durationSeconds);
        setActiveDuration(durationSeconds);
      }
      setRunning(false);
      warningPlayedRef.current = false;
      chimePlayedRef.current = false;
    }
  }, [speakerName, durationSeconds]);

  useEffect(() => {
    if (!running && preserveRemainingOnNextChangeRef.current === null) {
      setRemaining(durationSeconds);
      setActiveDuration(durationSeconds);
      warningPlayedRef.current = false;
      chimePlayedRef.current = false;
    }
  }, [durationSeconds]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (soundEnabled && !chimePlayedRef.current) {
            chimePlayedRef.current = true;
            playTimerChime();
          }
          return 0;
        }
        const next = prev - 1;
        if (next === 10 && activeDuration > 12 && soundEnabled && !warningPlayedRef.current) {
          warningPlayedRef.current = true;
          playWarningBeep();
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, soundEnabled, activeDuration]);

  useEffect(() => {
    onTimerSync?.({
      speakerName,
      remainingSeconds: remaining,
      durationSeconds: activeDuration,
      running,
    });
  }, [speakerName, remaining, activeDuration, running, onTimerSync]);

  const progressPct =
    activeDuration > 0 ? Math.max(0, Math.min(100, (remaining / activeDuration) * 100)) : 0;
  const isWarning = remaining > 0 && remaining <= 10 && activeDuration > 10;
  const isExpired = remaining === 0 && activeDuration > 0;

  const stanceTag =
    stance === 'for' ? (
      <span className="tag tag--for">FOR</span>
    ) : stance === 'against' ? (
      <span className="tag tag--against">AGAINST</span>
    ) : stance === 'to' ? (
      <span className="tag tag--to">TO</span>
    ) : (
      <span className="tag tag--gsl">GSL</span>
    );

  const applyCustomSpeakerTime = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseTimeInput(customTimeInput);
    if (parsed <= 0) return;
    setRunning(false);
    setRemaining(parsed);
    setActiveDuration(parsed);
    setCustomTimeInput('');
  };

  const handleYield = (kind: string) => {
    setRunning(false);
    setYieldMenuOpen(false);
    const left = formatTime(remaining);
    onFinishSpeaker(`${kind} (${left} left)`);
  };

  const handleYieldDelegate = () => {
    const target = yieldTarget.trim();
    if (!target || !onYieldToDelegate) return;
    setRunning(false);
    setYieldMenuOpen(false);
    const left = formatTime(remaining);
    preserveRemainingOnNextChangeRef.current = remaining;
    onYieldToDelegate(target, `Yielded ${left} to ${target}`);
    setYieldTarget('');
  };

  return (
    <div
      className={`timer-panel ${isExpired ? 'is-expired' : isWarning ? 'is-warning' : ''}`}
      aria-live="polite"
    >
      <div style={{ flex: '1 1 260px', minWidth: 0 }}>
        <div className="flex-row flex-wrap" style={{ marginBottom: '0.25rem' }}>
          <span className="ledger-label">Current Floor Speaker</span>
          {speakerName && stanceTag}
        </div>

        {speakerName ? (
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.2 }}>
            {speakerName}
          </div>
        ) : (
          <div className="text-muted" style={{ fontSize: '0.92rem' }}>
            {emptyHint}
          </div>
        )}

        {speakerName && maxPois > 0 && (
          <div className="flex-row flex-wrap" style={{ marginTop: '0.55rem' }}>
            <span className="text-muted" style={{ fontSize: '0.78rem', fontWeight: 600 }}>
              POIs ({poisUsed}/{maxPois}):
            </span>
            <div className="poi-pips">
              {Array.from({ length: maxPois }).map((_, idx) => {
                const used = idx < poisUsed;
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`poi-pip ${used ? 'is-used' : ''}`}
                    onClick={() => onChangePoisUsed(used && idx + 1 === poisUsed ? idx : idx + 1)}
                    title={`Mark POI #${idx + 1} as ${used ? 'unused' : 'used'}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div style={{ flex: '0 1 220px', minWidth: '170px' }}>
        <div className="timer-digits">{formatTime(remaining)}</div>
        <div className="progress-track">
          <div
            className={`progress-fill ${
              isExpired ? 'is-expired' : isWarning ? 'is-warning' : ''
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <div className="flex-row flex-wrap">
        <button
          type="button"
          className="btn btn--primary"
          disabled={!speakerName || activeDuration <= 0}
          onClick={() => {
            if (remaining === 0) setRemaining(activeDuration);
            setRunning((r) => !r);
          }}
        >
          {running ? <Pause size={15} /> : <Play size={15} />}
          <span>{running ? 'Pause' : remaining === 0 ? 'Restart' : 'Start'}</span>
        </button>

        <button
          type="button"
          className="btn"
          disabled={!speakerName}
          onClick={() => {
            setRunning(false);
            setRemaining(durationSeconds);
            setActiveDuration(durationSeconds);
            warningPlayedRef.current = false;
            chimePlayedRef.current = false;
          }}
          title="Reset timer"
        >
          <RotateCcw size={14} />
        </button>

        <button
          type="button"
          className="btn btn--sm"
          disabled={!speakerName}
          onClick={() => setRemaining((r) => Math.max(0, r - 10))}
          title="Subtract 10 seconds"
        >
          -10s
        </button>

        <button
          type="button"
          className="btn btn--sm"
          disabled={!speakerName}
          onClick={() => {
            setRemaining((r) => r + 10);
            setActiveDuration((d) => Math.max(d, remaining + 10));
          }}
          title="Add 10 seconds"
        >
          +10s
        </button>

        <form onSubmit={applyCustomSpeakerTime} className="flex-row" style={{ gap: '0.25rem' }}>
          <input
            type="text"
            className="field-input"
            style={{ width: '84px', height: '29px', padding: '0 0.45rem', fontSize: '0.78rem' }}
            placeholder="e.g. 1:45"
            disabled={!speakerName}
            value={customTimeInput}
            onChange={(e) => setCustomTimeInput(e.target.value)}
            aria-label="Custom floor timer duration"
          />
          <button
            type="submit"
            className="btn btn--sm"
            disabled={!speakerName || !customTimeInput.trim()}
          >
            Set
          </button>
        </form>

        {speakerName && (
          <>
            <button
              type="button"
              className={`btn btn--sm ${yieldMenuOpen ? 'is-selected' : 'btn--warning'}`}
              onClick={() => setYieldMenuOpen((v) => !v)}
            >
              <CornerDownRight size={14} />
              <span>Yield Time</span>
            </button>

            <button
              type="button"
              className="btn btn--for btn--sm"
              onClick={() => {
                setRunning(false);
                setYieldMenuOpen(false);
                onFinishSpeaker();
              }}
            >
              <CheckCircle2 size={14} />
              <span>Done</span>
            </button>
          </>
        )}

        {onCallNext && (
          <button
            type="button"
            className="btn"
            disabled={!hasNext}
            onClick={() => {
              setRunning(false);
              setYieldMenuOpen(false);
              onCallNext();
            }}
          >
            <SkipForward size={15} />
            <span>Call Next</span>
          </button>
        )}
      </div>

      {/* Yield Time Action Strip */}
      {speakerName && yieldMenuOpen && (
        <div className="yield-strip" role="region" aria-label="Yield Remaining Speaker Time">
          <div className="flex-row flex-wrap">
            <span className="ledger-label">Yield {formatTime(remaining)} remaining to:</span>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => handleYield('Yielded to Chair')}
            >
              The Chair
            </button>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => handleYield('Yielded to Questions')}
            >
              Questions (POIs)
            </button>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => handleYield('Yielded to Comments')}
            >
              Comments
            </button>
          </div>

          {onYieldToDelegate && (
            <div className="flex-row flex-wrap">
              <DelegationCombobox
                value={yieldTarget}
                onChange={setYieldTarget}
                onSelect={(picked) => setYieldTarget(picked)}
                candidates={yieldCandidates}
                placeholder="Yield to delegation..."
                width="205px"
                ariaLabel="Delegation to yield remaining time to"
              />
              <button
                type="button"
                className="btn btn--primary btn--sm"
                disabled={!yieldTarget.trim()}
                onClick={handleYieldDelegate}
              >
                Transfer Floor
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
