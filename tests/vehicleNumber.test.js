import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidVehicleNumber, normalizeVehicleNumber } from '../utils/vehicleNumber.js';

test('accepts vehicle numbers in the AB12CD1234 format', () => {
  assert.equal(isValidVehicleNumber('AB12CD1234'), true);
  assert.equal(isValidVehicleNumber(' ab12cd1234 '), true);
});

test('rejects vehicle numbers that do not match the pattern', () => {
  assert.equal(isValidVehicleNumber('ABC12D1234'), false);
  assert.equal(isValidVehicleNumber('AB1CD123'), false);
});

test('normalizes vehicle numbers to uppercase without spaces', () => {
  assert.equal(normalizeVehicleNumber(' ab12cd1234 '), 'AB12CD1234');
});
