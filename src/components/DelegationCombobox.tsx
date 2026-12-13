import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { filterMemberStates, normalizeMemberStateName } from '../data/unMemberStates';

interface DelegationComboboxProps {
  value: string;
  onChange: (value: string) => void;
  onSelect?: (value: string) => void;
  candidates: readonly string[];
  placeholder?: string;
  width?: string;
  ariaLabel?: string;
}

interface DropdownRect {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
}

export const DelegationCombobox: React.FC<DelegationComboboxProps> = ({
  value,
  onChange,
  onSelect,
  candidates,
  placeholder = 'Type delegation or shorthand (e.g. UK, DRC)...',
  width = '220px',
  ariaLabel = 'Delegation selector',
}) => {
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [coords, setCoords] = useState<DropdownRect | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const portalRef = useRef<HTMLDivElement | null>(null);

  const matches = useMemo(() => filterMemberStates(value, candidates).slice(0, 12), [
    value,
    candidates,
  ]);

  const updateCoords = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openAbove = spaceBelow < 220 && rect.top > spaceBelow;
    setCoords({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 230) - 8)),
      width: Math.max(rect.width, 230),
      top: openAbove ? undefined : rect.bottom + 3,
      bottom: openAbove ? window.innerHeight - rect.top + 3 : undefined,
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updateCoords();
    window.addEventListener('scroll', updateCoords, true);
    window.addEventListener('resize', updateCoords);
    return () => {
      window.removeEventListener('scroll', updateCoords, true);
      window.removeEventListener('resize', updateCoords);
    };
  }, [open, updateCoords, value]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        inputRef.current?.contains(target) ||
        portalRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const commitValue = (picked: string) => {
    const normalized = normalizeMemberStateName(picked);
    onChange(normalized);
    onSelect?.(normalized);
    setOpen(false);
    setHighlightIdx(0);
  };

  return (
    <div style={{ position: 'relative', width, display: 'inline-block' }}>
      <input
        ref={inputRef}
        type="text"
        className="field-input"
        style={{ width: '100%' }}
        value={value}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-autocomplete="list"
        aria-expanded={open && matches.length > 0}
        onFocus={() => {
          updateCoords();
          setOpen(true);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          setHighlightIdx(0);
          updateCoords();
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            updateCoords();
            setOpen(true);
            setHighlightIdx((i) => Math.min(Math.max(0, matches.length - 1), i + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setHighlightIdx((i) => Math.max(0, i - 1));
          } else if (e.key === 'Tab' && open && matches.length > 0) {
            const picked = matches[Math.min(highlightIdx, matches.length - 1)];
            if (picked) {
              onChange(picked);
              setOpen(false);
            }
          } else if (e.key === 'Enter') {
            if (open && matches.length > 0) {
              e.preventDefault();
              commitValue(matches[Math.min(highlightIdx, matches.length - 1)]);
            } else if (value.trim()) {
              e.preventDefault();
              commitValue(value);
            }
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
      />

      {open &&
        matches.length > 0 &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={portalRef}
            role="listbox"
            className="combobox-portal"
            style={{
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              top: coords.top !== undefined ? `${coords.top}px` : undefined,
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
            }}
          >
            {matches.map((item, idx) => {
              const active = idx === highlightIdx;
              return (
                <button
                  key={item}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`combobox-option ${active ? 'is-active' : ''}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    commitValue(item);
                  }}
                  onMouseEnter={() => setHighlightIdx(idx)}
                >
                  {item}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
};
