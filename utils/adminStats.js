export const buildAvailabilityByMall = (rows = []) => {
  const grouped = new Map();

  rows.forEach((row) => {
    const mallName = row.mallName || 'Unknown mall';
    if (!grouped.has(mallName)) {
      grouped.set(mallName, []);
    }

    grouped.get(mallName).push({
      vehicleType: row.vehicleType?.toUpperCase() || '',
      available: row.available,
      total: row.total,
    });
  });

  return Array.from(grouped.entries()).map(([mallName, vehicles]) => ({
    mallName,
    vehicles: vehicles.sort((a, b) => a.vehicleType.localeCompare(b.vehicleType)),
  }));
};
