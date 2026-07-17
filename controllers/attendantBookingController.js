import Slot from "../models/Slot.js";
import Mall from "../models/Mall.js";
import Booking from "../models/Booking.js";
import { AppError } from "../middleware/errorHandler.js";
import { estimateAmount } from "../utils/pricing.js";
import { isValidVehicleNumber, normalizeVehicleNumber } from "../utils/vehicleNumber.js";
import { buildAttendantBookingState } from "../utils/attendantBooking.js";

const HOLD_MINUTES = Number(process.env.HOLD_MINUTES || 5);
const NO_SHOW_MINUTES = Number(process.env.NO_SHOW_MINUTES || 30);

export const createAttendantBooking = async (req, res, next) => {
  try {
    const {
      mallId,
      vehicleType,
      bookingDate,
      estimatedArrival,
      vehicleNumber,
      plannedDurationHours = 2,
    } = req.body;

    if (!mallId || !vehicleType || !bookingDate || !estimatedArrival || !vehicleNumber) {
      throw new AppError("Missing required booking fields", 400);
    }

    const normalizedVehicleNumber = normalizeVehicleNumber(vehicleNumber);
    if (!isValidVehicleNumber(normalizedVehicleNumber)) {
      throw new AppError("Vehicle number must follow the format AA11BB1234", 400);
    }

    const mall = await Mall.findById(mallId);
    if (!mall) throw new AppError("Mall not found", 404);

    const slot = await Slot.findOneAndUpdate(
      { mall: mallId, vehicleType, status: "AVAILABLE" },
      { $set: { status: "BOOKED" } },
      { new: true, sort: { slotNumber: 1 } }
    );

    if (!slot) {
      throw new AppError("Parking Full", 409);
    }

    const now = new Date();
    const hourlyRate = mall.rates[vehicleType];
    const amountEstimated = estimateAmount(hourlyRate, plannedDurationHours);
    const bookingState = buildAttendantBookingState({
      now,
      amountEstimated,
      holdMinutes: HOLD_MINUTES,
      noShowMinutes: NO_SHOW_MINUTES,
    });

    const booking = await Booking.create({
      user: req.user?._id || null,
      mall: mallId,
      slot: slot._id,
      vehicleType,
      vehicleNumber: normalizedVehicleNumber,
      bookingDate,
      estimatedArrival,
      plannedDurationHours,
      holdExpiresAt: bookingState.holdExpiresAt,
      noShowExpiresAt: bookingState.noShowExpiresAt,
      amountEstimated,
      amountPaid: bookingState.amountPaid,
      status: bookingState.status,
    });

    slot.currentBooking = booking._id;
    await slot.save();

    res.status(201).json({ booking, holdMinutes: HOLD_MINUTES });
  } catch (err) {
    next(err);
  }
};
