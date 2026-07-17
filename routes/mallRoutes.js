import express from "express";
import { getMalls, getMallAvailability } from "../controllers/mallController.js";

const router = express.Router();

router.get("/", getMalls);
router.get("/:mallId/availability", getMallAvailability);

export default router;
