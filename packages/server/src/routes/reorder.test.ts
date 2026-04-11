import { describe, it, expect } from 'vitest';

/**
 * Tests for the reorder algorithm used in profiles.ts and groups.ts.
 * Extracted as a pure function to verify stable ordering.
 */

interface Orderable {
  id: string;
  sortOrder?: number;
}

function applyReorder(items: Orderable[], submittedIds: string[]): Orderable[] {
  const submittedSet = new Set(submittedIds);
  const result = items.map((item) => ({ ...item }));

  let order = 0;
  for (const id of submittedIds) {
    const item = result.find((i) => i.id === id);
    if (item) {
      item.sortOrder = order++;
    }
  }
  const remaining = result
    .filter((i) => !submittedSet.has(i.id))
    .sort((a, b) => (a.sortOrder ?? Infinity) - (b.sortOrder ?? Infinity));
  for (const item of remaining) {
    item.sortOrder = order++;
  }

  return result;
}

describe('reorder algorithm', () => {
  it('assigns sequential sort order to submitted IDs', () => {
    const items = [
      { id: 'a', sortOrder: 0 },
      { id: 'b', sortOrder: 1 },
      { id: 'c', sortOrder: 2 },
    ];
    const result = applyReorder(items, ['c', 'a', 'b']);
    expect(result.find((i) => i.id === 'c')!.sortOrder).toBe(0);
    expect(result.find((i) => i.id === 'a')!.sortOrder).toBe(1);
    expect(result.find((i) => i.id === 'b')!.sortOrder).toBe(2);
  });

  it('appends unsubmitted items after submitted ones', () => {
    const items = [
      { id: 'a', sortOrder: 0 },
      { id: 'b', sortOrder: 1 },
      { id: 'c', sortOrder: 2 },
      { id: 'd', sortOrder: 3 },
    ];
    // Only reorder a and c (b and d are hidden by search filter)
    const result = applyReorder(items, ['c', 'a']);
    expect(result.find((i) => i.id === 'c')!.sortOrder).toBe(0);
    expect(result.find((i) => i.id === 'a')!.sortOrder).toBe(1);
    expect(result.find((i) => i.id === 'b')!.sortOrder).toBe(2);
    expect(result.find((i) => i.id === 'd')!.sortOrder).toBe(3);
  });

  it('produces no duplicate sort orders', () => {
    const items = [
      { id: 'a', sortOrder: 0 },
      { id: 'b', sortOrder: 1 },
      { id: 'c', sortOrder: 2 },
    ];
    const result = applyReorder(items, ['b']);
    const orders = result.map((i) => i.sortOrder);
    expect(new Set(orders).size).toBe(orders.length);
  });

  it('handles items with no existing sortOrder', () => {
    const items = [
      { id: 'a' },
      { id: 'b' },
      { id: 'c' },
    ];
    const result = applyReorder(items, ['c', 'b', 'a']);
    expect(result.find((i) => i.id === 'c')!.sortOrder).toBe(0);
    expect(result.find((i) => i.id === 'b')!.sortOrder).toBe(1);
    expect(result.find((i) => i.id === 'a')!.sortOrder).toBe(2);
  });

  it('preserves relative order of unsubmitted items', () => {
    const items = [
      { id: 'a', sortOrder: 0 },
      { id: 'b', sortOrder: 1 },
      { id: 'c', sortOrder: 2 },
      { id: 'd', sortOrder: 3 },
    ];
    // Submit only d — a, b, c should keep their relative order
    const result = applyReorder(items, ['d']);
    const remaining = result
      .filter((i) => ['a', 'b', 'c'].includes(i.id))
      .sort((a, b) => a.sortOrder! - b.sortOrder!);
    expect(remaining.map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });
});
