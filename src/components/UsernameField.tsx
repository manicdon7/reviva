import { USERNAME_HINT, normaliseUsername } from '@shared/api';
import { useEffect, useState, type RefObject } from 'react';
import { checkUsername } from '@/lib/api';
import type { InputInstance } from '@/lib/keyboard';
import { Field } from './Field';

export type UsernameState = 'empty' | 'invalid' | 'checking' | 'taken' | 'free' | 'unknown';

/**
 * Username box with a live "is it free?" check. `onState` tells the screen whether to let the person
 * continue: only "free" (or "unknown", when the check could not reach the server) passes; the server
 * makes the final decision either way.
 */
export function UsernameField({
  value,
  onChangeText,
  onState,
  current,
  autoFocus,
  inputRef,
  onSubmitEditing,
}: {
  value: string;
  onChangeText: (v: string) => void;
  onState: (s: UsernameState) => void;
  /** The person's existing username, which is always theirs to keep. */
  current?: string | null;
  autoFocus?: boolean;
  inputRef?: RefObject<InputInstance | null>;
  onSubmitEditing?: () => void;
}) {
  const [state, setState] = useState<UsernameState>('empty');
  const [reason, setReason] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const name = normaliseUsername(value);
    const next = (s: UsernameState, why: string | null = null) => {
      if (!live) return;
      setState(s);
      setReason(why);
      onState(s);
    };
    if (!value.trim()) {
      next('empty');
      return () => {
        live = false;
      };
    }
    if (!name) {
      next('invalid', USERNAME_HINT);
      return () => {
        live = false;
      };
    }
    if (name === current) {
      next('free');
      return () => {
        live = false;
      };
    }
    next('checking');
    const timer = setTimeout(() => {
      checkUsername(name)
        .then((r) => next(r.available ? 'free' : 'taken', r.reason))
        .catch(() => next('unknown'));
    }, 350);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // onState is a setter from the parent; re-running on its identity would loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, current]);

  const name = normaliseUsername(value);
  const hint =
    state === 'free'
      ? `@${name} is yours.`
      : state === 'checking'
        ? 'Checking…'
        : state === 'unknown'
          ? 'Could not check right now. We will check again when you continue.'
          : USERNAME_HINT;
  return (
    <Field
      label="Username"
      placeholder="priya.runs"
      value={value}
      onChangeText={(t) => onChangeText(t.replace(/\s/g, ''))}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="username-new"
      maxLength={21}
      autoFocus={autoFocus}
      inputRef={inputRef}
      onSubmitEditing={onSubmitEditing}
      returnKeyType={onSubmitEditing ? 'next' : 'done'}
      error={state === 'taken' || state === 'invalid' ? reason : null}
      hint={hint}
    />
  );
}
