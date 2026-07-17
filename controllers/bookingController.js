import mongoose from "mongoose";
import Slot from "../models/Slot.js";
import Mall from "../models/Mall.js";
import Booking from "../models/Booking.js";
import { AppError } from "../middleware/errorHandler.js";
import { estimateAmount } from "../utils/pricing.js";
import { getBookingDisplayStatus } from "../utils/bookingHistory.js";
import { isValidVehicleNumber, normalizeVehicleNumber } from "../utils/vehicleNumber.js";

const HOLD_MINUTES = Number(process.env.HOLD_MINUTES || 5);
const NO_SHOW_MINUTES = Number(process.env.NO_SHOW_MINUTES || 30);

// Phase 2 + Phase 3: Choose Vehicle/Date/Arrival/Vehicle Number -> Hold Slot for 5 minutes.
// Case 14 (two users want the last slot) is solved right here: findOneAndUpdate with the
// filter { status: "AVAILABLE" } is a single atomic Mongo operation, so when two requests
// race for the same last slot, only one of them can flip it from AVAILABLE -> HELD. The
// loser's query simply matches zero documents and gets "Parking Full".
export const holdSlot = async (req, res, next) => {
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
      { $set: { status: "HELD" } },
      { new: true, sort: { slotNumber: 1 } }
    );

    // Case 18 / Case 14 (loser side): nothing matched -> no slot to give this user
    if (!slot) {
      throw new AppError("Parking Full", 409);
    }

    const now = new Date();
    const holdExpiresAt = new Date(now.getTime() + HOLD_MINUTES * 60 * 1000);
    const hourlyRate = mall.rates[vehicleType];
    const amountEstimated = estimateAmount(hourlyRate, plannedDurationHours);

    const booking = await Booking.create({
      user: req.user?._id || null,
      mall: mallId,
      slot: slot._id,
      vehicleType,
      vehicleNumber: normalizedVehicleNumber,
      bookingDate,
      estimatedArrival,
      plannedDurationHours,
      holdExpiresAt,
      amountEstimated,
      status: "HELD",
    });

    slot.currentBooking = booking._id;
    await slot.save();

    res.status(201).json({ booking, holdMinutes: HOLD_MINUTES });
  } catch (err) {
    next(err);
  }
};

// Shared helper: puts a slot back into circulation and marks the booking accordingly.
// Used by: Case 2 (payment failed), Case 3 (payment timeout / cron), Case 4 (no-show / cron)
export const releaseBooking = async (bookingId, newStatus) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) return null;
  if (["COMPLETED", "CANCELLED", "EXPIRED", "RELEASED"].includes(booking.status)) {
    return booking; // already terminal, nothing to do
  }
  booking.status = newStatus;
  await booking.save();
  await Slot.findByIdAndUpdate(booking.slot, { status: "AVAILABLE", currentBooking: null });
  return booking;
};

export const getBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id).populate("mall").populate("slot");
    if (!booking) throw new AppError("Booking not found", 404);
    res.json(booking);
  } catch (err) {
    next(err);
  }
};

export const getMyBookings = async (req, res, next) => {
  try {
    const bookings = await Booking.find({ user: req.user._id })
      .populate("mall")
      .populate("slot")
      .sort({ createdAt: -1 });

    const hydratedBookings = bookings.map((booking) => ({
      ...booking.toObject(),
      status: getBookingDisplayStatus(booking, new Date()),
    }));

    res.json(hydratedBookings);
  } catch (err) {
    next(err);
  }
};

// Case 10: Lost Phone -> search by vehicle number instead of the QR/booking id
export const searchByVehicleNumber = async (req, res, next) => {
  try {
    const { vehicleNumber } = req.query;
    if (!vehicleNumber) throw new AppError("vehicleNumber query param required", 400);
    const bookings = await Booking.find({
      user: req.user._id,
      vehicleNumber: vehicleNumber.toUpperCase().trim(),
      status: { $in: ["BOOKED", "ACTIVE", "PAYMENT_PENDING", "COMPLETED", "CANCELLED", "EXPIRED"] },
    })
      .populate("mall")
      .populate("slot")
      .sort({ createdAt: -1 });

    const hydratedBookings = bookings.map((booking) => ({
      ...booking.toObject(),
      status: getBookingDisplayStatus(booking, new Date()),
    }));

    res.json(hydratedBookings);
  } catch (err) {
    next(err);
  }
};

// Case 12: User Cancels -> refund (stub) + release slot, only allowed before entry
export const cancelBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) throw new AppError("Booking not found", 404);
    if (!["HELD", "BOOKED"].includes(booking.status)) {
      throw new AppError(`Cannot cancel a booking with status ${booking.status}`, 400);
    }

    booking.status = "CANCELLED";
    booking.cancelledAt = new Date();
    await booking.save();
    await Slot.findByIdAndUpdate(booking.slot, { status: "AVAILABLE", currentBooking: null });

    // Refund stub - in production this calls the payment gateway's refund API
    res.json({ booking, refunded: booking.amountPaid > 0, refundAmount: booking.amountPaid });
  } catch (err) {
    next(err);
  }
};
