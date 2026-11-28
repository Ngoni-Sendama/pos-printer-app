import { useCallback, useEffect, useRef, useState } from 'react';

import { createItem, loadTodos, saveTodos, type TodoItem } from './todoStore';

export type ScanOutcome = { item: TodoItem; matched: boolean };

/**
 * Local todo/inventory list driven by scans.
 *
 * Confirmed behaviour (plan §11):
 *  - matched code → select it and increment `qty`
 *  - unknown code → auto-add a new row (label = code) and select it
 *
 * Writes are fire-and-forget; the list is the source of truth in memory.
 */
export function useTodos() {
  const [items, setItems] = useState<TodoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const itemsRef = useRef<TodoItem[]>([]);

  useEffect(() => {
    let active = true;
    loadTodos().then((stored) => {
      if (!active) return;
      itemsRef.current = stored;
      setItems(stored);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const persist = useCallback((next: TodoItem[]) => {
    itemsRef.current = next;
    setItems(next);
    void saveTodos(next);
  }, []);

  /** Apply a scan: increment an existing row, or auto-add a new one. */
  const applyScan = useCallback(
    (code: string): ScanOutcome => {
      const now = Date.now();
      const existing = itemsRef.current.find((entry) => entry.code === code);

      if (existing) {
        const updated: TodoItem = { ...existing, qty: existing.qty + 1, lastScannedAt: now };
        persist(itemsRef.current.map((entry) => (entry.id === existing.id ? updated : entry)));
        return { item: updated, matched: true };
      }

      const created = createItem(code, now);
      // Newest first so a fresh scan is always visible without scrolling.
      persist([created, ...itemsRef.current]);
      return { item: created, matched: false };
    },
    [persist],
  );

  const addItem = useCallback(
    (code: string): ScanOutcome => {
      const trimmed = code.trim();
      const now = Date.now();
      const existing = itemsRef.current.find((entry) => entry.code === trimmed);

      if (existing) {
        const updated: TodoItem = { ...existing, lastScannedAt: now };
        persist(itemsRef.current.map((entry) => (entry.id === existing.id ? updated : entry)));
        return { item: updated, matched: true };
      }

      const created = createItem(trimmed, now);
      persist([created, ...itemsRef.current]);
      return { item: created, matched: false };
    },
    [persist],
  );

  const toggleDone = useCallback(
    (id: string) => {
      persist(
        itemsRef.current.map((entry) =>
          entry.id === id ? { ...entry, done: !entry.done } : entry,
        ),
      );
    },
    [persist],
  );

  const removeItem = useCallback(
    (id: string) => {
      persist(itemsRef.current.filter((entry) => entry.id !== id));
    },
    [persist],
  );

  const renameItem = useCallback(
    (id: string, label: string) => {
      persist(
        itemsRef.current.map((entry) => (entry.id === id ? { ...entry, label } : entry)),
      );
    },
    [persist],
  );

  const clearAll = useCallback(() => persist([]), [persist]);

  return {
    items,
    loading,
    applyScan,
    addItem,
    toggleDone,
    removeItem,
    renameItem,
    clearAll,
  };
}
