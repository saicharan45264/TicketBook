import { useEffect, useState } from 'react';
import { Search, RotateCcw, Sparkles } from 'lucide-react';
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

const QUICK_CATEGORIES = [
  { label: 'All Events', value: '' },
  { label: 'Concerts', value: 'concert' },
  { label: 'Conferences', value: 'conference' },
  { label: 'Sports', value: 'sports' },
  { label: 'Theatre', value: 'theatre' },
];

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

  async function runSearch(nextFilters) {
    setLoading(true);
    setFeedback(null);
    try {
      const data = await eventsApi.search(nextFilters);
      setEvents(data.events);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }

  async function handleSearch(e) {
    e.preventDefault();
    await runSearch(filters);
  }

  function handleCategoryPill(catValue) {
    const next = { ...filters, category: catValue };
    setFilters(next);
    runSearch(next);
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
        theme: { color: '#7c3aed' },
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
      <div className="relative mb-8 overflow-hidden rounded-3xl border border-violet-500/20 bg-gradient-to-br from-violet-950/90 via-zinc-900 to-fuchsia-950/80 p-7 shadow-xl sm:p-10">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-violet-300">
            <Sparkles className="h-3.5 w-3.5" />
            Curated Live Experiences
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Discover what’s happening in your district
          </h1>
          <p className="mt-2 text-sm text-zinc-300 sm:text-base">
            Book live concerts, tech summits, championship sports, and theatre passes in seconds.
          </p>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {QUICK_CATEGORIES.map((cat) => {
          const active = filters.category === cat.value;
          return (
            <button
              key={cat.label}
              type="button"
              onClick={() => handleCategoryPill(cat.value)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-violet-600 text-white shadow-md shadow-violet-600/25'
                  : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleSearch}
        className="mb-8 rounded-3xl border border-zinc-800 bg-zinc-900/80 p-4 shadow-sm sm:p-5"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            placeholder="Search event name..."
            value={filters.name}
            onChange={(e) => setFilters({ ...filters, name: e.target.value })}
            className="rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
          />
          <input
            type="text"
            placeholder="Venue..."
            value={filters.venue}
            onChange={(e) => setFilters({ ...filters, venue: e.target.value })}
            className="rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
          />
          <select
            value={filters.category}
            onChange={(e) => setFilters({ ...filters, category: e.target.value })}
            className="rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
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
              className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
            />
            <input
              type="number"
              min={0}
              placeholder="Max ₹"
              value={filters.maxPrice}
              onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
              className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
            />
          </div>
          <input
            type="date"
            aria-label="Start date"
            value={filters.startDate}
            onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            className="rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-200 focus:border-violet-500 focus:outline-none"
          />
          <input
            type="date"
            aria-label="End date"
            value={filters.endDate}
            onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            className="rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-200 focus:border-violet-500 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500"
          >
            <Search className="h-4 w-4" />
            <span>Search</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-sm font-semibold text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset</span>
          </button>
        </div>
      </form>

      {feedback && (
        <div
          className={`mb-6 rounded-2xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-zinc-400">Loading events...</div>
      ) : events.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-zinc-800 bg-zinc-900/50 py-14 text-center text-zinc-400">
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
