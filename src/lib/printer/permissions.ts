import { PermissionsAndroid, Platform } from 'react-native';

/**
 * Runtime Bluetooth permissions for printer discovery/connection.
 *
 * The config plugin in `app.json` already declares every permission in the
 * manifest — the dangerous ones still have to be granted at runtime:
 *
 * - Android 12+ (API 31+): `BLUETOOTH_SCAN` + `BLUETOOTH_CONNECT`. Location is
 *   NOT required — we only use discovery to find printers, never to derive the
 *   device's physical location.
 * - Android 6–11: `ACCESS_FINE_LOCATION`, which Android requires for
 *   `BluetoothAdapter.startDiscovery()`. The legacy `BLUETOOTH` /
 *   `BLUETOOTH_ADMIN` permissions are *normal* permissions: they are granted
 *   at install time, so they are never prompted for.
 */
export type PermissionState = 'unknown' | 'granted' | 'denied' | 'unsupported';

type AndroidPermission =
  (typeof PermissionsAndroid.PERMISSIONS)[keyof typeof PermissionsAndroid.PERMISSIONS];

function isAndroid12OrNewer(): boolean {
  const version = Platform.Version;
  return typeof version === 'number' && version >= 31;
}

function requiredPermissions(): AndroidPermission[] {
  if (isAndroid12OrNewer()) {
    return [
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    ];
  }

  return [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
}

function toState(results: Record<string, string>): PermissionState {
  const permissions = requiredPermissions();
  const allGranted = permissions.every(
    (permission) => results[permission] === PermissionsAndroid.RESULTS.GRANTED,
  );
  return allGranted ? 'granted' : 'denied';
}

/** Read the current state without prompting the user. */
export async function checkPrinterPermissions(): Promise<PermissionState> {
  if (Platform.OS !== 'android') return 'unsupported';

  const results: Record<string, string> = {};
  for (const permission of requiredPermissions()) {
    try {
      results[permission] = (await PermissionsAndroid.check(permission))
        ? PermissionsAndroid.RESULTS.GRANTED
        : PermissionsAndroid.RESULTS.DENIED;
    } catch {
      results[permission] = PermissionsAndroid.RESULTS.DENIED;
    }
  }

  return toState(results);
}

/** Prompt the user, returning the resulting state. */
export async function requestPrinterPermissions(): Promise<PermissionState> {
  if (Platform.OS !== 'android') return 'unsupported';

  try {
    const results = await PermissionsAndroid.requestMultiple(requiredPermissions());
    return toState(results);
  } catch {
    return 'denied';
  }
}
