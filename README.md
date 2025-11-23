# Sneakers Shop App

> E-Commerce App built with the MERN stack.

This is a sample application that demonstrates an E-commerce website using the MEAN stack.
The application loads products a MongoDB database and displays them.
Users can add products to their cart, purchase products and even rate them!
Users can choose exactly which product they want with helpful filtering functionality.

Link: https://sneakers-shop.onrender.com/

## Home page

![screenshot](https://github.com/amitshuu/sneakers-shop/blob/master/uploads/home_page.png)

## Products

![screenshot](https://github.com/amitshuu/sneakers-shop/blob/master/uploads/Products.png)

## User cart && orders

![screehnshot](https://github.com/amitshuu/sneakers-shop/blob/master/uploads/cart_orders.png)

## Admin

![screehnshot](https://github.com/amitshuu/sneakers-shop/blob/master/uploads/Admin.png)

# Built with

### Client -

- React.js
- Apollo Client
- React Redux
- Styled Components
- Material UI

### Server -

- Node.js
- Express
- GraphQL
- MongoDB

# Features

- Fully responsive for mobiles

### User -

- Sign in \ Register \ Sign out
- User authentication with jsonwebtoken
- Update profile info
- Reset password option
- Update shipping info
- Filter products by price\color\brand\size
- Sort produdcts by top rated\lowest price\highest price
- Display products in grid view or list view
- Add products to cart && Purchase products
- Remove products from the cart
- View shopping history
- Rating products after purchase
- Top picks products are generated depends on user favorite products

### Admin -

- Add new product to shop page
- Edit an exist product

# Usage

Create a .env file in the root and add the following

```
PORT = 5000
MONGO_URL = YOUR MONGODB URL
JWT_SECRET = ANY JWT SECRET CODE
```

### Install Dependencies (client & server)

```
npm install
cd client
npm install
```

### Run

```
Run frontend (:3000) & backend (:5000)
npm run client
npm run server
```

### Dummy Data

```
Exit server
Navigate to seeder.js
Run in terminal : node seeder.js
Run the server again.
```

## Chatbot (NLP Assistant)

This project includes a lightweight chatbot that accepts natural language queries and converts them into product filters (category, color, price range, size, brand). The chatbot uses a server-side endpoint (`POST /api/chat`) which will call Gemini (Google Generative) when `GEMINI_API_KEY` is set, or OpenAI when `OPENAI_API_KEY` is set. The client falls back to a local keyword parser if the server-side model doesn't return structured data.

### Environment variables

Add the following to your project root `.env` to enable the chat AI and secure the endpoint in production:

```
# Enable Gemini (preferred):
GEMINI_API_KEY=your_google_generative_api_key_here
# or fallback to OpenAI
OPENAI_API_KEY=sk-...

# Optional: a server-side API key that the client must provide when calling /api/chat
CHAT_API_KEY=some-strong-secret

# Optional client-side header to include in requests (only when building client):
# create client/.env with:
REACT_APP_CHAT_KEY=some-strong-secret
```

Note: keep API keys out of source control. For production deployments use secure secrets (Azure Key Vault, AWS Secrets Manager, etc.).

### How to use the chatbot (examples)

Open the app in your browser and click the chat bubble (bottom-right). Try these sample queries:

- "show me white sneakers under ₹3000"
- "display all leather shoes in size 9"
- "list Jordan sneakers above 5000"
- "find black loafers between 2000 and 4000"

The chatbot will respond with a preview (if any) and then open the Shop page with filters applied.

### Test the chat endpoint (curl)

Use curl to test the server endpoint directly. Replace `your-chat-key` with `CHAT_API_KEY` from `.env` if set.

```bash
curl -X POST http://localhost:5000/api/chat \
	-H "Content-Type: application/json" \
	-H "x-chat-key: your-chat-key" \
	-d '{"message":"show me white sneakers under ₹3000"}'
```

Example successful response (structured filters):

```json
{
  "success": true,
  "filters": {
    "category": "sneaker",
    "color": "white",
    "brand": null,
    "price": [0, 3000],
    "size": null
  }
}
```

### Production readiness checklist

- Use a secure secrets manager (do not store API keys in git). Set `GEMINI_API_KEY` or `OPENAI_API_KEY` on the server.
- Set `CHAT_API_KEY` on the server and `REACT_APP_CHAT_KEY` in the client build environment to protect `/api/chat` (the server requires `x-chat-key` header when `CHAT_API_KEY` is set).
- Use a distributed rate limiter (Redis) instead of the in-memory limiter for multi-instance deployments.
- Add authentication for the `/api/chat` route or enforce backend-only usage behind your app gateway.
- Monitor usage and costs for the LLM provider (Gemini / OpenAI). Add request logging and quota enforcement.
- Consider caching common queries and implementing retries/backoff for transient model errors.

### Example automated test (Jest + supertest)

Below is a small example you can add to `server/__tests__/chat.test.js` to validate the `/api/chat` endpoint (requires Jest and supertest):

```javascript
// server/__tests__/chat.test.js
import request from "supertest";
import express from "express";
import chatRouter from "../index.js"; // or import your express `app` if exported

describe("POST /api/chat", () => {
  it("returns structured filters for a simple query", async () => {
    const res = await request("http://localhost:5000")
      .post("/api/chat")
      .set("Content-Type", "application/json")
      .send({ message: "show me white sneakers under 3000" });
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty("success", true);
    expect(res.body).toHaveProperty("filters");
  });
});
```

This test assumes the server is running locally and has access to an AI key (or will fall back to local parser behavior). For CI, mock the AI provider or use a cached response.

# Warner & Spencer Shoes — Project Report

Version: 1.0  
Author(s): Warner & Spencer (student startup project)  
Date: (add date)

---

## 1. Executive summary

Warner & Spencer Shoes is an e‑commerce startup prototype that provides a small online storefront focused on sneakers. The project demonstrates a complete full‑stack implementation (UI, GraphQL API, database, payment integration, admin and user flows) to enable small footwear retailers to quickly sell and manage inventory online without the overhead of building a platform from scratch.

This README serves as a research / PPT report describing the problem, solution, architecture, technologies, third‑party services used, challenges, and future work.

---

## 2. Problem statement

Many small footwear shops and independent sellers lack an online presence or a lightweight platform that:

- Lets them list products (images, sizes, colors, price) quickly.
- Provides a simple cart and checkout flow.
- Supports user profiles, shipping, and purchase history.
- Enables admin operations: create / edit products and manage orders.
- Integrates with payment providers for real transactions.

Our goal: build a focused, production‑ready prototype that addresses these gaps and can be used as a minimal product for a bootstrapped startup.

---

## 3. Proposed solution

We built a full‑stack web application:

- A responsive React frontend that allows customers to browse, filter and purchase shoes.
- A GraphQL API (Node/Express + Apollo Server) that handles authentication, product management, cart, and orders.
- A MongoDB database to store users, products, carts and orders.
- Payment integration for online payments (Razorpay) and Cash on Delivery (COD).
- Admin panel for adding/editing products and managing orders.

Main UX flows:

- Browse products (grid/list), advanced filters (size, brand, color, price).
- Product detail pages with sizes, add to cart.
- User registration/login, shipping address management.
- Checkout with COD or online payment (Razorpay).
- Admin: create/edit items and update order status.

---

## 4. Key features

- Product listing with pagination and advanced filters (size, color, brand, price, ratings).
- Product detail page with stock/size selection.
- Cart management (add/remove).
- Checkout flow with two payment methods: COD and online (Razorpay).
- User profile and shipping address update.
- Purchase history with rating/review capability.
- Admin dashboard: add product (Cloudinary image upload), edit product, view & update order statuses.
- Search and a lightweight chat assistant for natural‑language product filtering.
- Responsive UI (mobile menu, mobile profile bar).

---

## 5. Architecture & data flow (high level)

- Client (React) ↔ GraphQL (Apollo Client) → Server (Node/Express with Apollo Server)
- Server ↔ MongoDB (product, user, cart, order collections)
- Cloudinary for image uploads
- Razorpay for payment processing
- Typical flow: Client sends GraphQL query/mutation → server resolves via Mongoose models → DB updates → server returns results → client updates UI.

Components:

- Frontend: React, styled-components, MUI components, Redux Toolkit for filter/user state.
- Backend: Node.js, Express, Apollo Server, JWT authentication, Mongoose.
- Database: MongoDB (hosted or local).
- Storage: Cloudinary for product images.
- Payments: Razorpay integrated via server endpoints to create and verify orders.

---

## 6. Tech stack & third‑party services

Frontend

- React (v17+)
- React Router
- Apollo Client (GraphQL)
- Redux Toolkit (state management for filters and user)
- Styled‑Components (CSS-in-JS)
- Material UI for some components (icons, slider, menu, alerts)

Backend

- Node.js, Express
- Apollo Server (GraphQL resolvers / typeDefs)
- Mongoose (MongoDB ODM)
- bcrypt / JWT for authentication & password management

Third‑party services

- Cloudinary — image hosting and upload presets
- Razorpay — payment creation & verification
- Heroku / Netlify (possible deployment targets)
- Optional: small AI/chat service endpoint for enhanced chat parsing (server side)

Other

- ESLint / Prettier (recommended linting)
- Git / GitHub for source control

---

## 7. Data model overview (conceptual)

- User
  - id, username, email, password (hashed), firstName, lastName, shoeSize
  - isAdmin, token (JWT)
  - shippingAddress { address, city, postalCode, country, phoneNumber }
  - topPicks (array of product ids)
- Product
  - id, title, brand, model, image (URL), price, color[], size[], rates, numReviews, inStock
- Cart (per user)
  - userId, cartProducts [{ productId, size, productPrice, id }]
- Order
  - id, purchasedBy, datePurchased, orderProducts [{ productId, size, productPrice }]
  - payment { mode, status, razorpay ids }, status, statusHistory

Note: GraphQL provides typed schemas and queries/mutations for these models.

---

## 8. GraphQL endpoints (examples)

Queries:

- getProducts, getProductsPagination, getProductById, getProductsByTitle
- getUserById, getUserCart, getUserOrders, getTopPicksProducts, getAllOrders (admin)

Mutations:

- register, login, updateUser, updateShipping
- addProduct, updateProduct, addToCart, deleteProductFromCart
- createOrder, createOrderWithPayment, createProductReview
- updateOrderStatus (admin)

---

## 9. Security & validation

- Passwords are hashed on registration (bcrypt).
- JWT authentication used for protecting user/admin routes and GraphQL operations.
- Server-side validation for critical mutations (register, login, create order).
- Payment verification via server endpoint (Razorpay verification) to prevent forged client responses.
- CORS, rate limiting and input sanitation should be added for production readiness.

---

## 10. Deployment & environment

Environment variables required:

- MONGO_URI (MongoDB connection string)
- JWT_SECRET (for signing tokens)
- CLOUDINARY_URL / CLOUDINARY_API_KEY / upload presets
- RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET
- REACT_APP_GRAPHQL_URI (for client if not same origin)
- REACT_APP_SERVER_URL (for server endpoints used by client)
- Optionally REACT_APP_CHAT_KEY for chat AI

Deployment suggestions:

- Backend: deploy on Heroku / Render or similar (ensure environment vars configured). Expose /graphql and /api/razorpay endpoints.
- Frontend: build and host on Netlify / Vercel / GitHub Pages; or serve static build via backend.
- Use a managed MongoDB provider (MongoDB Atlas) for production.

---

## 11. Challenges encountered

- Product size handling: sizes can be arrays and cart entries may include multiple sizes/quantities; designing schema to allow grouped line items required careful modeling.
- Synchronizing cart and product availability across concurrent operations (race conditions).
- Payment flow: integrating Razorpay requires server order creation and signature verification — extra server endpoints were implemented to avoid exposing secrets.
- Image uploads: using Cloudinary resolved hosting issues but required asynchronous upload handling in admin forms.
- Edge cases: date formats, timezone inconsistencies and order timeline history required careful date handling and UI formatting.
- Search/autocomplete and chatbot: balancing client-side parsing vs server AI parsing for robust NLP results.

---

## 12. How this solves the startup problem

- Quick onboarding: store owners can add items and images through the Admin panel without developer assistance.
- Lightweight commerce: essential features (cart, checkout, profile) implemented, reducing time‑to‑market.
- Payment & trust: online payment and order history increases customer trust and enables revenue collection.
- Extensible: GraphQL design and modular components make it easy to add new features (discounts, inventory sync, analytics).

---

## 13. Testing & quality assurance

- Manual testing: core flows (registration/login, add to cart, checkout COD/online, admin product creation/edit, order status updates).
- Unit/integration tests: recommended using Jest and React Testing Library for frontend, and Jest with Supertest / Apollo Server testing utilities for backend resolvers.
- E2E tests: use Cypress or Playwright to cover critical flows (purchase path, admin edit path).
- CI: set up GitHub Actions to run linters and tests on PRs.

---

## 14. Future improvements

- Add robust inventory management with per-size stock and alerts when low.
- Implement role management and audit logs for admin actions.
- Add email notifications (order confirmations, shipping updates).
- Add analytics dashboard for sales, traffic and conversion.
- Add multi-currency support and automatic price conversion.
- Improve chatbot with a hosted NLP model (for richer conversational search).
- Add unit/integration/e2e test coverage and set up CI/CD pipelines.

---

## 15. Local development & setup

1. Clone repository:
   git clone <repo-url>
2. Install server dependencies:
   cd server
   npm install
3. Install client dependencies:
   cd ../client
   npm install
4. Create a .env file in server with:
   MONGO*URI=your_mongo_uri
   JWT_SECRET=your_jwt_secret
   CLOUDINARY*\* (credentials) if using Cloudinary
   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET (for payment)
5. Start development:
   - Server: npm run dev (or node server/index.js)
   - Client: npm start
6. Admin: create admin user via the provided createAdmin script or seeder if available.

---

## 16. Contribution & contact

- This repository is intended as a student startup prototype. Contributions are welcome; please open issues / PRs with clear descriptions.
- For any queries, contact: (add your email or team contact info).

---

## 17. License & acknowledgements

- Choose an appropriate license (e.g., MIT) for this project if you plan to publish.
- Acknowledge third‑party services used (Cloudinary, Razorpay, Apollo, MUI, etc.) and libraries included in package.json.

---

References

- Apollo GraphQL docs — https://www.apollographql.com/docs
- MongoDB / Mongoose docs — https://mongoosejs.com/
- Razorpay developer docs — https://razorpay.com/docs
- Cloudinary docs — https://cloudinary.com/documentation
