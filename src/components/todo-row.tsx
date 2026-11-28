import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { TodoItem } from '@/lib/store/todoStore';

type TodoRowProps = {
  item: TodoItem;
  selected: boolean;
  onPress: () => void;
  onToggleDone: () => void;
  onRemove: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
};

export function TodoRow({ item, selected, onPress, onToggleDone, onRemove, onLayout }: TodoRowProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Select ${item.label}`}
      onPress={onPress}
      onLayout={onLayout}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: selected ? theme.backgroundSelected : theme.backgroundElement,
          borderColor: selected ? theme.accent : 'transparent',
          opacity: pressed ? 0.85 : 1,
        },
      ]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.done }}
        accessibilityLabel={`Mark ${item.label} ${item.done ? 'not done' : 'done'}`}
        onPress={onToggleDone}
        hitSlop={8}
        style={[styles.checkbox, { borderColor: item.done ? theme.accent : theme.textSecondary }]}>
        {item.done ? <ThemedText type="small" style={{ color: theme.accent }}>✓</ThemedText> : null}
      </Pressable>

      <View style={styles.info}>
        <ThemedText
          type="smallBold"
          numberOfLines={1}
          style={{ textDecorationLine: item.done ? 'line-through' : 'none' }}>
          {item.label}
        </ThemedText>
        <ThemedText type="code" themeColor="textSecondary" numberOfLines={1}>
          {item.code}
        </ThemedText>
      </View>

      <View style={styles.qty}>
        <ThemedText type="smallBold" themeColor={selected ? 'accent' : 'text'}>
          ×{item.qty}
        </ThemedText>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Delete ${item.label}`}
        onPress={onRemove}
        hitSlop={8}
        style={styles.remove}>
        <ThemedText type="small" themeColor="danger">
          ✕
        </ThemedText>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.two,
    borderRadius: Spacing.three,
    borderWidth: 1,
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: Spacing.one,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    gap: 2,
  },
  qty: {
    minWidth: 36,
    alignItems: 'flex-end',
  },
  remove: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
