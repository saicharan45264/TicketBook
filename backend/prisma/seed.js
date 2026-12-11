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

  const hyderabadEvents = [
    {
      eventCode: 'MOV-AVENGERS-2026',
      name: 'Avengers: Doomsday (4K Laser Atmos 3D)',
      venue: 'AMB Cinemas 4K Laser Atmos, Gachibowli, Hyderabad',
      category: 'movie',
      dateTime: new Date('2026-12-18T10:30:00+05:30'),
      ticketPrice: 177,
      seatsAvailable: 104,
      imageUrl: '/uploads/hyd-avengers-doomsday.jpg',
    },
    {
      eventCode: 'IND-ZIM-ODI-2027',
      name: 'India vs Zimbabwe ODI',
      venue: 'Rajiv Gandhi International Cricket Stadium, Uppal, Hyderabad',
      category: 'sports',
      dateTime: new Date('2027-06-03T13:00:00+05:30'),
      ticketPrice: 1200,
      seatsAvailable: 33300,
      imageUrl: '/uploads/hyd-ind-zim-odi.jpg',
    },
    {
      eventCode: 'HYD-DRUM-2026',
      name: 'Drum Tao India Tour 2026',
      venue: 'Sarath City Capital Mall, Kondapur, Hyderabad',
      category: 'concert',
      dateTime: new Date('2026-12-20T19:00:00+05:30'),
      ticketPrice: 499,
      seatsAvailable: 3700,
      imageUrl: '/uploads/hyd-drum-tao.jpg',
    },
    {
      eventCode: 'HYD-MGS-2026',
      name: 'MG Sreekumar Live in Concert',
      venue: 'Shilpakala Vedika, Madhapur, Hyderabad',
      category: 'concert',
      dateTime: new Date('2026-12-27T18:30:00+05:30'),
      ticketPrice: 999,
      seatsAvailable: 3700,
      imageUrl: '/uploads/hyd-mg-sreekumar.jpg',
    },
    {
      eventCode: 'HYD-IJOY-2026',
      name: 'IndiaJoy 2026: Creator & Esports Conclave',
      venue: 'Bharat Future City, Hyderabad',
      category: 'conference',
      dateTime: new Date('2026-12-18T10:00:00+05:30'),
      ticketPrice: 1499,
      seatsAvailable: 3700,
      imageUrl: '/uploads/hyd-indiajoy.jpg',
    },
    {
      eventCode: 'HYD-NYE-2026',
      name: 'Farewell 2026 Neon Soiree',
      venue: 'Smaaash, Inorbit Mall, HITEC City, Hyderabad',
      category: 'sports',
      dateTime: new Date('2026-12-31T20:00:00+05:30'),
      ticketPrice: 1299,
      seatsAvailable: 3700,
      imageUrl: '/uploads/hyd-neon-soiree.jpg',
    },
    {
      eventCode: 'HYD-ARR-2027',
      name: 'A.R. Rahman — The Wonderment Tour Live',
      venue: 'Gachibowli Stadium, Hyderabad',
      category: 'concert',
      dateTime: new Date('2027-01-31T19:00:00+05:30'),
      ticketPrice: 2499,
      seatsAvailable: 3700,
      imageUrl: '/uploads/hyd-ar-rahman.jpg',
    },
    {
      eventCode: 'HYD-RNG-2026',
      name: 'Hyderabad Stand-Up & Theatre Night',
      venue: 'Rangbhoomi Spaces, Gachibowli, Hyderabad',
      category: 'theatre',
      dateTime: new Date('2026-12-22T20:00:00+05:30'),
      ticketPrice: 399,
      seatsAvailable: 3700,
      imageUrl: '/uploads/hyd-rangbhoomi.jpg',
    },
  ];

  for (const ev of hyderabadEvents) {
    await prisma.event.upsert({
      where: { eventCode: ev.eventCode },
      update: {
        name: ev.name,
        venue: ev.venue,
        category: ev.category,
        dateTime: ev.dateTime,
        ticketPrice: ev.ticketPrice,
        seatsAvailable: ev.seatsAvailable,
        imageUrl: ev.imageUrl,
      },
      create: ev,
    });
  }

  console.log('Seeded admin, demo user, and 6 upcoming Hyderabad events with posters.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
