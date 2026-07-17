import mongoose from "mongoose";

// Kept as its own collection so Case 13 (server crash after payment) and
// Case 17 (duplicate payment) have a durable, idempotent record independent
// of the Booking document.
const paymentSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true },
    idempotencyKey: { type: String, required: true, unique: true },
    amount: { type: Number, required: true },
    status: { type: String, enum: ["SUCCESS", "FAILED"], required: true },
    transactionId: { type: String, required: true },
    purpose: { type: String, enum: ["BOOKING", "OVERSTAY"], default: "BOOKING" },
  },
  { timestamps: true }
);

export default mongoose.model("Payment", paymentSchema);
