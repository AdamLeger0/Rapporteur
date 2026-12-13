import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { Check, Search, Upload, X } from 'lucide-react';
import {
  filterMemberStates,
  normalizeMemberStateName,
  UN_MEMBER_STATES,
} from '../data/unMemberStates';
import { WUMUN_51_ALL } from '../data/wumun51';
import { Delegation } from '../types/mun';

interface MemberStateImportModalProps {
  open: boolean;
  existingDelegations: Delegation[];
  onClose: () => void;
  onImportStates: (names: string[]) => void;
}

export const MemberStateImportModal: React.FC<MemberStateImportModalProps> = ({
  open,
  existingDelegations,
  onClose,
  onImportStates,
}) => {
  const [mode, setMode] = useState<'directory' | 'paste'>('directory');
  const [directoryScope, setDirectoryScope] = useState<'wumun51' | 'un193'>('wumun51');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [pasteText, setPasteText] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const existingSet = useMemo(
    () => new Set(existingDelegations.map((d) => d.name.toLowerCase())),
    [existingDelegations]
  );

  const activeDirectory = directoryScope === 'wumun51' ? WUMUN_51_ALL : UN_MEMBER_STATES;
  const filtered = useMemo(() => filterMemberStates(query, activeDirectory), [
    query,
    activeDirectory,
  ]);

  if (!open) return null;

  const toggleItem = (name: string) => {
    if (existingSet.has(name.toLowerCase())) return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const selectFiltered = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const name of filtered) {
        if (!existingSet.has(name.toLowerCase())) next.add(name);
      }
      return next;
    });
  };

  const handleImportDirectory = () => {
    if (selected.size === 0) return;
    onImportStates(Array.from(selected));
    setSelected(new Set());
    onClose();
  };

  const handleImportPaste = () => {
    const names = pasteText
      .split(/[\r\n,;]+/)
      .map((s) => normalizeMemberStateName(s))
      .filter(Boolean);
    if (names.length === 0) return;
    onImportStates(names);
    setPasteText('');
    onClose();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (ext === 'txt' || ext === 'csv') {
        const text = await file.text();
        const lines = text
          .split(/\r?\n/)
          .map((line) => line.split(',')[0].replace(/^"|"$/g, '').trim())
          .filter(
            (s) =>
              s &&
              !['member state', 'country', 'delegation'].includes(s.toLowerCase())
          );
        setPasteText(lines.map(normalizeMemberStateName).join('\n'));
        setStatus(`Loaded ${lines.length} entries from "${file.name}". Review and click Import.`);
      } else {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' }) as unknown[][];
        const lines = rows
          .map((r) => String(r[0] || '').trim())
          .filter(
            (s) =>
              s &&
              !['member state', 'country', 'delegation'].includes(s.toLowerCase())
          );
        setPasteText(lines.map(normalizeMemberStateName).join('\n'));
        setStatus(`Loaded ${lines.length} entries from "${file.name}". Review and click Import.`);
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Failed to parse file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Import Member States">
      <div className="modal-panel">
        <div className="panel__header">
          <h2 className="panel__title">Import Member States</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close importer">
            <X size={16} />
          </button>
        </div>

        <div className="panel__body" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <div className="flex-row flex-wrap justify-between">
            <div className="flex-row">
              <button
                type="button"
                className={`btn btn--sm ${mode === 'directory' ? 'is-selected' : ''}`}
                onClick={() => setMode('directory')}
              >
                Directory Picker
              </button>
              <button
                type="button"
                className={`btn btn--sm ${mode === 'paste' ? 'is-selected' : ''}`}
                onClick={() => setMode('paste')}
              >
                Paste / File (.txt, .csv, .xlsx)
              </button>
            </div>

            {mode === 'directory' && (
              <div className="flex-row">
                <button
                  type="button"
                  className={`btn btn--xs ${directoryScope === 'wumun51' ? 'is-selected' : ''}`}
                  onClick={() => setDirectoryScope('wumun51')}
                >
                  WUMUN 51 (80)
                </button>
                <button
                  type="button"
                  className={`btn btn--xs ${directoryScope === 'un193' ? 'is-selected' : ''}`}
                  onClick={() => setDirectoryScope('un193')}
                >
                  All UN (193)
                </button>
              </div>
            )}
          </div>

          {mode === 'directory' ? (
            <>
              <div className="flex-row flex-wrap justify-between">
                <div style={{ position: 'relative', flex: '1 1 240px' }}>
                  <Search
                    size={14}
                    style={{
                      position: 'absolute',
                      left: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--ink-muted)',
                    }}
                  />
                  <input
                    type="text"
                    className="field-input"
                    style={{ paddingLeft: '2rem', width: '100%' }}
                    placeholder="Filter 193 UN states (supports UK, USA, DRC, ROK)..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    autoFocus
                  />
                </div>
                <div className="flex-row">
                  <button type="button" className="btn btn--sm" onClick={selectFiltered}>
                    Select Filtered ({filtered.length})
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={() => setSelected(new Set())}
                    disabled={selected.size === 0}
                  >
                    Clear ({selected.size})
                  </button>
                </div>
              </div>

              <div
                style={{
                  maxHeight: '320px',
                  overflowY: 'auto',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
                  gap: '0.35rem',
                  padding: '0.6rem',
                  backgroundColor: 'var(--surface-canvas)',
                }}
              >
                {filtered.map((name) => {
                  const alreadyIn = existingSet.has(name.toLowerCase());
                  const checked = selected.has(name);
                  return (
                    <button
                      key={name}
                      type="button"
                      disabled={alreadyIn}
                      onClick={() => toggleItem(name)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        textAlign: 'left',
                        padding: '0.38rem 0.55rem',
                        borderRadius: 'var(--radius-xs)',
                        border: `1px solid ${
                          checked ? 'var(--accent-signal)' : 'var(--border-subtle)'
                        }`,
                        backgroundColor: checked
                          ? 'var(--accent-signal-soft)'
                          : 'var(--surface-elevated)',
                        opacity: alreadyIn ? 0.45 : 1,
                        cursor: alreadyIn ? 'default' : 'pointer',
                        fontSize: '0.82rem',
                      }}
                    >
                      <span
                        style={{
                          width: '16px',
                          height: '16px',
                          borderRadius: '2px',
                          border: '1px solid var(--border-strong)',
                          backgroundColor: checked ? 'var(--accent-primary)' : 'transparent',
                          color: 'var(--accent-on-primary)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {checked && <Check size={11} />}
                      </span>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {name}
                        {alreadyIn ? ' (in)' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex-row justify-between">
                <span className="text-muted" style={{ fontSize: '0.82rem' }}>
                  {selected.size} Member States selected to import
                </span>
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={selected.size === 0}
                  onClick={handleImportDirectory}
                >
                  Import Selected ({selected.size})
                </button>
              </div>
            </>
          ) : (
            <>
              {status && <div className="tag tag--gsl">{status}</div>}
              <div className="flex-row flex-wrap justify-between">
                <span className="text-muted" style={{ fontSize: '0.82rem' }}>
                  Paste country names or shorthand (e.g. UK, USA, DRC) one per line, or upload a
                  file. Shorthand is automatically normalized to official UN spelling.
                </span>
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload size={14} />
                  <span>Load .txt / .csv / .xlsx</span>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".txt,.csv,.xlsx,.xls"
                  style={{ display: 'none' }}
                  onChange={handleFileUpload}
                />
              </div>

              <textarea
                className="field-textarea"
                rows={8}
                placeholder={'France\nUnited Kingdom\nDRC\nUSA'}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
              />

              <div className="flex-row justify-between">
                <span className="text-muted" style={{ fontSize: '0.82rem' }}>
                  Existing delegations in your committee are preserved.
                </span>
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={!pasteText.trim()}
                  onClick={handleImportPaste}
                >
                  Normalize &amp; Import List
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
