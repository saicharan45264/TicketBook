const AppError = require('./AppError');

const LAYOUT_TEMPLATES = {
  concert: {
    layoutName: 'Arena Concert Bowl',
    stageLabel: 'MAIN CONCERT STAGE',
    stands: [
      { id: 'PIT', name: 'Fan Pit (Stagefront)', multiplier: 2.0, rows: ['A', 'B'], cols: 8 },
      { id: 'GOLD', name: 'Gold Stand', multiplier: 1.4, rows: ['C', 'D', 'E'], cols: 10 },
      { id: 'SILVER', name: 'Silver Gallery', multiplier: 1.0, rows: ['F', 'G'], cols: 12 },
    ],
  },
  conference: {
    layoutName: 'Summit Auditorium',
    stageLabel: 'KEYNOTE PODIUM',
    stands: [
      { id: 'EXEC', name: 'Executive Front', multiplier: 1.8, rows: ['A', 'B'], cols: 8 },
      { id: 'DELEGATE', name: 'Delegate Zone', multiplier: 1.3, rows: ['C', 'D'], cols: 10 },
      { id: 'GENERAL', name: 'Standard Hall', multiplier: 1.0, rows: ['E', 'F'], cols: 10 },
    ],
  },
  sports: {
    layoutName: 'Stadium Arena',
    stageLabel: 'CENTER ARENA / PITCH',
    stands: [
      { id: 'PAVILION', name: 'Pavilion Front', multiplier: 2.0, rows: ['A', 'B'], cols: 8 },
      { id: 'NORTH', name: 'North Stand', multiplier: 1.4, rows: ['C', 'D'], cols: 10 },
      { id: 'UPPER', name: 'Upper Deck', multiplier: 1.0, rows: ['E', 'F', 'G'], cols: 12 },
    ],
  },
  theatre: {
    layoutName: 'Proscenium Theatre',
    stageLabel: 'PROSCENIUM STAGE',
    stands: [
      { id: 'ORCH', name: 'Royal Orchestra', multiplier: 1.8, rows: ['A', 'B'], cols: 8 },
      { id: 'DRESS', name: 'Dress Circle', multiplier: 1.35, rows: ['C', 'D'], cols: 10 },
      { id: 'BALCONY', name: 'Grand Balcony', multiplier: 1.0, rows: ['E', 'F'], cols: 10 },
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

/**
 * Generates a distinct stand-based seat layout for an event.
 * Stands nearest the stage carry the highest ticket prices.
 */
function generateSeatLayout(event) {
  const cat = (event.category || 'concert').toLowerCase();
  const template = LAYOUT_TEMPLATES[cat] || LAYOUT_TEMPLATES.concert;
  const seed = hashCode(event.eventCode || event.id || 'default');
  const colOffset = seed % 3; // 0, 1, or 2 seats variation per event

  const stands = template.stands.map((stand, standIdx) => {
    const price = Math.round(event.ticketPrice * stand.multiplier);
    const cols = Math.max(6, stand.cols - (standIdx === 0 ? 0 : colOffset));
    const rows = stand.rows.map((rowLabel) => ({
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
    }));

    return {
      id: stand.id,
      name: stand.name,
      multiplier: stand.multiplier,
      price,
      rows,
    };
  });

  return {
    layoutName: template.layoutName,
    stageLabel: template.stageLabel,
    stands,
  };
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
  calculateSeatsPrice,
};
