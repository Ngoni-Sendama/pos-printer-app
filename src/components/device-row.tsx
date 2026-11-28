import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import type { Device } from 'react-native-thermal-printer-driver';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type DeviceRowProps = {
  device: Device;
  state?: 'idle' | 'connecting' | 'connected';
  onPress?: () => void;
};

export function DeviceRow({ device, state = 'idle', onPress }: DeviceRowProps) {
  const theme = useTheme();
  const isConnected = state === 'connected';
  const isConnecting = state === 'connecting';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Connect to ${device.name || device.address}`}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: isConnected ? theme.accent : 'transparent',
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      <View style={styles.info}>
        <ThemedText type="smallBold" numberOfLines={1}>
          {device.name || 'Unnamed device'}
        </ThemedText>
        <ThemedText type="code" themeColor="textSecondary">
          {device.address} · {device.deviceType.toUpperCase()}
          {device.rssi ? ` · ${device.rssi} dBm` : ''}
        </ThemedText>
      </View>

      <ThemedText type="small" themeColor={isConnected ? 'accent' : 'textSecondary'}>
        {isConnected ? 'Connected' : isConnecting ? 'Connecting…' : 'Connect'}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.three,
    borderWidth: 1,
  },
  info: {
    flex: 1,
    gap: Spacing.half,
  },
});
