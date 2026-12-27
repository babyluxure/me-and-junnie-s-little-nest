import React, { useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import type { UserPublicProfile } from '../types';
import { Avatar } from './Avatar';

interface MentionDropdownProps {
  query: string;
  candidates: UserPublicProfile[];
  onSelect: (handle: string) => void;
}

function MentionDropdown({ query, candidates, onSelect }: MentionDropdownProps) {
  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return candidates
      .filter(
        (p) =>
          p.handle.toLowerCase().includes(q) ||
          p.displayName.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [candidates, query]);

  if (filtered.length === 0) return null;

  return (
    <div
      role="listbox"
      aria-label="Sugerencias de mención"
      className="absolute left-0 right-0 bottom-full mb-1.5 z-50 bg-white border border-[#E6D1DC] rounded-xl shadow-lg overflow-hidden max-w-xs"
    >
      <div className="px-3 py-1 bg-[#FFF5F8] border-b border-[#F2DCE5] text-[10px] font-bold text-[#8C6A7B] uppercase tracking-wider">
        Mencionar usuario
      </div>
      {filtered.map((p) => (
        <button
          key={p.uid}
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            onSelect(p.handle);
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-[#FFF0F5] transition-colors cursor-pointer"
        >
          <Avatar name={p.displayName} src={p.avatarURL} size="xs" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#2A1F26] truncate">{p.displayName}</p>
            <p className="text-[10.5px] font-mono text-[#8C6A7B] truncate">@{p.handle}</p>
          </div>
        </button>
      ))}
    </div>
  );
}

function getActiveMention(
  value: string,
  caret: number
): { start: number; query: string } | null {
  const slice = value.slice(0, caret);
  const match = slice.match(/(?:^|\s)@([a-zA-Z0-9._-]{0,32})$/);
  if (!match) return null;
  const atIndex = slice.lastIndexOf('@');
  if (atIndex === -1) return null;
  return { start: atIndex, query: match[1] };
}

interface MentionTextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> {
  value: string;
  onValueChange: (val: string) => void;
  wrapperClassName?: string;
}

export function MentionTextarea({
  value,
  onValueChange,
  wrapperClassName = 'flex-1 min-w-0',
  onKeyDown,
  ...rest
}: MentionTextareaProps) {
  const { profiles } = useAuth();
  const ref = useRef<HTMLTextAreaElement | null>(null);
  const [mentionState, setMentionState] = useState<{ start: number; end: number; query: string } | null>(null);

  const safeValue = value ?? '';

  function refreshMention(nextVal: string, caret: number) {
    const active = getActiveMention(nextVal, caret);
    if (active && profiles.length > 0) {
      setMentionState({ start: active.start, end: caret, query: active.query });
    } else {
      setMentionState(null);
    }
  }

  function insertHandle(handle: string) {
    if (!mentionState) return;
    const before = safeValue.slice(0, mentionState.start);
    const after = safeValue.slice(mentionState.end);
    const inserted = `@${handle} `;
    const next = `${before}${inserted}${after}`;
    onValueChange(next);
    setMentionState(null);
    const pos = before.length + inserted.length;
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(pos, pos);
    });
  }

  return (
    <div className={`relative ${wrapperClassName}`}>
      {mentionState && (
        <MentionDropdown
          query={mentionState.query}
          candidates={profiles}
          onSelect={insertHandle}
        />
      )}
      <textarea
        ref={ref}
        value={safeValue}
        onChange={(e) => {
          onValueChange(e.target.value);
          refreshMention(e.target.value, e.target.selectionStart ?? e.target.value.length);
        }}
        onClick={(e) => refreshMention(safeValue, e.currentTarget.selectionStart ?? safeValue.length)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && mentionState) {
            e.preventDefault();
            setMentionState(null);
            return;
          }
          onKeyDown?.(e);
        }}
        onBlur={() => window.setTimeout(() => setMentionState(null), 150)}
        {...rest}
      />
    </div>
  );
}

interface MentionInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  value: string;
  onValueChange: (val: string) => void;
  wrapperClassName?: string;
}

export function MentionInput({
  value,
  onValueChange,
  wrapperClassName = 'flex-1 min-w-0',
  onKeyDown,
  ...rest
}: MentionInputProps) {
  const { profiles } = useAuth();
  const ref = useRef<HTMLInputElement | null>(null);
  const [mentionState, setMentionState] = useState<{ start: number; end: number; query: string } | null>(null);

  const safeValue = value ?? '';

  function refreshMention(nextVal: string, caret: number) {
    const active = getActiveMention(nextVal, caret);
    if (active && profiles.length > 0) {
      setMentionState({ start: active.start, end: caret, query: active.query });
    } else {
      setMentionState(null);
    }
  }

  function insertHandle(handle: string) {
    if (!mentionState) return;
    const before = safeValue.slice(0, mentionState.start);
    const after = safeValue.slice(mentionState.end);
    const inserted = `@${handle} `;
    const next = `${before}${inserted}${after}`;
    onValueChange(next);
    setMentionState(null);
    const pos = before.length + inserted.length;
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(pos, pos);
    });
  }

  return (
    <div className={`relative ${wrapperClassName}`}>
      {mentionState && (
        <MentionDropdown
          query={mentionState.query}
          candidates={profiles}
          onSelect={insertHandle}
        />
      )}
      <input
        ref={ref}
        type="text"
        value={safeValue}
        onChange={(e) => {
          onValueChange(e.target.value);
          refreshMention(e.target.value, e.target.selectionStart ?? e.target.value.length);
        }}
        onClick={(e) => refreshMention(safeValue, e.currentTarget.selectionStart ?? safeValue.length)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && mentionState) {
            e.preventDefault();
            setMentionState(null);
            return;
          }
          onKeyDown?.(e);
        }}
        onBlur={() => window.setTimeout(() => setMentionState(null), 150)}
        {...rest}
      />
    </div>
  );
}
