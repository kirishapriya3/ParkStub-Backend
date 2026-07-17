import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAttendantBookingState } from '../utils/attendantBooking.js';

test('buildAttendantBookingState marks attendant-created bookings as booked with a no-show window', () => {
  const now = new Date('2026-07-17T12:00:00.000Z');
  const state = buildAttendantBookingState({ now, amountEstimated: 120, holdMinutes: 5 });

  assert.equal(state.status, 'BOOKED');
  assert.equal(state.amountPaid, 120);
  assert.equal(state.noShowExpiresAt.toISOString(), '2026-07-17T12:30:00.000Z');
  assert.equal(state.holdExpiresAt.toISOString(), '2026-07-17T12:05:00.000Z');
});
