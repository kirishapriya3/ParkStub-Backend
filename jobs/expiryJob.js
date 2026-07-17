import cron from "node-cron";
import Booking from "../models/Booking.js";
import Slot from "../models/Slot.js";

// Case 3: Payment Timeout -> a HELD booking whose 5-minute window passed with no
// payment gets released automatically, even if the user just closed the tab.
const releaseExpiredHolds = async () => {
  const now = new Date();
  const expired = await Booking.find({ status: "HELD", holdExpiresAt: { $lt: now } });
  for (const booking of expired) {
    booking.status = "EXPIRED";
    await booking.save();
    await Slot.findByIdAndUpdate(booking.slot, { status: "AVAILABLE", currentBooking: null });
  }
  if (expired.length) console.log(`[expiryJob] released ${expired.length} expired hold(s)`);
};

// Case 4: Booking Expired -> BOOKED but never arrived within the no-show window
const releaseNoShows = async () => {
  const now = new Date();
  const noShows = await Booking.find({
    status: "BOOKED",
    noShowExpiresAt: { $lt: now },
    entryTime: { $exists: false },
    usedAt: { $exists: false },
  });
  for (const booking of noShows) {
    booking.status = "EXPIRED";
    await booking.save();
    await Slot.findByIdAndUpdate(booking.slot, { status: "AVAILABLE", currentBooking: null });
  }
  if (noShows.length) console.log(`[expiryJob] released ${noShows.length} no-show booking(s)`);
};

export const startExpiryJob = () => {
  // Runs every minute - fine-grained enough for a 5-minute hold window
  cron.schedule("* * * * *", async () => {
    try {
      await releaseExpiredHolds();
      await releaseNoShows();
    } catch (err) {
      console.error("[expiryJob] error:", err.message);
    }
  });
  console.log("Expiry cron job scheduled (runs every minute)");
};
