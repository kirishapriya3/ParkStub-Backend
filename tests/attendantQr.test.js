import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAttendantQrData } from '../controllers/attendantQrController.js';

test('resolveAttendantQrData returns the booking and vehicle number for a valid QR token', async () => {
  const booking = {
    _id: 'booking-1',
    qrToken: 'token-123',
    vehicleNumber: 'TN01AB1234',
    status: 'BOOKED',
  };

  const bookingModel = {
    findOne: async () => ({
      populate: async () => ({
        populate: async () => booking,
      }),
    }),
  };

  const result = await resolveAttendantQrData({ bookingModel, qrToken: 'token-123' });

  assert.equal(result.vehicleNumber, 'TN01AB1234');
  assert.equal(result.booking._id, 'booking-1');
  assert.equal(result.message, 'QR resolved successfully');
});
