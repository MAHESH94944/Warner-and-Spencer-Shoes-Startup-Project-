import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import connectDB from "../db/connect.js";
import Order from "../models/Order.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, "..", "..", ".env") });

const run = async () => {
  const mongoUrl = process.env.MONGO_URL || process.env.MONGO_URI;
  if (!mongoUrl) {
    console.error("Missing MONGO_URL or MONGO_URI in .env");
    process.exit(1);
  }

  await connectDB(mongoUrl);
  console.log("Connected to DB, scanning orders...");

  const orders = await Order.find({});
  let updated = 0;
  for (const ord of orders) {
    let changed = false;

    // createdAt: use existing or derive from ObjectId timestamp
    if (!ord.createdAt) {
      try {
        const createdFromId = ord._id.getTimestamp();
        ord.createdAt = createdFromId;
        changed = true;
      } catch (e) {
        // fallback
        ord.createdAt = ord.createdAt || new Date();
        changed = true;
      }
    }

    // datePurchased: if paid but missing, set to updatedAt or createdAt
    if (
      (!ord.datePurchased || isNaN(new Date(ord.datePurchased).getTime())) &&
      ord.payment &&
      ord.payment.status === "paid"
    ) {
      ord.datePurchased = ord.updatedAt || ord.createdAt || new Date();
      changed = true;
    }

    // statusHistory: ensure each entry has updatedAt
    if (Array.isArray(ord.statusHistory)) {
      for (const sh of ord.statusHistory) {
        if (!sh.updatedAt || isNaN(new Date(sh.updatedAt).getTime())) {
          sh.updatedAt =
            ord.datePurchased || ord.updatedAt || ord.createdAt || new Date();
          changed = true;
        }
      }
    }

    if (changed) {
      try {
        await ord.save();
        updated += 1;
      } catch (e) {
        console.error(
          "Failed saving order",
          ord._id.toString(),
          e?.message || e
        );
      }
    }
  }

  console.log(`Done. Orders scanned: ${orders.length}. Updated: ${updated}`);
  process.exit(0);
};

run().catch((e) => {
  console.error("Migration failed", e?.message || e);
  process.exit(1);
});
