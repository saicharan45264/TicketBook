# Test Report

## Backend Integration Tests (Jest + Supertest + PostgreSQL)

Command: `cd backend && npm run test:coverage`

```text
PASS tests/auth.test.js
  Auth API (/api/auth)
    POST /api/auth/register
      ✓ registers a new user and returns user + JWT token
      ✓ rejects duplicate email with 409
      ✓ rejects invalid input (missing name, bad email, short password) with 400
    POST /api/auth/login
      ✓ logs in with valid credentials and returns JWT token
      ✓ rejects wrong password with 401
      ✓ rejects unknown email with 401
    Registration OTP Verification (/api/auth/register/send-otp & verify-otp)
      ✓ rejects mismatched password and confirmPassword with 400
      ✓ sends OTP, rejects invalid OTP, and creates user on valid OTP
    Forgot Password (/api/auth/forgot-password/send-otp & reset)
      ✓ sends reset OTP, validates confirmPassword, resets password, and allows login with new password

PASS tests/bookings.test.js
  Bookings API (/api/events/:id/book & /api/bookings)
    POST /api/events/:id/book
      ✓ books tickets, decrements seatsAvailable, and records totalPrice & CONFIRMED status
      ✓ rejects non-whole, zero, or negative ticket counts without changing seats
      ✓ rejects booking when requested tickets exceed seatsAvailable
      ✓ rejects booking a past event
      ✓ rejects booking more than 6 tickets per account for the same event
      ✓ books specific seats using stand pricing, blocks double-booking, and frees seats on cancel
    GET /api/bookings/me
      ✓ returns only the logged-in user bookings with event details
    POST /api/bookings/:id/cancel
      ✓ cancels a booking, restores seatsAvailable, and rejects double cancellation
      ✓ forbids another user from cancelling someone else booking
      ✓ rejects cancelling a booking after the event has started

PASS tests/events.test.js
  Events API (/api/events)
    ✓ rejects unauthenticated requests to /api/events with 401
    POST /api/events
      ✓ allows ADMIN to create a new event
      ✓ rejects non-admin users with 403
      ✓ rejects duplicate eventCode with 409
    GET /api/events
      ✓ lists only upcoming events and excludes past events
      ✓ returns a single event by id via GET /api/events/:id
      ✓ returns stand-based seat layout with highest prices nearest stage via GET /api/events/:id/seats
    GET /api/events/search
      ✓ filters by name, category, and price range
      ✓ filters by venue and date range
    PUT /api/events/:id
      ✓ allows ADMIN to update event details and rejects duplicate eventCode
    DELETE /api/events/:id
      ✓ allows ADMIN to delete an event and forbids regular users
    POST /api/events/:id/add-seats
      ✓ allows ADMIN to add seats and rejects invalid seat counts
    Event image upload & imageUrl
      ✓ allows ADMIN to upload an image and returns imageUrl, forbids regular users
      ✓ rejects non-image uploads with 400

PASS tests/payments.test.js
  Payments API (/api/payments - Razorpay INR)
    POST /api/payments/create-order
      ✓ creates a Razorpay INR order in paise for valid event and ticket count
      ✓ rejects order creation when tickets exceed seatsAvailable
    POST /api/payments/verify-and-book
      ✓ verifies HMAC signature, books tickets, decrements seats, and saves Razorpay IDs
      ✓ rejects invalid payment signature with 400 without changing seats

    POST /api/bookings/:id/cancel (Razorpay refund)
      ✓ calls Razorpay payments.refund and records razorpayRefundId on cancellation
      ✓ keeps booking CONFIRMED and seats unchanged if Razorpay refund API fails
      ✓ issues 0% refund and skips Razorpay refund when cancelled within 2 hours of event

Test Suites: 4 passed, 4 total
Tests:       40 passed, 40 total
```

## Frontend Component Tests (Vitest + React Testing Library)

Command: `cd frontend && npm test`

```text
 ✓ src/test/EventCard.test.jsx (3 tests)
   ✓ EventCard > renders event details and links to the event detail page without an inline Book button
   ✓ EventCard > shows Sold Out badge when seatsAvailable is 0
   ✓ EventCard > shows Event Started badge when event has already started

 ✓ src/test/MyBookingsPage.test.jsx (3 tests)
   ✓ MyBookingsPage > separates cancelled bookings and toggles to show only cancelled bookings
   ✓ MyBookingsPage > generates separate QR passes with Share buttons for each ticket in an active booking
   ✓ MyBookingsPage > blurs QR code and shows cancellation notice when viewing a cancelled booking

Test Files  2 passed (2)
     Tests  6 passed (6)
```
