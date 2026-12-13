import React, { useEffect, useRef, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Upload, X } from 'lucide-react';
import { COMMITTEE_PRESETS } from '../data/presets';
import { CommitteeState, PresetId } from '../types/mun';
import {
  exportCommitteeToExcel,
  exportCommitteeToJson,
  exportMinutesToTxt,
  importCommitteeFromExcel,
  parseCommitteeFromJson,
} from '../utils/excel';

interface CommitteeSettingsModalProps {
  open: boolean;
  state: CommitteeState;
  onClose: () => void;
  onUpdateInfo: (committeeName: string, sessionLabel: string) => void;
  onSetEnforcePV: (val: boolean) => void;
  onSetEnableP5: (val: boolean) => void;
  onBulkSetDelegations: (raw: string) => void;
  onLoadPreset: (preset: PresetId) => void;
  onReplaceState: (next: CommitteeState) => void;
}

export const CommitteeSettingsModal: React.FC<CommitteeSettingsModalProps> = ({
  open,
  state,
  onClose,
  onUpdateInfo,
  onSetEnforcePV,
  onSetEnableP5,
  onBulkSetDelegations,
  onLoadPreset,
  onReplaceState,
}) => {
  const [nameDraft, setNameDraft] = useState(state.committeeName);
  const [sessionDraft, setSessionDraft] = useState(state.sessionLabel);
  const [rosterDraft, setRosterDraft] = useState(
    state.delegations.map((d) => d.name).join('\n')
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setNameDraft(state.committeeName);
      setSessionDraft(state.sessionLabel);
      setRosterDraft(state.delegations.map((d) => d.name).join('\n'));
      setStatusMessage(null);
    }
  }, [open, state.committeeName, state.sessionLabel, state.delegations]);

  if (!open) return null;

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const next = await importCommitteeFromExcel(file, state);
      onReplaceState(next);
      setStatusMessage(`Imported "${file.name}" (${next.delegations.length} delegations).`);
    } catch (err) {
      setStatusMessage(
        `Excel import failed: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleJsonUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const next = parseCommitteeFromJson(text);
      onReplaceState(next);
      setStatusMessage(`Restored backup "${file.name}".`);
    } catch (err) {
      setStatusMessage(
        `JSON import failed: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Committee Settings">
      <div className="modal-panel">
        <div className="panel__header">
          <h2 className="panel__title">Committee Settings, Presets &amp; Excel I/O</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close settings">
            <X size={16} />
          </button>
        </div>

        <div className="panel__body" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          {statusMessage && (
            <div className="tag tag--gsl" style={{ padding: '0.5rem 0.75rem', textTransform: 'none' }}>
              {statusMessage}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.25rem' }}>
                Committee Name
              </label>
              <input
                type="text"
                className="field-input"
                style={{ width: '100%' }}
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.25rem' }}>
                Session / Topic Label
              </label>
              <input
                type="text"
                className="field-input"
                style={{ width: '100%' }}
                value={sessionDraft}
                onChange={(e) => setSessionDraft(e.target.value)}
              />
            </div>
          </div>

          <div className="flex-row">
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => {
                onUpdateInfo(nameDraft, sessionDraft);
                setStatusMessage('Committee title updated.');
              }}
            >
              Save Committee Info
            </button>
          </div>

          <div
            style={{
              padding: '0.8rem',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--surface-subtle)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.6rem',
            }}
          >
            <label className="flex-row justify-between" style={{ cursor: 'pointer' }}>
              <span>
                <strong>Enforce No Abstain for Present &amp; Voting</strong>
                <span className="text-muted" style={{ display: 'block', fontSize: '0.78rem' }}>
                  Standard MUN rule: P &amp; V delegations cannot abstain on substantive votes.
                </span>
              </span>
              <input
                type="checkbox"
                checked={state.enforcePVNoAbstain}
                onChange={(e) => onSetEnforcePV(e.target.checked)}
              />
            </label>

            <label className="flex-row justify-between" style={{ cursor: 'pointer' }}>
              <span>
                <strong>Enable P5 Veto Tracking</strong>
                <span className="text-muted" style={{ display: 'block', fontSize: '0.78rem' }}>
                  Displays P5 tags in Roll Call and flags vetoes when a P5 member votes Against.
                </span>
              </span>
              <input
                type="checkbox"
                checked={state.enableP5Veto}
                onChange={(e) => onSetEnableP5(e.target.checked)}
              />
            </label>
          </div>

          <div>
            <div style={{ fontWeight: 700, marginBottom: '0.45rem' }}>
              Excel Workbook (.xlsx / .csv) &amp; JSON Backup
            </div>
            <div className="flex-row flex-wrap">
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => excelInputRef.current?.click()}
              >
                <Upload size={14} />
                <span>Import Excel (.xlsx / .csv)</span>
              </button>
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => {
                  const res = exportMinutesToTxt(state);
                  setStatusMessage(
                    `Downloaded "${res.filename}" at ${res.exportedAt} to your Downloads folder.`
                  );
                }}
              >
                <FileText size={14} />
                <span>Download Minutes .txt</span>
              </button>
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => {
                  const res = exportCommitteeToExcel(state);
                  setStatusMessage(
                    `Downloaded "${res.filename}" at ${res.exportedAt} to your Downloads folder.`
                  );
                }}
              >
                <FileSpreadsheet size={14} />
                <span>Export .xlsx</span>
              </button>
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => {
                  const res = exportCommitteeToJson(state);
                  setStatusMessage(
                    `Downloaded "${res.filename}" at ${res.exportedAt} to your Downloads folder.`
                  );
                }}
              >
                <Download size={14} />
                <span>Export JSON Backup</span>
              </button>
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => jsonInputRef.current?.click()}
              >
                <Upload size={14} />
                <span>Restore JSON</span>
              </button>
              <input
                ref={excelInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                style={{ display: 'none' }}
                onChange={handleExcelUpload}
              />
              <input
                ref={jsonInputRef}
                type="file"
                accept=".json"
                style={{ display: 'none' }}
                onChange={handleJsonUpload}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontWeight: 700, marginBottom: '0.3rem' }}>
              Bulk Edit Delegation Roster (one Member State per line)
            </label>
            <textarea
              className="field-textarea"
              rows={5}
              style={{ width: '100%' }}
              value={rosterDraft}
              onChange={(e) => setRosterDraft(e.target.value)}
            />
            <div className="flex-row" style={{ marginTop: '0.45rem' }}>
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => {
                  onBulkSetDelegations(rosterDraft);
                  setStatusMessage('Roster updated from text list.');
                }}
              >
                Apply Roster List
              </button>
            </div>
          </div>

          <div>
            <div style={{ fontWeight: 700, marginBottom: '0.45rem' }}>Load Committee Preset</div>
            <div className="flex-row flex-wrap">
              {COMMITTEE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="btn btn--sm"
                  onClick={() => {
                    onLoadPreset(preset.id);
                    setStatusMessage(`Loaded ${preset.label} preset.`);
                  }}
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                className="btn btn--against btn--sm"
                onClick={() => {
                  onLoadPreset('blank');
                  setStatusMessage('Reset to Blank Committee.');
                }}
              >
                Blank Committee
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
