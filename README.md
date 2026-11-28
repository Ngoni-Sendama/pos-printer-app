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
| Other nearby Bluetooth devices (e.g. speakers) | — | visible in scan results, ignored by the app |

> **How HID scanning differs from printing:** the two are set up completely independently.
>
> - **Printer** — the app connects to it over SPP (scan → connect → print), as implemented on the Connect tab.
> - **Scanner** — paired once in Android's **Bluetooth settings**, and from then on it is a *global* keyboard: it types the scanned characters into whatever input has focus, **in any app** — our app, a browser, a notes app — terminated by a configurable suffix (usually `Enter`). No app-level "connect" exists or is needed; the Scanner tab therefore only has to **capture keystrokes** (plan §3.3), not open a socket.