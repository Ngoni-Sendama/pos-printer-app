import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

/** `useSyncExternalStore` never re-subscribes here — hydration is a constant. */
const subscribeNothing = () => () => {};

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web
 */
export function useColorScheme() {
  // `true` once running on the client, `false` during server rendering.
  const hasHydrated = useSyncExternalStore(subscribeNothing, () => true, () => false);

  const colorScheme = useRNColorScheme();

  if (hasHydrated) {
    return colorScheme;
  }

  return 'light';
}
