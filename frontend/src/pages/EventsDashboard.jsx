import { useEffect, useState } from 'react';
import { Search, RotateCcw } from 'lucide-react';
import { eventsApi, paymentsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import EventCard from '../components/EventCard';

const INITIAL_FILTERS = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

export default function EventsDashboard() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [loading, setLoading] = useState(true);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function loadUpcoming() {
    setLoading(true);
    try {
      const data = await eventsApi.listUpcoming();
      setEvents(data.events);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUpcoming();
  }, []);

  async function handleSearch(e) {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);
    try {
      const data = await eventsApi.search(filters);
      setEvents(data.events);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    setFilters(INITIAL_FILTERS);
    setFeedback(null);
    loadUpcoming();
  }

  async function completeDirectBooking(eventId, tickets) {
    const data = await eventsApi.book(eventId, tickets);
    setFeedback({
      type: 'success',
      message: `Booked ${tickets} ticket(s) for "${data.booking.event.name}" — Total: ₹${data.booking.totalPrice.toFixed(2)}`,
    });
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === eventId
          ? { ...ev, seatsAvailable: ev.seatsAvailable - tickets }
          : ev
      )
    );
  }

  async function handleBook(eventId, tickets) {
    setBookingBusy(true);
    setFeedback(null);
    try {
      let order;
      try {
        order = await paymentsApi.createOrder(eventId, tickets);
      } catch (orderErr) {
        if (orderErr.message?.toLowerCase().includes('not configured')) {
          await completeDirectBooking(eventId, tickets);
          setBookingBusy(false);
          return;
        }
        throw orderErr;
      }

      if (!window.Razorpay) {
        await completeDirectBooking(eventId, tickets);
        setBookingBusy(false);
        return;
      }

      const options = {
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'TicketBox',
        description: `${tickets} ticket(s) for ${order.eventName}`,
        order_id: order.orderId,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
        },
        theme: { color: '#4f46e5' },
        handler: async (response) => {
          try {
            const data = await paymentsApi.verifyAndBook({
              eventId,
              tickets,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            setFeedback({
              type: 'success',
              message: `Payment verified! Booked ${tickets} ticket(s) for "${data.booking.event.name}" — Total: ₹${data.booking.totalPrice.toFixed(2)}`,
            });
            setEvents((prev) =>
              prev.map((ev) =>
                ev.id === eventId
                  ? { ...ev, seatsAvailable: ev.seatsAvailable - tickets }
                  : ev
              )
            );
          } catch (verifyErr) {
            setFeedback({ type: 'error', message: verifyErr.message });
          } finally {
            setBookingBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setBookingBusy(false);
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (resp) => {
        setFeedback({
          type: 'error',
          message: resp.error?.description || 'Payment failed. Please try again.',
        });
        setBookingBusy(false);
      });
      rzp.open();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
      setBookingBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-8 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-6 text-white shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold sm:text-3xl">Upcoming Events</h1>
        <p className="mt-1 text-indigo-100">
          Discover concerts, conferences, sports, and theatre near you.
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            placeholder="Event name..."
            value={filters.name}
            onChange={(e) => setFilters({ ...filters, name: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          <input
            type="text"
            placeholder="Venue..."
            value={filters.venue}
            onChange={(e) => setFilters({ ...filters, venue: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          <select
            value={filters.category}
            onChange={(e) => setFilters({ ...filters, category: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Categories</option>
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={0}
              placeholder="Min ₹"
              value={filters.minPrice}
              onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <input
              type="number"
              min={0}
              placeholder="Max ₹"
              value={filters.maxPrice}
              onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <input
            type="date"
            aria-label="Start date"
            value={filters.startDate}
            onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          <input
            type="date"
            aria-label="End date"
            value={filters.endDate}
            onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            <Search className="h-4 w-4" />
            <span>Search</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset</span>
          </button>
        </div>
      </form>

      {feedback && (
        <div
          className={`mb-6 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-slate-500">Loading events...</div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center text-slate-500">
          No matching upcoming events found.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => (
            <EventCard
              key={ev.id}
              event={ev}
              onBook={handleBook}
              bookingBusy={bookingBusy}
            />
          ))}
        </div>
      )}
    </div>
  );
}
