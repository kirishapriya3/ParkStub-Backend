import mongoose from "mongoose";

// One document per physical slot. Status is the single source of truth
// for the Database Status Flow in the spec:
// AVAILABLE -> HELD -> BOOKED -> ACTIVE -> PAYMENT_PENDING -> COMPLETED -> AVAILABLE
const slotSchema = new mongoose.Schema(
  {
    mall: { type: mongoose.Schema.Types.ObjectId, ref: "Mall", required: true },
    vehicleType: { type: String, enum: ["car", "bike", "ev"], required: true },
    slotNumber: { type: String, required: true },
    status: {
      type: String,
      enum: [
        "AVAILABLE",
        "HELD",
        "BOOKED",
        "ACTIVE",
        "PAYMENT_PENDING",
        "COMPLETED",
      ],
      default: "AVAILABLE",
    },
    currentBooking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", default: null },
  },
  { timestamps: true }
);

slotSchema.index({ mall: 1, vehicleType: 1, status: 1 });
slotSchema.index({ mall: 1, slotNumber: 1 }, { unique: true });

export default mongoose.model("Slot", slotSchema);
