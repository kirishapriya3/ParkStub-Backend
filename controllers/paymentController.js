import { v4 as uuidv4 } from "uuid";
import Booking from "../models/Booking.js";
import Payment from "../models/Payment.js";
import Slot from "../models/Slot.js";
import { AppError } from "../middleware/errorHandler.js";
import { releaseBooking } from "./bookingController.js";
import { generateQRDataUrl } from "../utils/qrGenerator.js";

const NO_SHOW_MINUTES = Number(process.env.NO_SHOW_MINUTES || 30);

// Phase 4: Pay -> Success/Fail.
// Case 17 (duplicate payment / double-click Pay): the client should send the SAME
// idempotencyKey on retry. We short-circuit here before ever touching the slot again.
export const payForBooking = async (req, res, next) => {
  try {
    const { bookingId, idempotencyKey, simulateFailure } = req.body;
    if (!bookingId) throw new AppError("bookingId is required", 400);

    const existingPayment = idempotencyKey
      ? await Payment.findOne({ idempotencyKey })
      : null;
    if (existingPayment) {
      // Payment already processed once - return the same result instead of charging again
      const booking = await Booking.findById(existingPayment.booking).populate("slot");
      return res.json({ booking, payment: existingPayment, duplicate: true });
    }

    const booking = await Booking.findById(bookingId).populate("mall");
    if (!booking) throw new AppError("Booking not found", 404);

    if (booking.status !== "HELD") {
      throw new AppError(`Cannot pay for a booking with status ${booking.status}`, 400);
    }

    // Case 3: the hold already expired (cron just hasn't swept it yet) -> reject payment
    if (booking.holdExpiresAt < new Date()) {
      await releaseBooking(booking._id, "EXPIRED");
      throw new AppError("Hold expired before payment was completed", 410);
    }

    const key = idempotencyKey || uuidv4();
    const transactionId = `TXN-${uuidv4()}`;

    // --- Simulated payment gateway call ---
    // Swap this block for a real gateway (Razorpay/Stripe) integration.
    const paymentSucceeded = !simulateFailure;

    const payment = await Payment.create({
      booking: booking._id,
      idempotencyKey: key,
      amount: booking.amountEstimated,
      status: paymentSucceeded ? "SUCCESS" : "FAILED",
      transactionId,
      purpose: "BOOKING",
    });

    if (!paymentSucceeded) {
      // Case 2: Payment Failed -> Release Slot automatically
      const released = await releaseBooking(booking._id, "RELEASED");
      return res.status(402).json({ booking: released, payment, message: "Payment failed" });
    }

    // Phase 4: Success -> Booking Created / Status BOOKED / QR Generated
    booking.status = "BOOKED";
    booking.amountPaid = booking.amountEstimated;
    booking.noShowExpiresAt = new Date(Date.now() + NO_SHOW_MINUTES * 60 * 1000);
    await booking.save();

    await Slot.findByIdAndUpdate(booking.slot, { status: "BOOKED" });

    const qrDataUrl = await generateQRDataUrl(booking.qrToken);

    res.json({ booking, payment, qrDataUrl });
  } catch (err) {
    next(err);
  }
};

// Case 13: Server Crash After Payment -> a webhook from the payment gateway is the
// source of truth. If the gateway says SUCCESS but our booking never made it to BOOKED
// (e.g. the process crashed right after Payment.create), this reconciles the state.
export const paymentWebhook = async (req, res, next) => {
  try {
    const { transactionId } = req.body;
    const payment = await Payment.findOne({ transactionId });
    if (!payment) throw new AppError("Unknown transaction", 404);

    const booking = await Booking.findById(payment.booking);
    if (!booking) throw new AppError("Booking missing for a verified payment", 500);

    if (payment.status === "SUCCESS" && booking.status === "HELD") {
      booking.status = "BOOKED";
      booking.amountPaid = payment.amount;
      booking.noShowExpiresAt = new Date(Date.now() + NO_SHOW_MINUTES * 60 * 1000);
      await booking.save();
      await Slot.findByIdAndUpdate(booking.slot, { status: "BOOKED" });
    }

    res.json({ reconciled: true, booking });
  } catch (err) {
    next(err);
  }
};

// Phase 7: pay the additional fee calculated at exit for overstaying (Case 8)
export const payOverstayFee = async (req, res, next) => {
  try {
    const { bookingId, idempotencyKey } = req.body;
    const booking = await Booking.findById(bookingId);
    if (!booking) throw new AppError("Booking not found", 404);
    if (booking.status !== "PAYMENT_PENDING") {
      throw new AppError("Booking has no pending overstay fee", 400);
    }

    const key = idempotencyKey || uuidv4();
    const existing = await Payment.findOne({ idempotencyKey: key });
    if (existing) {
      return res.json({ booking, payment: existing, duplicate: true });
    }

    const payment = await Payment.create({
      booking: booking._id,
      idempotencyKey: key,
      amount: booking.additionalFee,
      status: "SUCCESS",
      transactionId: `TXN-${uuidv4()}`,
      purpose: "OVERSTAY",
    });

    booking.amountPaid += booking.additionalFee;
    booking.status = "COMPLETED";
    await booking.save();
    await Slot.findByIdAndUpdate(booking.slot, { status: "AVAILABLE", currentBooking: null });

    res.json({ booking, payment });
  } catch (err) {
    next(err);
  }
};
