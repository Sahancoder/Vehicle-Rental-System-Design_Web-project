import { describe, expect, it } from 'vitest';
import { recentUtcMonths } from '../../../apps/backend/src/modules/admin/admin.dashboard.js';
import { parseMaintenanceRange } from '../../../apps/backend/src/modules/admin/admin.maintenance.js';

describe('Admin date helpers', () => {
  it('returns six contiguous UTC month windows across a year boundary', () => {
    const months = recentUtcMonths(new Date('2026-01-15T10:30:00Z'));
    expect(months.map(({ month }) => month)).toEqual([
      '2025-08',
      '2025-09',
      '2025-10',
      '2025-11',
      '2025-12',
      '2026-01',
    ]);
    expect(months[0].start.toISOString()).toBe('2025-08-01T00:00:00.000Z');
    expect(months[5].end.toISOString()).toBe('2026-02-01T00:00:00.000Z');
    for (let index = 1; index < months.length; index++) {
      expect(months[index].start).toEqual(months[index - 1].end);
    }
  });

  it('accepts ISO dates and normalizes explicit offsets', () => {
    expect(parseMaintenanceRange('2028-02-29', '2028-03-01T08:00:00+05:30')).toEqual({
      startDate: new Date('2028-02-29T00:00:00Z'),
      endDate: new Date('2028-03-01T02:30:00Z'),
    });
  });

  it.each([
    ['2026-02-30', '2026-03-04'],
    ['2026-05-01T24:00:00Z', '2026-05-03'],
    ['2026-05-01', '2026-05-01'],
    ['2026-05-03', '2026-05-01'],
    ['yesterday', 'tomorrow'],
  ])('rejects an invalid maintenance range from %s to %s', (start, end) => {
    expect(() => parseMaintenanceRange(start, end)).toThrow('Maintenance start and end');
  });
});
