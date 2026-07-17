import mongoose from "mongoose";
import dotenv from "dotenv";
import { connectDB } from "./config/db.js";
import Mall from "./models/Mall.js";
import Slot from "./models/Slot.js";
import Booking from "./models/Booking.js";
import Payment from "./models/Payment.js";

dotenv.config();

const MALLS = [
  {
    name: "Phoenix MarketCity",
    city: "Chennai",
    address: "Velachery Main Road, Chennai",
    rates: { car: 30, bike: 15, ev: 40 },
    counts: { car: 20, bike: 15, ev: 10 },
  },
  {
    name: "Express Avenue",
    city: "Chennai",
    address: "Whites Road, Royapettah, Chennai",
    rates: { car: 25, bike: 10, ev: 35 },
    counts: { car: 15, bike: 10, ev: 10 },
  },
  {
    name: "VR Chennai",
    city: "Chennai",
    address: "Anna Nagar, Chennai",
    rates: { car: 35, bike: 15, ev: 45 },
    counts: { car: 10, bike: 8, ev: 10 },
  },
];

const run = async () => {
  await connectDB();

  await Booking.deleteMany({});
  await Payment.deleteMany({});
  await Slot.deleteMany({});
  await Mall.deleteMany({});

  for (const m of MALLS) {
    const mall = await Mall.create({
      name: m.name,
      city: m.city,
      address: m.address,
      rates: m.rates,
    });

    const slotDocs = [];
    for (const [vehicleType, count] of Object.entries(m.counts)) {
      for (let i = 1; i <= count; i++) {
        slotDocs.push({
          mall: mall._id,
          vehicleType,
          slotNumber: `${vehicleType.toUpperCase()}-${String(i).padStart(3, "0")}`,
          status: "AVAILABLE",
        });
      }
    }
    await Slot.insertMany(slotDocs);
    console.log(`Seeded ${mall.name} with ${slotDocs.length} slots`);
  }

  console.log("Seeding complete");
  await mongoose.connection.close();
  process.exit(0);
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
