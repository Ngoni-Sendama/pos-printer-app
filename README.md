# Welcome to your POS Printer + barcode scanning app 👋

The printers and barcode scanners that were used:

<table>
  <tr>
    <td align="center" width="50%">
      <img src="https://www.posmea.in/cdn/shop/files/ite-lab-105981776-1-1000x1000.webp?v=1785003168&width=2000" alt="Niyama BT-58 Black 2 Inch Wireless Bluetooth Receipt Printer | 58mm Portable" width="320" />
      <br>
      <sub><b>Niyama BT-58</b><br>58mm Bluetooth receipt printer (ESC/POS)</sub>
    </td>
    <td align="center" width="50%">
      <img src="https://s.alicdn.com/@sc04/kf/H7f3defdf474844feac90b13c59403b99j.jpg?avif=close&webp=close" alt="MJ-Q20 Wireless BT Barcode Scanner Back Clip Attachable to Phone with NFC USB Interface CMOS Light Source in Stock" width="320" />
      <br>
      <sub><b>MJ-Q20</b><br>Wireless BT barcode scanner (HID keyboard wedge)</sub>
    </td>
  </tr>
</table>

## Tested with

| Device | Role in the demo | Status |
|---|---|---|
| **Niyama BT-58** | 58 mm Bluetooth receipt printer (ESC/POS over SPP) | ✅ scan · connect · test · print |
| **All-in-one barcode printer + scanner** (`Barcode+Printer` / `BarCode Scanner HID`) | One physical POS unit exposing **two Bluetooth identities**: `10:23:81:33:6D:86` prints over SPP, `AA:A8:A1:21:C6:22` scans as an HID keyboard | ✅ scan · connect · test · print |
| **NFC card scanner** | Reads a card and types its record as HID keystrokes — the *same* capture path as the barcode gun, so `useScanGun` needs no changes | ✅ tested, record `295C9E5D` |
| Other nearby Bluetooth devices (e.g. speakers) | — | visible in scan results, ignored by the app |

> **How HID scanning differs from printing:** the two are set up completely independently.
>
> - **Printer** — the app connects to it over SPP (scan → connect → print), as implemented on the Connect tab.
> - **Scanner** — paired once in Android's **Bluetooth settings**, and from then on it is a *global* keyboard: it types the scanned characters into whatever input has focus, **in any app** — our app, a browser, a notes app — terminated by a configurable suffix (usually `Enter`). No app-level "connect" exists or is needed; the Scanner tab therefore only has to **capture keystrokes** (plan §3.3), not open a socket.
>
> This applies to **any** keyboard-wedge input device — barcode guns *and* NFC card readers in HID mode both type into the same capture field. Verified with barcode `8906099001466` and NFC card record `295C9E5D`.

## What it demonstrates

- **Connect tab** — runtime Bluetooth permissions, discovery of bonded/nearby printers, SPP connect/disconnect, a connection test, and ESC/POS printing: text styling, columns, CODE128 barcode, QR, feed/cut, 58/80 mm paper.
- **Scanner tab** — HID keyboard-wedge capture in an always-focused input, a locally stored list (AsyncStorage) where a known code **selects + increments** and an unknown code **auto-adds**, and printing that list as a receipt.

Design notes and the milestone log live in [`docs/plan.md`](docs/plan.md).

## Getting started

Prerequisites: Node.js, Android Studio (Android SDK + JDK 17), and an Android phone with USB debugging enabled.

```bash
npm install
npx expo run:android      # builds the dev app and installs it on the phone
```

The app requires a **development build** — Expo Go cannot load the native printer driver or AsyncStorage.

> **Added a dependency with native code?** `npx expo install <pkg>` only changes JavaScript. Rebuild afterwards (`npx expo run:android`) — Fast Refresh swaps JS only, so the native module stays missing at runtime until you do.

Pair the printer in Android's Bluetooth settings first: on Android 13+ apps cannot bond devices themselves. HID scanners are paired the same way and then work globally as a keyboard.

### Project structure

Hardware layers deliberately never import UI code, so they can be lifted into another app:

```
src/lib/printer/    permissions · connection state machine · address normaliser · receipts
src/lib/scanner/    HID capture (buffer, gap, terminator, dedupe)
src/lib/store/      local todo list (AsyncStorage, versioned key)
src/app/            routes only (Connect, Scanner)
src/components/     UI
```

## Troubleshooting

Every entry below was hit for real while building this demo.

### `SCAN_FAILED: startDiscovery returned false`
AOSP stopped requiring the location permission for Bluetooth discovery on Android 12, but OEM builds do not — on Xiaomi/MIUI (Android 13) `startDiscovery()` silently returns `false` when location is denied. **Fix:** grant the app *Nearby devices* **and** *Location* permissions (`src/lib/printer/permissions.ts` requests both on all API levels), and make sure Location is switched on system-wide.

### `Unknown transport scheme '10' in address: 10:23:81:...`
The printer driver parses addresses as `scheme:target` (`bt:<MAC>`, `ble:<MAC>`, `lan:<host>:<port>`) but `scan()` returns a bare MAC, so the factory reads `10` as the scheme. **Fix:** `src/lib/printer/address.ts` normalises every device address before `connect`/`disconnect`/`testConnection`.

### `[@RNC/AsyncStorage]: NativeModule: AsyncStorage is null`
The package was installed after the APK was compiled, so the native module is not in the installed app. `tsc`, `lint` and `expo-doctor` cannot catch this — they only see JavaScript. **Fix:** rebuild: `npx expo run:android`.

### App stuck on the splash screen / `Unable to load script`
The phone cannot reach Metro. The debug build connects through an adb port reverse, and **any USB drop, adb server restart or app reinstall silently wipes those mappings** (the device then also asks for USB-debugging authorisation again). **Fix:**

```bash
adb reverse --list                       # if empty, the mappings are gone
adb reverse tcp:8081 tcp:8081
adb reverse tcp:8082 tcp:8081            # the port the current build expects
adb shell am start -n com.ngonidzashe.posprinterapp/.MainActivity
```

If `adb devices` shows `offline`/`unauthorized`, run `adb kill-server && adb start-server` and re-authorise on the phone.

### Receipt prints with Chinese-looking garbage
ESC/POS text is sent as bytes read through a printer-side code page, and these units default to GBK. Characters outside ASCII (`×`, `·`, `…`, locale-formatted dates) come out as unrelated CJK glyphs. **Fix:** keep receipt content ASCII — see the rule and `formatTimestamp()` in `src/lib/printer/receipt.ts`. The on-screen UI is unaffected.

### Windows: build fails with `ninja: error: mkdir(...) No such file or directory`
The generated object path exceeded Windows' 260-character `MAX_PATH` (CMake bundles ninja 1.10.2, which is not long-path aware even when the registry `LongPathsEnabled` flag is on). **Fix:** use ninja ≥ 1.11 (it declares `longPathAware`), put it on `PATH` before the bundled one, and clear `node_modules/**/.cxx` so CMake re-locates it — or check out the repo at a shorter path.