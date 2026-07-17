import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBookingHistoryFilter, getBookingDisplayStatus } from '../utils/bookingHistory.js';

test('buildBookingHistoryFilter keeps bookings from the last 24 hours by default', () => {
  const now = new Date('2026-07-16T12:00:00.000Z');
  const filter = buildBookingHistoryFilter({ userId: 'user-1', now });

  assert.deepEqual(filter, {
    user: 'user-1',
    createdAt: { $gte: new Date('2026-07-15T12:00:00.000Z') },
  });
});

test('buildBookingHistoryFilter can include extra status filters', () => {
  const now = new Date('2026-07-16T12:00:00.000Z');
  const filter = buildBookingHistoryFilter({
    userId: 'user-1',
    now,
    extraFilters: { status: { $in: ['BOOKED', 'ACTIVE'] } },
  });

  assert.deepEqual(filter, {
    user: 'user-1',
    createdAt: { $gte: new Date('2026-07-15T12:00:00.000Z') },
    status: { $in: ['BOOKED', 'ACTIVE'] },
  });
});

test('marks overdue bookings as expired in the user history view', () => {
  const now = new Date('2026-07-16T12:00:00.000Z');
  const booking = {
    status: 'BOOKED',
    estimatedArrival: new Date('2026-07-16T11:30:00.000Z'),
    noShowExpiresAt: new Date('2026-07-16T11:30:00.000Z'),
    entryTime: null,
    usedAt: null,
  };

  assert.equal(getBookingDisplayStatus(booking, now), 'EXPIRED');
});
