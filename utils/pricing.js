// Centralised pricing so the "extra charge on overstay" rule (Case 8/9) lives in one place.
export const estimateAmount = (hourlyRate, plannedDurationHours) => {
  return Math.round(hourlyRate * plannedDurationHours);
};

// Case 8: stayed longer than paid -> extra fee for the difference (rounded up to next hour)
// Case 9: stayed less than paid -> business rule = NO REFUND (most parking apps don't refund
// partial time; flip REFUND_ON_EARLY_EXIT to true if you want the opposite policy)
const REFUND_ON_EARLY_EXIT = false;

export const calculateFinalFee = ({ hourlyRate, plannedDurationHours, entryTime, exitTime }) => {
  const actualMs = exitTime - entryTime;
  const actualHours = Math.max(0, actualMs / (1000 * 60 * 60));
  const roundedActualHours = Math.ceil(actualHours);

  const extraHours = Math.max(0, roundedActualHours - plannedDurationHours);
  const additionalFee = extraHours * hourlyRate;

  let refund = 0;
  if (REFUND_ON_EARLY_EXIT && roundedActualHours < plannedDurationHours) {
    const unusedHours = plannedDurationHours - roundedActualHours;
    refund = unusedHours * hourlyRate;
  }

  return {
    actualHours: Number(actualHours.toFixed(2)),
    roundedActualHours,
    extraHours,
    additionalFee,
    refund,
  };
};
