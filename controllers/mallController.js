import Mall from "../models/Mall.js";
import Slot from "../models/Slot.js";
import { AppError } from "../middleware/errorHandler.js";

// Phase 1: Choose Mall -> list all malls
export const getMalls = async (req, res, next) => {
  try {
    const malls = await Mall.find().sort({ name: 1 });
    res.json(malls);
  } catch (err) {
    next(err);
  }
};

// Phase 1: See Available Parking -> Car / Bike / EV counts for one mall
// This is the "System checks MongoDB -> Available Slots -> Show Count" step
export const getMallAvailability = async (req, res, next) => {
  try {
    const { mallId } = req.params;
    const mall = await Mall.findById(mallId);
    if (!mall) throw new AppError("Mall not found", 404);

    const vehicleTypes = ["car", "bike", "ev"];
    const availability = {};

    for (const type of vehicleTypes) {
      const total = await Slot.countDocuments({ mall: mallId, vehicleType: type });
      const available = await Slot.countDocuments({
        mall: mallId,
        vehicleType: type,
        status: "AVAILABLE",
      });
      // Case 18: Mall Full -> available comes back 0, frontend shows "Parking Full"
      availability[type] = { total, available };
    }

    res.json({ mall, availability });
  } catch (err) {
    next(err);
  }
};
