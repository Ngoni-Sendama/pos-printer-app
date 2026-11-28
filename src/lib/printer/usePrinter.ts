import { useCallback, useEffect, useRef, useState } from 'react';
import ThermalPrinter, {
  type Node,
  type Device,
  type PrinterOptions,
  type ScanResult,
  type TestResult,
} from 'react-native-thermal-printer-driver';

import { toTransportAddress } from './address';
import { describeFailure, toPrinterError } from './errors';
import {
  checkPrinterPermissions,
  requestPrinterPermissions,
  type PermissionState,
} from './permissions';

export type PrinterStatus =
  | 'idle'
  | 'scanning'
  | 'connecting'
  | 'connected'
  | 'disconnecting'
  | 'printing';

export type PrinterError = {
  code: string;
  message: string;
  suggestion?: string;
};

const CONNECT_TIMEOUT_MS = 10_000;

/**
 * Connection-only state machine around `react-native-thermal-printer-driver`:
 *
 *   idle → scanning → idle (results)
 *   idle → connecting → connected → disconnecting → idle
 *
 * Printing (M5) will build on top of the `connected` state.
 */
export function usePrinter() {
  const [permissions, setPermissions] = useState<PermissionState>('unknown');
  const [status, setStatus] = useState<PrinterStatus>('idle');
  const [paired, setPaired] = useState<Device[]>([]);
  const [found, setFound] = useState<Device[]>([]);
  const [device, setDevice] = useState<Device | null>(null);
  const [error, setError] = useState<PrinterError | null>(null);
  const [testResult, setTestResult] = useState<TestResult | null>(null);

  const deviceRef = useRef<Device | null>(null);
  const scanIdRef = useRef(0);
  const isScanningRef = useRef(false);

  const selectDevice = useCallback((next: Device | null) => {
    deviceRef.current = next;
    setDevice(next);
  }, []);

  // Read permission state on mount without prompting.
  useEffect(() => {
    let active = true;
    checkPrinterPermissions().then((state) => {
      if (active) setPermissions(state);
    });
    return () => {
      active = false;
    };
  }, []);

  // Surface devices as they are discovered (the scan promise only resolves
  // once discovery finishes, which can take ~12 s).
  useEffect(() => {
    const subscription = ThermalPrinter.onDeviceFound((device) => {
      if (!isScanningRef.current) return;
      setFound((current) =>
        current.some((entry) => entry.address === device.address) ? current : [...current, device],
      );
    });
    return () => subscription.remove();
  }, []);

  // React to the printer dropping out (Bluetooth toggled, out of range).
  // The native event carries the transport-prefixed address we connected with.
  useEffect(() => {
    const subscription = ThermalPrinter.onConnectionChanged((event) => {
      const current = deviceRef.current;
      if (event.connected || !current || toTransportAddress(current) !== event.address) return;
      deviceRef.current = null;
      setDevice(null);
      setStatus('idle');
      setError({ code: 'DISCONNECTED', message: 'The printer disconnected.' });
    });
    return () => subscription.remove();
  }, []);

  /** Returns true when it is safe to touch the Bluetooth APIs. */
  const ensurePermissions = useCallback(async (): Promise<boolean> => {
    const current = await checkPrinterPermissions();
    if (current === 'granted') {
      setPermissions('granted');
      return true;
    }

    const next = await requestPrinterPermissions();
    setPermissions(next);

    if (next !== 'granted') {
      setError({
        code: 'PERMISSION_DENIED',
        message: 'Bluetooth permission was denied.',
        suggestion: 'Grant the permission in Android Settings → Apps → this app → Permissions.',
      });
    }
    return next === 'granted';
  }, []);

  const scan = useCallback(async () => {
    setError(null);
    setTestResult(null);

    if (!(await ensurePermissions())) return;

    const scanId = ++scanIdRef.current;
    isScanningRef.current = true;
    setStatus('scanning');
    setFound([]);

    try {
      const result: ScanResult = await ThermalPrinter.scan();
      if (scanIdRef.current !== scanId) return;
      setPaired(result.paired);
      setFound(result.found);
    } catch (caught) {
      if (scanIdRef.current !== scanId) return;
      setError(toPrinterError(caught));
    } finally {
      if (scanIdRef.current === scanId) {
        isScanningRef.current = false;
        setStatus((current) => (current === 'scanning' ? 'idle' : current));
      }
    }
  }, [ensurePermissions]);

  const connect = useCallback(
    async (target: Device) => {
      setError(null);
      setTestResult(null);

      if (!(await ensurePermissions())) return;

      setStatus('connecting');
      try {
        await ThermalPrinter.connect(toTransportAddress(target), { timeout: CONNECT_TIMEOUT_MS });
        selectDevice(target);
        setStatus('connected');
      } catch (caught) {
        setStatus('idle');
        setError(toPrinterError(caught));
      }
    },
    [ensurePermissions, selectDevice],
  );

  const disconnect = useCallback(async () => {
    const target = deviceRef.current;
    setError(null);
    setStatus('disconnecting');

    try {
      await ThermalPrinter.disconnect(target ? toTransportAddress(target) : undefined);
    } catch (caught) {
      setError(toPrinterError(caught));
    } finally {
      selectDevice(null);
      setTestResult(null);
      setStatus('idle');
    }
  }, [selectDevice]);

  const testConnection = useCallback(async () => {
    const target = deviceRef.current;
    if (!target) return;

    setError(null);
    setTestResult(null);

    try {
      const result = await ThermalPrinter.testConnection(toTransportAddress(target));
      setTestResult(result);
    } catch (caught) {
      setError(toPrinterError(caught));
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  /**
   * Print a document (array of ESC/POS nodes) to the connected printer.
   * The pool reuses the live socket, so this is just a write.
   *
   * @returns whether the job was accepted by the printer.
   */
  const print = useCallback(async (nodes: Node[], options?: PrinterOptions): Promise<boolean> => {
    const target = deviceRef.current;
    if (!target) return false;

    setError(null);
    setStatus('printing');

    try {
      const result = await ThermalPrinter.print(toTransportAddress(target), nodes, options);
      if (!result.success) {
        setError({
          code: 'PRINT_FAILED',
          message: describeFailure(result.error, 'The printer rejected the job.'),
        });
        return false;
      }
      return true;
    } catch (caught) {
      setError(toPrinterError(caught));
      return false;
    } finally {
      // Only restore `connected` if nothing (e.g. an unexpected disconnect)
      // moved the state machine along while we were printing.
      setStatus((current) => (current === 'printing' ? 'connected' : current));
    }
  }, []);

  return {
    permissions,
    status,
    paired,
    found,
    device,
    error,
    testResult,
    isBusy: status === 'scanning' || status === 'connecting' || status === 'disconnecting' || status === 'printing',
    ensurePermissions,
    scan,
    connect,
    disconnect,
    testConnection,
    print,
    clearError,
  };
}
