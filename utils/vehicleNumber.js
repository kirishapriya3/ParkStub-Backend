export const VEHICLE_NUMBER_PATTERN = /^[A-Z]{2}\d{2}[A-Z]{2}\d{4}$/;

export const normalizeVehicleNumber = (value = "") => value.toString().trim().toUpperCase();

export const isValidVehicleNumber = (value = "") => {
  const normalized = normalizeVehicleNumber(value);
  return VEHICLE_NUMBER_PATTERN.test(normalized);
};
