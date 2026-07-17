import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";

const bookingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    mall: { type: mongoose.Schema.Types.ObjectId, ref: "Mall", required: true },
    slot: { type: mongoose.Schema.Types.ObjectId, ref: "Slot", required: true },
    vehicleType: { type: String, enum: ["car", "bike", "ev"], required: true },
    vehicleNumber: { type: String, required: true, uppercase: true, trim: true },

    bookingDate: { type: Date, required: true },
    estimatedArrival: { type: Date, required: true },
    plannedDurationHours: { type: Number, required: true, default: 2 },

    // Case 6 (fake QR) relies on this being unguessable; Case 5/19 rely on scanning it server-side only
    qrToken: { type: String, default: () => uuidv4(), unique: true },

    status: {
      type: String,
      enum: [
        "HELD",
        "BOOKED",
        "ACTIVE",
        "PAYMENT_PENDING",
        "COMPLETED",
        "EXPIRED",
        "CANCELLED",
        "RELEASED",
      ],
      default: "HELD",
    },

    // Phase 3: hold expires in HOLD_MINUTES unless payment succeeds first (Case 2 & 3)
    holdExpiresAt: { type: Date, required: true },
    // Phase 4/Case 4: a BOOKED slot with no scan-in by this time is a no-show
    noShowExpiresAt: { type: Date },

    amountEstimated: { type: Number, required: true },
    amountPaid: { type: Number, default: 0 },
    additionalFee: { type: Number, default: 0 },

    entryTime: { type: Date },
    exitTime: { type: Date },

    usedAt: { type: Date }, // set on entry scan, checked to reject re-use (Case 5)
    cancelledAt: { type: Date },
  },
  { timestamps: true }
);

bookingSchema.index({ vehicleNumber: 1 });

export default mongoose.model("Booking", bookingSchema);
