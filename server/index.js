import jwt from "jsonwebtoken";
import crypto from "crypto";
import { ApolloServer } from "apollo-server-express";
import express from "express";
import dotenv from "dotenv";
import { typeDefs } from "./graphql/typeDefs.js";
import resolvers from "./graphql/resolvers/index.js";
import connectDB from "./db/connect.js";

import path, { dirname } from "path";
import { fileURLToPath } from "url";

const app = express();
const __dirname = dirname(fileURLToPath(import.meta.url));

// Load .env from project root (one level above server/)
dotenv.config({ path: path.join(__dirname, "..", ".env") });
app.use(express.static(path.join(__dirname, "../client/build")));
// parse JSON bodies for API routes
app.use(express.json());

// Simple CORS middleware to allow the React dev server (or configured client) to call API endpoints
// Uses CLIENT_URL env var if provided, otherwise defaults to http://localhost:3000
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:3000";
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", CLIENT_URL);
  res.header(
    "Access-Control-Allow-Headers",
    "Origin, X-Requested-With, Content-Type, Accept, Authorization, x-chat-key"
  );
  res.header(
    "Access-Control-Allow-Methods",
    "GET,POST,PUT,PATCH,DELETE,OPTIONS"
  );
  res.header("Access-Control-Allow-Credentials", "true");
  if (req.method === "OPTIONS") return res.sendStatus(200);
  next();
});

// Chat endpoint: accepts { message } and returns structured filters
// Includes a small in-memory rate limiter and robust parsing using
// OpenAI function-calling (preferred) or Gemini / chat fallback.
const rateMap = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX = 60;

const rateLimiter = (req, res, next) => {
  try {
    const ip = req.ip || req.connection.remoteAddress || "local";
    const entry = rateMap.get(ip) || { count: 0, start: Date.now() };
    const now = Date.now();
    if (now - entry.start > RATE_LIMIT_WINDOW_MS) {
      entry.count = 0;
      entry.start = now;
    }
    entry.count += 1;
    rateMap.set(ip, entry);
    if (entry.count > RATE_LIMIT_MAX) {
      return res.status(429).json({ error: "Too many requests" });
    }
    next();
  } catch (err) {
    next();
  }
};

app.post("/api/chat", rateLimiter, async (req, res) => {
  const { message } = req.body || {};
  // If running in production with CHAT_API_KEY set, require a matching header
  if (process.env.CHAT_API_KEY) {
    const headerKey =
      req.headers["x-chat-key"] ||
      req.headers["x-chatkey"] ||
      req.headers["x-chat-key".toLowerCase()];
    if (!headerKey || headerKey !== process.env.CHAT_API_KEY) {
      return res
        .status(401)
        .json({ error: "Unauthorized: missing or invalid chat key" });
    }
  }

  // basic input length guard
  if (typeof message === "string" && message.length > 1000) {
    return res.status(400).json({ error: "Message too long" });
  }

  if (!message || typeof message !== "string") {
    return res.status(400).json({ error: "Missing message in body" });
  }

  const tryParseJSON = (text) => {
    if (!text) return null;
    const match = text.match(/\{[\s\S]*\}/);
    const candidate = match ? match[0] : text;
    try {
      return JSON.parse(candidate);
    } catch (err) {
      return null;
    }
  };

  try {
    let modelText = "";

    const validateParsed = (p) => {
      // Only keep the four supported filters: size, brand, price, color
      if (!p || typeof p !== "object") return null;
      const out = {};
      out.size =
        p.size != null
          ? Number.isFinite(Number(p.size))
            ? Number(p.size)
            : null
          : null;
      out.brand = p.brand || null;
      out.price = Array.isArray(p.price)
        ? p.price.map((n) => Number(n || 0)).slice(0, 2)
        : [];
      out.color = p.color || null;
      return out;
    };

    let parsed = null;

    // 1) Try OpenAI function-calling if configured
    if (process.env.OPENAI_API_KEY) {
      try {
        const url = "https://api.openai.com/v1/chat/completions";
        const functions = [
          {
            name: "extract_filters",
            description:
              "Extract product filters: size, brand, price array [min,max], color",
            parameters: {
              type: "object",
              properties: {
                size: { type: "number" },
                brand: { type: "string" },
                price: { type: "array", items: { type: "number" } },
                color: { type: "string" },
              },
            },
          },
        ];

        const body = {
          model: process.env.OPENAI_MODEL || "gpt-3.5-turbo-0613",
          messages: [
            {
              role: "system",
              content:
                "You are a strict JSON extractor. Given a user shopping query, return arguments for the function extract_filters in JSON format.",
            },
            { role: "user", content: message },
          ],
          functions,
          function_call: { name: "extract_filters" },
          temperature: 0,
          max_tokens: 300,
        };

        const r = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          },
          body: JSON.stringify(body),
        });
        const j = await r.json();
        const funcCall = j?.choices?.[0]?.message?.function_call;
        if (funcCall && funcCall.arguments) {
          try {
            const args = JSON.parse(funcCall.arguments);
            parsed = validateParsed(args);
          } catch (err) {
            parsed = null;
          }
        }
        // If we parsed filters via function-calling, ask the model for a short conversational reply summarizing intent.
        if (parsed) {
          try {
            const replyBody = {
              model: process.env.OPENAI_MODEL || "gpt-3.5-turbo",
              messages: [
                {
                  role: "system",
                  content:
                    "You are a friendly shopping assistant. Given the user's original query and the parsed filters (as JSON), produce a short (one or two sentence) conversational reply the chatbot can show to the user. Keep it concise and helpful.",
                },
                { role: "user", content: `User query: ${message}` },
                {
                  role: "assistant",
                  content: `Parsed filters: ${JSON.stringify(parsed)}`,
                },
              ],
              temperature: 0.6,
              max_tokens: 60,
            };

            const rr = await fetch(url, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
              },
              body: JSON.stringify(replyBody),
            });
            const jr = await rr.json();
            const text = jr?.choices?.[0]?.message?.content || "";
            if (text) modelText = text;
          } catch (err) {
            console.warn("OpenAI reply generation failed", err?.message || err);
          }
        }
      } catch (err) {
        console.warn("OpenAI function call failed", err?.message || err);
      }
    }

    // 2) Try Gemini (Google) if OpenAI didn't parse
    if (!parsed && process.env.GEMINI_API_KEY) {
      try {
        const apiKey = process.env.GEMINI_API_KEY;
        const model = process.env.GEMINI_MODEL || "models/text-bison-001";
        const url = `https://generativelanguage.googleapis.com/v1beta2/${model}:generateText?key=${apiKey}`;
        // Ask Gemini to return a JSON object first, then a short conversational reply after the JSON.
        const prompt = `Extract product filters from the user's query and RETURN A JSON OBJECT with keys: size (number or null), brand (string or null), price (array of two numbers [min,max] or empty array), color (string or null). After the JSON, add a brief conversational reply (one sentence) that the chatbot can show the user. Example output:\n{"size":9,"brand":"nike","price":[0,3000],"color":"white"}\nI found several white sneakers under 3000.`;
        const body = {
          prompt: { text: `${prompt}\nUser: ${message}` },
          temperature: 0,
          maxOutputTokens: 256,
        };
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const json = await r.json();
        modelText = json?.candidates?.[0]?.output || json?.output || "";
        const candidate = tryParseJSON(modelText);
        if (candidate) parsed = validateParsed(candidate);
      } catch (err) {
        console.warn("Gemini parse failed", err?.message || err);
      }
    }

    // 3) Fallback: OpenAI simple chat response parsed as JSON
    if (!parsed && process.env.OPENAI_API_KEY) {
      try {
        const url = "https://api.openai.com/v1/chat/completions";
        // Ask the model to output a JSON object followed by a short conversational reply.
        const systemPrompt = `You are a parser that extracts product filters from a user's shopping query. Output a JSON object first with keys: size, brand, price (array: [min,max] or empty), color. After the JSON, append a short conversational reply (one sentence) suitable for the chatbot to display. Use numbers (no currency symbols) and null when unknown.`;
        const r = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: process.env.OPENAI_MODEL || "gpt-3.5-turbo",
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: message },
            ],
            temperature: 0,
            max_tokens: 300,
          }),
        });
        const j = await r.json();
        modelText = j?.choices?.[0]?.message?.content || "";
        const candidate = tryParseJSON(modelText);
        if (candidate) parsed = validateParsed(candidate);
      } catch (err) {
        console.warn("OpenAI fallback failed", err?.message || err);
      }
    }

    // prepare a textual reply extracted from the model output when possible
    let replyText = null;
    // If modelText has extra human text beyond JSON, use it
    if (modelText) {
      // remove JSON block if present
      const jsonMatch = modelText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        replyText = modelText.replace(jsonMatch[0], "").trim();
      } else {
        replyText = modelText.trim();
      }
    }

    // If parsed is null, still return replyText (so client can be conversational)
    if (!parsed) {
      return res.json({ success: true, filters: {}, reply: replyText || null });
    }

    return res.json({
      success: true,
      filters: parsed,
      reply: replyText || null,
    });
  } catch (err) {
    console.error("Chat API error", err);
    return res.status(500).json({ error: "Failed to parse message" });
  }
});

// Return Razorpay key info for client (test mode toggle via env)
app.get("/api/razorpay-key", (req, res) => {
  const key = process.env.RAZORPAY_KEY_ID || null;
  const mode = process.env.RAZORPAY_TEST === "true" ? "test" : "live";
  return res.json({ success: true, key, mode });
});

// Razorpay create order endpoint (server-side only)
app.post("/api/razorpay/create-order", async (req, res) => {
  try {
    // Authenticate user via Bearer token
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }
    const token = authHeader.split(" ")[1];
    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ success: false, error: "Invalid token" });
    }

    // load user, cart and order models dynamically
    const User = (await import("./models/User.js")).default;
    const Cart = (await import("./models/Cart.js")).default;
    const Order = (await import("./models/Order.js")).default;

    const user = await User.findById(payload.id);
    if (!user)
      return res.status(401).json({ success: false, error: "User not found" });

    const cart = await Cart.findOne({ userId: user._id });
    if (!cart || !cart.cartProducts || cart.cartProducts.length < 1) {
      return res.status(400).json({ success: false, error: "Cart is empty" });
    }

    // Normalize cartProducts in case older data shaped it as an object
    if (!Array.isArray(cart.cartProducts) && cart.cartProducts) {
      // attempt to coerce object -> array
      try {
        cart.cartProducts = Object.values(cart.cartProducts).map(
          (p) => p || {}
        );
      } catch (e) {
        cart.cartProducts = [];
      }
    }

    // compute totals using cart product prices (mirror client logic)
    const originalPrice = (cart.cartProducts || []).reduce(
      (acc, p) => acc + Number((p && p.productPrice) || 0),
      0
    );
    const deliveryTax = 10.0;
    const salesTax = 5.0;
    const amount = originalPrice + deliveryTax + salesTax;

    // create a pending Order locally so we can link payment -> order
    const pending = new Order({
      orderProducts: cart.cartProducts,
      purchasedBy: user._id,
      datePurchased: null,
      status: "placed",
      payment: {
        mode: "online",
        status: "pending",
        amount,
      },
    });
    try {
      await pending.save();
    } catch (e) {
      console.error("Failed saving pending order", e?.message || e);
      return res
        .status(500)
        .json({ success: false, error: "Failed to save pending order" });
    }

    // create razorpay order using server-side amount
    let Razorpay;
    try {
      Razorpay = (await import("razorpay")).default;
    } catch (e) {
      console.error("Razorpay package not installed", e?.message || e);
      return res
        .status(500)
        .json({ success: false, error: "Razorpay not available on server" });
    }

    const razorpayClient = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });

    // build a short receipt id (Razorpay limits length to 40 chars)
    const makeReceipt = (uid) => {
      const uidStr = String(uid);
      const time = Date.now().toString();
      let r = `rcpt_${uidStr}_${time}`;
      if (r.length > 40) {
        // keep a short unique footprint: tail of uid + tail of timestamp
        const timeTail = time.slice(-8);
        const uidTail = uidStr.slice(-20);
        r = `rcpt_${uidTail}_${timeTail}`;
        if (r.length > 40) r = r.slice(0, 40);
      }
      return r;
    };

    const receipt = makeReceipt(user._id);
    const options = {
      amount: Math.round(Number(amount) * 100),
      currency: "INR",
      receipt,
      payment_capture: 1,
    };

    let order;
    try {
      order = await razorpayClient.orders.create(options);
    } catch (e) {
      console.error("Razorpay create-order error", e);
      const errMsg = e?.error?.description || e?.message || JSON.stringify(e);
      return res
        .status(500)
        .json({ success: false, error: `Razorpay create failed: ${errMsg}` });
    }

    return res.json({ success: true, order, localOrderId: pending._id });
  } catch (err) {
    console.error("Razorpay create-order error", err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Razorpay verification endpoint: client posts razorpay_payment_id, order_id and signature
app.post("/api/razorpay/verify", async (req, res) => {
  try {
    const {
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
      localOrderId,
    } = req.body || {};

    if (
      !razorpay_payment_id ||
      !razorpay_order_id ||
      !razorpay_signature ||
      !localOrderId
    ) {
      return res
        .status(400)
        .json({ success: false, error: "Missing required fields" });
    }

    // verify signature
    const expected = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "")
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (expected !== razorpay_signature) {
      return res
        .status(400)
        .json({ success: false, error: "Invalid signature" });
    }

    // load Order and Cart to update status and clear cart
    const Order = (await import("./models/Order.js")).default;
    const Cart = (await import("./models/Cart.js")).default;

    const pending = await Order.findById(localOrderId);
    if (!pending) {
      return res
        .status(404)
        .json({ success: false, error: "Local order not found" });
    }

    // mark paid
    pending.payment = pending.payment || {};
    pending.payment.status = "paid";
    pending.payment.razorpayOrderId = razorpay_order_id;
    pending.payment.razorpayPaymentId = razorpay_payment_id;
    pending.payment.razorpaySignature = razorpay_signature;
    pending.datePurchased = new Date();
    await pending.save();

    // try to clear the user's cart (best-effort)
    try {
      await Cart.deleteOne({ userId: pending.purchasedBy });
    } catch (e) {
      console.warn("Failed to clear cart after payment", e?.message || e);
    }

    return res.json({ success: true, verified: true, order: pending });
  } catch (err) {
    console.error("Razorpay verify error", err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

app.get("*", function (req, res) {
  res.sendFile(path.join(__dirname, "../client/build", "index.html"));
});
// app.use(express.static('public'));

// app.get('*', (req, res) => {
//   res.sendFile(path.resolve(__dirname, 'public', 'index.html'));
// });
const apolloServer = new ApolloServer({
  typeDefs,
  resolvers,
  context: ({ req, res }) => ({ req, res }),
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await apolloServer.start();
  apolloServer.applyMiddleware({ app: app });

  // Support either MONGO_URL or MONGO_URI environment variable
  const mongoUrl = process.env.MONGO_URL || process.env.MONGO_URI;
  if (!mongoUrl) {
    console.error(
      "Missing MongoDB connection string. Set MONGO_URL or MONGO_URI in your .env file."
    );
    process.exit(1);
  }

  try {
    await connectDB(mongoUrl);
    app.listen(PORT, () => console.log("Server is running"));
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
