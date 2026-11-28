import { PermissionsAndroid, Platform } from 'react-native';

/**
 * Runtime Bluetooth permissions for printer discovery/connection.
 *
 * The config plugin in `app.json` already declares every permission in the
 * manifest — the dangerous ones still have to be granted at runtime:
 *
 * - Android 12+ (API 31+): `BLUETOOTH_SCAN` + `BLUETOOTH_CONNECT`.
 * - ALL API levels: `ACCESS_FINE_LOCATION` / `ACCESS_COARSE_LOCATION`.
 *   AOSP dropped the location requirement for discovery on Android 12, but
 *   OEM builds (observed on Xiaomi/MIUI, Android 13) still make
 *   `BluetoothAdapter.startDiscovery()` return `false` when the location
 *   permission is denied — and our manifest declares `BLUETOOTH_SCAN`
 *   *without* `neverForLocation`, so location is fair game to ask for.
 *   The legacy `BLUETOOTH` / `BLUETOOTH_ADMIN` permissions are *normal*
 *   permissions granted at install time, so they are never prompted for.
 */
export type PermissionState = 'unknown' | 'granted' | 'denied' | 'unsupported';

type AndroidPermission =
  (typeof PermissionsAndroid.PERMISSIONS)[keyof typeof PermissionsAndroid.PERMISSIONS];

function isAndroid12OrNewer(): boolean {
  const version = Platform.Version;
  return typeof version === 'number' && version >= 31;
}

function requiredPermissions(): AndroidPermission[] {
  const location: AndroidPermission[] = [
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
  ];

  if (isAndroid12OrNewer()) {
    return [
      ...location,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    ];
  }

  return location;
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
