import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { ActiveTab, CommitteeState, LiveTimerSnapshot } from '../types/mun';
import { ProjectorDisplay } from './ProjectorDisplay';

interface ProjectorModalProps {
  open: boolean;
  state: CommitteeState;
  activeTab: ActiveTab;
  liveTimers: LiveTimerSnapshot;
  onClose: () => void;
}

export const ProjectorModal: React.FC<ProjectorModalProps> = ({
  open,
  state,
  activeTab,
  liveTimers,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="projector-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="In-Tab Projector Preview"
    >
      <div className="projector-chrome" style={{ opacity: 1 }}>
        <button type="button" className="btn" onClick={onClose}>
          <X size={16} />
          <span>Exit Preview (Esc)</span>
        </button>
      </div>

      <ProjectorDisplay state={state} activeTab={activeTab} liveTimers={liveTimers} />
    </div>
  );
};
