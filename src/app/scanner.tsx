import { useRef, useState, type ComponentRef } from 'react';
import { Alert, ScrollView, StyleSheet, TextInput, View, type LayoutChangeEvent } from 'react-native';

import { Button } from '@/components/button';
import { ScanTargetBar } from '@/components/scan-target-bar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TodoRow } from '@/components/todo-row';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { usePrinterConnection } from '@/lib/printer/printer-context';
import { todoReceipt, type PaperWidth } from '@/lib/printer/receipt';
import { useScanGun } from '@/lib/scanner/useScanGun';
import { useTodos } from '@/lib/store/use-todos';

export default function ScannerScreen() {
  const theme = useTheme();
  const printer = usePrinterConnection();
  const todos = useTodos();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const [paperWidth, setPaperWidth] = useState<PaperWidth>(58);
  const [cutAfterPrint, setCutAfterPrint] = useState(false);
  const [printedAt, setPrintedAt] = useState<string | null>(null);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsetsRef = useRef<Record<string, number>>({});

  const scan = useScanGun({
    onScan: (code) => {
      const { item } = todos.applyScan(code);
      setSelectedId(item.id);

      // New rows are prepended, so give React a beat to lay out before
      // scrolling the selection into view.
      setTimeout(() => {
        const y = offsetsRef.current[item.id];
        if (y != null) {
          scrollRef.current?.scrollTo({ y: Math.max(0, y - 96), animated: true });
        }
      }, 60);
    },
  });

  function handleManualAdd() {
    const trimmed = manual.trim();
    if (!trimmed) return;
    const { item } = todos.addItem(trimmed);
    setSelectedId(item.id);
    setManual('');
  }

  function handleClear() {
    if (todos.items.length === 0) return;
    Alert.alert('Clear list?', `Delete all ${todos.items.length} items?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: () => {
          todos.clearAll();
          setSelectedId(null);
        },
      },
    ]);
  }

  async function handlePrintList() {
    if (!printer.device || todos.items.length === 0) return;
    const ok = await printer.print(
      todoReceipt({ items: todos.items, paperWidth, cut: cutAfterPrint }),
      { paperWidthMm: paperWidth },
    );
    if (ok) setPrintedAt(new Date().toLocaleTimeString());
  }

  function trackOffset(id: string) {
    return (event: LayoutChangeEvent) => {
      offsetsRef.current[id] = event.nativeEvent.layout.y;
    };
  }

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <ScanTargetBar
          inputRef={scan.inputRef}
          inputProps={scan.inputProps}
          lastScan={scan.lastScan}
          scanCount={scan.scanCount}
          paused={scan.paused}
          focused={scan.focused}
        />

        <View style={styles.listHeader}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            {todos.loading
              ? 'LOADING…'
              : `${todos.items.length} ITEM${todos.items.length === 1 ? '' : 'S'}`}
          </ThemedText>
          <Button
            label="Clear list"
            variant="secondary"
            disabled={todos.items.length === 0}
            onPress={handleClear}
            style={styles.clearButton}
          />
        </View>

        {todos.items.length === 0 && !todos.loading ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>
            Nothing here yet — scan a barcode and it is added automatically. Scanning a code that
            already exists selects that row and increments its quantity.
          </ThemedText>
        ) : null}

        {todos.items.map((item) => (
          <TodoRow
            key={item.id}
            item={item}
            selected={item.id === selectedId}
            onPress={() => setSelectedId(item.id)}
            onToggleDone={() => todos.toggleDone(item.id)}
            onRemove={() => todos.removeItem(item.id)}
            onLayout={trackOffset(item.id)}
          />
        ))}

        <View style={styles.manualRow}>
          <TextInput
            value={manual}
            onChangeText={setManual}
            onFocus={scan.pause}
            onBlur={scan.resume}
            placeholder="Add manually…"
            placeholderTextColor={theme.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={handleManualAdd}
            style={[styles.manualInput, { color: theme.text, borderColor: theme.backgroundSelected }]}
          />
          <Button
            label="Add"
            variant="secondary"
            disabled={manual.trim().length === 0}
            onPress={handleManualAdd}
            style={styles.addButton}
          />
        </View>

        <ThemedView type="backgroundElement" style={styles.printCard}>
          <ThemedText type="smallBold">Print list</ThemedText>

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
            label="Print list"
            disabled={!printer.device || todos.items.length === 0}
            loading={printer.status === 'printing'}
            onPress={handlePrintList}
          />

          {printer.device ? (
            <ThemedText type="small" themeColor="textSecondary">
              Printing to {printer.device.name || printer.device.address}
            </ThemedText>
          ) : (
            <ThemedText type="small" themeColor="textSecondary">
              No printer connected yet — use the Connect tab.
            </ThemedText>
          )}

          {printer.error ? (
            <ThemedText type="small" themeColor="danger">
              {printer.error.message}
            </ThemedText>
          ) : null}

          {printedAt && !printer.error ? (
            <ThemedText type="small" themeColor="accent">
              ✓ Printed at {printedAt}
            </ThemedText>
          ) : null}
        </ThemedView>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.four,
    maxWidth: MaxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  clearButton: {
    minHeight: 32,
    paddingHorizontal: Spacing.two,
  },
  empty: {
    paddingVertical: Spacing.three,
  },
  manualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  manualInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    minHeight: 44,
    fontSize: 16,
  },
  addButton: {
    minHeight: 44,
  },
  printCard: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.three,
    marginTop: Spacing.one,
  },
  selectorRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  selectorButton: {
    flex: 1,
    minHeight: 36,
    paddingHorizontal: Spacing.one,
  },
});
