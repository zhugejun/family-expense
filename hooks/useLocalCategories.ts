'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  STORES,
  del,
  getAll,
  put,
  type CategoryRecord,
} from '@/lib/db/idb';

export function useLocalCategories() {
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCategories = useCallback(async () => {
    try {
      const rows = await getAll<CategoryRecord>(STORES.categories);
      setCategories(rows.map((r) => r.name).sort());
    } catch (error) {
      console.error('Error fetching categories:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const addCategory = useCallback(async (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    await put<CategoryRecord>(STORES.categories, {
      name: trimmed,
      created_at: new Date().toISOString(),
    });
    setCategories((prev) =>
      prev.includes(trimmed) ? prev : [...prev, trimmed].sort(),
    );
  }, []);

  const updateCategory = useCallback(
    async (oldName: string, newName: string) => {
      const trimmed = newName.trim();
      if (!trimmed || trimmed === oldName) return;
      await del(STORES.categories, oldName);
      await put<CategoryRecord>(STORES.categories, {
        name: trimmed,
        created_at: new Date().toISOString(),
      });
      setCategories((prev) =>
        prev.map((c) => (c === oldName ? trimmed : c)).sort(),
      );
    },
    [],
  );

  const deleteCategory = useCallback(async (name: string) => {
    await del(STORES.categories, name);
    setCategories((prev) => prev.filter((c) => c !== name));
  }, []);

  return {
    categories,
    loading,
    addCategory,
    updateCategory,
    deleteCategory,
    refetch: fetchCategories,
  };
}
