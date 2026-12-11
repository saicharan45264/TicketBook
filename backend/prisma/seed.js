const bcrypt = require('bcryptjs');
const prisma = require('../src/db/prisma');

async function main() {
  const adminPassword = await bcrypt.hash('Admin123!', 10);
  const userPassword = await bcrypt.hash('User123!', 10);

  await prisma.user.upsert({
    where: { email: 'admin@ticketbox.dev' },
    update: {},
    create: {
      name: 'Admin User',
      email: 'admin@ticketbox.dev',
      passwordHash: adminPassword,
      role: 'ADMIN',
    },
  });

  await prisma.user.upsert({
    where: { email: 'user@ticketbox.dev' },
    update: {},
    create: {
      name: 'Demo User',
      email: 'user@ticketbox.dev',
      passwordHash: userPassword,
      role: 'USER',
    },
  });

  const sampleEvents = [
    {
      eventCode: 'CON-2026-01',
      name: 'Midnight Synthwave Live',
      venue: 'Starlight Amphitheatre',
      category: 'concert',
      dateTime: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      ticketPrice: 499,
      seatsAvailable: 120,
    },
    {
      eventCode: 'CNF-2026-02',
      name: 'Cloud & AI Architecture Summit',
      venue: 'Metro Convention Center',
      category: 'conference',
      dateTime: new Date(Date.now() + 12 * 24 * 60 * 60 * 1000),
      ticketPrice: 1499,
      seatsAvailable: 80,
    },
    {
      eventCode: 'SPT-2026-03',
      name: 'Championship Finals Night',
      venue: 'National Stadium',
      category: 'sports',
      dateTime: new Date(Date.now() + 18 * 24 * 60 * 60 * 1000),
      ticketPrice: 799,
      seatsAvailable: 250,
    },
    {
      eventCode: 'THT-2026-04',
      name: 'The Glass Orchestra',
      venue: 'Royal Opera House',
      category: 'theatre',
      dateTime: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000),
      ticketPrice: 699,
      seatsAvailable: 45,
    },
  ];

  for (const ev of sampleEvents) {
    await prisma.event.upsert({
      where: { eventCode: ev.eventCode },
      update: { ticketPrice: ev.ticketPrice },
      create: ev,
    });
  }

  console.log('Seeded admin, demo user, and sample upcoming events.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
