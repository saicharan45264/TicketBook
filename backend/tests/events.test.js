const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/db/prisma');
const { resetDatabase, createTestUser } = require('./helpers');

describe('Events API (/api/events)', () => {
  let adminToken;
  let userToken;

  const futureDate = (daysAhead = 7) =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
  const pastDate = (daysAgo = 2) =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    await resetDatabase();
    ({ token: adminToken } = await createTestUser({
      name: 'Admin',
      email: 'admin@example.com',
      role: 'ADMIN',
    }));
    ({ token: userToken } = await createTestUser({
      name: 'Regular User',
      email: 'user@example.com',
      role: 'USER',
    }));
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('rejects unauthenticated requests to /api/events with 401', async () => {
    const res = await request(app).get('/api/events');
    expect(res.status).toBe(401);
  });

  describe('POST /api/events', () => {
    it('allows ADMIN to create a new event', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-101',
          name: 'Rock Concert',
          venue: 'Madison Square',
          category: 'concert',
          dateTime: futureDate(10),
          ticketPrice: 75.5,
          seatsAvailable: 100,
        });

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        eventCode: 'EVT-101',
        name: 'Rock Concert',
        venue: 'Madison Square',
        category: 'concert',
        ticketPrice: 75.5,
        seatsAvailable: 100,
      });
    });

    it('rejects non-admin users with 403', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'EVT-102',
          name: 'Tech Conf',
          venue: 'Convention Center',
          category: 'conference',
          dateTime: futureDate(5),
          ticketPrice: 120,
          seatsAvailable: 50,
        });

      expect(res.status).toBe(403);
    });

    it('rejects duplicate eventCode with 409', async () => {
      const payload = {
        eventCode: 'EVT-DUP',
        name: 'First Event',
        venue: 'Hall A',
        category: 'theatre',
        dateTime: futureDate(5),
        ticketPrice: 40,
        seatsAvailable: 20,
      };

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...payload, name: 'Second Event' });

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/event code/i);
    });
  });

  describe('GET /api/events', () => {
    it('lists only upcoming events and excludes past events', async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'PAST-1',
            name: 'Past Show',
            venue: 'Old Hall',
            category: 'concert',
            dateTime: new Date(pastDate(3)),
            ticketPrice: 30,
            seatsAvailable: 10,
          },
          {
            eventCode: 'UP-1',
            name: 'Upcoming Show',
            venue: 'New Arena',
            category: 'sports',
            dateTime: new Date(futureDate(3)),
            ticketPrice: 60,
            seatsAvailable: 50,
          },
        ],
      });

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].eventCode).toBe('UP-1');
    });

    it('returns a single event by id via GET /api/events/:id', async () => {
      const ev = await prisma.event.create({
        data: {
          eventCode: 'GET-ONE-1',
          name: 'Single Event',
          venue: 'Hyderabad',
          category: 'concert',
          dateTime: new Date(futureDate(4)),
          ticketPrice: 499,
          seatsAvailable: 100,
        },
      });

      const res = await request(app)
        .get(`/api/events/${ev.id}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.event.id).toBe(ev.id);
      expect(res.body.event.eventCode).toBe('GET-ONE-1');
    });

    it('returns stand-based seat layout with highest prices nearest stage via GET /api/events/:id/seats', async () => {
      const ev = await prisma.event.create({
        data: {
          eventCode: 'SEATS-HYD-1',
          name: 'Concert Layout',
          venue: 'Gachibowli Stadium',
          category: 'concert',
          dateTime: new Date(futureDate(5)),
          ticketPrice: 500,
          seatsAvailable: 100,
        },
      });

      const res = await request(app)
        .get(`/api/events/${ev.id}/seats`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.layout.stands.length).toBeGreaterThanOrEqual(3);
      const [nearest, middle, farthest] = res.body.layout.stands;
      expect(nearest.price).toBeGreaterThan(middle.price);
      expect(middle.price).toBeGreaterThanOrEqual(farthest.price);
      expect(Array.isArray(res.body.occupiedSeats)).toBe(true);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'SRCH-1',
            name: 'Jazz Night',
            venue: 'Blue Note',
            category: 'concert',
            dateTime: new Date(futureDate(2)),
            ticketPrice: 50,
            seatsAvailable: 30,
          },
          {
            eventCode: 'SRCH-2',
            name: 'AI Summit',
            venue: 'Tech Park',
            category: 'conference',
            dateTime: new Date(futureDate(15)),
            ticketPrice: 200,
            seatsAvailable: 100,
          },
        ],
      });
    });

    it('filters by name, category, and price range', async () => {
      const res = await request(app)
        .get('/api/events/search')
        .query({ name: 'jazz', category: 'concert', minPrice: 20, maxPrice: 80 })
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].eventCode).toBe('SRCH-1');
    });

    it('filters by venue and date range', async () => {
      const startDate = futureDate(10);
      const endDate = futureDate(20);

      const res = await request(app)
        .get('/api/events/search')
        .query({ venue: 'Tech Park', startDate, endDate })
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].eventCode).toBe('SRCH-2');
    });
  });

  describe('PUT /api/events/:id', () => {
    it('allows ADMIN to update event details and rejects duplicate eventCode', async () => {
      const ev1 = await prisma.event.create({
        data: {
          eventCode: 'UPD-1',
          name: 'Original Name',
          venue: 'Venue 1',
          category: 'concert',
          dateTime: new Date(futureDate(5)),
          ticketPrice: 50,
          seatsAvailable: 40,
        },
      });
      await prisma.event.create({
        data: {
          eventCode: 'UPD-2',
          name: 'Other Event',
          venue: 'Venue 2',
          category: 'sports',
          dateTime: new Date(futureDate(6)),
          ticketPrice: 60,
          seatsAvailable: 40,
        },
      });

      const okRes = await request(app)
        .put(`/api/events/${ev1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated Name', ticketPrice: 55 });

      expect(okRes.status).toBe(200);
      expect(okRes.body.event.name).toBe('Updated Name');
      expect(okRes.body.event.ticketPrice).toBe(55);

      const dupRes = await request(app)
        .put(`/api/events/${ev1.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'UPD-2' });

      expect(dupRes.status).toBe(409);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('allows ADMIN to delete an event and forbids regular users', async () => {
      const ev = await prisma.event.create({
        data: {
          eventCode: 'DEL-1',
          name: 'To Delete',
          venue: 'Hall',
          category: 'theatre',
          dateTime: new Date(futureDate(5)),
          ticketPrice: 25,
          seatsAvailable: 10,
        },
      });

      const forbiddenRes = await request(app)
        .delete(`/api/events/${ev.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(forbiddenRes.status).toBe(403);

      const res = await request(app)
        .delete(`/api/events/${ev.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);

      const found = await prisma.event.findUnique({ where: { id: ev.id } });
      expect(found).toBeNull();
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows ADMIN to add seats and rejects invalid seat counts', async () => {
      const ev = await prisma.event.create({
        data: {
          eventCode: 'SEAT-1',
          name: 'Seat Test',
          venue: 'Arena',
          category: 'sports',
          dateTime: new Date(futureDate(5)),
          ticketPrice: 45,
          seatsAvailable: 20,
        },
      });

      const badRes = await request(app)
        .post(`/api/events/${ev.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: -5 });
      expect(badRes.status).toBe(400);

      const res = await request(app)
        .post(`/api/events/${ev.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });

      expect(res.status).toBe(200);
      expect(res.body.event.seatsAvailable).toBe(70);
    });
  });

  describe('Event image upload & imageUrl', () => {
    it('allows ADMIN to upload an image and returns imageUrl, forbids regular users', async () => {
      const tinyPng = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
        'base64'
      );

      const forbiddenRes = await request(app)
        .post('/api/events/upload-image')
        .set('Authorization', `Bearer ${userToken}`)
        .attach('image', tinyPng, 'poster.png');
      expect(forbiddenRes.status).toBe(403);

      const okRes = await request(app)
        .post('/api/events/upload-image')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', tinyPng, 'poster.png');

      expect(okRes.status).toBe(200);
      expect(okRes.body.imageUrl).toMatch(/^\/uploads\/.+\.png$/);

      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'IMG-1',
          name: 'Visual Concert',
          venue: 'Arena',
          category: 'concert',
          dateTime: futureDate(5),
          ticketPrice: 799,
          seatsAvailable: 100,
          imageUrl: okRes.body.imageUrl,
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.event.imageUrl).toBe(okRes.body.imageUrl);
    });

    it('rejects non-image uploads with 400', async () => {
      const res = await request(app)
        .post('/api/events/upload-image')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', Buffer.from('not an image'), 'test.txt');

      expect(res.status).toBe(400);
    });
  });
});
