import mongoose from "mongoose";

const mallSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    city: { type: String, required: true },
    address: { type: String, required: true },
    // Base hourly rate per vehicle type - used to estimate cost at booking time
    rates: {
      car: { type: Number, default: 30 },
      bike: { type: Number, default: 15 },
      ev: { type: Number, default: 40 },
    },
    image: { type: String, default: "" },
  },
  { timestamps: true }
);

export default mongoose.model("Mall", mallSchema);
