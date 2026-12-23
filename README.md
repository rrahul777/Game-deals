<p align="left">
  <img src="frontend/public/brand/gamedeals-logo.png" alt="GAME DEALS logo" width="80" height="45" />
</p>

# GAME DEALS — Gaming Gear & PC Accessories Storefront + Admin & Order Alert System

> **Build Your Battlestation.** · Genuine gaming gear, delivered across Nepal.  
> Full-stack **GAME DEALS** e-commerce platform structured with strict frontend **MVC** (`frontend/`: React 18, Vite 6, Tailwind CSS 3, Zustand 5, Axios, GSAP + Lenis, Lucide React) and an **Express 4 + MongoDB Atlas** backend (`backend/` + `api/index.js` Vercel Serverless adapter, Nodemailer SMTP, Multer + Sharp WebP optimizer, and SVG Vector CAPTCHA).
>
> **Note:** Active learning/storefront project. Never commit `.env`, `backend/.env`, `frontend/.env`, `atlas-credentials.env`, or `context_prompt.txt` to version control.

---

## Key Features & Architecture

- **Automatic "Payment Done" on Checkout Review Order:**
  - When `PAYMENT_MODE=setup` (default), adding gear to cart, filling `/checkout`, selecting any payment method (`Cash on Delivery`, `eSewa Digital Wallet`, `Khalti Digital Wallet`, `Fonepay QR`, or `Bank Transfer / ConnectIPS`), and clicking **`REVIEW ORDER`** marks the order payment as **`paid`** (`Confirmed (Payment Done)`, `PAID-<OrderNumber>`).
  - Confirmed paid orders appear in **`/admin` -> Orders & Customers** with a green **`Payment Done`** badge and trigger an owner email notification.
  - Set `PAYMENT_MODE=live_gateway` in environment variables when integrating live merchant gateway verification.

- **Store Owner Order & Game Key Emails (Nodemailer SMTP + Inline CID Logo):**
  - Every new website order invokes [`backend/src/utils/mailer.util.js`](backend/src/utils/mailer.util.js) to email an HTML + plain-text order receipt to `OWNER_NOTIFICATION_EMAIL` with the **GAME DEALS** controller logo embedded inline (`frontend/public/brand/gamedeals-logo.png`), customer contact buttons (`+977 ...`, email), shipping details, NPR totals, and an explicit **Free Digital Game Claim Verdict (`YES` / `NO`)**.
  - Inside **`/admin` -> Overview**, the **Owner Order Email Alerts** card shows email configuration status and lets you send a 1-click **Sample Order Email** without modifying orders or inventory.

- **Uniform Iconography & Responsive Navigation Choreography:**
  - **Unified Icon System:** All UI icons render through [`frontend/src/views/components/common/icon.view.jsx`](frontend/src/views/components/common/icon.view.jsx) wrapping `lucide-react` with standardized stroke width (`1.75`) and sizes (`16` dense, `20` default, `24` tab bar), ensuring consistent visual weight across the storefront and admin views.
  - **GPU-Only Animations & Reduced Motion:** Built with CSS custom properties (`--ease-out`, `--ease-spring`, `--dur-fast/base/medium` in `frontend/src/styles/motion-tokens.css`), GSAP + Lenis smooth scrolling, and full `@media (prefers-reduced-motion: reduce)` fallbacks.
  - **Menu & Navigation Controls Implemented:**
    1. **Hamburger to X** morphing mobile drawer button (`SiteHeader` / `MobileMenuDrawer`).
    2. **Mobile Tab Bar** (`MobileTabBar`) with sliding bubble indicator (`useSlidingIndicator`), single-bounce active icon, expanding active label, hide-on-scroll (`useHeaderScrollController`), and `data-cart-target` badge ping.
    3. **Collapsible Desktop Sidebars** (`AdminPage` & Shop `FilterSidebar`) with `grid-template-columns` transitions, hover tooltips, and `gamedeals_*` `localStorage` persistence (`useSidebarCollapse`).
    4. **Vertical Sliding Rail Marker** across desktop tabs in `AdminPage` and `HardwareTesterPage`.
    5. **Mobile Quick-Actions Radial Menu** (`RadialMenu`) above `MobileTabBar` (hidden on `/checkout` & `/admin`).
    6. **Cascade Dropdowns** (`CategoriesDropdown` & `TestGearDropdown`) with staggered reveals.
    7. **Responsive Expandable Breadcrumbs** (`Breadcrumb` collapsing middle segments on mobile).
    8. **Snap Bottom Sheets** (`MobileFilterSheet` half/full snap handle + mobile sort/actions sheet in `SortDropdown`).
    9. **Desktop 3D Flip Tiles** in `TestGearDropdown` (`@media (hover: hover) and (pointer: fine)` with tap-to-open on touch devices).
    10. **Product Card Context Menu** (desktop right-click & mobile 500ms touch long-press for Add to Cart, Compare, View details, and Copy link).
    11. **Upgraded Command Palette** (`SearchModal` via `Ctrl/Cmd+K` or `/`) with debounced grouped results (`Products`, `Categories`, `Brands`, `Pages`, `Actions`) and sliding highlight row.
    12. **Hide-on-Scroll Listing Toolbar** (`ProductListingPage` filter/sort row).
    13. **Scroll-Synced Worm Pagination** (`WormPagination` across carousels and New Arrivals / Offers / Top Gear shelves).
    14. **Admin Kebab Popover Menus** (`KebabMenu` portaled on order cards, customer cards, and product rows/cards).
    15. **Touch-Swipe & Keyboard-Arrow Tabs** (`HardwareTesterPage` and `ProductDetailPage`).
    16. **Snap Horizontal Chip Scrollers** (`BrandPills` and `NewArrivals` category pills with dynamic edge fade masks).

- **Admin Portal (`/admin`) with Stateless Hybrid SVG CAPTCHA & Image Pipeline:**
  - Protected by [`AdminLoginGate`](frontend/src/views/components/admin/admin-login-gate.view.jsx) with mixed-case vector SVG CAPTCHA ([`backend/src/utils/captcha.util.js`](backend/src/utils/captcha.util.js)) combining single-use local memory tracking with HMAC-SHA256 stateless token verification for serverless compatibility, plus tab-scoped `sessionStorage` and `<AdminSessionGuard />` auto-logout when leaving `/admin`.
  - 3-step Product Add/Edit wizard, Brands & Free Games management, Bar Diagrams on Overview, single-pass `GET /api/admin/bootstrap` caching, and `sharp` WebP resizing ([`backend/src/utils/image-optimizer.util.js`](backend/src/utils/image-optimizer.util.js)).

- **Nepal Storefront, Free Digital Games Vault & `/play` Arcade Portal:**
  - Signature Plasma + Ember theme (white/light mode default, instant theme toggle), NPR pricing, 77-district Nepal checkout (`HEX10` / `GG500` coupons), WhatsApp checkout builder, side-by-side gear comparison (`/compare`), hardware diagnostic tools (`/tester` for keyboard, mouse, controller, and stereo audio), and 3-tier Free Digital Games unlocked and redeemed on `/play`.

---

## Tech Stack

### Frontend (`frontend/`)
- **Core:** JavaScript (ES2022 modules, JSDoc `@typedef`), React 18 (`react@^18.3.1`), React Router v6 (`react-router-dom@^6.28.0`)
- **State & Networking:** Zustand 5 (`zustand@^5.0.2`), Axios (`axios@^1.22.0`)
- **Styling, Motion & Icons:** Tailwind CSS 3 (`tailwindcss@^3.4.17`), GSAP (`gsap@^3.15.1`), Lenis (`lenis@^1.3.31`), `lucide-react` (`^0.469.0`) via unified `Icon` wrapper
- **Tooling & Testing:** Vite 6 (`vite@^6.2.0`), Vitest (`^2.1.8`), React Testing Library (`^16.1.0`), `jsdom`, ESLint 9, Prettier 3

### Backend & Vercel Serverless (`backend/` + `api/`)
- **Runtime & Framework:** Node.js 20+ ESM, Express 4 (`express@^4.21.2`), Mongoose 8 (`mongoose@^8.9.5`)
- **Security & Performance:** `helmet`, `cors`, `express-rate-limit`, `express-mongo-sanitize`, `hpp`, `compression`, `bcryptjs`, `jsonwebtoken`
- **Media & Email:** `multer`, `sharp`, `nodemailer` (`^10.6.7`)

---

## Architecture & Directory Layout

```text
GAME_DEALS/
├── package.json                # Root workspace runner scripts (dev, build, test, lint, backend:*)
├── vercel.json                 # Single-project Full-Stack Vercel config (Vite build + /api Serverless rewrites)
├── .vercelignore               # Excludes local secrets, dev caches, and build artifacts from Vercel deploys
├── .gitignore                  # Ignores node_modules, dist, .env secrets, atlas-credentials.env, context_prompt.txt
├── README.md                   # Project & deployment guide
│
├── api/
│   └── index.js                # Vercel Serverless Function adapter wrapping backend/src/app.js + Atlas seed
│
├── frontend/                   # React + Vite + Tailwind MVC Storefront & Admin UI
│   ├── vercel.json             # Optional standalone frontend-only Vercel SPA config
│   ├── vite.config.js          # Dev server (/api & /uploads proxy), chunk splitting, Vitest config
│   ├── public/brand/           # Transparent GAME DEALS controller logo PNG + PWA/tab icons
│   ├── public/images/          # Hardware product photography, game covers, hero assets
│   └── src/
│       ├── constants/          # Store metadata, storage keys, delivery/payment rules, routes, ANSI 104-key map
│       ├── data/               # Initial seed JSON (products, categories, brands, 77 districts, free games)
│       ├── models/             # Pure business rules & JSDoc typedefs
│       ├── services/           # Axios API client, catalog caching, cross-tab sync, localStorage fallback
│       ├── utils/              # NPR formatter, Nepal phone validation, WhatsApp links, cookies, motion helpers
│       ├── controllers/        # Zustand stores & React hooks (zero JSX) + controller unit tests
│       ├── routes/             # Lazy-loaded AppRoutes inside MainLayout
│       └── views/              # Layouts, pages, Admin tabs, Checkout steps, Promo modals, Test Gear, Icon wrapper
│
└── backend/                    # Express + MongoDB Atlas API Server
    ├── .env.example            # Template for MongoDB, JWT, Admin seed, Payment mode, and SMTP alerts
    ├── tests/api.test.js       # Node test suite covering auth, CAPTCHA, uploads, orders, and emails
    └── src/
        ├── config/             # env.js + Atlas MongoDB connector with SRV DNS fallback
        ├── middleware/         # JWT auth/admin guards, Helmet/CORS/rate limiters, serverless-safe Multer upload
        ├── models/             # Mongoose schemas (User, Product, Brand, Category, FreeGame, Order)
        ├── routes/             # /api/health, /api/auth (+captcha), /api/catalog, /api/orders, /api/payments, /api/admin
        ├── seed/               # Idempotent Atlas seeder importing frontend/src/data/*
        └── utils/              # mailer.util.js, captcha.util.js, image-optimizer.util.js, game-keys.util.js
```

---

## Local Setup & Environment Variables

### 1. Install Dependencies

```bash
npm --prefix frontend install
npm --prefix backend install
```

### 2. Configure `backend/.env`

Copy `backend/.env.example` to `backend/.env` and fill in your credentials:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=<your-mongodb-atlas-uri>
JWT_SECRET=<your-long-random-secret>

# Admin Seed Credentials (for /admin login)
ADMIN_NAME="GAME DEALS Admin"
ADMIN_EMAIL=<your-admin-email>
ADMIN_PASSWORD=<strong-admin-password>

# Checkout Payment Mode ('setup' marks Review Order payments Done automatically; use 'live_gateway' later)
PAYMENT_MODE=setup

# Owner Order Email Alerts (Nodemailer SMTP — e.g. Gmail App Password)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=<your-sender-gmail>
SMTP_PASS=<your-16-char-gmail-app-password>
SMTP_FROM_NAME="GAME DEALS Nepal"
SMTP_FROM_EMAIL=<your-sender-gmail>
OWNER_NOTIFICATION_EMAIL=<owner-inbox-email>
STORE_BASE_URL=http://localhost:5173
SMTP_SEND_CUSTOMER_COPY=false
```

*(Optionally create `frontend/.env` with `VITE_API_URL` for LAN/split-origin staging; local Vite dev automatically proxies `/api` and `/uploads` to `http://localhost:5000`.)*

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
| `npm run backend:test` | Runs backend `node --test` suite (`28` tests passing) |
| `npm test` | Runs frontend Vitest + RTL suite (`31` test files, `119` tests passing) |
| `npm run lint` | Runs ESLint across both `frontend/` and `backend/` |
| `npm run build` | Builds optimized production bundle in `frontend/dist/` |
| `npm run preview` | Serves the compiled `frontend/dist/` bundle locally |
| `npm run format:check` | Checks Prettier formatting across `frontend/src/` |

---

## Deploying to Vercel

### Option A: Single Full-Stack Vercel Project (Recommended)

This repository includes a root [`vercel.json`](vercel.json) and serverless adapter [`api/index.js`](api/index.js) so both the Vite React frontend (`frontend/dist`) and Express API (`/api/*`) deploy together on one Vercel domain without CORS configuration headaches.

1. **Prepare MongoDB Atlas:**
   - Ensure your cluster is live and add **`0.0.0.0/0`** in MongoDB Atlas **Network Access -> IP Access List** so Vercel's dynamic serverless IPs can connect.
2. **Import the Repository in Vercel:**
   - Connect your GitHub/GitLab/Bitbucket repository in the Vercel dashboard.
   - Leave **Root Directory** empty (repository root `./`) so Vercel picks up the root [`vercel.json`](vercel.json) automatically.
   - Do **not** set `VITE_API_URL` in Vercel (same-origin `/api/...` requests route directly to `api/index.js`).
3. **Add Environment Variables in Vercel Project Settings:**
   - `NODE_ENV` = `production`
   - `MONGODB_URI` = your MongoDB Atlas SRV connection string
   - `JWT_SECRET` = random secret string **24+ characters long** (also signs stateless cross-instance CAPTCHAs)
   - `ADMIN_NAME` = `GAME DEALS Admin`
   - `ADMIN_EMAIL` = your Admin login email
   - `ADMIN_PASSWORD` = your strong Admin login password
   - `PAYMENT_MODE` = `setup`
   - *(Optional, for email alerts & `/play` game keys)*: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_NAME`, `SMTP_FROM_EMAIL`, `OWNER_NOTIFICATION_EMAIL`, `SMTP_SEND_CUSTOMER_COPY=false`
   - *(Optional)*: `STORE_BASE_URL` / `CLIENT_ORIGIN` if using a custom production domain (automatically falls back to `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` when unset).
4. **Deploy:**
   - Trigger the deploy (or run `vercel --prod` with the Vercel CLI).
   - On the first request to any `/api/*` endpoint, `api/index.js` connects to Atlas and runs the idempotent `seedDatabase()` check automatically.
5. **Note About Product Images on Vercel Serverless:**
   - Vercel Serverless Functions run on an ephemeral, read-only repo filesystem (`/tmp` is temporary per instance). In production on Vercel, paste permanent `https://` image URLs in **`/admin`** (stored cleanly in MongoDB and validated via SSRF checks) or commit static assets inside `frontend/public/images/`.

### Option B: Split Deployment (Backend on Vercel / Render / Railway + Frontend on Vercel)

If you prefer deploying `backend/` and `frontend/` as separate projects:

1. **Backend (`backend/` on Vercel with `Root Directory: backend`):** Uses [`backend/vercel.json`](backend/vercel.json) and [`backend/api/index.js`](backend/api/index.js) with bundled seed/email fallback assets (`npm install`, serverless Express router). Or deploy on Render/Railway (`Root Directory: backend`, `Start Command: npm start`) for persistent `/uploads` disk storage. Set the environment variables from `backend/.env.example` and `CLIENT_ORIGIN=https://<your-frontend-vercel-domain>`.
2. **Frontend (`frontend/` on Vercel with `Root Directory: frontend`):** Uses [`frontend/vercel.json`](frontend/vercel.json) with `VITE_API_URL=https://<your-backend-host>`.


<img width="1887" height="1021" alt="image" src="https://github.com/user-attachments/assets/17f9f640-e35d-4aba-aee5-fc9be84b34ea" />

