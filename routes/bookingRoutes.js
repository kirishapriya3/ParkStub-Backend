import express from "express";
import {
  holdSlot,
  getBooking,
  getMyBookings,
  searchByVehicleNumber,
  cancelBooking,
} from "../controllers/bookingController.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

router.post("/hold", protect, holdSlot);
router.get("/search", protect, searchByVehicleNumber); // Case 10: lost phone
router.get("/me", protect, getMyBookings);
router.get("/:id", protect, getBooking);
router.post("/:id/cancel", protect, cancelBooking); // Case 12

export default router;
