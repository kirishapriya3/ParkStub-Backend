import express from "express";
import { payForBooking, paymentWebhook, payOverstayFee } from "../controllers/paymentController.js";

const router = express.Router();

router.post("/pay", payForBooking);
router.post("/webhook", paymentWebhook); // Case 13
router.post("/overstay", payOverstayFee); // Phase 7 extra fee

export default router;
