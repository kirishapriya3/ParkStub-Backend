import Booking from "../models/Booking.js";
import Slot from "../models/Slot.js";
import Mall from "../models/Mall.js";
import { AppError } from "../middleware/errorHandler.js";
import { calculateFinalFee } from "../utils/pricing.js";

// Phase 5: Attendant scans QR at entry. Every check from the spec happens here,
// in order, each with its own rejection reason:
//   Booking Exists? -> Payment Done? -> Already Used? -> Expired? -> Correct Vehicle?
export const scanEntry = async (req, res, next) => {
  try {
    const { qrToken, vehicleNumber } = req.body;
    if (!qrToken) throw new AppError("qrToken is required", 400);

    const booking = await Booking.findOne({ qrToken }).populate("slot").populate("mall");

    // Case 6 / Case 19: Fake QR or wrong QR scanned -> booking not found
    if (!booking) {
      throw new AppError("Booking Not Found", 404);
    }

    // Case 5: already scanned in and currently parked -> reject re-entry on same QR
    if (booking.status === "ACTIVE") {
      throw new AppError("QR Already Used - vehicle is already inside", 409);
    }
    if (["COMPLETED", "CANCELLED", "RELEASED", "EXPIRED"].includes(booking.status)) {
      throw new AppError(`QR Already Used or invalid (status: ${booking.status})`, 409);
    }
    if (booking.status === "HELD") {
      throw new AppError("Payment Not Done - booking is still unpaid", 402);
    }

    // Case 4: Booking Expired -> booked but never arrived within the no-show window
    if (booking.status === "BOOKED" && booking.noShowExpiresAt && booking.noShowExpiresAt < new Date()) {
      booking.status = "EXPIRED";
      await booking.save();
      await Slot.findByIdAndUpdate(booking.slot._id, { status: "AVAILABLE", currentBooking: null });
      throw new AppError("Booking Expired", 410);
    }

    // Case 7: Wrong Vehicle Number
    if (vehicleNumber && vehicleNumber.toUpperCase().trim() !== booking.vehicleNumber) {
      throw new AppError(
        `Vehicle mismatch: booking is for ${booking.vehicleNumber}, scanned ${vehicleNumber}`,
        409
      );
    }

    // All checks passed -> Assign Slot / Entry Time / Status ACTIVE / Barrier Opens
    booking.status = "ACTIVE";
    booking.entryTime = new Date();
    booking.usedAt = new Date();
    await booking.save();
    await Slot.findByIdAndUpdate(booking.slot._id, { status: "ACTIVE" });

    res.json({ booking, barrier: "OPEN" });
  } catch (err) {
    next(err);
  }
};

// Phase 7: Attendant scans QR at exit -> calculate duration & any overstay fee
export const scanExit = async (req, res, next) => {
  try {
    const { qrToken } = req.body;
    const booking = await Booking.findOne({ qrToken }).populate("slot").populate("mall");

    if (!booking) throw new AppError("Booking Not Found", 404);

    if (booking.status === "PAYMENT_PENDING") {
      return res.json({
        booking,
        barrier: "HOLD",
        actualHours: booking.entryTime ? Math.ceil((new Date() - booking.entryTime) / (1000 * 60 * 60)) : 0,
        additionalFee: booking.additionalFee || 0,
        message: "Additional payment required before barrier opens",
      });
    }

    const canUseExitFlow = booking.entryTime && ["ACTIVE", "BOOKED", "EXPIRED"].includes(booking.status);
    if (!canUseExitFlow) {
      throw new AppError(`Cannot exit a booking with status ${booking.status}`, 400);
    }

    if (["BOOKED", "EXPIRED"].includes(booking.status) && booking.entryTime) {
      booking.status = "ACTIVE";
    }

    const exitTime = new Date();
    const hourlyRate = booking.mall.rates[booking.vehicleType];
    const { roundedActualHours, additionalFee, refund } = calculateFinalFee({
      hourlyRate,
      plannedDurationHours: booking.plannedDurationHours,
      entryTime: booking.entryTime,
      exitTime,
    });

    booking.exitTime = exitTime;

    if (additionalFee > 0) {
      booking.additionalFee = additionalFee;
      booking.status = "PAYMENT_PENDING";
      await booking.save();
      return res.json({
        booking,
        barrier: "HOLD",
        actualHours: roundedActualHours,
        additionalFee,
        refund,
        message: "Additional payment required before barrier opens",
      });
    }

    booking.status = "COMPLETED";
    booking.additionalFee = 0;
    await booking.save();
    await Slot.findByIdAndUpdate(booking.slot._id, { status: "AVAILABLE", currentBooking: null });

    res.json({ booking, barrier: "OPEN", actualHours: roundedActualHours, additionalFee: 0, refund });
  } catch (err) {
    next(err);
  }
};

// Case 11: Scanner Offline -> client stores scans locally and replays them here once
// connectivity returns. Each item is processed with the same rules as live scans, and
// bad/duplicate entries are reported back individually instead of failing the whole batch.
export const syncOfflineScans = async (req, res, next) => {
  try {
    const { scans } = req.body; // [{ qrToken, type: 'entry' | 'exit', scannedAt }]
    if (!Array.isArray(scans)) throw new AppError("scans must be an array", 400);

    const results = [];
    for (const scan of scans) {
      try {
        const fakeReq = { body: { qrToken: scan.qrToken, vehicleNumber: scan.vehicleNumber } };
        const fakeRes = { json: (data) => results.push({ ...scan, ok: true, data }) };
        if (scan.type === "entry") {
          await scanEntry(fakeReq, fakeRes, (e) => {
            throw e;
          });
        } else {
          await scanExit(fakeReq, fakeRes, (e) => {
            throw e;
          });
        }
      } catch (err) {
        results.push({ ...scan, ok: false, error: err.message });
      }
    }
    res.json({ results });
  } catch (err) {
    next(err);
  }
};
