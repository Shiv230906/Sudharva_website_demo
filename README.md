# SUDHARVA MARATHON 2027 – Full-Stack Gaming Application

A comprehensive full-stack 3D gaming and marathon tracking web application built from scratch for **SUDHARVA MARATHON 2027**.

## 🚀 Key Highlights & Architecture

- **Strict UI Alignment**: Follows the deep navy blue, pink/magenta, purple, soft grey, and white color palette. No coins or crypto gamification—features athletic medals, badges, digital certificates, and physical finisher kits.
- **3D Virtual Marathon**: Powered by Three.js & React Three Fiber featuring:
  - Asphalt marathon highway with 5 distinct running lanes.
  - Realistic start/finish arch banners and palm-tree lined coastal road.
  - Distant sunset skyline environment with ambient fog and glowing city contours.
  - Perpetual procedural running avatars with rhythmic leg/arm oscillations, torso bobbing, forward lean, and smooth position lerping when steps update.
  - Dynamic 3D HTML participant nametags displaying rank, steps, and percentage.
- **Fundraising Step Business Logic**:
  - **Rule**: Every **₹5** of eligible verified supporter net contributions generates **1 step**.
  - Registration fees do **not** generate steps.
  - Failed, pending, cancelled payments and refunds are excluded from step calculations.
  - Step calculations and milestone progressions are strictly enforced by the Django backend.
- **Django REST Framework Backend**:
  - Participant management, contributions, step progress, leaderboard, milestones, certificates, and physical gift tracking.
  - SQLite default for instant zero-config launch with full MySQL production configuration and migration scripts.
- **Three Core Pages**:
  1. **Overview (`/`)**: Hero section, live 3D marathon track, Rahul's metrics, supporter donation form, nearby competitors, and community stats.
  2. **Leaderboard (`/leaderboard`)**: Live standings, 5K/10K/21K category filters, search participant input, elevated top-3 podium, and full ranking table with rank changes.
  3. **Achievements (`/achievements`)**: 25% Starter, 50% Halfway Hero, 75% Final Stretch, 100% Finisher milestones, badge collection, digital certificate generator, physical finisher kit shipment tracker, and activity feed.

---

## 📁 Project Structure

```
sudharva-gaming/
├── frontend/                     # Next.js, React, TypeScript, Tailwind CSS
│   ├── src/
│   │   ├── components/           # Header, NotificationBanner, UI cards
│   │   │   └── scene3d/          # Three.js 3D Virtual Marathon, Track & Procedural Runners
│   │   ├── mock/                 # Realistic development data (10 sample runners)
│   │   ├── pages/                # Overview (/), Leaderboard (/leaderboard), Achievements (/achievements)
│   │   ├── services/             # DRF API client with seamless fallback
│   │   ├── styles/               # Glassmorphism, custom scrollbar & Tailwind
│   │   └── types/                # TypeScript interfaces
│   └── package.json
├── backend/                      # Python, Django, Django REST Framework
│   ├── gaming/                   # Core application
│   │   ├── management/commands/  # Seed command (`seed_marathon.py`)
│   │   ├── models.py             # Event, Category, Participant, Contribution, StepProgress, etc.
│   │   ├── serializers.py        # REST serializers
│   │   ├── services.py           # ₹5 = 1 step calculation & rank engine
│   │   ├── tests.py              # Unit tests for step calculation & financial rules
│   │   ├── urls.py               # REST API endpoints
│   │   └── views.py              # Overview, Leaderboard, Contribution, Achievements APIs
│   ├── sudharva_backend/         # Django project settings & CORS configuration
│   ├── .env.example              # Environment variables template
│   └── manage.py
├── database/                     # MySQL Relational Schema
│   └── schema.sql                # Complete MySQL DDL tables, indexes, and constraints
└── README.md
```

---

## 🏃 Running the Application

### 1. Start the Django Backend

Open PowerShell / Terminal:
```powershell
cd sudharva-gaming\backend
.\venv\Scripts\Activate.ps1
python manage.py runserver 8000
```
Backend will start on `http://127.0.0.1:8000/`.
- Test data is already seeded with all 10 participants: Rahul, Arjun, Neha, Kavya, Meera, Dev, Isha, Rohan, Ananya, Vikram.
- To re-run tests: `python manage.py test gaming`

### 2. Start the Next.js Frontend

In a second PowerShell / Terminal:
```powershell
cd sudharva-gaming\frontend
npm run dev
```
Frontend will be accessible at:
- **Overview**: `http://localhost:3000/`
- **Leaderboard**: `http://localhost:3000/leaderboard`
- **Achievements**: `http://localhost:3000/achievements`

---

## 🗄️ MySQL Database Setup (Optional Production DB)

If you have MySQL installed locally or in production:
1. Create a database: `CREATE DATABASE sudharva_db;`
2. Apply the schema:
   ```bash
   mysql -u root -p sudharva_db < sudharva-gaming/database/schema.sql
   ```
3. Set environment variable or configure `.env` in `backend/`:
   ```env
   DB_ENGINE=mysql
   DB_NAME=sudharva_db
   DB_USER=root
   DB_PASSWORD=your_password
   DB_HOST=127.0.0.1
   DB_PORT=3306
   ```
4. Run migrations:
   ```powershell
   python manage.py migrate
   python manage.py seed_marathon
   ```
