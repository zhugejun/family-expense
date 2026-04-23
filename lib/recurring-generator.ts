'use client';

import type { Expense } from '@/lib/calculations';
import { STORES, getAll, put, uuid } from '@/lib/db/idb';
import {
  calculateNextDueDate,
  isRecurringDue,
  isRecurringExpired,
  type RecurringExpense,
} from '@/lib/recurring-utils';

export interface GenerateResult {
  generated: number;
  updated: number;
  deactivated: number;
}

export async function generateDueRecurringExpenses(): Promise<GenerateResult> {
  const all = await getAll<RecurringExpense>(STORES.recurring);
  let generated = 0;
  let updated = 0;
  let deactivated = 0;

  for (const rec of all) {
    if (!rec.is_active || !rec.auto_create) continue;
    if (!isRecurringDue(rec.next_due_date)) continue;

    if (isRecurringExpired(rec.next_due_date, rec.end_date)) {
      await put(STORES.recurring, {
        ...rec,
        is_active: false,
        updated_at: new Date().toISOString(),
      });
      deactivated += 1;
      continue;
    }

    const now = new Date().toISOString();
    const expense: Expense = {
      id: uuid(),
      name: rec.name,
      price: rec.amount,
      quantity: 1,
      category: rec.category,
      split: rec.split,
      split_ratio: rec.split_ratio,
      source: 'manual',
      recurring_expense_id: rec.id,
      created_at: now,
      updated_at: now,
    };
    await put(STORES.expenses, expense);
    generated += 1;

    const nextDue = calculateNextDueDate(
      new Date(rec.next_due_date),
      rec.frequency,
    );
    await put(STORES.recurring, {
      ...rec,
      next_due_date: nextDue.toISOString().split('T')[0],
      updated_at: now,
    });
    updated += 1;
  }

  return { generated, updated, deactivated };
}
