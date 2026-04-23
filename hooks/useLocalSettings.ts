'use client';

import { useCallback, useEffect, useState } from 'react';
import { STORES, getAll, put, type SettingsRecord } from '@/lib/db/idb';

export interface Settings {
  family_members: string[];
  default_ratio: Record<string, number>;
}

const DEFAULTS: Settings = {
  family_members: ['You', 'Partner'],
  default_ratio: { You: 50, Partner: 50 },
};

function rowsToSettings(rows: SettingsRecord[]): Settings {
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const parse = <T,>(key: string, fallback: T): T => {
    const raw = map.get(key);
    if (!raw) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  };
  return {
    family_members: parse('family_members', DEFAULTS.family_members),
    default_ratio: parse('default_ratio', DEFAULTS.default_ratio),
  };
}

export function useLocalSettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [loading, setLoading] = useState(true);

  const fetchSettings = useCallback(async () => {
    try {
      const rows = await getAll<SettingsRecord>(STORES.settings);
      setSettings(rowsToSettings(rows));
    } catch (error) {
      console.error('Error fetching settings:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const updateSettings = useCallback(async (updates: Partial<Settings>) => {
    const now = new Date().toISOString();
    const writes: SettingsRecord[] = Object.entries(updates).map(
      ([key, value]) => ({ key, value: JSON.stringify(value), updated_at: now }),
    );
    for (const w of writes) await put(STORES.settings, w);
    setSettings((prev) => ({ ...prev, ...updates }));
  }, []);

  return {
    settings,
    loading,
    updateSettings,
    refetch: fetchSettings,
  };
}
