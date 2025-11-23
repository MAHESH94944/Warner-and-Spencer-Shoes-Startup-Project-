import dotenv from "dotenv";
import path, { dirname } from "path";
import { fileURLToPath } from "url";
const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

import connectDB from "./db/connect.js";
import User from "./models/User.js";

const run = async () => {
  try {
    const mongoUrl = process.env.MONGO_URL || process.env.MONGO_URI;
    if (!mongoUrl) {
      console.error("Missing MONGO_URL / MONGO_URI in .env");
      process.exit(1);
    }
    await connectDB(mongoUrl);

    const username = process.env.ADMIN_USERNAME || "admin@123";
    const password = process.env.ADMIN_PASSWORD || "admin@123";
    const email = process.env.ADMIN_EMAIL || `${username}@example.com`;

    let user = await User.findOne({ $or: [{ username }, { email }] });
    if (user) {
      user.isAdmin = true;
      user.password = password; // will be hashed by pre-save
      await user.save();
      console.log("Updated existing user to admin:", username);
    } else {
      user = new User({
        username,
        email,
        password,
        firstName: "Admin",
        isAdmin: true,
      });
      await user.save();
      console.log("Created admin user:", username);
    }

    process.exit(0);
  } catch (err) {
    console.error("Error creating admin user:", err.message || err);
    process.exit(1);
  }
};

run();
