import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { SpeakerStance } from '../types/mun';
import { formatTime } from '../utils/calculations';
import { playTimerChime, playWarningBeep } from '../utils/sound';

interface SpeakerTimerCardProps {
  speakerName: string | null;
  stance?: SpeakerStance | 'gsl';
  durationSeconds: number;
  maxPois: number;
  poisUsed: number;
  soundEnabled: boolean;
  onChangePoisUsed: (poisUsed: number) => void;
  onFinishSpeaker: () => void;
  onCallNext?: () => void;
  hasNext?: boolean;
  emptyHint?: string;
}

export const SpeakerTimerCard: React.FC<SpeakerTimerCardProps> = ({
  speakerName,
  stance = 'gsl',
  durationSeconds,
  maxPois,
  poisUsed,
  soundEnabled,
  onChangePoisUsed,
  onFinishSpeaker,
  onCallNext,
  hasNext = false,
  emptyHint = 'Select a delegation from the list below or click "Call Next" to give them the floor.',
}) => {
  const [remaining, setRemaining] = useState(durationSeconds);
  const [running, setRunning] = useState(false);
  const prevSpeakerRef = useRef<string | null>(speakerName);
  const warningPlayedRef = useRef(false);
  const chimePlayedRef = useRef(false);

  // Reset timer when speaker changes or duration changes while paused
  useEffect(() => {
    if (prevSpeakerRef.current !== speakerName) {
      prevSpeakerRef.current = speakerName;
      setRemaining(durationSeconds);
      setRunning(false);
      warningPlayedRef.current = false;
      chimePlayedRef.current = false;
    }
  }, [speakerName, durationSeconds]);

  useEffect(() => {
    if (!running) {
      setRemaining(durationSeconds);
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
        if (next === 10 && durationSeconds > 12 && soundEnabled && !warningPlayedRef.current) {
          warningPlayedRef.current = true;
          playWarningBeep();
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, soundEnabled, durationSeconds]);

  const progressPct =
    durationSeconds > 0 ? Math.max(0, Math.min(100, (remaining / durationSeconds) * 100)) : 0;
  const isWarning = remaining > 0 && remaining <= 10 && durationSeconds > 10;
  const isExpired = remaining === 0 && durationSeconds > 0;

  const stanceBadge =
    stance === 'for' ? (
      <span className="slds-badge slds-badge--success">FOR</span>
    ) : stance === 'against' ? (
      <span className="slds-badge slds-badge--error">AGAINST</span>
    ) : stance === 'to' ? (
      <span className="slds-badge slds-badge--warning">TO</span>
    ) : (
      <span className="slds-badge slds-badge--gold">GSL</span>
    );

  return (
    <div
      className={`timer-card ${isExpired ? 'is-expired' : isWarning ? 'is-warning' : ''}`}
      aria-live="polite"
    >
      <div style={{ flex: '1 1 260px', minWidth: 0 }}>
        <div className="flex-row flex-wrap" style={{ marginBottom: '0.25rem' }}>
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: 'var(--slds-g-color-on-surface-3)',
            }}
          >
            Current Floor Speaker
          </span>
          {speakerName && stanceBadge}
        </div>

        {speakerName ? (
          <div style={{ fontSize: '1.35rem', fontWeight: 700, lineHeight: 1.25 }}>
            {speakerName}
          </div>
        ) : (
          <div className="text-muted" style={{ fontSize: '0.95rem' }}>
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
        <div className="timer-progress-track">
          <div
            className={`timer-progress-fill ${
              isExpired ? 'is-expired' : isWarning ? 'is-warning' : ''
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <div className="flex-row flex-wrap">
        <button
          type="button"
          className="slds-pill-btn slds-pill-btn--brand"
          disabled={!speakerName || durationSeconds <= 0}
          onClick={() => {
            if (remaining === 0) setRemaining(durationSeconds);
            setRunning((r) => !r);
          }}
        >
          {running ? <Pause size={15} /> : <Play size={15} />}
          <span>{running ? 'Pause' : remaining === 0 ? 'Restart' : 'Start'}</span>
        </button>

        <button
          type="button"
          className="slds-pill-btn"
          disabled={!speakerName}
          onClick={() => {
            setRunning(false);
            setRemaining(durationSeconds);
            warningPlayedRef.current = false;
            chimePlayedRef.current = false;
          }}
          title="Reset timer"
        >
          <RotateCcw size={14} />
        </button>

        <button
          type="button"
          className="slds-pill-btn slds-pill-btn--sm"
          disabled={!speakerName}
          onClick={() => setRemaining((r) => r + 10)}
          title="Add 10 seconds"
        >
          +10s
        </button>

        {speakerName && (
          <button
            type="button"
            className="slds-pill-btn slds-pill-btn--success"
            onClick={() => {
              setRunning(false);
              onFinishSpeaker();
            }}
          >
            <CheckCircle2 size={15} />
            <span>Yield / Done</span>
          </button>
        )}

        {onCallNext && (
          <button
            type="button"
            className="slds-pill-btn"
            disabled={!hasNext}
            onClick={() => {
              setRunning(false);
              onCallNext();
            }}
          >
            <SkipForward size={15} />
            <span>Call Next</span>
          </button>
        )}
      </div>
    </div>
  );
};
