import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import MyBookingsPage from '../pages/MyBookingsPage';
import { bookingsApi } from '../api/client';

vi.mock('../api/client', () => ({
  bookingsApi: {
    myBookings: vi.fn(),
    cancel: vi.fn(),
  },
}));

describe('MyBookingsPage', () => {
  const futureDate = new Date(Date.now() + 86400000).toISOString();

  beforeEach(() => {
    bookingsApi.myBookings.mockResolvedValue({
      bookings: [
        {
          id: 'b-confirmed-1',
          status: 'CONFIRMED',
          tickets: 2,
          totalPrice: 998,
          bookedAt: new Date().toISOString(),
          refundStatus: 'NONE',
          refundAmount: 0,
          user: { name: 'Demo User', email: 'user@ticketbox.dev' },
          event: {
            eventCode: 'CON-1',
            name: 'Active Concert',
            venue: 'Dome',
            category: 'concert',
            dateTime: futureDate,
          },
        },
        {
          id: 'b-cancelled-1',
          status: 'CANCELLED',
          tickets: 1,
          totalPrice: 499,
          bookedAt: new Date().toISOString(),
          refundStatus: 'REFUNDED',
          refundAmount: 499,
          refundedAt: new Date().toISOString(),
          user: { name: 'Demo User', email: 'user@ticketbox.dev' },
          event: {
            eventCode: 'CON-2',
            name: 'Cancelled Show',
            venue: 'Hall',
            category: 'theatre',
            dateTime: futureDate,
          },
        },
      ],
    });
  });

  it('separates cancelled bookings and toggles to show only cancelled bookings', async () => {
    render(<MyBookingsPage />);

    await waitFor(() => {
      expect(screen.getByText('Active Concert')).toBeInTheDocument();
    });
    expect(screen.queryByText('Cancelled Show')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /View Cancelled Bookings \(1\)/i }));

    expect(screen.getByText('Cancelled Show')).toBeInTheDocument();
    expect(screen.queryByText('Active Concert')).not.toBeInTheDocument();
  });

  it('generates separate QR passes with Share buttons for each ticket in an active booking', async () => {
    render(<MyBookingsPage />);

    await waitFor(() => {
      expect(screen.getByText('Active Concert')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /View Booking/i }));

    expect(screen.getAllByTestId('qr-pass-card')).toHaveLength(2);
    expect(screen.getByText('Pass 1 of 2')).toBeInTheDocument();
    expect(screen.getByText('Pass 2 of 2')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Share Pass/i })).toHaveLength(2);
  });

  it('blurs QR code and shows cancellation notice when viewing a cancelled booking', async () => {
    render(<MyBookingsPage />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /View Cancelled Bookings/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /View Cancelled Bookings/i }));
    fireEvent.click(screen.getByRole('button', { name: /View Booking/i }));

    expect(screen.getByText('This order has been cancelled')).toBeInTheDocument();
    expect(screen.getByTestId('booking-qr-wrapper')).toHaveClass('blur-sm');
  });
});
