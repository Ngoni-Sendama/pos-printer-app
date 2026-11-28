import AsyncStorage from '@react-native-async-storage/async-storage';

export type TodoItem = {
  id: string;
  code: string;
  label: string;
  qty: number;
  done: boolean;
  createdAt: number;
  lastScannedAt: number;
};

/** Versioned so a future migration (e.g. to expo-sqlite) can find old data. */
export const TODOS_STORAGE_KEY = '@pos/todos/v1';

function makeId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export function createItem(code: string, now = Date.now()): TodoItem {
  return {
    id: makeId(),
    code,
    // Until edited, the label is the raw scanned value.
    label: code,
    qty: 1,
    done: false,
    createdAt: now,
    lastScannedAt: now,
  };
}

export async function loadTodos(): Promise<TodoItem[]> {
  if (!AsyncStorage) {
    // Native module missing ⇒ running in Expo Go or against a stale dev
    // build. Surface an actionable message instead of a cryptic null error.
    console.warn(
      '[todoStore] AsyncStorage native module is unavailable. Rebuild the dev app: npx expo run:android',
    );
    return [];
  }

  try {
    const raw = await AsyncStorage.getItem(TODOS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is TodoItem =>
        !!entry &&
        typeof entry === 'object' &&
        typeof (entry as TodoItem).id === 'string' &&
        typeof (entry as TodoItem).code === 'string',
    );
  } catch {
    // Corrupt data should never block the demo.
    return [];
  }
}

export async function saveTodos(items: TodoItem[]): Promise<void> {
  if (!AsyncStorage) return;

  try {
    await AsyncStorage.setItem(TODOS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Best-effort persistence; the in-memory list stays correct either way.
  }
}
