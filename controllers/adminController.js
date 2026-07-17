import Booking from "../models/Booking.js";
import Slot from "../models/Slot.js";
import Mall from "../models/Mall.js";
import { AppError } from "../middleware/errorHandler.js";
import { buildAvailabilityByMall } from "../utils/adminStats.js";

// Case 15: Vehicle Never Leaves -> flag anything ACTIVE for longer than a threshold
export const getStuckVehicles = async (req, res, next) => {
  try {
    const thresholdHours = Number(req.query.hours || 12);
    const cutoff = new Date(Date.now() - thresholdHours * 60 * 60 * 1000);
    const stuck = await Booking.find({ status: "ACTIVE", entryTime: { $lte: cutoff } })
      .populate("mall")
      .populate("slot");
    res.json(stuck);
  } catch (err) {
    next(err);
  }
};

// Case 16: Vehicle Leaves Without Scan -> admin manually closes out the booking
export const manualExit = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id).populate("mall");
    if (!booking) throw new AppError("Booking not found", 404);
    if (booking.status !== "ACTIVE") {
      throw new AppError(`Cannot manually exit a booking with status ${booking.status}`, 400);
    }

    booking.exitTime = new Date();
    booking.status = "COMPLETED";
    await booking.save();
    await Slot.findByIdAndUpdate(booking.slot, { status: "AVAILABLE", currentBooking: null });

    res.json({ booking, note: "Closed via manual admin override" });
  } catch (err) {
    next(err);
  }
};

export const getDashboardStats = async (req, res, next) => {
  try {
    const [held, booked, active, completedToday] = await Promise.all([
      Booking.countDocuments({ status: "HELD" }),
      Booking.countDocuments({ status: "BOOKED" }),
      Booking.countDocuments({ status: "ACTIVE" }),
      Booking.countDocuments({
        status: "COMPLETED",
        updatedAt: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) },
      }),
    ]);
    const slotCounts = await Slot.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    const availabilityRows = await Slot.aggregate([
      { $group: { _id: { mall: "$mall", vehicleType: "$vehicleType" }, total: { $sum: 1 }, available: { $sum: { $cond: [{ $eq: ["$status", "AVAILABLE"] }, 1, 0] } } } },
      { $lookup: { from: "malls", localField: "_id.mall", foreignField: "_id", as: "mallInfo" } },
      { $unwind: "$mallInfo" },
      {
        $project: {
          mallName: "$mallInfo.name",
          vehicleType: "$_id.vehicleType",
          available: 1,
          total: 1,
          _id: 0,
        },
      },
    ]);

    const availabilityByMall = buildAvailabilityByMall(availabilityRows);

    res.json({ held, booked, active, completedToday, slotCounts, availabilityByMall });
  } catch (err) {
    next(err);
  }
};
