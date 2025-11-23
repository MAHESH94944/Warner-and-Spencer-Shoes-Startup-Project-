// Lightweight keyword-based parser for chatbot queries
// Extracts: color, priceRange [min, max], size, brand

const COLORS = [
  "white",
  "black",
  "brown",
  "red",
  "blue",
  "grey",
  "green",
  "yellow",
  "orange",
  "pink",
  "saddlebrown",
];

const PRODUCT_TYPES = [
  "sneaker",
  "sneakers",
  "shoe",
  "shoes",
  "loafer",
  "loafers",
  "slide",
  "slides",
  "sandals",
  "boot",
  "boots",
];

const BRANDS = ["yeezy", "jordan", "nike", "puma", "adidas", "dunk"];

function parsePrice(text) {
  // normalize ₹ and commas
  const cleaned = text.replace(/₹/g, "").replace(/,/g, "").toLowerCase();

  // between X and Y
  const between = cleaned.match(/between\s+(\d+)\s*(and|to)\s*(\d+)/i);
  if (between) return [Number(between[1]), Number(between[3])];

  const under = cleaned.match(/(under|below|less than)\s*(\d+)/i);
  if (under) return [0, Number(under[2])];

  const above = cleaned.match(/(above|over|more than|greater than)\s*(\d+)/i);
  if (above) return [Number(above[2]), 99999999];

  // exact currency like "3000" or "₹3000"
  const single = cleaned.match(/(?:rs\.?|inr|rupee[s]?|₹)?\s*(\d{2,7})/i);
  if (single) return [0, Number(single[1])];

  return null;
}

function parseSize(text) {
  const m = text.match(/size\s*(\d+(?:\.5)?)/i);
  if (m) return Number(m[1]);
  return null;
}

function parseColor(text) {
  const lower = text.toLowerCase();
  for (const c of COLORS) {
    if (lower.includes(c)) return c;
  }
  return null;
}

function parseBrand(text) {
  const lower = text.toLowerCase();
  for (const b of BRANDS) {
    if (lower.includes(b)) return b;
  }
  return null;
}

export function parseQuery(text) {
  if (!text || typeof text !== "string") return {};
  const color = parseColor(text);
  const size = parseSize(text);
  const priceRange = parsePrice(text);
  const brand = parseBrand(text);

  const priceArray = priceRange ? [priceRange[0], priceRange[1]] : [];

  return {
    color,
    size,
    price: priceArray,
    brand,
  };
}

export default parseQuery;
