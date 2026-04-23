'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Expense } from '@/lib/calculations';
import {
  STORES,
  del,
  getAll,
  getOne,
  put,
  putMany,
  uuid,
} from '@/lib/db/idb';

function newExpense(
  input: Omit<Expense, 'id' | 'created_at' | 'updated_at'> &
    Partial<Pick<Expense, 'created_at' | 'updated_at'>>,
): Expense {
  const now = new Date().toISOString();
  return {
    ...input,
    id: uuid(),
    created_at: input.created_at ?? now,
    updated_at: input.updated_at ?? now,
  } as Expense;
}

export function useLocalExpenses() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchExpenses = useCallback(async () => {
    try {
      const all = await getAll<Expense>(STORES.expenses);
      all.sort((a, b) =>
        (b.created_at ?? '').localeCompare(a.created_at ?? ''),
      );
      setExpenses(all);
    } catch (error) {
      console.error('Error fetching expenses:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  const addExpense = useCallback(
    async (
      expense: Omit<Expense, 'id' | 'created_at' | 'updated_at'> &
        Partial<Pick<Expense, 'created_at' | 'updated_at'>>,
    ) => {
      const record = newExpense(expense);
      await put(STORES.expenses, record);
      setExpenses((prev) => [record, ...prev]);
      return record;
    },
    [],
  );

  const updateExpense = useCallback(
    async (id: string, updates: Partial<Expense>) => {
      const existing = await getOne<Expense>(STORES.expenses, id);
      if (!existing) return null;
      const next: Expense = {
        ...existing,
        ...updates,
        updated_at: new Date().toISOString(),
      };
      await put(STORES.expenses, next);
      setExpenses((prev) => prev.map((e) => (e.id === id ? next : e)));
      return next;
    },
    [],
  );

  const deleteExpense = useCallback(async (id: string) => {
    await del(STORES.expenses, id);
    setExpenses((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const addMultipleExpenses = useCallback(
    async (
      inputs: Array<
        Omit<Expense, 'id' | 'created_at' | 'updated_at'> &
          Partial<Pick<Expense, 'created_at' | 'updated_at'>>
      >,
    ) => {
      const records = inputs.map(newExpense);
      await putMany(STORES.expenses, records);
      setExpenses((prev) => [...records, ...prev]);
      return records;
    },
    [],
  );

  return {
    expenses,
    loading,
    addExpense,
    updateExpense,
    deleteExpense,
    addMultipleExpenses,
    refetch: fetchExpenses,
  };
}
