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
 * `testConnection` reports failures differently depending on the native path
 * (an `ErrorInfo` object, or a plain string from the Android transport), so
 * normalise it here.
 */
export function describeTestResult(result: TestResult): { ok: boolean; message: string } {
  if (result.success) {
    return { ok: true, message: `Reachable${result.deviceName ? ` — ${result.deviceName}` : ''}` };
  }

  const error: unknown = result.error;
  if (typeof error === 'string') return { ok: false, message: error };
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message: unknown }).message;
    if (typeof message === 'string') {
      const suggestion = (error as { suggestion?: unknown }).suggestion;
      return {
        ok: false,
        message: typeof suggestion === 'string' ? `${message} — ${suggestion}` : message,
      };
    }
  }

  return { ok: false, message: 'Could not reach the printer' };
}
