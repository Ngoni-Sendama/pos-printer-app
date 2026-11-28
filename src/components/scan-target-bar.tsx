import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CaptureInput, ScanEvent } from '@/lib/scanner/useScanGun';

type ScanTargetBarProps = {
  inputRef: { current: CaptureInput | null };
  inputProps: Omit<TextInputProps, 'ref'>;
  lastScan: ScanEvent | null;
  scanCount: number;
  paused: boolean;
  focused: boolean;
};

/**
 * The always-focused capture field. Characters flash through it as the gun
 * scans; it never opens the soft keyboard (`showSoftInputOnFocus=false`).
 */
export function ScanTargetBar({
  inputRef,
  inputProps,
  lastScan,
  scanCount,
  paused,
  focused,
}: ScanTargetBarProps) {
  const theme = useTheme();
  const active = focused && !paused;

  return (
    <ThemedView
      type="backgroundElement"
      style={[styles.bar, { borderColor: active ? theme.accent : theme.backgroundSelected }]}>
      <View style={styles.inputRow}>
        <View
          style={[styles.dot, { backgroundColor: active ? theme.accent : theme.backgroundSelected }]}
        />
        <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
          {paused ? 'Scanner paused' : 'Scan a barcode…'}
        </ThemedText>
        <ThemedText type="code" themeColor="textSecondary">
          {scanCount} scan{scanCount === 1 ? '' : 's'}
        </ThemedText>
      </View>

      <TextInput
        ref={inputRef}
        {...inputProps}
        style={styles.input}
        placeholder="waiting for input"
        placeholderTextColor={theme.textSecondary}
        selectionColor={theme.accent}
      />

      {lastScan ? (
        <ThemedText type="small" themeColor="accent" numberOfLines={1}>
          ✓ {lastScan.code}
        </ThemedText>
      ) : null}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  bar: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.three,
    borderWidth: 2,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  hint: {
    flex: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  input: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: 1,
    paddingVertical: Spacing.one,
  },
});
