<p align="left">
  <img src="frontend/public/brand/gamedeals-logo.png" alt="GAME DEALS logo" width="80" height="45" />
</p>

# GAME DEALS — Gaming Gear & PC Accessories Storefront + Admin & Order Alert System

> **Build Your Battlestation.** · Genuine gaming gear, delivered across Nepal.  
> Full-stack **GAME DEALS** e-commerce platform structured with separated **`frontend/`** (strict MVC in ES2022 JavaScript, React 18, Vite 6, Tailwind CSS 3, Zustand 5, Axios, GSAP + Lenis) and **`backend/`** (Express 4, MongoDB Atlas + Mongoose 8, Nodemailer SMTP, Multer + Sharp WebP optimizer, SVG Vector CAPTCHA).
>
> **Note:** Active learning/storefront project. Never commit `.env`, `backend/.env`, `atlas-credentials.env`, or `context_prompt.txt` to version control.

---

## Key Features & Recent Enhancements

- **Automatic "Payment Done" on Checkout Review Order:**
  - Because live third-party merchant gateways are not wired yet (`PAYMENT_MODE=setup` default), whenever a customer adds gear to cart, fills the checkout form at `/checkout`, chooses any payment method (`Cash on Delivery`, `eSewa Digital Wallet`, `Khalti Digital Wallet`, `Fonepay QR`, or `Bank Transfer / ConnectIPS`), and clicks **`REVIEW ORDER`**, the system automatically marks the order payment as **`paid`** (`Confirmed (Payment Done)`, `PAID-<OrderNumber>`).
  - The confirmed paid order immediately appears in **`/admin` -> Orders & Customers** with a green **`Payment Done`** badge and dispatches an owner email alert.
  - Switching `PAYMENT_MODE=live_gateway` in `backend/.env` prepares the backend for live gateway verification later.

- **Non-Technical Store Owner Email Alerts (Nodemailer SMTP + Embedded Logo):**
  - Every new website order triggers [`backend/src/utils/mailer.util.js`](backend/src/utils/mailer.util.js) to send a clean HTML + plain-text order receipt to `OWNER_NOTIFICATION_EMAIL`:
    - Embeds the **GAME DEALS** gaming controller logo inline via CID (`frontend/public/brand/gamedeals-logo.png`).
    - Features a prominent green **`Payment Done (Paid)`** banner, grand total in NPR, payment method, and a simple **3-step "What to Do Next"** owner checklist.
    - Includes **one-tap `Call Customer (+977 ...)`** and **`Email Customer`** action buttons alongside full shipping address, district, delivery zone, and customer notes.
    - Displays an explicit **Free Digital Game Claim Verdict (`YES` / `NO`)** with key delivery reminders and `SEND GAME KEY` item tags—without exposing raw developer IDs or technical jargon.
  - **Admin Dashboard Email Panel (`/admin` -> Overview):** The **Owner Order Email Alerts** card lets any store owner check which inbox receives orders, confirm email service readiness, and send a 1-click **Sample Order Email** preview without affecting real inventory or orders.

- **Smooth Scroll Choreography & GPU-Optimized Rendering (GSAP + Lenis):**
  - Powered by [`frontend/src/controllers/use-scroll-motion.controller.js`](frontend/src/controllers/use-scroll-motion.controller.js) using **Lenis** smooth inertial wheel scrolling, **GSAP ScrollTrigger**, hero **SplitText** choreography, section/card staggered reveals, and subtle pointer spotlight lighting.
  - Offscreen animations pause automatically via `IntersectionObserver` (`data-pause-offscreen`), expensive GPU backdrop blurs are deferred or removed during scrolling, and motion respects `prefers-reduced-motion: reduce`.

- **Admin Portal (`/admin`) with Self-Hosted SVG CAPTCHA & Image Pipeline:**
  - Protected by [`AdminLoginGate`](frontend/src/views/components/admin/admin-login-gate.view.jsx) with a theme-aware mixed-case vector SVG CAPTCHA ([`backend/src/utils/captcha.util.js`](backend/src/utils/captcha.util.js) — zero external keys) and tab-scoped `sessionStorage` + `<AdminSessionGuard />` auto-logout when leaving `/admin`.
  - 3-step Product Add/Edit wizard, Brands & Free Games management, Bar Diagrams on Overview, single-pass `GET /api/admin/bootstrap` caching, and automatic server-side image resizing + **WebP** conversion via `sharp` ([`backend/src/utils/image-optimizer.util.js`](backend/src/utils/image-optimizer.util.js)).

- **Interactive Storefront Experience:**
  - **Signature Plasma + Ember Theme (White / Light default, Dark navbar toggle):** Pre-paint anti-flash bootstrap opens the site in clean white/light mode by default, with single-frame dark/light switching via the navbar button.
  - **Nepal E-Commerce Pricing & 77-District Checkout:** Pricing formatted in `NPR`, NTC/Ncell mobile validation, promo coupons (`HEX10`, `GG500`), Inside vs. Outside Kathmandu Valley rules, and prefilled WhatsApp checkout links.
  - **Spend & Unlock Free Digital Games & `/play` Browser Play Portal:** 3 NPR tiers across 22 digital titles (`2,500+`, `5,000+`, `10,000+`), 5-step guided tour, instant Hollow Knight test preview, confetti feedback, and owner-controlled key activation:
    - Orders with claimed free games generate unique `gameKeys` (`GD-XXXX-XXXXXX`, initially `pending`) stored in MongoDB ([`backend/src/utils/game-keys.util.js`](backend/src/utils/game-keys.util.js)).
    - In **`/admin` -> Orders & Customers**, the store owner sees each game key, can **`Copy Key`** for WhatsApp/manual sharing, or click **`Send All Game Keys to Customer`** (`POST /api/admin/orders/:orderNumber/send-game-keys`) to activate keys and email `/play?key=...` links via Nodemailer.
    - Customers visit **`/play`** ([`PlayGamePage`](frontend/src/views/pages/play-game.page.jsx)), paste the owner-sent key (`POST /api/orders/game-keys/verify`, blocking `'pending'` keys with `403`), and play interactive 60fps HTML5 `<canvas>` editions across 4 modes (`Action Arena`, `Turbo Pursuit`, `Platform Quest`, `Reflex Striker`) with keyboard & touch controls and saved high scores.
  - **Interactive Browser Test Gear & Product Comparison:** 104-key ANSI Keyboard tester, pointer-trail Mouse + rolling Hz tester, Gamepad API Controller tester, Stereo Audio speaker tester, and 2–3 product side-by-side spec comparison.

---

## Tech Stack

### Frontend (`frontend/`)
- **Core:** JavaScript (ES2022 modules, JSDoc `@typedef` contracts), React 18 (`react@^18.3.1`), React Router v6 (`react-router-dom@^6.28.0`)
- **State & Networking:** Zustand 5 (`zustand@^5.0.2`), Axios (`axios@^1.22.0`)
- **Styling, Motion & Icons:** Tailwind CSS 3 (`tailwindcss@^3.4.17`), GSAP (`gsap@^3.15.1`), Lenis (`lenis@^1.3.31`), `lucide-react` (`^0.469.0`)
- **Tooling & Testing:** Vite 6 (`vite@^6.2.0`), Vitest (`^2.1.8`), React Testing Library (`^16.1.0`), `jsdom`, ESLint 9, Prettier 3

### Backend (`backend/`)
- **Runtime & Framework:** Node.js ESM, Express 4 (`express@^4.21.2`), Mongoose 8 (`mongoose@^8.9.5`)
- **Security & Performance:** `helmet`, `cors`, `express-rate-limit`, `express-mongo-sanitize`, `hpp`, `compression`, `bcryptjs`, `jsonwebtoken`
- **Media & Email:** `multer`, `sharp`, `nodemailer` (`^10.6.7`)

---

## Architecture & Directory Layout

```text
GAME_DEALS/
├── package.json                # Root workspace runner scripts (dev, build, test, lint, backend:*)
├── .gitignore                  # Ignores node_modules, dist, .env secrets, atlas-credentials.env, context_prompt.txt
├── README.md                   # Project guide
│
├── frontend/                   # React + Vite + Tailwind MVC Storefront & Admin UI
│   ├── vite.config.js          # Dev server + /api & /uploads proxy + manualChunks splitting + Vitest config
│   ├── public/brand/           # Transparent GAME DEALS controller logo PNG + PWA/tab icons
│   ├── public/images/          # Real multi-angle hardware photos, game covers, hero cutout
│   └── src/
│       ├── constants/          # Store metadata, delivery/payment options, routes, ANSI 104-key map
│       ├── data/               # Static seed JSON (products, categories, brands, 77 districts, free games)
│       ├── models/             # Pure business rules & JSDoc typedefs (zero React/fetch/localStorage)
│       ├── services/           # Axios API client, catalog caching, cross-tab sync, localStorage fallback
│       ├── utils/              # NPR formatter, Nepal phone check, WhatsApp builder, cookies, WAAPI effects
│       ├── controllers/        # Zustand stores & hooks (zero JSX), including GSAP+Lenis scroll motion
│       ├── routes/             # Lazy-loaded AppRoutes under MainLayout
│       └── views/              # Layouts, pages, Admin tabs, Checkout wizard, Promo modals, Test Gear
│
└── backend/                    # Express + MongoDB Atlas API Server
    ├── .env.example            # Template for MongoDB, JWT, Admin seed, Payment mode, and SMTP alerts
    └── src/
        ├── config/             # env.js + Atlas MongoDB connector with SRV DNS fallback
        ├── middleware/         # JWT auth/admin checks, Helmet/CORS/rate limiters, Multer upload handler
        ├── models/             # Mongoose schemas (User, Product, Brand, Category, FreeGame, Order)
        ├── routes/             # /api/health, /api/auth (+captcha), /api/catalog, /api/orders, /api/payments, /api/admin
        ├── seed/               # Atlas database seeder importing frontend/src/data/*
        └── utils/              # mailer.util.js (Nodemailer), captcha.util.js (SVG), image-optimizer.util.js (Sharp)
```

---

## Local Setup & Environment Variables

### 1. Install Dependencies

```bash
npm --prefix frontend install
npm --prefix backend install
```

### 2. Configure `backend/.env`

Copy `backend/.env.example` to `backend/.env` and fill in your local/deployment secrets:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=<your-mongodb-atlas-uri>
JWT_SECRET=<your-long-random-secret>

# Admin Seed Credentials (for /admin login)
ADMIN_NAME=GAME DEALS Admin
ADMIN_EMAIL=<your-admin-email>
ADMIN_PASSWORD=<strong-admin-password>

# Checkout Payment Mode ('setup' marks Review Order payments Done automatically; use 'live_gateway' later for live gateway verification)
PAYMENT_MODE=setup

# Owner Order Email Alerts (Nodemailer SMTP — e.g. Gmail with App Password)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=<your-sender-gmail>
SMTP_PASS=<your-16-char-gmail-app-password>
SMTP_FROM_NAME=GAME DEALS Nepal
SMTP_FROM_EMAIL=<your-sender-gmail>
OWNER_NOTIFICATION_EMAIL=<owner-inbox-email>
STORE_BASE_URL=http://localhost:5173
SMTP_SEND_CUSTOMER_COPY=false
```

*(Optionally create `frontend/.env` with `VITE_API_URL` for LAN staging; loopback Vite dev automatically proxies `/api` and `/uploads` to `http://localhost:5000`.)*

### 3. Seed MongoDB Atlas (First Time Only)

```bash
npm run backend:seed
```

### 4. Start Development Servers

Run backend and frontend in two terminals:

```bash
# Terminal 1 — Express API + Nodemailer + MongoDB Atlas (port 5000)
npm run backend:dev

# Terminal 2 — Vite + React Frontend (port 5173)
npm run dev
```

---

## Available Scripts (Run From Repo Root)

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Launches `frontend/` Vite dev server (`http://localhost:5173`) |
| `npm run backend:dev` | Launches `backend/` Nodemon dev server (`http://localhost:5000`) |
| `npm run backend` | Starts `backend/` in standard Node mode (`node src/index.js`) |
| `npm run backend:seed` | Seeds MongoDB Atlas collections + admin account |
| `npm run backend:test` | Runs backend `node --test` suite (`27` tests passing) |
| `npm test` | Runs frontend Vitest + RTL suite (`27` test files, `106` tests passing) |
| `npm run lint` | Runs ESLint across both `frontend/` and `backend/` |
| `npm run build` | Builds optimized production bundle in `frontend/dist/` |
| `npm run preview` | Serves the compiled `frontend/dist/` bundle locally |
| `npm run format:check` | Checks Prettier formatting across `frontend/src/` |

---

## Production Deployment Guide (Vercel + Render / Railway + MongoDB Atlas)

1. **MongoDB Atlas:** Create a cluster, copy the SRV connection string (`MONGODB_URI`), and allow your backend host IP (or `0.0.0.0/0` for dynamic managed cloud hosts) in **Atlas Network Access**.
2. **Backend (`backend/` on Render / Railway / Node 20+ Host):**
   - Set **Root Directory** to `backend`, **Build Command** to `npm install`, and **Start Command** to `npm start`. (`app.set('trust proxy', 1)` is enabled in `security.middleware.js`.)
   - Configure required environment variables:
     - `NODE_ENV=production`
     - `MONGODB_URI=<your-atlas-uri>`
     - `JWT_SECRET=<custom random string, minimum 24 characters required in production>`
     - `CLIENT_ORIGIN=https://<your-vercel-domain>`
     - `STORE_BASE_URL=https://<your-vercel-domain>`
     - `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`
     - `PAYMENT_MODE=setup`
     - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_NAME`, `SMTP_FROM_EMAIL`, `OWNER_NOTIFICATION_EMAIL`, `SMTP_SEND_CUSTOMER_COPY=false`
   - Run the seed script once against your Atlas DB (`npm run backend:seed` locally with production `MONGODB_URI`, or `npm run seed` inside the deployed `backend/` shell).
3. **Frontend (`frontend/` on Vercel — SPA rewrites preconfigured in [`frontend/vercel.json`](frontend/vercel.json)):**
   - Set **Root Directory** to `frontend`, **Framework Preset** to `Vite` (`npm run build` -> `dist`).
   - Add environment variable **`VITE_API_URL`** set to your live backend URL (for example `https://your-backend.onrender.com`, no trailing slash).
   - Deploy cleanly — React Router routes (`/play`, `/admin`, `/checkout`, etc.) automatically rewrite to `/index.html`.
