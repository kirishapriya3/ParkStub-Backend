export const buildAttendantBookingState = ({ now = new Date(), amountEstimated = 0, holdMinutes = 5, noShowMinutes = 30 }) => {
  const holdExpiresAt = new Date(now.getTime() + holdMinutes * 60 * 1000);
  const noShowExpiresAt = new Date(now.getTime() + noShowMinutes * 60 * 1000);

  return {
    status: 'BOOKED',
    amountPaid: amountEstimated,
    holdExpiresAt,
    noShowExpiresAt,
  };
};
