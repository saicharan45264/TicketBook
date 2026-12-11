import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import EventCard from '../components/EventCard';

describe('EventCard', () => {
  const futureTime = new Date(Date.now() + 86400000).toISOString();
  const pastTime = new Date(Date.now() - 86400000).toISOString();

  it('renders event details and links to the event detail page without an inline Book button', () => {
    render(
      <MemoryRouter>
        <EventCard
          event={{
            id: 'evt-1',
            eventCode: 'HYD-1',
            name: 'Jazz Night Hyderabad',
            venue: 'Shilpakala Vedika',
            category: 'concert',
            dateTime: futureTime,
            ticketPrice: 499,
            seatsAvailable: 10,
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Jazz Night Hyderabad')).toBeInTheDocument();
    expect(screen.getByText('10 seats available')).toBeInTheDocument();
    expect(screen.getByText('₹499.00')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /book/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/events/evt-1');
  });

  it('shows Sold Out badge when seatsAvailable is 0', () => {
    render(
      <MemoryRouter>
        <EventCard
          event={{
            id: 'evt-2',
            eventCode: 'HYD-2',
            name: 'Sold Out Show',
            venue: 'Arena',
            category: 'sports',
            dateTime: futureTime,
            ticketPrice: 799,
            seatsAvailable: 0,
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Sold Out')).toBeInTheDocument();
  });

  it('shows Event Started badge when event has already started', () => {
    render(
      <MemoryRouter>
        <EventCard
          event={{
            id: 'evt-3',
            eventCode: 'HYD-3',
            name: 'Past Show',
            venue: 'Hall',
            category: 'theatre',
            dateTime: pastTime,
            ticketPrice: 399,
            seatsAvailable: 20,
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Event Started')).toBeInTheDocument();
  });
});
