const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/db/prisma');
const { resetDatabase, createTestUser } = require('./helpers');

describe('Bookings API (/api/events/:id/book & /api/bookings)', () => {
  let userOneToken;
  let userOneId;
  let userTwoToken;
  let upcomingEvent;
  let pastEvent;

  const futureDate = (daysAhead = 5) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  const pastDate = (daysAgo = 1) =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

  beforeEach(async () => {
    await resetDatabase();

    const u1 = await createTestUser({
      name: 'User One',
      email: 'u1@example.com',
      role: 'USER',
    });
    userOneToken = u1.token;
    userOneId = u1.user.id;

    const u2 = await createTestUser({
      name: 'User Two',
      email: 'u2@example.com',
      role: 'USER',
    });
    userTwoToken = u2.token;

    upcomingEvent = await prisma.event.create({
      data: {
        eventCode: 'BOOK-UP-1',
        name: 'Future Concert',
        venue: 'Grand Arena',
        category: 'concert',
        dateTime: futureDate(5),
        ticketPrice: 50,
        seatsAvailable: 10,
      },
    });

    pastEvent = await prisma.event.create({
      data: {
        eventCode: 'BOOK-PAST-1',
        name: 'Past Concert',
        venue: 'Old Arena',
        category: 'concert',
        dateTime: pastDate(1),
        ticketPrice: 50,
        seatsAvailable: 10,
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, decrements seatsAvailable, and records totalPrice & CONFIRMED status', async () => {
      const res = await request(app)
        .post(`/api/events/${upcomingEvent.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        userId: userOneId,
        eventId: upcomingEvent.id,
        tickets: 3,
        totalPrice: 150,
        status: 'CONFIRMED',
      });
      expect(res.body.booking).toHaveProperty('bookedAt');

      const updatedEvent = await prisma.event.findUnique({ where: { id: upcomingEvent.id } });
      expect(updatedEvent.seatsAvailable).toBe(7);
    });

    it('rejects non-whole, zero, or negative ticket counts without changing seats', async () => {
      for (const badTickets of [0, -2, 1.5, 'two']) {
        const res = await request(app)
          .post(`/api/events/${upcomingEvent.id}/book`)
          .set('Authorization', `Bearer ${userOneToken}`)
          .send({ tickets: badTickets });

        expect(res.status).toBe(400);
      }

      const unchanged = await prisma.event.findUnique({ where: { id: upcomingEvent.id } });
      expect(unchanged.seatsAvailable).toBe(10);
    });

    it('rejects booking when requested tickets exceed seatsAvailable', async () => {
      const res = await request(app)
        .post(`/api/events/${upcomingEvent.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 11 });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');

      const unchanged = await prisma.event.findUnique({ where: { id: upcomingEvent.id } });
      expect(unchanged.seatsAvailable).toBe(10);
    });

    it('rejects booking a past event', async () => {
      const res = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/past|already started/i);
    });

    it('rejects booking more than 6 tickets per account for the same event', async () => {
      const overLimit = await request(app)
        .post(`/api/events/${upcomingEvent.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 7 });

      expect(overLimit.status).toBe(400);
      expect(overLimit.body.error).toMatch(/maximum 6/i);

      await request(app)
        .post(`/api/events/${upcomingEvent.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 4 });

      const cumulativeOver = await request(app)
        .post(`/api/events/${upcomingEvent.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 3 });

      expect(cumulativeOver.status).toBe(400);
      expect(cumulativeOver.body.error).toMatch(/maximum 6/i);
    });

    it('books specific seats using stand pricing, blocks double-booking, and frees seats on cancel', async () => {
      const seatsRes = await request(app)
        .get(`/api/events/${upcomingEvent.id}/seats`)
        .set('Authorization', `Bearer ${userOneToken}`);

      const frontStand = seatsRes.body.layout.stands[0];
      const backStand = seatsRes.body.layout.stands[seatsRes.body.layout.stands.length - 1];
      const seatFront = frontStand.rows[0].seats[0].id;
      const seatBack = backStand.rows[0].seats[0].id;
      const expectedTotal = frontStand.price + backStand.price;

      const bookRes = await request(app)
        .post(`/api/events/${upcomingEvent.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ seatNumbers: [seatFront, seatBack] });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.booking.selectedSeats).toEqual([seatFront, seatBack]);
      expect(bookRes.body.booking.tickets).toBe(2);
      expect(bookRes.body.booking.totalPrice).toBe(expectedTotal);

      const dupRes = await request(app)
        .post(`/api/events/${upcomingEvent.id}/book`)
        .set('Authorization', `Bearer ${userTwoToken}`)
        .send({ seatNumbers: [seatFront] });

      expect(dupRes.status).toBe(409);

      await request(app)
        .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);

      const afterCancelSeats = await request(app)
        .get(`/api/events/${upcomingEvent.id}/seats`)
        .set('Authorization', `Bearer ${userTwoToken}`);
      expect(afterCancelSeats.body.occupiedSeats).not.toContain(seatFront);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the logged-in user bookings with event details', async () => {
      await request(app)
        .post(`/api/events/${upcomingEvent.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/events/${upcomingEvent.id}/book`)
        .set('Authorization', `Bearer ${userTwoToken}`)
        .send({ tickets: 1 });

      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(res.status).toBe(200);
      expect(res.body.bookings).toHaveLength(1);
      expect(res.body.bookings[0].tickets).toBe(2);
      expect(res.body.bookings[0].event.eventCode).toBe('BOOK-UP-1');
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('cancels a booking, restores seatsAvailable, and rejects double cancellation', async () => {
      const bookRes = await request(app)
        .post(`/api/events/${upcomingEvent.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 4 });

      const bookingId = bookRes.body.booking.id;

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking.status).toBe('CANCELLED');
      expect(cancelRes.body.booking.refundStatus).toBe('REFUNDED');
      expect(cancelRes.body.booking.refundAmount).toBe(180);
      expect(cancelRes.body.booking.refundedAt).toBeTruthy();

      const restoredEvent = await prisma.event.findUnique({ where: { id: upcomingEvent.id } });
      expect(restoredEvent.seatsAvailable).toBe(10);

      const doubleCancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(doubleCancelRes.status).toBe(400);
    });

    it('forbids another user from cancelling someone else booking', async () => {
      const bookRes = await request(app)
        .post(`/api/events/${upcomingEvent.id}/book`)
        .set('Authorization', `Bearer ${userOneToken}`)
        .send({ tickets: 2 });

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${userTwoToken}`);

      expect(cancelRes.status).toBe(403);
    });

    it('rejects cancelling a booking after the event has started', async () => {
      const booking = await prisma.booking.create({
        data: {
          userId: userOneId,
          eventId: pastEvent.id,
          tickets: 2,
          totalPrice: 100,
          status: 'CONFIRMED',
        },
      });

      const cancelRes = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${userOneToken}`);

      expect(cancelRes.status).toBe(400);
    });
  });
});
