import Cart from "../../models/Cart.js";
import Order from "../../models/Order.js";
import Product from "../../models/Product.js";
import { auth } from "../../utils/auth.js";
import { UserInputError } from "apollo-server";

export const order = {
  Query: {
    getUserOrders: async (_, {}, context) => {
      const userAuth = await auth(context);
      const order = await Order.find({ purchasedBy: userAuth._id });

      if (!order) {
        throw new UserInputError("No order available");
      }
      return order;
    },
    // Admin: fetch all orders
    getAllOrders: async (_, {}, context) => {
      const userAuth = await auth(context);
      if (!userAuth.isAdmin) throw new UserInputError("Must be an admin");
      // populate purchasedBy user info for admin view
      const orders = await Order.find({}).sort({ createdAt: -1 }).populate({
        path: "purchasedBy",
        select: "username email firstName lastName shippingAddress",
      });
      // attach purchaser field for GraphQL schema (type Order includes purchaser: User)
      // also enrich orderProducts with product metadata so admin UI can show image/title/brand/color
      // collect all productIds
      const allProductIds = new Set();
      orders.forEach((o) => {
        (o.orderProducts || []).forEach((p) =>
          allProductIds.add(String(p.productId))
        );
      });
      const products = await Product.find({
        _id: { $in: Array.from(allProductIds) },
      });
      const prodMap = {};
      products.forEach((pr) => {
        prodMap[String(pr._id)] = pr;
      });

      const out = orders.map((o) => {
        const plain = o.toObject();
        // keep a full purchaser object for the schema's `purchaser: User`
        plain.purchaser = o.purchasedBy
          ? o.purchasedBy.toObject
            ? o.purchasedBy.toObject()
            : o.purchasedBy
          : null;
        // ensure `purchasedBy` (GraphQL type expects ID) is an ID/string, not a populated object
        plain.purchasedBy =
          o.purchasedBy && o.purchasedBy._id
            ? String(o.purchasedBy._id)
            : plain.purchasedBy;
        // enrich
        plain.orderProducts = (plain.orderProducts || []).map((p) => {
          const prod = prodMap[String(p.productId)];
          return {
            ...p,
            title: prod?.title || null,
            image: prod?.image || null,
            brand: prod?.brand || null,
            color: prod?.color || null,
          };
        });
        return plain;
      });
      return out;
    },
  },

  Mutation: {
    createOrder: async (_, { paymentMode }, context) => {
      const userAuth = await auth(context);
      const cart = await Cart.findOne({ userId: userAuth._id });
      const products = await Product.find({
        _id: cart.cartProducts.map((c) => c.productId),
      });
      const topPicksBrands = products.map((p) => p.brand);

      for (const cartInfo of cart.cartProducts) {
        for (const product of products) {
          product.size = product.size.filter((size) => size !== +cartInfo.size);
          await product.save();
        }
      }
      if (cart.cartProducts.length < 1) {
        throw new UserInputError("No available order!");
      }
      userAuth.topPicks.push(...topPicksBrands);

      await userAuth.save();
      // For online payments the preferred flow is to use the Razorpay
      // endpoints (/api/razorpay/create-order and /api/razorpay/verify) so
      // that payment is completed before persisting the order. If an online
      // payment attempts to call this mutation directly, reject to avoid
      // creating unpaid orders by mistake.
      if (paymentMode === "online") {
        throw new UserInputError(
          "For online payments please use the /api/razorpay/create-order and /api/razorpay/verify endpoints."
        );
      }

      const newOrderPayload = {
        orderProducts: cart.cartProducts,
        purchasedBy: userAuth._id,
        datePurchased: new Date(),
        status: "placed",
        payment: {
          mode: paymentMode === "cod" ? "cod" : "cod",
          status: paymentMode === "cod" ? "pending" : "pending",
        },
      };

      const newOrder = new Order(newOrderPayload);
      await newOrder.save();
      return newOrder;
    },
    updateOrderStatus: async (_, { orderId, status }, context) => {
      const userAuth = await auth(context);
      if (!userAuth.isAdmin) throw new UserInputError("Must be an admin");
      const order = await Order.findById(orderId);
      if (!order) throw new UserInputError("Order not found");
      // push to statusHistory
      order.status = status;
      order.statusHistory = order.statusHistory || [];
      order.statusHistory.push({
        status,
        updatedBy: userAuth._id,
        note: `Updated by admin ${userAuth.username}`,
        updatedAt: new Date(),
      });
      await order.save();
      return order;
    },
    createOrderWithPayment: async (
      _,
      { razorpayOrderId, razorpayPaymentId, razorpaySignature },
      context
    ) => {
      const userAuth = await auth(context);
      const cart = await Cart.findOne({ userId: userAuth._id });
      if (!cart || cart.cartProducts.length < 1) {
        throw new UserInputError("No available order!");
      }

      // verify signature server-side
      const crypto = await import("crypto");
      const hmac = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET);
      hmac.update(`${razorpayOrderId}|${razorpayPaymentId}`);
      const digest = hmac.digest("hex");
      if (digest !== razorpaySignature) {
        throw new UserInputError("Invalid payment signature");
      }

      // create order record with payment status paid
      const newOrder = new Order({
        orderProducts: cart.cartProducts,
        purchasedBy: userAuth._id,
        datePurchased: new Date(),
        status: "placed",
        payment: {
          mode: "online",
          status: "paid",
          razorpayOrderId,
          razorpayPaymentId,
          razorpaySignature,
        },
      });
      await newOrder.save();
      return newOrder;
    },
  },
};
