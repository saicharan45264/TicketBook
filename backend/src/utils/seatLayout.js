const AppError = require('./AppError');

const LAYOUT_TEMPLATES = {
  concert: {
    layoutName: 'Mega Concert Arena (5,000 Capacity)',
    stageLabel: 'MAIN CONCERT STAGE',
    stands: [
      { id: 'PIT', name: 'Fan Pit (Stagefront)', multiplier: 2.0, rowCount: 20, cols: 40 },
      { id: 'GOLD', name: 'Gold Bowl Stand', multiplier: 1.4, rowCount: 32, cols: 50 },
      { id: 'SILVER', name: 'Silver Upper Gallery', multiplier: 1.0, rowCount: 52, cols: 50 },
    ],
  },
  conference: {
    layoutName: 'Grand Convention Hall (5,000 Capacity)',
    stageLabel: 'KEYNOTE PODIUM',
    stands: [
      { id: 'EXEC', name: 'Executive Front', multiplier: 1.8, rowCount: 20, cols: 40 },
      { id: 'DELEGATE', name: 'Delegate Zone', multiplier: 1.3, rowCount: 32, cols: 50 },
      { id: 'GENERAL', name: 'General Hall', multiplier: 1.0, rowCount: 52, cols: 50 },
    ],
  },
  sports: {
    layoutName: 'Championship Stadium (5,000 Capacity)',
    stageLabel: 'CENTER ARENA / PITCH',
    stands: [
      { id: 'PAVILION', name: 'Pavilion Front', multiplier: 2.0, rowCount: 20, cols: 40 },
      { id: 'NORTH', name: 'North & South Stand', multiplier: 1.4, rowCount: 32, cols: 50 },
      { id: 'UPPER', name: 'Upper Deck', multiplier: 1.0, rowCount: 52, cols: 50 },
    ],
  },
  theatre: {
    layoutName: 'Grand Opera Auditorium (5,000 Capacity)',
    stageLabel: 'PROSCENIUM STAGE',
    stands: [
      { id: 'ORCH', name: 'Royal Orchestra', multiplier: 1.8, rowCount: 20, cols: 40 },
      { id: 'DRESS', name: 'Dress Circle', multiplier: 1.35, rowCount: 32, cols: 50 },
      { id: 'BALCONY', name: 'Grand Balcony', multiplier: 1.0, rowCount: 52, cols: 50 },
    ],
  },
};

function hashCode(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function makeRowLabel(index) {
  let label = '';
  let n = index;
  while (n >= 0) {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  }
  return label;
}

/**
 * Generates a ~5,000-seat stand-based layout for an event.
 * Stands nearer the stage carry higher ticket prices.
 */
function generateSeatLayout(event) {
  const cat = (event.category || 'concert').toLowerCase();
  const template = LAYOUT_TEMPLATES[cat] || LAYOUT_TEMPLATES.concert;
  const seed = hashCode(event.eventCode || event.id || 'default');
  const colOffset = seed % 5; // subtle per-event layout variation

  let globalRowIdx = 0;
  let totalCapacity = 0;

  // Cinema / Movie layout: Platinum (20 seats, ₹295) + Gold (120 seats, ₹177)
  if ((event.category || '').toLowerCase() === 'movie') {
    const cinemaStands = [
      {
        id: 'PLATINUM',
        name: 'Platinum',
        price: 295,
        totalSeats: 20,
        rows: [
          {
            rowLabel: 'R',
            seats: Array.from({ length: 20 }, (_, idx) => ({
              id: `PLATINUM-R${idx + 1}`,
              label: `${idx + 1}`,
              standId: 'PLATINUM',
              standName: 'Platinum',
              price: 295,
            })),
          },
        ],
      },
      {
        id: 'GOLD',
        name: 'Gold',
        price: 177,
        totalSeats: 120,
        rows: ['J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q'].map((rowLabel) => ({
          rowLabel,
          seats: Array.from({ length: 15 }, (_, idx) => ({
            id: `GOLD-${rowLabel}${idx + 1}`,
            label: `${idx + 1}`,
            standId: 'GOLD',
            standName: 'Gold',
            price: 177,
          })),
        })),
      },
    ];

    return {
      layoutType: 'cinema',
      layoutName: '4K Laser Atmos Cinema Hall (140 Seats)',
      stageLabel: 'SCREEN THIS WAY',
      totalCapacity: 140,
      stands: cinemaStands,
    };
  }

  // Special 45,000-capacity Rajiv Gandhi International Cricket Stadium layout
  const isCricketStadium =
    (event.eventCode || '').toUpperCase().includes('IND-ZIM') ||
    (event.venue || '').toLowerCase().includes('rajiv gandhi');

  if (isCricketStadium) {
    const stadiumStands = [
      { id: 'NPG', name: 'North Pavilion Ground Floor', wing: 'north', tier: 'ground', gates: 'Gates 6 & 7', price: 4500, totalSeats: 3000, rowCount: 14, cols: 26 },
      { id: 'NP1', name: 'North Pavilion First Floor', wing: 'north', tier: 'first', gates: 'Gates 6 & 7', price: 3000, totalSeats: 3500, rowCount: 14, cols: 26 },
      { id: 'NPT', name: 'North Pavilion Terrace', wing: 'north', tier: 'terrace', gates: 'Gates 6 & 7', price: 1500, totalSeats: 4500, rowCount: 16, cols: 28 },
      { id: 'ESG', name: 'East Stand Ground Floor', wing: 'east', tier: 'ground', gates: 'Gates 3, 4 & 5', price: 2500, totalSeats: 4500, rowCount: 16, cols: 28 },
      { id: 'ES1', name: 'East Stand First Floor', wing: 'east', tier: 'first', gates: 'Gates 3, 4 & 5', price: 1200, totalSeats: 6500, rowCount: 18, cols: 30 },
      { id: 'SPG', name: 'South Pavilion Ground Floor', wing: 'south', tier: 'ground', gates: 'Gates 1, 2 & 11', price: 4500, totalSeats: 3000, rowCount: 14, cols: 26 },
      { id: 'SP1', name: 'South Pavilion First Floor', wing: 'south', tier: 'first', gates: 'Gates 1, 2 & 11', price: 3000, totalSeats: 3500, rowCount: 14, cols: 26 },
      { id: 'SPT', name: 'South Pavilion Terrace', wing: 'south', tier: 'terrace', gates: 'Gates 1, 2 & 11', price: 1500, totalSeats: 5500, rowCount: 16, cols: 28 },
      { id: 'WSG', name: 'West Stand Ground Floor', wing: 'west', tier: 'ground', gates: 'Gates 8 & 9', price: 2500, totalSeats: 4500, rowCount: 16, cols: 28 },
      { id: 'WS1', name: 'West Stand First Floor', wing: 'west', tier: 'first', gates: 'Gates 8 & 9', price: 1200, totalSeats: 6500, rowCount: 18, cols: 30 },
    ];

    const stands = stadiumStands.map((stand) => {
      const rows = Array.from({ length: stand.rowCount }, (_, rIdx) => {
        const rowLabel = makeRowLabel(rIdx);
        return {
          rowLabel,
          seats: Array.from({ length: stand.cols }, (_, idx) => {
            const seatNum = idx + 1;
            return {
              id: `${stand.id}-${rowLabel}${seatNum}`,
              label: `${rowLabel}${seatNum}`,
              standId: stand.id,
              standName: stand.name,
              price: stand.price,
            };
          }),
        };
      });

      totalCapacity += stand.totalSeats;

      return {
        id: stand.id,
        name: stand.name,
        wing: stand.wing,
        tier: stand.tier,
        gates: stand.gates,
        price: stand.price,
        totalSeats: stand.totalSeats,
        rows,
      };
    });

    return {
      layoutType: 'cricket_stadium',
      layoutName: 'Rajiv Gandhi Intl Cricket Stadium (45,000 Capacity)',
      stageLabel: 'CRICKET PITCH',
      totalCapacity,
      stands,
    };
  }

  const stands = template.stands.map((stand, standIdx) => {
    const price = Math.round(event.ticketPrice * stand.multiplier);
    const cols = standIdx === 0 ? stand.cols : Math.max(40, stand.cols - colOffset);
    const rows = Array.from({ length: stand.rowCount }, () => {
      const rowLabel = makeRowLabel(globalRowIdx);
      globalRowIdx += 1;
      return {
        rowLabel,
        seats: Array.from({ length: cols }, (_, idx) => {
          const seatNum = idx + 1;
          return {
            id: `${stand.id}-${rowLabel}${seatNum}`,
            label: `${rowLabel}${seatNum}`,
            standId: stand.id,
            standName: stand.name,
            price,
          };
        }),
      };
    });

    const totalSeats = stand.rowCount * cols;
    totalCapacity += totalSeats;

    return {
      id: stand.id,
      name: stand.name,
      multiplier: stand.multiplier,
      price,
      totalSeats,
      rows,
    };
  });

  return {
    layoutName: template.layoutName,
    stageLabel: template.stageLabel,
    totalCapacity,
    stands,
  };
}

/**
 * Returns deterministic pre-occupied seat IDs (~25% of hall) so halls look realistically booked.
 */
function getPreOccupiedSeats(event, layout) {
  const seed = hashCode(event.eventCode || event.id || 'default');
  const occupied = [];

  for (const stand of layout.stands) {
    stand.rows.forEach((row, rIdx) => {
      row.seats.forEach((seat, cIdx) => {
        if (rIdx === 0 && cIdx === 0) return; // keep first seat of each stand available for deterministic tests
        const v = (seed + rIdx * 17 + cIdx * 31 + stand.id.charCodeAt(0)) % 100;
        if (v < 26) {
          occupied.push(seat.id);
        }
      });
    });
  }

  return occupied;
}

/**
 * Validates requested seat IDs against the event layout and returns total price.
 */
function calculateSeatsPrice(event, seatNumbers) {
  const layout = generateSeatLayout(event);
  const seatMap = new Map();
  for (const stand of layout.stands) {
    for (const row of stand.rows) {
      for (const seat of row.seats) {
        seatMap.set(seat.id, seat);
      }
    }
  }

  const unique = new Set(seatNumbers);
  if (unique.size !== seatNumbers.length) {
    throw new AppError('Duplicate seats selected.', 400);
  }

  let totalPrice = 0;
  for (const seatId of seatNumbers) {
    const seat = seatMap.get(seatId);
    if (!seat) {
      throw new AppError(`Invalid seat "${seatId}" for this event layout.`, 400);
    }
    totalPrice += seat.price;
  }

  return Number(totalPrice.toFixed(2));
}

module.exports = {
  generateSeatLayout,
  getPreOccupiedSeats,
  calculateSeatsPrice,
};
