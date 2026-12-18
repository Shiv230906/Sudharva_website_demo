# SUDHARVA Marathon 2027 — Virtual Race & Fundraising Gaming Module

A full-stack virtual marathon fundraising experience for **SUDHARVA Marathon 2027**. Verified supporter contributions propel each participant along an interactive 3D virtual race track, unlock achievement milestones, and update live standings.

---

## 1. Project Overview

* **Participant Overview (`/`):** Interactive 3D virtual marathon track with Mixamo humanoid runners, camera presets (`Race View`, `Front`, `Side`, `Top`, `Reset`), zoom (`+`/`-`, wheel/pinch), track scrolling, runner inspector panel, fundraising metrics, nearby competitors, and community impact summary.
* **Detailed Leaderboard (`/leaderboard`):** Searchable, paginated standings by category (`5K`, `10K`, `21K`) with a top-3 podium and logged-in user standing summary.
* **Achievements & Rewards (`/achievements`):** Milestone progression (`25%`, `50%`, `75%`, `100%`), digital certificate issuance, physical finisher kit tracking, and verified contribution history.
* **Server-Authoritative Fundraising Ledger:** **₹5 (`500` paise)** of net verified supporter contributions generates **1 virtual step**, tracked via an append-only ledger (`ContributionLedgerEntry`) with webhook signature verification, idempotency, refunds, and chargebacks.

---

## 2. Technology Stack

* **Frontend:** Next.js `14.2.18` (Pages Router), React `18`, TypeScript `5`, Tailwind CSS `3.4`, Three.js `0.187` / `@react-three/fiber` / `@react-three/drei`, `lucide-react`
* **Backend:** Python `3.11+`, Django `5.2+`, Django REST Framework `3.15+`, `django-cors-headers`
* **Database:** MySQL `8.0+` (via `PyMySQL`), with SQLite fallback for quick local development

---

## 3. Folder Structure

```text
Sudharva_website_demo/
├── backend/
│   ├── gaming/
│   │   ├── management/commands/seed_marathon.py
│   │   ├── migrations/
│   │   ├── admin.py
│   │   ├── models.py          # Participant, Contribution, ContributionLedgerEntry, PaymentWebhookEvent, StepProgress, etc.
│   │   ├── serializers.py
│   │   ├── services.py        # Integer-paise conversion, HMAC webhook verification, rank engine
│   │   ├── tests.py           # 12 SRS financial & payment workflow unit tests
│   │   ├── urls.py
│   │   └── views.py
│   ├── sudharva_backend/
│   │   ├── __init__.py        # PyMySQL MySQLdb shim
│   │   ├── settings.py
│   │   └── urls.py
│   ├── .env.example
│   ├── manage.py
│   └── requirements.txt
├── database/
│   └── schema.sql             # MySQL 8 DDL schema matching Django models
├── frontend/
│   ├── public/
│   │   └── models/marathon/avatars/   # 15 Mixamo FBX characters (Running.fbx .. Running (14).fbx)
│   ├── src/
│   │   ├── components/
│   │   │   ├── Header.tsx             # Persistent shared header
│   │   │   ├── SudharvaLogo.tsx       # Transparent SVG + CSS brand lockup
│   │   │   └── scene3d/               # MarathonScene, MarathonTrack, RunnerAvatar, fbxAvatarManager
│   │   ├── mock/marathonData.ts       # Offline sample dataset
│   │   ├── pages/                     # _app.tsx, index.tsx, leaderboard.tsx, achievements.tsx
│   │   ├── services/api.ts            # Session-cached API client with timeout & mock fallback
│   │   └── types/index.ts
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
├── .gitignore
└── README.md
```

---

## 4. Prerequisites

* **Node.js** `18.x` or `20+` and **npm** `9+`
* **Python** `3.11+` (or `3.12` / `3.13`)
* **MySQL** `8.0+` (optional for local quick-start when using `DB_ENGINE=sqlite`)

---

## 5. Backend Installation

### Windows (PowerShell)
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### Linux / macOS
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

---

## 6. Frontend Installation

Run from `frontend/`:
```bash
cd frontend
npm install
```
*(Preserves `package.json` and `package-lock.json`.)*

---

## 7. Environment Variable Setup

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env`:
```powershell
# Windows PowerShell
Copy-Item backend\.env.example backend\.env
```
```bash
# Linux / macOS
cp backend/.env.example backend/.env
```
Configure `DJANGO_SECRET_KEY`, `DB_ENGINE` (`mysql` or `sqlite`), MySQL credentials (`DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`), `STEP_CONVERSION_RATE_PAISE=500`, `CAMPAIGN_CODE=SUDHARVA-2027`, and `PAYMENT_WEBHOOK_SECRET`.

### Frontend (`frontend/.env.local`)
Copy `frontend/.env.example` to `frontend/.env.local`:
```powershell
# Windows PowerShell
Copy-Item frontend\.env.example frontend\.env.local
```
```bash
# Linux / macOS
cp frontend/.env.example frontend/.env.local
```
Set `NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api/gaming` and `NEXT_PUBLIC_DATA_MODE=auto`.

---

## 8. Database Configuration

### Option A: MySQL (Recommended / Production)
1. Create the database in MySQL:
   ```sql
   CREATE DATABASE sudharva_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
2. Optional standalone SQL initialization:
   ```bash
   mysql -u root -p sudharva_db < database/schema.sql
   ```
3. Set `DB_ENGINE=mysql` and credentials in `backend/.env`.

### Option B: SQLite (Quick Local Preview)
Set `DB_ENGINE=sqlite` in `backend/.env` (default fallback if `DB_ENGINE` is omitted).

---

## 9. Database Migration & Seed Commands

Inside `backend/` with the virtual environment activated:
```bash
python manage.py makemigrations
python manage.py migrate
python manage.py seed_marathon
```

---

## 10. Backend Startup Command

Inside `backend/` with the virtual environment activated:
```bash
python manage.py runserver 8000
```
API base URL: `http://127.0.0.1:8000/api/gaming/`

---

## 11. Frontend Startup Command

Inside `frontend/`:
```bash
# Development server
npm run dev

# Or production build & start
npm run build
npm run start
```
Open `http://localhost:3000/` in your browser.

---

## 12. How to Run Tests

### Backend Unit & Payment Ledger Tests (12 SRS cases)
```bash
cd backend
python manage.py test gaming -v 2
```

### Frontend TypeScript Check & Build
```bash
cd frontend
npx tsc --noEmit
npm run build
```

---

## 13. Switching Between Mock & API Modes

Set `NEXT_PUBLIC_DATA_MODE` in `frontend/.env.local`:
* `mock`: Always renders sample data from `src/mock/marathonData.ts` without network requests.
* `api`: Targets the Django backend defined in `NEXT_PUBLIC_API_URL`.
* `auto` (default): Fetches from Django (`2.5s` timeout) and falls back seamlessly to local sample data if the backend is offline.

---

## 14. Configuring 3D Avatar Assets

* **Active Mixamo FBX Models:** Placed in `frontend/public/models/marathon/avatars/` (`Running.fbx` through `Running (14).fbx`).
* **Asset Management (`src/components/scene3d/fbxAvatarManager.ts`):**
  * Bounding-box normalization automatically scales every model to `2.30 m` height and aligns feet flush on `Y = 0` regardless of source units (e.g., `Running (3).fbx` is `378.48` raw units vs `~176` for others).
  * Prioritizes the logged-in participant (`priority >= 90`) first, caches parsed templates across page transitions, downscales oversized embedded textures (`512px` diffuse / `256px` detail), and uses `SkeletonUtils.clone` for independent per-runner animation mixers.
* *(Legacy placeholder README directory `frontend/public/models/avatars/` is preserved untouched for backwards compatibility.)*

---

## 15. Known Limitations

1. **Large Source FBX Payloads (`~708 MB` across 15 files):** The 15 Mixamo FBX files remain in source `.fbx` format (`Running (1)`–`(14)` are 27–83 MB each) because no offline FBX-to-GLB converter (`fbx2gltf` / Blender / `gltf-transform`) was installed in the build environment. Converting them to compressed GLB (`Draco` + `WebP/KTX2`) is recommended before high-traffic production CDN deployment.
2. **Payment Gateway Credentials:** `ContributionInitiateView` (`POST /api/gaming/contributions/initiate/`) and `PaymentWebhookView` (`POST /api/gaming/payments/webhook/`) implement pending order creation, HMAC-SHA256 verification, idempotency, and ledger recalculation, but live Razorpay/payment-gateway HTTP order-creation calls and production webhook secrets must still be configured for live checkout.

---

## 16. Integration Requirements for the Existing SUDHARVA Website

1. **Authentication & Participant Mapping:** Pass the authenticated participant's `bib_number` (or session token) from SUDHARVA auth to `/api/gaming/dashboard/?bib=...` instead of the default demo BIB `SUD-2027-01`.
2. **CORS Configuration:** Set `CORS_ALLOWED_ORIGINS` in `backend/.env` to match the deployed SUDHARVA domain.
3. **Payment Gateway Wiring:**
   * Configure the payment gateway webhook to call `POST /api/gaming/payments/webhook/` with HMAC-SHA256 signature header (`X-Sudharva-Signature` or `X-Razorpay-Signature`) signed using `PAYMENT_WEBHOOK_SECRET`.
   * Replace the local `order_...` ID generator in `ContributionInitiateView` with the gateway SDK's server-side order API call.
4. **Media / CDN Hosting:** Serve `frontend/public/models/marathon/avatars/` behind a CDN with long `Cache-Control` headers (`public, max-age=31536000, immutable`).
