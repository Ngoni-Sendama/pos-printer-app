import type { Device } from 'react-native-thermal-printer-driver';

/**
 * Normalise a scanned device into the address format the driver expects.
 *
 * `TransportFactory.kt` parses the address as `scheme:target`:
 *
 *   bt:<MAC>            Bluetooth Classic (RFCOMM/SPP) — what printers use
 *   ble:<MAC>           Bluetooth Low Energy (GATT)
 *   lan:<host>:<port>   TCP/LAN (default port 9100)
 *
 * but `scan()` returns a bare MAC (e.g. `10:23:81:33:6D:86`), which the
 * factory would read as scheme `10` and reject with
 * "Unknown transport scheme '10'". So we add the prefix here — this is the
 * one place that knows about the driver's address format.
 */
export function toTransportAddress(device: Device): string {
  const raw = device.address.trim();

  // Already prefixed (e.g. a lan:// address passed in programmatically).
  if (/^(bt|ble|lan):/i.test(raw)) return raw;

  // BLE-only devices talk GATT; 'dual' and 'unknown' fall back to Classic,
  // which is what thermal printers expose (SPP).
  if (device.deviceType === 'ble') return `ble:${raw}`;

  return `bt:${raw}`;
}
