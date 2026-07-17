import express from "express";
import { scanEntry, scanExit, syncOfflineScans } from "../controllers/attendantController.js";
import { createAttendantBooking } from "../controllers/attendantBookingController.js";
import { resolveAttendantQr } from "../controllers/attendantQrController.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

router.post("/scan-entry", scanEntry);
router.post("/scan-exit", scanExit);
router.post("/resolve-qr", resolveAttendantQr);
router.post("/book", protect, createAttendantBooking);
router.post("/sync-offline", syncOfflineScans); // Case 11

export default router;
