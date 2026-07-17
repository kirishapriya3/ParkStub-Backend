export const buildBookingHistoryFilter = ({ userId, now = new Date(), extraFilters = {} }) => {
  const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  return {
    user: userId,
    createdAt: { $gte: twentyFourHoursAgo },
    ...extraFilters,
  };
};

export const getBookingDisplayStatus = (booking, now = new Date()) => {
  if (booking.status === 'EXPIRED' || booking.status === 'CANCELLED' || booking.status === 'COMPLETED') {
    return booking.status;
  }

  if (booking.status === 'BOOKED' && !booking.entryTime && !booking.usedAt) {
    const noShowExpiresAt = booking.noShowExpiresAt ? new Date(booking.noShowExpiresAt) : null;
    if (noShowExpiresAt && noShowExpiresAt < now) {
      return 'EXPIRED';
    }
  }

  return booking.status;
};
