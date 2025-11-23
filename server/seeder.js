import connectDB from "./db/connect.js";
import User from "./models/User.js";
import dotenv from "dotenv";
import path, { dirname } from "path";
import { fileURLToPath } from "url";

// Ensure we load env from project root (one level above server/)
const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });
import { dummy_data } from "./utils/dummy_data.js";
import Product from "./models/Product.js";
import Cart from "./models/Cart.js";
import Order from "./models/Order.js";

const deleteUsers = async () => {
  await connectDB(process.env.MONGO_URL);
  try {
    await User.deleteMany();
    console.log("Success");
    process.exit(0);
  } catch (error) {
    console.log(error);
    process.exit(1);
  }
};

const insertProducts = async () => {
  await connectDB(process.env.MONGO_URL);

  try {
    const sampleProducts = dummy_data.map((shoe) => {
      return shoe;
    });
    await Product.deleteMany();
    await Product.insertMany(sampleProducts);
    console.log("Success");
    process.exit(0);
  } catch (error) {
    console.log(error);
    process.exit(1);
  }
};

const deleteCarts = async () => {
  await connectDB(process.env.MONGO_URL);

  try {
    await Cart.deleteMany();
    process.exit(0);
  } catch (error) {
    console.log(error);
    process.exit(1);
  }
};

const deleteOrders = async () => {
  await connectDB(process.env.MONGO_URL || process.env.MONGO_URI);

  try {
    await Order.deleteMany();
    process.exit(0);
  } catch (error) {
    console.log(error);
    process.exit(1);
  }
};

// deleteUsers();
// deleteOrders();
// insertProducts();

const createAdmin = async () => {
  await connectDB(process.env.MONGO_URL || process.env.MONGO_URI);
  try {
    const username = process.env.ADMIN_USERNAME || "admin@123";
    const password = process.env.ADMIN_PASSWORD || "admin@123";
    const email = process.env.ADMIN_EMAIL || `${username}@example.com`;

    let user = await User.findOne({ $or: [{ username }, { email }] });
    if (user) {
      user.isAdmin = true;
      // update password if provided
      if (password) user.password = password;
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
  } catch (error) {
    console.log(error);
    process.exit(1);
  }
};

// Add simple CLI so we can run this script with flags:
// --import       Insert sample products
// --delete-users Delete all users
// --delete-carts Delete all carts
// --delete-orders Delete all orders
const run = async () => {
  const arg = process.argv[2];
  if (!arg) {
    console.log(
      "Usage: node seeder.js --import|--create-admin|--delete-users|--delete-carts|--delete-orders"
    );
    process.exit(0);
  }

  try {
    if (arg === "--import") {
      await insertProducts();
    } else if (arg === "--create-admin") {
      await createAdmin();
    } else if (arg === "--delete-users") {
      await deleteUsers();
    } else if (arg === "--delete-carts") {
      await deleteCarts();
    } else if (arg === "--delete-orders") {
      await deleteOrders();
    } else {
      console.log("Unknown option:", arg);
      console.log(
        "Usage: node seeder.js --import|--delete-users|--delete-carts|--delete-orders"
      );
      process.exit(1);
    }
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

if (process.argv && process.argv.length > 2) run();
