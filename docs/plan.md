# Plan — Thermal Printing + Barcode HID Scanning Demo (React Native / Expo, Android)

Status: **draft for review**
Date: 2026-11-28
Repo: `pos-printer-app` (Expo SDK 58, React Native 0.88, Expo Router, `src/app/`)

---

## 1. Goal

A small, public, well-documented repo that proves two hardware integrations work in a React Native (Expo) **Android** app:

1. **Bluetooth ESC/POS thermal printers** — discover, connect, and print receipts (text styling, barcodes, QR, feed/cut).
2. **Barcode scanner HID ("keyboard wedge") input** — a scan gun types characters + Enter into the app; scanned codes are matched against a locally-stored todo/inventory list.

Secondary goal: be a *good* reference — clear separation between "transport/driver code", "scanner input code", and "UI", with README sections that explain why each choice was made.

Non-goals (v1):

- iOS printing (Bluetooth Classic SPP is not available on iOS; out of scope).
- Pairing/bonding flows inside the app (we use the Android system Bluetooth settings for first-time pairing).
- Cloud/sync, auth, multi-user.
- Camera-based barcode scanning (`expo-camera`) — nice-to-have later, not HID.

---

## 2. Why a dev build is required

Both integrations need native code, so **Expo Go will not work**. The app runs on a **development build**:

```bash
npx expo install <deps>
npx expo run:android          # local dev build (fastest loop)
# or
npx eas-cli@latest build --profile development
```

`ios/` and `android/` stay generated (CNG) — no hand-edited native folders; everything native goes through `app.json` + config plugins.

---

## 3. Technology decisions

### 3.1 Thermal printer (ESC/POS) over Bluetooth

| Option | Pros | Cons |
|---|---|---|
| **`react-native-thermal-printer-driver`** (pick) | TurboModule / New Architecture, Expo config plugin included, Bluetooth Classic + BLE + TCP, built-in ESC/POS helpers (`text`, `qr`, `barcode`, `table`, `cut`), actively maintained | v0.1.x — young package |
| `expo-bluetooth-thermal-printer` (fallback A) | Pure Expo Modules API, Android-only, chainable `Printer` class | Smaller feature set (no QR/barcode helpers), RFCOMM-only |
| `react-native-thermal-receipt-printer` (fallback B) | Widely used historically | Pre–New-Architecture, unmaintained forks, likely breaks on RN 0.88 |
| Hand-rolled Expo module + own ESC/POS byte encoder | Maximum teaching value | Weeks of work; wrong scope for v1 |

**Decision:** start with `react-native-thermal-printer-driver`. The printer-facing code will be wrapped behind our own interface (`src/lib/printer/`) so a driver swap is a one-file change if the package misbehaves on RN 0.88.

- Discovery: use the library `scan()` (paired + found devices) plus a pointer to Android Bluetooth settings for first-time pairing.
- Permissions: `BLUETOOTH_SCAN`, `BLUETOOTH_CONNECT` (Android 12+), `ACCESS_FINE_LOCATION` for legacy discovery — declared in `app.json` and requested at runtime via `PermissionsAndroid`.

### 3.2 ESC/POS content generation

Use the driver's composable helpers rather than raw bytes:

```ts
print(addr, [
  text("MY STORE", { align: "center", bold: true, size: 2 }),
  line(),
  text("Espresso x2        $7.00"),
  barcode("4901234567894"),
  qr("https://example.com/r/123"),
  feed(3),
  cut(),
])
```

Receipt layout lives in `src/lib/printer/receipt.ts` (pure functions: `TodoListReceipt`, `TestPatternReceipt`) so the same content can later be re-targeted at an emulator.

### 3.3 Barcode HID input ("keyboard wedge")

A scan gun configured as a keyboard emits: `chars…` rapidly (< 20 ms apart) then a terminator (Enter / Tab).

**How the hardware actually works (confirmed with the all-in-one unit):** the scanner is paired **once in Android's Bluetooth settings** and is then a *global* input device — it types into whatever input has focus **in any app** (our app, a browser, a notes app). There is no scanner "connection" for the app to manage: no scan/connect/disconnect API, no socket, nothing that mirrors the printer flow on the Connect tab. Everything the app does is **capture and interpret keystrokes**.

| Option | Pros | Cons |
|---|---|---|
| **Focused capture input (pick)** | Zero extra native deps, works in any build, standard POS pattern | Needs care so it stays focused and the soft keyboard stays hidden |
| `react-native-keyevent` (fallback) | True global capture (works while another field is focused) | Last release 2023, requires patching `MainActivity` via a config plugin; New-Architecture risk |
| Camera/`expo-camera` barcode scanning | No hardware needed | Different feature — not HID |

**Decision:** implement a `useScanGun()` hook around a persistent capture `TextInput`:

- One always-focused input (visible as a "scan target" bar or programmatically focused).
- `showSoftInputOnFocus={false}` (Android) so the on-screen keyboard never pops up.
- Buffer characters; finalize a scan when: Enter received **or** gap between keystrokes > `SCAN_GAP_MS` (default 80 ms) with ≥ `MIN_SCAN_LENGTH` (default 3) chars.
- Expose `lastScan`, `buffer`, `scanCount`, and `onScan(code)`; ignore scans that arrive while the user is typing in a real text field (focus guard).

### 3.4 Local persistence

- **`@react-native-async-storage/async-storage`** via a tiny typed store (`src/lib/store/todoStore.ts`) — enough for a demo list, no DB layer.
- Documented shape + versioned key (`@pos/todos/v1`) so we can migrate later (to `expo-sqlite` if the list grows).

### 3.5 UI / navigation

- Keep **Expo Router** with tabs under `src/app/`.
- Keep the existing theme (`src/constants/theme.ts`, `ThemedText`/`ThemedView`) rather than adding a new UI kit.

---

## 4. Product shape (screens)

```
src/app/
  _layout.tsx           # tabs + providers (ScanProvider, PrinterProvider)
  index.tsx             # Tab 1: Scan (main screen)
  printers.tsx          # Tab 2: Printers
  log.tsx               # Tab 3: Event log
```

### Tab 1 — Scan & Todo list (the HID showcase)

- Top: **Scan target bar** — shows live buffer, last scan, and a pulse on every accepted scan.
- Body: locally-stored todo list. Each row: `code`, `label`, `qty`, `done`.
- On scan:
  - **Match found** → row is selected/highlighted (scroll into view), qty +1 (configurable), short haptic/flash. This is the "this one is the one selected" behavior.
  - **No match** → row auto-added (new code, label = code until edited), highlighted the same way.
  - Duplicate scans within `DEDUPE_MS` (default 1500 ms) are ignored (scan guns can double-fire).
- Long-press row: edit label / delete; toggle `done` by tap.
- Buttons: **Add manually**, **Clear list**, **Print list** (sends the receipt to the connected printer).

### Tab 2 — Printers

- Permission request state, Bluetooth on/off state.
- **Scan** → sections: *Paired* / *Found*; tap to connect; remember last connected address (AsyncStorage) and offer auto-reconnect on launch.
- Connection status chip + disconnect.
- Test prints: `Text styles`, `Barcode + QR`, `Receipt sample (58 mm / 80 mm selector)`, `Feed & cut`.
- Inline error surface (permission denied, printer not found, write failed) — demo apps live or die on error states.

### Tab 3 — Event log

- Rolling log of events: `scan`, `match`, `added`, `connect`, `print ok/fail` with timestamps.
- Great for demoing and for bug reports from users of the public repo. Persisted in memory (session only) + "copy log" button.

---

## 5. Data model

```ts
type TodoItem = {
  id: string;          // uuid
  code: string;        // scanned barcode value (unique key)
  label: string;        // display name, defaults to code
  qty: number;         // incremented on each scan
  done: boolean;
  createdAt: number;
  lastScannedAt: number;
};

type PrinterRef = { address: string; name: string; }   // last connected
type LogEntry = { id: string; ts: number; kind: LogKind; message: string };
```

Storage keys: `@pos/todos/v1`, `@pos/printer/v1`, `@pos/settings/v1` (paper width, scan gap, auto-add on/off).

---

## 6. Architecture

```
src/
  app/                     # routes only (Expo Router)
  components/              # UI (ScanTargetBar, TodoRow, PrinterCard, LogList…)
  lib/
    printer/
      types.ts             # PrinterDriver interface (scan/connect/print/disconnect)
      driver.ts            # thin adapter over react-native-thermal-printer-driver
      receipt.ts           # pure receipt builders (test pattern, todo list)
      usePrinter.ts        # React state machine: idle → scanning → connected → printing
    scanner/
      useScanGun.ts        # buffer + gap detection + dedupe
      scannerConfig.ts     # SCAN_GAP_MS, MIN_SCAN_LENGTH, DEDUPE_MS, terminator
    store/
      todoStore.ts         # AsyncStorage CRUD + subscribe
      settingsStore.ts
    log/
      useLog.ts            # ring buffer of events
  hooks/, constants/
```

Key rule for a reference repo: **`lib/` never imports from `components/` or `app/`** — the hardware layers are portable into another app by copy-paste.

Connection lifecycle (small state machine, no external lib):

```
idle → requestingPermissions → scanning → discovered → connecting → connected → printing → connected
                                  ↘ error (surface + retry)
```

---

## 7. Native / config work

- `app.json`:
  - `android.permissions`: `BLUETOOTH`, `BLUETOOTH_ADMIN`, `BLUETOOTH_CONNECT`, `BLUETOOTH_SCAN`, `ACCESS_FINE_LOCATION`, `CAMERA` (only if we add camera scanning later).
  - `plugins`: add the printer driver's config plugin.
- Runtime permission requests on Android 12+ before any discovery (`PermissionsAndroid.requestMultiple`), with a friendly denial UI.
- `neverForLocation` on `BLUETOOTH_SCAN` if the driver's plugin supports it (verify against the plugin's docs during implementation).
- No `ios/` or `android/` folders committed.

---

## 8. Milestones

| # | Milestone | Deliverable | Est. |
|---|---|---|---|
| M0 | Repo hygiene | `docs/` scaffold, README stub, expo-doctor clean | 0.5 d |
| M1 | Skeleton | Tabs (Scan / Printers / Log), theming, stores, empty states | 0.5 d |
| M2 | Scanner core | `useScanGun` + Scan target bar; simulate scans from on-screen keyboard for dev | 1 d |
| M3 | Todo list | CRUD + local persistence + scan → match/auto-add/qty logic + dedupe | 1 d |
| M4 | Printer transport | Driver adapter, permissions, scan/connect/disconnect, last-printer reconnect | 1 d |
| M5 | Receipts | Test patterns + todo-list receipt + paper-width selector + cut/feed | 1 d |
| M6 | Log & polish | Event log, error states, haptics, dark/light check, lint + typecheck clean | 0.5 d |
| M7 | Public repo | README (architecture, setup, hardware matrix, troubleshooting), LICENSE, screenshots, `.gitignore` pass | 1 d |

Each milestone = one PR-sized change, lint + `npx tsc --noEmit` green before merge.

---

## 9. Testing / verification strategy

- **Unit (Jest)**: scan buffer parsing (gap, terminator, min length, dedupe), receipt builder output, todo store reducers. Pure logic is written to be testable without native modules (driver behind an interface with a mock).
- **Manual hardware matrix** (documented in README):
  - Printers: **Niyama BT-58** (58 mm) and the **all-in-one barcode printer + scanner** — both verified: scan · connect · test · print.
  - Scanner: the all-in-one's **HID side** (`BarCode Scanner HID`), paired once in Android Bluetooth settings and then global — it types into any focused input in any app; no in-app connection. Manual typing is the fallback test.
  - **NFC card scanner:** tested working through the same HID capture path (record `295C9E5D`) — keyboard-wedge readers are input-device agnostic, so `useScanGun` needed no changes.
  - Other bonded/scan-list devices are Bluetooth speakers and are ignored.
- **Dev without hardware**: mock driver prints to console + on-screen "paper preview"; scans can be typed into the Scan target bar (this is also the accessibility story).
- `npx expo lint`, `npx tsc --noEmit`, `npx expo-doctor` pass before each milestone closes.

---

## 10. Risks

| Risk | Mitigation |
|---|---|
| Printer driver v0.1.x incompatible with RN 0.88 / New Arch | Isolated behind `PrinterDriver` interface; fallback to `expo-bluetooth-thermal-printer`, or worst case a local Expo module writing RFCOMM bytes ourselves |
| **Driver address mismatch (found 2026-11-28):** `connect()` parses `scheme:target` (`bt:MAC` / `ble:MAC` / `lan:host:port`) but `scan()` returns a bare MAC → `Unknown transport scheme '10'` | Normalised in `src/lib/printer/address.ts` (the single place that knows the format); worth reporting upstream — their README passes `printer.address` raw, which cannot work |
| **OEM location gating (found 2026-11-28):** AOSP dropped the location requirement for `startDiscovery()` on Android 12, but Xiaomi/MIUI (Android 13, tested) still returns `false` when location is denied | `permissions.ts` requests `ACCESS_FINE/COARSE_LOCATION` on **all** API levels, with a comment explaining why |
| SPP pairing must happen in system settings (app can't bond on Android 13+) | Deep-link to Bluetooth settings + clear copy; treat "paired?" as a first-class UI state |
| Scan gun keystrokes stolen by another focused input | Focus guard in `useScanGun`; re-focus on blur/app foreground; log when scans are being ignored |
| Soft keyboard opening over the demo | `showSoftInputOnFocus={false}` + `KeyboardAvoidingView` |
| Foreground Bluetooth scan restrictions (Android 12+, `neverForLocation`) | Verify plugin behavior in M4; document exact permission strings |
| Young driver package disappears/breaks | Adapter + pinned version + documented migration path in README |

---

## 11. Decisions (confirmed 2026-11-28)

1. **Unknown scanned code → auto-add.** A code with no match creates a new row immediately (label defaults to the code), highlighted like a match. No confirm step.
2. **Matched scan → select + increment qty.** The row is highlighted/scrolled into view and `qty` increments (subject to the 1500 ms dedupe window).
3. **Hardware (confirmed 2026-11-28):**
   - **Niyama BT-58** — 58 mm Bluetooth receipt printer. ✅ verified: scan, connect, test, print.
   - **All-in-one barcode printer + scanner** — one physical unit with two Bluetooth identities: `Barcode+Printer` (SPP, prints) and `BarCode Scanner HID` (HID, scans). ✅ printing verified.
   - **Scanner setup is independent of the app:** it is paired once in Android's Bluetooth settings and then works as a *global* keyboard in any app (our app, browsers, …) — no in-app connection, no connect flow. The Scanner tab only captures keystrokes (§3.3).
   - Other devices in the scan list are Bluetooth speakers and are ignored.

Still open (non-blocking, decide during the milestone noted):

- **Printer transport scope:** Bluetooth Classic only for v1? (LAN/TCP is nearly free with this driver — decide at M4.)
- **Camera barcode scanning:** third input mode or strictly HID? (Post-v1.)
- **Publishing:** keep repo name `pos-printer-app` or rename for the public demo (e.g. `rn-thermal-printer-hid-demo`)? MIT license assumed. (Decide at M7.)
