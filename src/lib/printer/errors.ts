import type { TestResult } from 'react-native-thermal-printer-driver';

import type { PrinterError } from './usePrinter';

/**
 * Normalise anything thrown by the driver into a displayable error.
 * `ThermalPrinterError` carries `code` and `suggestion` properties.
 */
export function toPrinterError(error: unknown): PrinterError {
  if (error instanceof Error) {
    const withMeta = error as Error & { code?: unknown; suggestion?: unknown };
    return {
      code: typeof withMeta.code === 'string' ? withMeta.code : 'ERROR',
      message: error.message,
      suggestion: typeof withMeta.suggestion === 'string' ? withMeta.suggestion : undefined,
    };
  }

  return { code: 'UNKNOWN', message: String(error) };
}

/**
 * Native paths report failures inconsistently — sometimes a plain string,
 * sometimes an `ErrorInfo` object with `message`/`suggestion`. Normalise
 * either shape (this is what `testConnection` and `print` hand back).
 */
export function describeFailure(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.trim().length > 0) return value;

  if (value && typeof value === 'object') {
    const record = value as { message?: unknown; suggestion?: unknown };
    if (typeof record.message === 'string' && record.message.length > 0) {
      return typeof record.suggestion === 'string' && record.suggestion.length > 0
        ? `${record.message} — ${record.suggestion}`
        : record.message;
    }
  }

  return fallback;
}

/**
 * `testConnection` reports failures differently depending on the native path
 * (an `ErrorInfo` object, or a plain string from the Android transport), so
 * normalise it here.
 */
export function describeTestResult(result: TestResult): { ok: boolean; message: string } {
  if (result.success) {
    return { ok: true, message: `Reachable${result.deviceName ? ` — ${result.deviceName}` : ''}` };
  }

  return { ok: false, message: describeFailure(result.error, 'Could not reach the printer') };
}
