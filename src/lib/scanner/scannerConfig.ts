/**
 * Tuning constants for HID keyboard-wedge capture.
 *
 * A scan gun typed as a keyboard: characters arrive far faster than a human
 * can type (typically 5–15 ms apart), usually terminated by `Enter`.
 */
export const SCAN_GAP_MS = 80;
export const MIN_SCAN_LENGTH = 3;
export const DEDUPE_MS = 1500;
/** Guard against a runaway buffer if the input is fed something pathological. */
export const MAX_BUFFER_LENGTH = 128;
