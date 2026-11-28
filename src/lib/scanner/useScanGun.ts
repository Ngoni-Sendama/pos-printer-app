import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { AppState, TextInput, type TextInputProps } from 'react-native';

import {
  DEDUPE_MS,
  MAX_BUFFER_LENGTH,
  MIN_SCAN_LENGTH,
  SCAN_GAP_MS,
} from './scannerConfig';

export type ScanEvent = { code: string; at: number };
/** The concrete instance type behind `<TextInput>` (RN 0.88 ref typing). */
export type CaptureInput = ComponentRef<typeof TextInput>;

type ScanGunOptions = {
  onScan?: (code: string) => void;
  minLength?: number;
  gapMs?: number;
  dedupeMs?: number;
};

/**
 * HID keyboard-wedge capture.
 *
 * The scanner is a *global* input device (paired once in Android settings) —
 * it types into whatever has focus, in any app. All this hook does is own one
 * capture `TextInput`, buffer what arrives, and decide when it constitutes a
 * scan:
 *
 *   Enter received                 → commit
 *   gap > `gapMs` between keys      → commit (guns that send no terminator)
 *   ≥ `minLength` chars             → required to commit at all
 *   same code within `dedupeMs`     → ignored (double-fire / bounce)
 *
 * While the user is editing another field, `pause()` stops the capture input
 * from stealing focus back; `resume()` reclaims it.
 */
export function useScanGun(options: ScanGunOptions = {}) {
  const { minLength = MIN_SCAN_LENGTH, gapMs = SCAN_GAP_MS, dedupeMs = DEDUPE_MS } = options;

  const [buffer, setBuffer] = useState('');
  const [lastScan, setLastScan] = useState<ScanEvent | null>(null);
  const [scanCount, setScanCount] = useState(0);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);

  const inputRef = useRef<CaptureInput>(null);
  const bufferRef = useRef('');
  const lastScanRef = useRef<ScanEvent | null>(null);
  const pausedRef = useRef(false);
  const gapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refocusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onScanRef = useRef(options.onScan);

  useEffect(() => {
    onScanRef.current = options.onScan;
  }, [options.onScan]);

  const clearGapTimer = useCallback(() => {
    if (gapTimerRef.current) {
      clearTimeout(gapTimerRef.current);
      gapTimerRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    bufferRef.current = '';
    setBuffer('');
    clearGapTimer();
  }, [clearGapTimer]);

  /** Turn the current buffer into a scan (or throw it away if too short/dup). */
  const commit = useCallback(() => {
    clearGapTimer();
    const code = bufferRef.current.trim();
    reset();

    if (code.length < minLength) return;

    const now = Date.now();
    const last = lastScanRef.current;
    if (last && last.code === code && now - last.at < dedupeMs) return;

    lastScanRef.current = { code, at: now };
    setLastScan(lastScanRef.current);
    setScanCount((current) => current + 1);
    onScanRef.current?.(code);
  }, [clearGapTimer, dedupeMs, minLength, reset]);

  const handleChangeText = useCallback(
    (text: string) => {
      // Some scanners append a literal CR instead of (or with) pressing Enter.
      const next = text.replace(/[\r\n]/g, '');

      if (next.length > MAX_BUFFER_LENGTH) {
        reset();
        return;
      }

      bufferRef.current = next;
      setBuffer(next);
      clearGapTimer();

      // Terminator-less guns: treat a pause in keystrokes as end-of-scan.
      if (next.trim().length >= minLength) {
        gapTimerRef.current = setTimeout(() => {
          gapTimerRef.current = null;
          commit();
        }, gapMs);
      }
    },
    [clearGapTimer, commit, gapMs, minLength, reset],
  );

  const handleFocus = useCallback(() => setFocused(true), []);

  const handleBlur = useCallback(() => {
    setFocused(false);
    if (refocusTimerRef.current) clearTimeout(refocusTimerRef.current);
    // Grab focus back unless another field has explicitly paused us.
    refocusTimerRef.current = setTimeout(() => {
      refocusTimerRef.current = null;
      if (!pausedRef.current) inputRef.current?.focus();
    }, 120);
  }, []);

  /** Stop competing for focus (used while a manual-entry field is focused). */
  const pause = useCallback(() => {
    pausedRef.current = true;
    setPaused(true);
    clearGapTimer();
    bufferRef.current = '';
    setBuffer('');
  }, [clearGapTimer]);

  const resume = useCallback(() => {
    pausedRef.current = false;
    setPaused(false);
    if (refocusTimerRef.current) clearTimeout(refocusTimerRef.current);
    refocusTimerRef.current = setTimeout(() => {
      refocusTimerRef.current = null;
      if (!pausedRef.current) inputRef.current?.focus();
    }, 120);
  }, []);

  const focus = useCallback(() => inputRef.current?.focus(), []);

  // Coming back to the foreground (e.g. from the Bluetooth settings screen)
  // should reclaim the capture focus.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || pausedRef.current) return;
      const timer = setTimeout(() => inputRef.current?.focus(), 150);
      return () => clearTimeout(timer);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    return () => {
      if (gapTimerRef.current) clearTimeout(gapTimerRef.current);
      if (refocusTimerRef.current) clearTimeout(refocusTimerRef.current);
    };
  }, []);

  const inputProps: Omit<TextInputProps, 'ref'> = {
    value: buffer,
    onChangeText: handleChangeText,
    onSubmitEditing: commit,
    onFocus: handleFocus,
    onBlur: handleBlur,
    autoFocus: true,
    blurOnSubmit: false,
    autoCorrect: false,
    autoCapitalize: 'none',
    showSoftInputOnFocus: false,
    returnKeyType: 'done',
    accessibilityLabel: 'Barcode scan target',
  };

  return {
    buffer,
    lastScan,
    scanCount,
    focused,
    paused,
    inputRef,
    inputProps,
    focus,
    pause,
    resume,
    reset,
  };
}
