import { useEffect, useState } from 'react';
import { CalendarDays, MapPin, Ticket, XCircle, Eye, X, CreditCard, ShieldCheck, Share2, Check } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { bookingsApi } from '../api/client';

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [showCancelledOnly, setShowCancelledOnly] = useState(false);
  const [copiedPassId, setCopiedPassId] = useState(null);

  async function loadBookings() {
    setLoading(true);
    try {
      const data = await bookingsApi.myBookings();
      setBookings(data.bookings);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBookings();
  }, []);

  async function handleCancel(bookingId) {
    setFeedback(null);
    try {
      const data = await bookingsApi.cancel(bookingId);
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? data.booking : b))
      );
      if (selectedBooking?.id === bookingId) {
        setSelectedBooking(data.booking);
      }
      setFeedback({
        type: 'success',
        message:
          data.booking.refundAmount > 0
            ? `Booking cancelled, seats returned, and ₹${data.booking.refundAmount.toFixed(2)} refund initiated (${data.booking.refundStatus}).`
            : 'Booking cancelled and seats returned. No refund applies within 2 hours of the event.',
      });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  function buildQrPayload(booking, ticketIndex) {
    const passNumber = ticketIndex + 1;
    const seatNumber = booking.selectedSeats?.[ticketIndex] || null;
    return JSON.stringify({
      passId: `${booking.id}-P${passNumber}`,
      ticketNumber: passNumber,
      seatNumber,
      totalTicketsInOrder: booking.tickets,
      bookingId: booking.id,
      status: booking.status,
      attendeeName: booking.user?.name || 'Guest',
      attendeeEmail: booking.user?.email || '',
      eventCode: booking.event.eventCode,
      eventName: booking.event.name,
      venue: booking.event.venue,
      dateTime: booking.event.dateTime,
      totalPriceINR: booking.totalPrice,
      bookedAt: booking.bookedAt,
      paymentMethod: booking.razorpayPaymentId ? 'Razorpay' : 'Direct Booking',
      razorpayOrderId: booking.razorpayOrderId || null,
      razorpayPaymentId: booking.razorpayPaymentId || null,
    });
  }

  async function handleSharePass(booking, ticketIndex) {
    const passNumber = ticketIndex + 1;
    const passId = `${booking.id}-P${passNumber}`;
    const shareText = `TicketBox Entry Pass (${passNumber}/${booking.tickets})\nEvent: ${booking.event.name} (${booking.event.eventCode})\nVenue: ${booking.event.venue}\nDate: ${new Date(booking.event.dateTime).toLocaleString()}\nPass ID: ${passId}\nAttendee: ${booking.user?.name || 'Guest'}`;

    try {
      if (navigator.share) {
        await navigator.share({
          title: `${booking.event.name} — Pass ${passNumber}`,
          text: shareText,
        });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
      }
      setCopiedPassId(passId);
      setTimeout(() => setCopiedPassId(null), 2000);
    } catch {
      // User dismissed native share sheet
    }
  }

  const activeBookings = bookings.filter((b) => b.status !== 'CANCELLED');
  const cancelledBookings = bookings.filter((b) => b.status === 'CANCELLED');
  const displayedBookings = showCancelledOnly ? cancelledBookings : activeBookings;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">
            {showCancelledOnly ? 'Cancelled Bookings' : 'My Bookings'}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            {showCancelledOnly
              ? 'Viewing your cancelled bookings and refund details.'
              : 'Review your confirmed tickets, view your entry QR pass, or cancel before an event begins.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCancelledOnly((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition ${
            showCancelledOnly
              ? 'border-violet-500/40 bg-violet-500/20 text-violet-200 hover:bg-violet-500/30'
              : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white'
          }`}
        >
          {showCancelledOnly
            ? `Active Bookings (${activeBookings.length})`
            : `View Cancelled Bookings (${cancelledBookings.length})`}
        </button>
      </div>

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
        <div className="py-12 text-center text-zinc-400">Loading your bookings...</div>
      ) : displayedBookings.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-zinc-800 bg-zinc-900/50 py-12 text-center text-zinc-400">
          {showCancelledOnly
            ? 'You have no cancelled bookings.'
            : 'You have no active bookings.'}
        </div>
      ) : (
        <div className="space-y-4">
          {displayedBookings.map((booking) => {
            const eventStarted = new Date(booking.event.dateTime) <= new Date();
            const canCancel = booking.status === 'CONFIRMED' && !eventStarted;

            return (
              <div
                key={booking.id}
                className="flex flex-col justify-between gap-4 rounded-3xl border border-zinc-800 bg-zinc-900/90 p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        booking.status === 'CONFIRMED'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      {booking.status}
                    </span>
                    <span className="font-mono text-xs text-zinc-500">
                      {booking.event.eventCode}
                    </span>
                    {booking.status === 'CANCELLED' && booking.refundStatus !== 'NONE' && (
                      <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                        {booking.refundStatus} ₹{booking.refundAmount.toFixed(2)}
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold text-white">
                    {booking.event.name}
                  </h2>
                  <div className="flex flex-wrap gap-4 text-sm text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-4 w-4 text-zinc-500" />
                      {booking.event.venue}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-4 w-4 text-zinc-500" />
                      {new Date(booking.event.dateTime).toLocaleString()}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Ticket className="h-4 w-4 text-zinc-500" />
                      {booking.tickets} ticket(s)
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500">
                    Booked on {new Date(booking.bookedAt).toLocaleString()}
                    {booking.selectedSeats?.length > 0 && (
                      <span className="ml-2 font-semibold text-violet-300">
                        • Seats: {booking.selectedSeats.join(', ')}
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 sm:flex-col sm:items-end">
                  <p className="text-xl font-bold text-white">
                    ₹{booking.totalPrice.toFixed(2)}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedBooking(booking)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/30 bg-violet-500/15 px-3.5 py-2 text-sm font-semibold text-violet-200 transition hover:bg-violet-500/25"
                    >
                      <Eye className="h-4 w-4" />
                      <span>View Booking</span>
                    </button>
                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => handleCancel(booking.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-sm font-semibold text-rose-300 transition hover:bg-rose-500/20"
                      >
                        <XCircle className="h-4 w-4" />
                        <span>Cancel</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setSelectedBooking(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-zinc-800 bg-zinc-900 p-6 text-zinc-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedBooking(null)}
              aria-label="Close modal"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mb-4 flex items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  selectedBooking.status === 'CONFIRMED'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {selectedBooking.status}
              </span>
              <span className="font-mono text-xs text-zinc-500">
                #{selectedBooking.id.slice(0, 8).toUpperCase()}
              </span>
            </div>

            <h2 className="text-xl font-bold text-white">
              {selectedBooking.event.name}
            </h2>
            <p className="text-sm text-zinc-400">
              {selectedBooking.event.eventCode} • {selectedBooking.event.category}
            </p>

            <div className="my-5 space-y-4 rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
                  <ShieldCheck className="h-4 w-4 text-violet-400" />
                  {selectedBooking.status === 'CONFIRMED'
                    ? `${selectedBooking.tickets} Individual QR Pass(es) — Scan at entrance`
                    : 'This order has been cancelled — QR passes disabled'}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {Array.from({ length: selectedBooking.tickets }).map((_, idx) => {
                  const passId = `${selectedBooking.id}-P${idx + 1}`;
                  const isCopied = copiedPassId === passId;

                  return (
                    <div
                      key={passId}
                      data-testid="qr-pass-card"
                      className="flex flex-col items-center rounded-2xl border border-zinc-800 bg-zinc-900 p-4"
                    >
                      <div className="mb-2 flex w-full items-center justify-between text-xs">
                        <span className="font-bold text-violet-300">
                          Pass {idx + 1} of {selectedBooking.tickets}
                          {selectedBooking.selectedSeats?.[idx] && (
                            <span className="ml-1.5 rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] text-violet-200">
                              {selectedBooking.selectedSeats[idx]}
                            </span>
                          )}
                        </span>
                        <span className="font-mono text-[10px] text-zinc-500">
                          #{passId.slice(-6).toUpperCase()}
                        </span>
                      </div>

                      <div className="relative rounded-xl bg-white p-2.5 shadow-sm">
                        <div
                          data-testid="booking-qr-wrapper"
                          className={
                            selectedBooking.status === 'CANCELLED'
                              ? 'pointer-events-none select-none opacity-40 blur-sm'
                              : ''
                          }
                        >
                          <QRCodeSVG
                            value={buildQrPayload(selectedBooking, idx)}
                            size={140}
                            level="M"
                          />
                        </div>
                        {selectedBooking.status === 'CANCELLED' && (
                          <div className="absolute inset-0 flex items-center justify-center p-2">
                            <span className="rounded-lg bg-rose-600/95 px-2.5 py-1 text-center text-[10px] font-bold uppercase tracking-wide text-white shadow">
                              This order has been cancelled
                            </span>
                          </div>
                        )}
                      </div>

                      {selectedBooking.status === 'CONFIRMED' && (
                        <button
                          type="button"
                          onClick={() => handleSharePass(selectedBooking, idx)}
                          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-violet-500/50 hover:text-white"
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
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4 text-sm">
              <h3 className="font-semibold text-white">Ticket & Event Details</h3>
              <div className="grid grid-cols-2 gap-y-2 text-zinc-300">
                <span className="text-zinc-500">Attendee</span>
                <span className="font-medium text-white">
                  {selectedBooking.user?.name || 'User'} ({selectedBooking.user?.email})
                </span>
                <span className="text-zinc-500">Venue</span>
                <span className="font-medium text-white">
                  {selectedBooking.event.venue}
                </span>
                <span className="text-zinc-500">Event Date</span>
                <span className="font-medium text-white">
                  {new Date(selectedBooking.event.dateTime).toLocaleString()}
                </span>
                <span className="text-zinc-500">Tickets</span>
                <span className="font-medium text-white">
                  {selectedBooking.tickets}
                </span>
                <span className="text-zinc-500">Booked At</span>
                <span className="font-medium text-white">
                  {new Date(selectedBooking.bookedAt).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="mt-4 space-y-2 rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4 text-sm">
              <h3 className="flex items-center gap-1.5 font-semibold text-white">
                <CreditCard className="h-4 w-4 text-violet-400" />
                Payment Details
              </h3>
              <div className="grid grid-cols-2 gap-y-2 text-zinc-300">
                <span className="text-zinc-500">Total Paid</span>
                <span className="font-bold text-white">
                  ₹{selectedBooking.totalPrice.toFixed(2)}
                </span>
                <span className="text-zinc-500">Method</span>
                <span className="font-medium text-white">
                  {selectedBooking.razorpayPaymentId ? 'Razorpay (INR)' : 'Direct Booking'}
                </span>
                {selectedBooking.razorpayOrderId && (
                  <>
                    <span className="text-zinc-500">Razorpay Order ID</span>
                    <span className="font-mono text-xs text-zinc-300">
                      {selectedBooking.razorpayOrderId}
                    </span>
                  </>
                )}
                {selectedBooking.razorpayPaymentId && (
                  <>
                    <span className="text-zinc-500">Razorpay Payment ID</span>
                    <span className="font-mono text-xs text-zinc-300">
                      {selectedBooking.razorpayPaymentId}
                    </span>
                  </>
                )}
                {selectedBooking.status === 'CANCELLED' && (
                  <>
                    <span className="text-zinc-500">Refund Status</span>
                    <span className="font-semibold text-amber-300">
                      {selectedBooking.refundStatus} (₹{selectedBooking.refundAmount.toFixed(2)})
                    </span>
                    {selectedBooking.razorpayRefundId && (
                      <>
                        <span className="text-zinc-500">Razorpay Refund ID</span>
                        <span className="font-mono text-xs text-zinc-300">
                          {selectedBooking.razorpayRefundId}
                        </span>
                      </>
                    )}
                    {selectedBooking.refundedAt && (
                      <>
                        <span className="text-zinc-500">Refunded At</span>
                        <span className="font-medium text-white">
                          {new Date(selectedBooking.refundedAt).toLocaleString()}
                        </span>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
