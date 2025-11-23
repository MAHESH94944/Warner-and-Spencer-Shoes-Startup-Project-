import mongoose from "mongoose";
import Cart from "./Cart.js";

const orderSchema = mongoose.Schema(
  {
    purchasedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    orderProducts: {
      type: Array,
      required: true,
    },
    // order status: placed -> processing -> packed -> shipped -> delivered | cancelled
    status: {
      type: String,
      enum: [
        "placed",
        "processing",
        "packed",
        "shipped",
        "delivered",
        "cancelled",
      ],
      default: "placed",
    },
    // history of status changes
    statusHistory: {
      type: [
        {
          status: { type: String },
          updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
          note: { type: String },
          updatedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    datePurchased: {
      type: Date,
    },
    // payment information
    payment: {
      mode: { type: String, enum: ["online", "cod"], default: "cod" },
      status: {
        type: String,
        enum: ["pending", "paid", "failed"],
        default: "pending",
      },
      razorpayOrderId: { type: String },
      razorpayPaymentId: { type: String },
      razorpaySignature: { type: String },
      amount: { type: Number },
    },
  },
  { timestamps: true }
);

orderSchema.pre("save", async function () {
  const cart = await Cart.findOne({ userId: this.purchasedBy });
  if (cart) {
    cart.cartProducts = [];
    await cart.save();
  }
});

export default mongoose.model("Order", orderSchema);
