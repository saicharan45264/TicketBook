import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import EventCard from '../components/EventCard';

describe('EventCard', () => {
  const futureTime = new Date(Date.now() + 86400000).toISOString();
  const pastTime = new Date(Date.now() - 86400000).toISOString();

  it('renders event details and calls onBook with selected ticket count', () => {
    const onBook = vi.fn();
    render(
      <EventCard
        event={{
          id: '1',
          eventCode: 'EVT-1',
          name: 'Jazz Night',
          venue: 'Blue Note',
          category: 'concert',
          dateTime: futureTime,
          ticketPrice: 50,
          seatsAvailable: 10,
        }}
        onBook={onBook}
        bookingBusy={false}
      />
    );

    expect(screen.getByText('Jazz Night')).toBeInTheDocument();
    expect(screen.getByText('10 seats available')).toBeInTheDocument();

    const input = screen.getByLabelText('Tickets');
    fireEvent.change(input, { target: { value: '3' } });

    const btn = screen.getByRole('button', { name: 'Book' });
    expect(btn).not.toBeDisabled();
    fireEvent.click(btn);

    expect(onBook).toHaveBeenCalledWith('1', 3);
  });

  it('disables booking when event is sold out', () => {
    render(
      <EventCard
        event={{
          id: '2',
          eventCode: 'EVT-2',
          name: 'Sold Out Show',
          venue: 'Arena',
          category: 'sports',
          dateTime: futureTime,
          ticketPrice: 80,
          seatsAvailable: 0,
        }}
        onBook={vi.fn()}
        bookingBusy={false}
      />
    );

    const btn = screen.getByRole('button', { name: 'Sold Out' });
    expect(btn).toBeDisabled();
  });

  it('disables booking when event has already started', () => {
    render(
      <EventCard
        event={{
          id: '3',
          eventCode: 'EVT-3',
          name: 'Past Show',
          venue: 'Hall',
          category: 'theatre',
          dateTime: pastTime,
          ticketPrice: 40,
          seatsAvailable: 20,
        }}
        onBook={vi.fn()}
        bookingBusy={false}
      />
    );

    const btn = screen.getByRole('button', { name: 'Started' });
    expect(btn).toBeDisabled();
  });
});
