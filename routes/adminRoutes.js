import express from "express";
import { getStuckVehicles, manualExit, getDashboardStats } from "../controllers/adminController.js";

const router = express.Router();

router.get("/stuck-vehicles", getStuckVehicles); // Case 15
router.post("/bookings/:id/manual-exit", manualExit); // Case 16
router.get("/stats", getDashboardStats);

export default router;
