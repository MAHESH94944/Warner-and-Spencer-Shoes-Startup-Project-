import mongoose from "mongoose";

// Avoid Mongoose strictQuery deprecation warning
mongoose.set("strictQuery", false);

const connectDB = (url) => {
  return mongoose.connect(url);
};

export default connectDB;
