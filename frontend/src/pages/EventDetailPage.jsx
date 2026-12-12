import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  MapPin,
  Users,
  ShieldCheck,
  Clock,
  Info,
  HelpCircle,
  ChevronDown,
  ExternalLink,
  Sparkles,
  Ticket,
  CheckCircle2,
  X,
  Share2,
  Check,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { eventsApi, bookingsApi, paymentsApi, resolveAssetUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import SeatMap from '../components/SeatMap';

const ORGANIZER_BY_CATEGORY = {
  concert: {
    name: 'District Live & SoundWave Productions',
    email: 'concierge@districtlive.in',
    about: 'Curators of stadium tours, indie music nights, and international live acts across Hyderabad.',
  },
  conference: {
    name: 'FutureCity Tech & Creator Guild',
    email: 'summit@futurecity.in',
    about: 'Hosting India’s premier VFX, gaming, esports, and software architecture conclaves.',
  },
  sports: {
    name: 'Hyderabad Arena & Leisure Collective',
    email: 'events@hydarena.in',
    about: 'Organizers of championship fixtures, interactive gaming nights, and city-wide sporting experiences.',
  },
  theatre: {
    name: 'Rangbhoomi & StageCraft Arts',
    email: 'stage@rangbhoomi.in',
    about: 'Supporting independent theatre, stand-up comedy specials, and intimate cultural evenings.',
  },
  movie: {
    name: 'AMB / SVC Cinemas 4K Laser Atmos',
    email: 'boxoffice@svccinemas.in',
    about: '4K Laser Projection & Dolby Atmos cinema halls with Platinum recliner and Gold seating.',
  },
};

const FAQS = [
  {
    q: 'How many tickets can I book from a single account?',
    a: 'You can purchase a minimum of 1 and a maximum of 6 tickets per account for each event. Separate QR passes are generated for each ticket so you can share them with your group.',
  },
  {
    q: 'How do I enter the venue?',
    a: 'Open "My Bookings" and tap "View Booking" to access your individual QR passes. Present each QR code at the venue gate for scanning.',
  },
  {
    q: 'Can I cancel my booking and get a refund?',
    a: 'Yes! You can cancel from "My Bookings" before the event starts. Refunds are tiered: 90% (>24h before), 80% (12–24h), 60% (6–12h), 30% (2–6h), and no refund within 2 hours of the event.',
  },
  {
    q: 'Is parking available at the venue?',
    a: 'Paid valet and mall/stadium parking are available at the venue. We recommend arriving 45 minutes prior to showtime.',
  },
];

export default function EventDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [event, setEvent] = useState(null);
  const [seatLayout, setSeatLayout] = useState(null);
  const [occupiedSeats, setOccupiedSeats] = useState([]);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [existingTicketsForEvent, setExistingTicketsForEvent] = useState(0);
  const [loading, setLoading] = useState(true);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [bookedSuccess, setBookedSuccess] = useState(null);
  const [copiedPassId, setCopiedPassId] = useState(null);
  const [openFaq, setOpenFaq] = useState(0);
  const [seatModalOpen, setSeatModalOpen] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [evRes, seatsRes, myBookingsRes] = await Promise.all([
          eventsApi.getById(id),
          eventsApi.getSeats(id),
          bookingsApi.myBookings(),
        ]);
        setEvent(evRes.event);
        setSeatLayout(seatsRes.layout);
        setOccupiedSeats(seatsRes.occupiedSeats || []);
        const alreadyBooked = (myBookingsRes.bookings || [])
          .filter((b) => b.eventId === id && b.status === 'CONFIRMED')
          .reduce((sum, b) => sum + b.tickets, 0);
        setExistingTicketsForEvent(alreadyBooked);
      } catch (err) {
        setFeedback({ type: 'error', message: err.message });
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  if (loading) {
    return <div className="py-20 text-center text-zinc-400">Loading event details...</div>;
  }

  if (!event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-zinc-400">Event not found.</p>
        <Link to="/" className="mt-4 inline-block text-sm font-semibold text-violet-400">
          ← Back to Events
        </Link>
      </div>
    );
  }

  const hasStarted = new Date(event.dateTime) <= new Date();
  const isSoldOut = event.seatsAvailable <= 0;
  const remainingAccountAllowance = Math.max(0, 6 - existingTicketsForEvent);
  const maxSelectable = Math.min(6, remainingAccountAllowance, event.seatsAvailable);
  const canOpenBooking = !hasStarted && !isSoldOut && remainingAccountAllowance > 0;
  const isConfirmDisabled = !canOpenBooking || selectedSeats.length === 0 || bookingBusy;

  const selectedTotalPrice = selectedSeats.reduce((sum, s) => sum + s.price, 0);
  const selectedSeatIds = selectedSeats.map((s) => s.id);

  function handleToggleSeat(seat) {
    setSelectedSeats((prev) => {
      const exists = prev.some((s) => s.id === seat.id);
      if (exists) return prev.filter((s) => s.id !== seat.id);
      if (prev.length >= maxSelectable) return prev;
      return [...prev, seat];
    });
  }

  const isCricketMatch =
    (event.eventCode || '').toUpperCase().includes('IND-ZIM') ||
    (event.venue || '').toLowerCase().includes('rajiv gandhi');

  const organizer = isCricketMatch
    ? {
        name: 'Hyderabad Cricket Association (Rajiv Gandhi Intl Stadium)',
        email: 'tickets@hyderabadcricket.in',
        about:
          'Official host of international ODI cricket fixtures at Rajiv Gandhi International Cricket Stadium, Uppal, Hyderabad (45,000 capacity).',
      }
    : ORGANIZER_BY_CATEGORY[event.category?.toLowerCase()] || ORGANIZER_BY_CATEGORY.concert;
  const mapQuery = encodeURIComponent(event.venue);

  function buildSuccessQrPayload(booking, ticketIndex) {
    const passNumber = ticketIndex + 1;
    const seatNumber = booking.selectedSeats?.[ticketIndex] || null;
    return JSON.stringify({
      passId: `${booking.id}-P${passNumber}`,
      ticketNumber: passNumber,
      seatNumber,
      totalTicketsInOrder: booking.tickets,
      bookingId: booking.id,
      status: booking.status,
      attendeeName: booking.user?.name || user?.name || 'Guest',
      attendeeEmail: booking.user?.email || user?.email || '',
      eventCode: event.eventCode,
      eventName: event.name,
      venue: event.venue,
      dateTime: event.dateTime,
      totalPriceINR: booking.totalPrice,
      bookedAt: booking.bookedAt,
    });
  }

  async function handleSharePass(booking, ticketIndex) {
    const passNumber = ticketIndex + 1;
    const passId = `${booking.id}-P${passNumber}`;
    const seatNumber = booking.selectedSeats?.[ticketIndex];
    const shareText = `🎉 TicketBox Entry Pass (${passNumber}/${booking.tickets})\n🎟️ Event: ${event.name}\n📍 Venue: ${event.venue}\n📅 Date: ${new Date(event.dateTime).toLocaleString()}${seatNumber ? `\n💺 Seat: ${seatNumber}` : ''}\nPass ID: ${passId}`;

    try {
      if (navigator.share) {
        await navigator.share({ title: `${event.name} — Pass ${passNumber}`, text: shareText });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
      }
      setCopiedPassId(passId);
      setTimeout(() => setCopiedPassId(null), 2000);
    } catch {
      // User dismissed share
    }
  }

  async function completeDirectBooking(seatIds) {
    const data = await eventsApi.book(event.id, { seatNumbers: seatIds });
    setBookedSuccess(data.booking);
    setExistingTicketsForEvent((prev) => prev + seatIds.length);
    setOccupiedSeats((prev) => [...prev, ...seatIds]);
    setEvent((prev) => ({ ...prev, seatsAvailable: prev.seatsAvailable - seatIds.length }));
    setSelectedSeats([]);
    setSeatModalOpen(false);
    setFeedback({
      type: 'success',
      message: `Booked ${seatIds.length} seat(s) (${seatIds.join(', ')}) — ${seatIds.length} unique QR pass(es) generated!`,
    });
  }

  async function handleConfirmBooking() {
    if (isConfirmDisabled) return;
    setBookingBusy(true);
    setFeedback(null);
    setBookedSuccess(null);

    try {
      let order;
      try {
        order = await paymentsApi.createOrder(event.id, selectedSeatIds.length, selectedSeatIds);
      } catch (orderErr) {
        if (orderErr.message?.toLowerCase().includes('not configured')) {
          await completeDirectBooking(selectedSeatIds);
          setBookingBusy(false);
          return;
        }
        throw orderErr;
      }

      if (!window.Razorpay) {
        await completeDirectBooking(selectedSeatIds);
        setBookingBusy(false);
        return;
      }

      const options = {
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'TicketBox',
        description: `Seats ${selectedSeatIds.join(', ')} for ${order.eventName}`,
        order_id: order.orderId,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
        },
        theme: { color: '#7c3aed' },
        handler: async (response) => {
          try {
            const data = await paymentsApi.verifyAndBook({
              eventId: event.id,
              tickets: selectedSeatIds.length,
              seatNumbers: selectedSeatIds,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            setBookedSuccess(data.booking);
            setExistingTicketsForEvent((prev) => prev + selectedSeatIds.length);
            setOccupiedSeats((prev) => [...prev, ...selectedSeatIds]);
            setEvent((prev) => ({
              ...prev,
              seatsAvailable: prev.seatsAvailable - selectedSeatIds.length,
            }));
            setSelectedSeats([]);
            setSeatModalOpen(false);
            setFeedback({
              type: 'success',
              message: `Payment verified! ${selectedSeatIds.length} unique QR pass(es) generated in My Bookings.`,
            });
          } catch (verifyErr) {
            setFeedback({ type: 'error', message: verifyErr.message });
          } finally {
            setBookingBusy(false);
          }
        },
        modal: {
          ondismiss: () => setBookingBusy(false),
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
      <Link
        to="/"
        className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-zinc-400 transition hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to all events
      </Link>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-3">
        {/* LEFT SCROLLABLE COLUMN */}
        <div className="space-y-8 lg:col-span-2">
          {/* Poster Hero */}
          <div className="overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900">
            <div className="relative h-64 w-full bg-zinc-800 sm:h-80">
              {event.imageUrl ? (
                <img
                  src={resolveAssetUrl(event.imageUrl)}
                  alt={event.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-violet-700/60 to-zinc-900">
                  <Sparkles className="h-12 w-12 text-white/40" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/30 to-transparent" />
              <div className="absolute bottom-5 left-6 right-6">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-violet-400/30 bg-violet-500/20 px-3 py-1 text-xs font-semibold capitalize text-violet-200 backdrop-blur-md">
                    {event.category}
                  </span>
                  <span className="rounded-full bg-black/60 px-2.5 py-1 font-mono text-xs text-zinc-300 backdrop-blur-md">
                    {event.eventCode}
                  </span>
                </div>
                <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
                  {event.name}
                </h1>
              </div>
            </div>
          </div>

          {/* Stand Pricing Overview */}
          {seatLayout && (
            <section className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6">
              <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
                <Ticket className="h-5 w-5 text-violet-400" />
                Stand Tiers & Pricing ({seatLayout.layoutName})
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {seatLayout.stands.map((stand, idx) => (
                  <div
                    key={stand.id}
                    className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white">{stand.name}</span>
                      {idx === 0 && (
                        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                          Nearest Stage
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-xl font-extrabold text-violet-300">
                      ₹{stand.price.toFixed(2)}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">per seat</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Everything You Need to Know */}
          <section className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
              <Info className="h-5 w-5 text-violet-400" />
              Everything You Need to Know
            </h2>
            <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4">
                <p className="text-xs uppercase tracking-wider text-zinc-500">
                  {isCricketMatch ? 'Gates Open' : 'Doors Open'}
                </p>
                <p className="mt-1 font-semibold text-zinc-200">
                  {isCricketMatch
                    ? '9:00 AM IST (Match starts at 1:00 PM)'
                    : '45 mins before showtime'}
                </p>
              </div>
              <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4">
                <p className="text-xs uppercase tracking-wider text-zinc-500">Entry Pass</p>
                <p className="mt-1 font-semibold text-zinc-200">
                  Individual QR code per ticket
                </p>
              </div>
              <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 sm:col-span-2">
                <p className="text-xs uppercase tracking-wider text-zinc-500">
                  Cancellation Policy
                </p>
                <ul className="mt-2 grid grid-cols-1 gap-1.5 text-xs font-medium text-zinc-300 sm:grid-cols-2">
                  <li>• Within 2 hrs of event: <span className="text-rose-400">No refund (0%)</span></li>
                  <li>• 2 – 6 hrs before event: <span className="text-amber-300">30% refund</span></li>
                  <li>• 6 – 12 hrs before event: <span className="text-amber-200">60% refund</span></li>
                  <li>• 12 – 24 hrs before event: <span className="text-emerald-300">80% refund</span></li>
                  <li className="sm:col-span-2">• More than 24 hrs before event: <span className="text-emerald-400">90% refund</span></li>
                </ul>
              </div>
            </div>
          </section>

          {/* Event Organizers */}
          <section className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
              <ShieldCheck className="h-5 w-5 text-violet-400" />
              Event Organizers
            </h2>
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 sm:flex-row sm:items-center">
              <div>
                <p className="font-bold text-white">{organizer.name}</p>
                <p className="mt-1 text-sm text-zinc-400">{organizer.about}</p>
                <p className="mt-2 text-xs text-violet-300">Support: {organizer.email}</p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 self-start rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified Host
              </span>
            </div>
          </section>

          {/* Venue & Map */}
          <section className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                <MapPin className="h-5 w-5 text-violet-400" />
                Venue & Map
              </h2>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-violet-300 hover:text-violet-200"
              >
                Open in Google Maps
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <p className="mb-4 text-sm text-zinc-300">{event.venue}</p>
            <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
              <iframe
                title={`Map for ${event.venue}`}
                src={`https://maps.google.com/maps?q=${mapQuery}&t=&z=14&ie=UTF8&iwloc=&output=embed`}
                className="h-64 w-full border-0"
                loading="lazy"
              />
            </div>
          </section>

          {/* Previously Asked Questions */}
          <section className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
              <HelpCircle className="h-5 w-5 text-violet-400" />
              Previously Asked Questions
            </h2>
            <div className="space-y-2.5">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={item.q}
                    className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950/70"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-semibold text-white"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 text-zinc-400 transition ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="border-t border-zinc-800/70 px-4 py-3 text-sm text-zinc-400">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* RIGHT STICKY BOOKING SIDEBAR */}
        <aside className="lg:sticky lg:top-24">
          <div className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl shadow-black/40">
            <h2 className="text-lg font-bold text-white">Book Your Passes</h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Instant confirmation • Separate QR per ticket
            </p>

            <div className="mt-5 space-y-3 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 text-sm">
              <p className="flex items-center gap-2.5 text-zinc-300">
                <CalendarDays className="h-4 w-4 shrink-0 text-violet-400" />
                <span>{new Date(event.dateTime).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}</span>
              </p>
              <p className="flex items-center gap-2.5 text-zinc-300">
                <Clock className="h-4 w-4 shrink-0 text-violet-400" />
                <span>{new Date(event.dateTime).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</span>
              </p>
              <p className="flex items-center gap-2.5 text-zinc-300">
                <MapPin className="h-4 w-4 shrink-0 text-violet-400" />
                <span>{event.venue}</span>
              </p>
              <p className="flex items-center gap-2.5 text-zinc-300">
                <Users className="h-4 w-4 shrink-0 text-violet-400" />
                <span>
                  {isSoldOut ? (
                    <span className="font-semibold text-rose-400">Sold Out</span>
                  ) : (
                    `${event.seatsAvailable} seats left`
                  )}
                </span>
              </p>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-zinc-800 pt-4">
              <div>
                <p className="text-xs text-zinc-400">Starting from</p>
                <p className="text-2xl font-extrabold text-white">
                  ₹{event.ticketPrice.toFixed(2)}
                </p>
              </div>
              <button
                type="button"
                disabled={!canOpenBooking}
                onClick={() => {
                  setFeedback(null);
                  setSeatModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-violet-600/25 transition hover:from-violet-500 hover:to-fuchsia-500 disabled:cursor-not-allowed disabled:from-zinc-700 disabled:to-zinc-700 disabled:text-zinc-400 disabled:shadow-none"
              >
                <Ticket className="h-4 w-4" />
                <span>
                  {hasStarted
                    ? 'Event Started'
                    : isSoldOut
                    ? 'Sold Out'
                    : remainingAccountAllowance === 0
                    ? 'Limit Reached (6)'
                    : 'Book Now'}
                </span>
              </button>
            </div>

            {feedback && (
              <div
                className={`mt-4 rounded-2xl border px-4 py-3 text-xs font-medium ${
                  feedback.type === 'success'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                }`}
              >
                {feedback.message}
              </div>
            )}

            {bookedSuccess && (
              <Link
                to="/my-bookings"
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/15 py-2.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25"
              >
                <CheckCircle2 className="h-4 w-4" />
                View My {bookedSuccess.tickets} QR Pass(es)
              </Link>
            )}
          </div>
        </aside>
      </div>

      {/* SEAT SELECTION MODAL */}
      {seatModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => !bookingBusy && setSeatModalOpen(false)}
        >
          <div
            className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-white">{event.name}</h2>
                <p className="text-xs text-zinc-400">
                  Select up to {maxSelectable} seat(s) • {existingTicketsForEvent}/6 already booked on this account
                </p>
              </div>
              <button
                type="button"
                disabled={bookingBusy}
                onClick={() => setSeatModalOpen(false)}
                aria-label="Close seat selection"
                className="rounded-xl p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <SeatMap
              layout={seatLayout}
              occupiedSeats={occupiedSeats}
              selectedSeats={selectedSeatIds}
              onToggleSeat={handleToggleSeat}
              maxSelectable={maxSelectable}
            />

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
              <div>
                <p className="text-xs text-zinc-400">
                  {selectedSeats.length === 0
                    ? 'Tap white seats above to select'
                    : `Selected (${selectedSeats.length}): ${selectedSeatIds.join(', ')}`}
                </p>
                <p className="mt-0.5 text-2xl font-extrabold text-white">
                  ₹{selectedTotalPrice.toFixed(2)}
                </p>
              </div>

              <button
                type="button"
                disabled={isConfirmDisabled}
                onClick={handleConfirmBooking}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-violet-600/25 transition hover:from-violet-500 hover:to-fuchsia-500 disabled:cursor-not-allowed disabled:from-zinc-700 disabled:to-zinc-700 disabled:text-zinc-400 disabled:shadow-none"
              >
                <Ticket className="h-4 w-4" />
                <span>
                  {bookingBusy
                    ? 'Processing...'
                    : selectedSeats.length === 0
                    ? 'Select Seats to Continue'
                    : `Confirm & Pay ₹${selectedTotalPrice.toFixed(2)}`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CELEBRATORY BOOKING CONFIRMATION CARD MODAL WITH ALL QR PASSES */}
      {bookedSuccess && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setBookedSuccess(null)}
        >
          <div
            className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-emerald-500/30 bg-zinc-900 p-6 text-zinc-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setBookedSuccess(null)}
              aria-label="Close confirmation"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/20 text-3xl">
                🎉
              </div>
              <h2 className="text-2xl font-extrabold text-white">
                Booking Successfully Completed!
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Your passes are ready below &amp; a confirmation email has been queued for{' '}
                <span className="font-semibold text-zinc-200">{user?.email}</span>.
              </p>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-2.5 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 text-sm sm:grid-cols-2">
              <p>
                <span className="text-zinc-500">🎟️ Event:</span>{' '}
                <span className="font-semibold text-white">{event.name}</span>
              </p>
              <p>
                <span className="text-zinc-500">📍 Venue:</span>{' '}
                <span className="font-semibold text-white">{event.venue}</span>
              </p>
              <p>
                <span className="text-zinc-500">📅 Date:</span>{' '}
                <span className="font-semibold text-white">
                  {new Date(event.dateTime).toLocaleString()}
                </span>
              </p>
              <p>
                <span className="text-zinc-500">💳 Total Paid:</span>{' '}
                <span className="font-bold text-emerald-300">
                  ₹{bookedSuccess.totalPrice.toFixed(2)}
                </span>
              </p>
              {bookedSuccess.selectedSeats?.length > 0 && (
                <p className="sm:col-span-2">
                  <span className="text-zinc-500">💺 Seats:</span>{' '}
                  <span className="font-bold text-violet-300">
                    {bookedSuccess.selectedSeats.join(', ')}
                  </span>
                </p>
              )}
              <p className="sm:col-span-2 font-mono text-xs text-zinc-500">
                🆔 Booking ID: {bookedSuccess.id}
              </p>
            </div>

            <div className="mt-5">
              <h3 className="mb-3 text-sm font-bold text-white">
                🎫 Your {bookedSuccess.tickets} QR Entry Pass(es)
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {Array.from({ length: bookedSuccess.tickets }).map((_, idx) => {
                  const passId = `${bookedSuccess.id}-P${idx + 1}`;
                  const seatNumber = bookedSuccess.selectedSeats?.[idx];
                  const isCopied = copiedPassId === passId;

                  return (
                    <div
                      key={passId}
                      className="flex flex-col items-center rounded-2xl border border-zinc-800 bg-zinc-950 p-4"
                    >
                      <div className="mb-2 flex w-full items-center justify-between text-xs">
                        <span className="font-bold text-violet-300">
                          Pass {idx + 1} of {bookedSuccess.tickets}
                          {seatNumber && (
                            <span className="ml-1.5 rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] text-violet-200">
                              {seatNumber}
                            </span>
                          )}
                        </span>
                        <span className="font-mono text-[10px] text-zinc-500">
                          #{passId.slice(-6).toUpperCase()}
                        </span>
                      </div>

                      <div className="rounded-xl bg-white p-2.5">
                        <QRCodeSVG
                          value={buildSuccessQrPayload(bookedSuccess, idx)}
                          size={136}
                          level="M"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSharePass(bookedSuccess, idx)}
                        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-violet-500/50 hover:text-white"
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                            <span className="text-emerald-300">Copied Pass!</span>
                          </>
                        ) : (
                          <>
                            <Share2 className="h-3.5 w-3.5 text-violet-400" />
                            <span>Share Pass</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-3">
              <Link
                to="/my-bookings"
                className="rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-violet-500"
              >
                Go to My Bookings →
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
