import Booking from "../models/Booking.js";
import { AppError } from "../middleware/errorHandler.js";

export const resolveAttendantQrData = async ({ bookingModel = Booking, qrToken }) => {
  if (!qrToken) throw new AppError("qrToken is required", 400);

  let bookingDoc = await bookingModel.findOne({ qrToken });

  if (bookingDoc?.populate && typeof bookingDoc.populate === "function") {
    bookingDoc = await bookingDoc.populate("mall");
  }

  if (bookingDoc?.populate && typeof bookingDoc.populate === "function") {
    bookingDoc = await bookingDoc.populate("slot");
  }

  if (!bookingDoc) throw new AppError("Booking Not Found", 404);

  return {
    booking: bookingDoc,
    vehicleNumber: bookingDoc.vehicleNumber,
    message: "QR resolved successfully",
  };
};

export const resolveAttendantQr = async (req, res, next) => {
  try {
    const result = await resolveAttendantQrData({ qrToken: req.body.qrToken });
    res.json(result);
  } catch (err) {
    next(err);
  }
};
