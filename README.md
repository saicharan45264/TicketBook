# TicketBox — Event Ticket Booking System

A full-stack Event Ticket Booking System built following **Test-Driven Development (Red-Green-Refactor)**, SOLID design principles, and transactional PostgreSQL persistence.

## Tech Stack

- **Backend:** Node.js, Express, Prisma ORM, PostgreSQL (Docker), Zod, JWT (`jsonwebtoken`), `bcryptjs`
- **Frontend:** React, Vite, Tailwind CSS, React Router, Lucide Icons
- **Testing:** Jest + Supertest (Backend integration tests against real PostgreSQL), Vitest + React Testing Library (Frontend component tests)

---

## Project Structure

```text
├── docker-compose.yml        # PostgreSQL 16 container (dev + test databases)
├── docker/init-db.sql        # Initializes ticket_booking_test database
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma     # User, Event, Booking models
│   │   └── seed.js           # Demo admin, user, and sample events
│   ├── src/
│   │   ├── config/           # Environment configuration
│   │   ├── controllers/      # Request parsing & HTTP responses
│   │   ├── middleware/       # JWT auth, Admin RBAC, centralized error handler
│   │   ├── routes/           # /api/auth, /api/events, /api/bookings
│   │   ├── services/         # Business logic & Prisma transactions
│   │   └── utils/            # AppError
│   └── tests/                # Jest + Supertest TDD suites
├── frontend/
│   └── src/
│       ├── api/              # Fetch client wrapper
│       ├── components/       # Navbar, EventCard
│       ├── context/          # AuthContext (JWT + role state)
│       ├── pages/            # AuthPage, EventsDashboard, MyBookingsPage, AdminPage
│       └── test/             # Vitest component tests
├── TEST_REPORT.md            # Latest backend & frontend test suite results
└── prompts/                  # Raw exported AI chat history (see Submission Notes)
```

---

## Local Setup & Running

### Prerequisites
- **Node.js** (v18+ LTS)
- **Docker Desktop** (running)

### 1. Start PostgreSQL with Docker
From the repository root:
```bash
docker compose up -d
```
This starts PostgreSQL 16 on `localhost:5432` and creates both `ticket_booking` and `ticket_booking_test`.

### 2. Backend Setup
```bash
cd backend
cp .env.example .env
# Add your Razorpay Test Mode keys (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) in backend/.env
npm install
npx prisma migrate dev
node prisma/seed.js
npm run dev
```
The API runs at `http://localhost:5001`.

### 3. Frontend Setup
In a separate terminal:
```bash
cd frontend
npm install
npm run dev
```
The React SPA runs at `http://localhost:5173` (proxying `/api` to `http://localhost:5001`).

### Admin & User Accounts
- **Admin Login:** Enter `admin` in the Email field and `admin@123` as the Password.
- **User Account:** Register any valid, deliverable email address (verified via 6-digit email OTP) or sign in with a registered account.

---

## Running Tests

### Backend Integration Tests (against PostgreSQL `ticket_booking_test`)
```bash
cd backend
DATABASE_URL="postgresql://postgres:postgres_password@localhost:5432/ticket_booking_test?schema=public" npx prisma migrate deploy
npm run test:coverage
```

### Frontend Component Tests
```bash
cd frontend
npm test
```

See [TEST_REPORT.md](./TEST_REPORT.md) for the full test execution and coverage output.

---

## API Endpoints

- **Auth:**
  - `POST /api/auth/register` — Register a new user
  - `POST /api/auth/login` — Authenticate and receive JWT
- **Events (Protected):**
  - `GET /api/events` — List all upcoming events
  - `GET /api/events/search` — Filter by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`
  - `POST /api/events` *(Admin only)* — Create event (enforces unique `eventCode`)
  - `PUT /api/events/:id` *(Admin only)* — Update event details
  - `DELETE /api/events/:id` *(Admin only)* — Delete event
  - `POST /api/events/:id/add-seats` *(Admin only)* — Add seats to an event
- **Bookings & Payments (Protected):**
  - `POST /api/events/:id/book` — Atomically book tickets (`{ "tickets": 2 }`)
  - `POST /api/payments/create-order` — Create a Razorpay INR order for ticket booking
  - `POST /api/payments/verify-and-book` — Verify Razorpay HMAC-SHA256 signature and confirm booking
  - `GET /api/bookings/me` — View logged-in user's bookings
  - `POST /api/bookings/:id/cancel` — Cancel own booking before event start and restore seats

---

## Screenshots

### 1. Login & Registration (with Email OTP & Forgot Password)
![Login Page](./screenshots/01-login.png)

### 2. Upcoming Events Dashboard & Search
![Events Dashboard Top](./screenshots/02-events-dashboard-top.jpg)
![Events Grid](./screenshots/03-events-dashboard-list.jpg)

### 3. Event Details & Stand Pricing
![Event Details](./screenshots/04-event-details.jpg)

### 4. Interactive Circular Stadium Blueprint & Zoomable Curved Seat Selection
![Circular Stadium Blueprint](./screenshots/05-stadium-layout.jpg)
![Curved Stand Seat Selection](./screenshots/06-curved-seat-selection.jpg)

### 5. Razorpay INR Checkout & Payment Confirmation
![Razorpay Checkout](./screenshots/07-razorpay-checkout.jpg)
![Razorpay Payment Successful](./screenshots/08-razorpay-success.jpg)

### 6. Booking Confirmation Card & Individual QR Passes
![Booking Confirmation & QR Passes](./screenshots/09-booking-confirmation-qr.jpg)

---

## My AI Usage

### AI Tools Used
- **Antigravity (Gemini)**: Used as an AI pair-programming assistant throughout architecture design, TDD test authoring, backend/frontend implementation, and refactoring.

### How I Used AI
- **Tech Stack & Architecture Analysis:** Evaluated Node.js + Express + Prisma + PostgreSQL vs. FastAPI/MongoDB/MySQL to ensure transactional seat-locking and relational integrity.
- **TDD Workflow (Red-Green-Refactor):** Generated Supertest integration test suites (`auth.test.js`, `events.test.js`, `bookings.test.js`) first, verified failing tests, implemented services/controllers/routes to pass them, and refactored shared helpers.
- **Frontend Implementation:** Built the React + Tailwind CSS SPA (`EventsDashboard`, `MyBookingsPage`, `AdminPage`, `AuthPage`) and Vitest component tests.

### Reflection on AI Impact
- AI significantly accelerated boilerplate setup (Prisma schema, Express middleware, Tailwind layouts) and helped systematically cover edge cases in tests (non-integer ticket counts, concurrent seat bounds, double cancellation, past-event guards).
- Running real integration tests against a Dockerized PostgreSQL instance at every Red-Green-Refactor step ensured all generated code was verified against actual database behavior rather than assumptions.
