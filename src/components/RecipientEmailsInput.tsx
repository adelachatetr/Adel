import React, { useState } from 'react';
import { Mail, Plus, X, AlertCircle } from 'lucide-react';

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmailAddress(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

export function parseEmailListString(raw?: string | string[]): string[] {
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : raw.split(/[,;\s]+/);
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(trimmed);
    }
  }
  return unique;
}

interface RecipientEmailsInputProps {
  emails: string[];
  onChange: (emails: string[]) => void;
  disabled?: boolean;
  label?: string;
  required?: boolean;
  placeholder?: string;
  helperText?: string;
}

export const RecipientEmailsInput: React.FC<RecipientEmailsInputProps> = ({
  emails,
  onChange,
  disabled = false,
  label = 'Adresse(s) e-mail du / des destinataire(s)',
  required = false,
  placeholder = 'Saisir un e-mail puis Entrée ou + Ajouter (ex: collegue@gica.dz)',
  helperText
}) => {
  const [draft, setDraft] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  const commitDraft = (rawValue = draft): boolean => {
    const candidates = rawValue
      .split(/[,;\s]+/)
      .map(s => s.trim())
      .filter(Boolean);

    if (candidates.length === 0) {
      setInputError(null);
      return true;
    }

    const invalid = candidates.filter(c => !isValidEmailAddress(c));
    if (invalid.length > 0) {
      setInputError(`Adresse e-mail invalide : ${invalid[0]}`);
      return false;
    }

    const existingSet = new Set(emails.map(e => e.toLowerCase()));
    const nextEmails = [...emails];
    for (const c of candidates) {
      if (!existingSet.has(c.toLowerCase())) {
        existingSet.add(c.toLowerCase());
        nextEmails.push(c);
      }
    }

    onChange(nextEmails);
    setDraft('');
    setInputError(null);
    return true;
  };

  const handleRemove = (emailToRemove: string) => {
    if (disabled) return;
    onChange(emails.filter(e => e.toLowerCase() !== emailToRemove.toLowerCase()));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === ';') {
      e.preventDefault();
      commitDraft();
    } else if (e.key === 'Backspace' && !draft && emails.length > 0 && !disabled) {
      onChange(emails.slice(0, -1));
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="block text-slate-700 font-bold text-xs">
        {label} {required && <span className="text-rose-500">*</span>}
      </label>

      <div
        className={`rounded-xl border p-2 transition-colors ${
          disabled
            ? 'bg-slate-100 border-slate-200 opacity-70 cursor-not-allowed'
            : inputError
              ? 'bg-white border-rose-400 ring-1 ring-rose-200'
              : 'bg-white border-slate-300 focus-within:border-indigo-600 focus-within:ring-1 focus-within:ring-indigo-200'
        }`}
      >
        {emails.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {emails.map(email => (
              <span
                key={email.toLowerCase()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-900 border border-indigo-200 font-mono text-[11px] font-semibold"
              >
                <Mail className="h-3 w-3 text-indigo-600 shrink-0" />
                <span>{email}</span>
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => handleRemove(email)}
                    className="p-0.5 rounded hover:bg-indigo-200/70 text-indigo-500 hover:text-indigo-900 transition-colors cursor-pointer"
                    title={`Retirer ${email}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            type="text"
            disabled={disabled}
            value={draft}
            onChange={e => {
              const val = e.target.value;
              setDraft(val);
              if (inputError) setInputError(null);
              if (/[;,]$/.test(val)) {
                commitDraft(val);
              }
            }}
            onKeyDown={handleKeyDown}
            onBlur={() => {
              if (draft.trim()) {
                commitDraft();
              }
            }}
            placeholder={placeholder}
            className="flex-1 min-w-0 bg-transparent px-1.5 py-1 text-xs text-slate-900 font-mono placeholder:font-sans placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed"
          />

          {!disabled && (
            <button
              type="button"
              onClick={() => commitDraft()}
              disabled={!draft.trim()}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Ajouter</span>
            </button>
          )}
        </div>
      </div>

      {inputError && (
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-700">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{inputError}</span>
        </div>
      )}

      {helperText && (
        <p className="text-[11px] text-slate-500 leading-snug">{helperText}</p>
      )}
    </div>
  );
};
