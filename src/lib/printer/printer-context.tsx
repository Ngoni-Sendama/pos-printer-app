import { createContext, useContext, type ReactNode } from 'react';

import { usePrinter } from './usePrinter';

type PrinterApi = ReturnType<typeof usePrinter>;

const PrinterContext = createContext<PrinterApi | null>(null);

/**
 * Single shared connection state machine for the whole app: the Connect tab
 * drives it, the Scanner tab reuses it to print the list. Native connections
 * live in the driver's pool regardless, but the UI must agree on one truth.
 */
export function PrinterProvider({ children }: { children: ReactNode }) {
  const printer = usePrinter();
  return <PrinterContext.Provider value={printer}>{children}</PrinterContext.Provider>;
}

export function usePrinterConnection(): PrinterApi {
  const value = useContext(PrinterContext);
  if (!value) {
    throw new Error('usePrinterConnection must be used within <PrinterProvider>');
  }
  return value;
}
