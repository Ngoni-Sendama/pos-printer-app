import { useState } from 'react';
import { Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { DeviceRow } from '@/components/device-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { describeTestResult } from '@/lib/printer/errors';
import { usePrinterConnection } from '@/lib/printer/printer-context';
import { testReceipt, type PaperWidth } from '@/lib/printer/receipt';
import type { PrinterStatus } from '@/lib/printer/usePrinter';

const STATUS_LABEL: Record<PrinterStatus, string> = {
  idle: 'Not connected',
  scanning: 'Scanning…',
  connecting: 'Connecting…',
  connected: 'Connected',
  disconnecting: 'Disconnecting…',
  printing: 'Printing…',
};

function openBluetoothSettings() {
  if (Platform.OS !== 'android') return;
  Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS').catch(() => {});
}

export default function ConnectScreen() {
  const theme = useTheme();
  const printer = usePrinterConnection();
  const [paperWidth, setPaperWidth] = useState<PaperWidth>(58);
  const [cutAfterPrint, setCutAfterPrint] = useState(false);
  const [printedAt, setPrintedAt] = useState<string | null>(null);

  const isScanning = printer.status === 'scanning';
  const isConnected = printer.status === 'connected';
  const isPrinting = printer.status === 'printing';
  const isBusy = printer.isBusy;
  const hasResults = printer.paired.length > 0 || printer.found.length > 0;
  const test = printer.testResult ? describeTestResult(printer.testResult) : null;

  async function handlePrintTest() {
    const ok = await printer.print(
      testReceipt({ paperWidth, cut: cutAfterPrint }),
      { paperWidthMm: paperWidth },
    );
    if (ok) setPrintedAt(new Date().toLocaleTimeString());
  }

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets>
        <View style={styles.header}>
          <ThemedText type="subtitle">Bluetooth printer</ThemedText>
          <View style={[styles.chip, { backgroundColor: theme.backgroundElement }]}>
            <View
              style={[
                styles.dot,
                { backgroundColor: isConnected ? '#1aa251' : theme.textSecondary },
              ]}
            />
            <ThemedText type="small" themeColor={isConnected ? 'accent' : 'textSecondary'}>
              {STATUS_LABEL[printer.status]}
            </ThemedText>
          </View>
        </View>

        {Platform.OS !== 'android' ? (
          <Notice title="Android only" tone="muted">
            Bluetooth Classic (SPP) printer connections are implemented for Android. Run the app
            on an Android device or emulator with <ThemedText type="code">npx expo run:android</ThemedText>.
          </Notice>
        ) : null}

        {printer.error ? (
          <Notice title={printer.error.code} tone="error" onDismiss={printer.clearError}>
            {printer.error.message}
            {printer.error.suggestion ? `\n${printer.error.suggestion}` : ''}
          </Notice>
        ) : null}

        {Platform.OS === 'android' && printer.permissions === 'denied' ? (
          <Notice title="Permission needed" tone="muted">
            Bluetooth access is required to discover and connect to printers.
            <Button
              label="Allow Bluetooth access"
              onPress={() => printer.ensurePermissions()}
              style={styles.noticeButton}
            />
          </Notice>
        ) : null}

        <View style={styles.actions}>
          <Button
            label={hasResults ? 'Scan again' : 'Scan for printers'}
            loading={isScanning}
            disabled={isBusy || isConnected}
            onPress={() => printer.scan()}
          />
          <Button
            label="Open Bluetooth settings"
            variant="secondary"
            disabled={isBusy}
            onPress={openBluetoothSettings}
          />
        </View>

        {isScanning ? (
          <ThemedText type="small" themeColor="textSecondary">
            Discovering nearby devices — this can take up to ~12 seconds. Make sure the printer is
            on and in pairing mode.
          </ThemedText>
        ) : null}

        {printer.paired.length > 0 ? (
          <Section title={`Paired devices (${printer.paired.length})`}>
            {printer.paired.map((device) => (
              <DeviceRow
                key={device.address}
                device={device}
                state={
                  printer.device?.address === device.address
                    ? isConnected
                      ? 'connected'
                      : 'connecting'
                    : 'idle'
                }
                onPress={
                  printer.device?.address === device.address || isBusy
                    ? undefined
                    : () => printer.connect(device)
                }
              />
            ))}
          </Section>
        ) : null}

        {printer.found.length > 0 ? (
          <Section title={`Nearby devices (${printer.found.length})`}>
            {printer.found.map((device) => (
              <DeviceRow
                key={device.address}
                device={device}
                state={
                  printer.device?.address === device.address
                    ? isConnected
                      ? 'connected'
                      : 'connecting'
                    : 'idle'
                }
                onPress={
                  printer.device?.address === device.address || isBusy
                    ? undefined
                    : () => printer.connect(device)
                }
              />
            ))}
            <ThemedText type="small" themeColor="textSecondary">
              A nearby (unpaired) printer usually has to be bonded in Android Bluetooth settings
              first. Tap “Open Bluetooth settings” above, pair it, then scan again.
            </ThemedText>
          </Section>
        ) : null}

        {printer.device ? (
          <ThemedView
            type="backgroundElement"
            style={[styles.connectedCard, { borderColor: theme.accent }]}>
            <ThemedText type="smallBold">{printer.device.name || 'Unnamed device'}</ThemedText>
            <ThemedText type="code" themeColor="textSecondary">
              {printer.device.address} · {printer.device.deviceType.toUpperCase()}
            </ThemedText>

            {test ? (
              <ThemedText
                type="small"
                themeColor={test.ok ? 'accent' : 'danger'}
                style={styles.testResult}>
                {test.ok ? '✓ ' : '✕ '}
                {test.message}
              </ThemedText>
            ) : null}

            <View style={styles.selectorRow}>
              <Button
                label="58mm"
                variant={paperWidth === 58 ? 'primary' : 'secondary'}
                onPress={() => setPaperWidth(58)}
                style={styles.selectorButton}
              />
              <Button
                label="80mm"
                variant={paperWidth === 80 ? 'primary' : 'secondary'}
                onPress={() => setPaperWidth(80)}
                style={styles.selectorButton}
              />
              <Button
                label={cutAfterPrint ? 'Cut: on' : 'Cut: off'}
                variant={cutAfterPrint ? 'primary' : 'secondary'}
                onPress={() => setCutAfterPrint((current) => !current)}
                style={styles.selectorButton}
              />
            </View>

            <Button
              label="Print test receipt"
              loading={isPrinting}
              disabled={isBusy && !isPrinting}
              onPress={handlePrintTest}
            />

            {printedAt && !printer.error ? (
              <ThemedText type="small" themeColor="accent">
                ✓ Test receipt printed at {printedAt}
              </ThemedText>
            ) : null}

            <View style={styles.connectedActions}>
              <Button
                label="Test connection"
                variant="secondary"
                loading={isBusy && !isPrinting}
                onPress={() => printer.testConnection()}
                style={styles.connectedButton}
              />
              <Button
                label="Disconnect"
                variant="danger"
                loading={printer.status === 'disconnecting'}
                onPress={() => printer.disconnect()}
                style={styles.connectedButton}
              />
            </View>
          </ThemedView>
        ) : null}
      </ScrollView>
    </ThemedView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {title}
      </ThemedText>
      <View style={styles.sectionList}>{children}</View>
    </View>
  );
}

type NoticeProps = {
  title: string;
  tone?: 'error' | 'muted';
  onDismiss?: () => void;
  children: React.ReactNode;
};

function Notice({ title, tone = 'muted', onDismiss, children }: NoticeProps) {
  const theme = useTheme();
  const borderColor = tone === 'error' ? theme.danger : theme.backgroundSelected;

  return (
    <ThemedView
      type="backgroundElement"
      style={[styles.notice, { borderColor }]}
      accessibilityRole="alert">
      <View style={styles.noticeHeader}>
        <ThemedText type="smallBold" themeColor={tone === 'error' ? 'danger' : 'text'}>
          {title}
        </ThemedText>
        {onDismiss ? (
          <Button label="Dismiss" variant="secondary" onPress={onDismiss} style={styles.dismiss} />
        ) : null}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {children}
      </ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.four,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.three,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  actions: {
    gap: Spacing.two,
  },
  section: {
    gap: Spacing.two,
  },
  sectionList: {
    gap: Spacing.two,
  },
  notice: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.three,
    borderWidth: 1,
  },
  noticeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  noticeButton: {
    marginTop: Spacing.two,
    alignSelf: 'flex-start',
  },
  dismiss: {
    minHeight: 32,
    paddingHorizontal: Spacing.two,
  },
  connectedCard: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.three,
    borderWidth: 1,
  },
  testResult: {
    marginTop: Spacing.one,
  },
  selectorRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  selectorButton: {
    flex: 1,
    minHeight: 36,
    paddingHorizontal: Spacing.one,
  },
  connectedActions: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  connectedButton: {
    flex: 1,
  },
});
