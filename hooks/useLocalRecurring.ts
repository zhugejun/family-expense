'use client';

import { useCallback, useEffect, useState } from 'react';
import type { RecurringExpense } from '@/lib/recurring-utils';
import { STORES, del, getAll, getOne, put, uuid } from '@/lib/db/idb';

export function useLocalRecurring() {
  const [recurring, setRecurring] = useState<RecurringExpense[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRecurring = useCallback(async () => {
    try {
      const rows = await getAll<RecurringExpense>(STORES.recurring);
      rows.sort((a, b) =>
        (a.next_due_date ?? '').localeCompare(b.next_due_date ?? ''),
      );
      setRecurring(rows);
    } catch (error) {
      console.error('Error fetching recurring expenses:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecurring();
  }, [fetchRecurring]);

  const addRecurring = useCallback(
    async (
      expense: Omit<RecurringExpense, 'id' | 'created_at' | 'updated_at'>,
    ) => {
      const now = new Date().toISOString();
      const record: RecurringExpense = {
        ...expense,
        id: uuid(),
        created_at: now,
        updated_at: now,
      };
      await put(STORES.recurring, record);
      setRecurring((prev) => [...prev, record]);
      return record;
    },
    [],
  );

  const updateRecurring = useCallback(
    async (id: string, updates: Partial<RecurringExpense>) => {
      const existing = await getOne<RecurringExpense>(STORES.recurring, id);
      if (!existing) return null;
      const next: RecurringExpense = {
        ...existing,
        ...updates,
        updated_at: new Date().toISOString(),
      };
      await put(STORES.recurring, next);
      setRecurring((prev) => prev.map((r) => (r.id === id ? next : r)));
      return next;
    },
    [],
  );

  const deleteRecurring = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        await del(STORES.recurring, id);
        setRecurring((prev) => prev.filter((r) => r.id !== id));
        return true;
      } catch (error) {
        console.error('Error deleting recurring expense:', error);
        return false;
      }
    },
    [],
  );

  const toggleActive = useCallback(
    async (id: string): Promise<boolean> => {
      const item = recurring.find((r) => r.id === id);
      if (!item) return false;
      const result = await updateRecurring(id, { is_active: !item.is_active });
      return result !== null;
    },
    [recurring, updateRecurring],
  );

  return {
    recurring,
    loading,
    addRecurring,
    updateRecurring,
    deleteRecurring,
    toggleActive,
    refetch: fetchRecurring,
  };
}
