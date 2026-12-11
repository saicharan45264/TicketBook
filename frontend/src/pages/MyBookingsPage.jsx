import { useEffect, useState } from 'react';
import { CalendarDays, MapPin, Ticket, XCircle, Eye, X, CreditCard, ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { bookingsApi } from '../api/client';

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [showCancelledOnly, setShowCancelledOnly] = useState(false);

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
        message: `Booking cancelled, seats returned, and ₹${data.booking.refundAmount.toFixed(2)} refund initiated (${data.booking.refundStatus}).`,
      });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  function buildQrPayload(booking) {
    return JSON.stringify({
      bookingId: booking.id,
      status: booking.status,
      attendeeName: booking.user?.name || 'Guest',
      attendeeEmail: booking.user?.email || '',
      eventCode: booking.event.eventCode,
      eventName: booking.event.name,
      venue: booking.event.venue,
      dateTime: booking.event.dateTime,
      tickets: booking.tickets,
      totalPriceINR: booking.totalPrice,
      bookedAt: booking.bookedAt,
      paymentMethod: booking.razorpayPaymentId ? 'Razorpay' : 'Direct Booking',
      razorpayOrderId: booking.razorpayOrderId || null,
      razorpayPaymentId: booking.razorpayPaymentId || null,
    });
  }

  const activeBookings = bookings.filter((b) => b.status !== 'CANCELLED');
  const cancelledBookings = bookings.filter((b) => b.status === 'CANCELLED');
  const displayedBookings = showCancelledOnly ? cancelledBookings : activeBookings;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {showCancelledOnly ? 'Cancelled Bookings' : 'My Bookings'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {showCancelledOnly
              ? 'Viewing your cancelled bookings and refund details.'
              : 'Review your confirmed tickets, view your entry QR pass, or cancel before an event begins.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCancelledOnly((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
            showCancelledOnly
              ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          {showCancelledOnly
            ? `Active Bookings (${activeBookings.length})`
            : `View Cancelled Bookings (${cancelledBookings.length})`}
        </button>
      </div>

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
        <div className="py-12 text-center text-slate-500">Loading your bookings...</div>
      ) : displayedBookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center text-slate-500">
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
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        booking.status === 'CONFIRMED'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {booking.status}
                    </span>
                    <span className="font-mono text-xs text-slate-400">
                      {booking.event.eventCode}
                    </span>
                    {booking.status === 'CANCELLED' && booking.refundStatus !== 'NONE' && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                        {booking.refundStatus} ₹{booking.refundAmount.toFixed(2)}
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {booking.event.name}
                  </h2>
                  <div className="flex flex-wrap gap-4 text-sm text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      {booking.event.venue}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-4 w-4 text-slate-400" />
                      {new Date(booking.event.dateTime).toLocaleString()}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Ticket className="h-4 w-4 text-slate-400" />
                      {booking.tickets} ticket(s)
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Booked on {new Date(booking.bookedAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 sm:flex-col sm:items-end">
                  <p className="text-xl font-bold text-slate-900">
                    ₹{booking.totalPrice.toFixed(2)}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedBooking(booking)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
                    >
                      <Eye className="h-4 w-4" />
                      <span>View Booking</span>
                    </button>
                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => handleCancel(booking.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setSelectedBooking(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedBooking(null)}
              aria-label="Close modal"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mb-4 flex items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  selectedBooking.status === 'CONFIRMED'
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-rose-100 text-rose-700'
                }`}
              >
                {selectedBooking.status}
              </span>
              <span className="font-mono text-xs text-slate-400">
                #{selectedBooking.id.slice(0, 8).toUpperCase()}
              </span>
            </div>

            <h2 className="text-xl font-bold text-slate-900">
              {selectedBooking.event.name}
            </h2>
            <p className="text-sm text-slate-500">
              {selectedBooking.event.eventCode} • {selectedBooking.event.category}
            </p>

            <div className="my-5 flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <div className="relative rounded-xl bg-white p-3 shadow-sm">
                <div
                  data-testid="booking-qr-wrapper"
                  className={
                    selectedBooking.status === 'CANCELLED'
                      ? 'pointer-events-none select-none opacity-40 blur-sm'
                      : ''
                  }
                >
                  <QRCodeSVG
                    value={buildQrPayload(selectedBooking)}
                    size={176}
                    level="M"
                  />
                </div>
                {selectedBooking.status === 'CANCELLED' && (
                  <div className="absolute inset-0 flex items-center justify-center p-3">
                    <span className="rounded-lg bg-rose-600/95 px-3 py-1.5 text-center text-xs font-bold uppercase tracking-wide text-white shadow">
                      This order has been cancelled
                    </span>
                  </div>
                )}
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <ShieldCheck className="h-4 w-4 text-indigo-600" />
                {selectedBooking.status === 'CONFIRMED'
                  ? 'Scan at venue entrance to verify & admit attendee'
                  : 'This order has been cancelled — QR pass is disabled'}
              </p>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 p-4 text-sm">
              <h3 className="font-semibold text-slate-900">Ticket & Event Details</h3>
              <div className="grid grid-cols-2 gap-y-2 text-slate-600">
                <span className="text-slate-400">Attendee</span>
                <span className="font-medium text-slate-900">
                  {selectedBooking.user?.name || 'User'} ({selectedBooking.user?.email})
                </span>
                <span className="text-slate-400">Venue</span>
                <span className="font-medium text-slate-900">
                  {selectedBooking.event.venue}
                </span>
                <span className="text-slate-400">Event Date</span>
                <span className="font-medium text-slate-900">
                  {new Date(selectedBooking.event.dateTime).toLocaleString()}
                </span>
                <span className="text-slate-400">Tickets</span>
                <span className="font-medium text-slate-900">
                  {selectedBooking.tickets}
                </span>
                <span className="text-slate-400">Booked At</span>
                <span className="font-medium text-slate-900">
                  {new Date(selectedBooking.bookedAt).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="mt-4 space-y-2 rounded-xl border border-slate-200 p-4 text-sm">
              <h3 className="flex items-center gap-1.5 font-semibold text-slate-900">
                <CreditCard className="h-4 w-4 text-indigo-600" />
                Payment Details
              </h3>
              <div className="grid grid-cols-2 gap-y-2 text-slate-600">
                <span className="text-slate-400">Total Paid</span>
                <span className="font-bold text-slate-900">
                  ₹{selectedBooking.totalPrice.toFixed(2)}
                </span>
                <span className="text-slate-400">Method</span>
                <span className="font-medium text-slate-900">
                  {selectedBooking.razorpayPaymentId ? 'Razorpay (INR)' : 'Direct Booking'}
                </span>
                {selectedBooking.razorpayOrderId && (
                  <>
                    <span className="text-slate-400">Razorpay Order ID</span>
                    <span className="font-mono text-xs text-slate-700">
                      {selectedBooking.razorpayOrderId}
                    </span>
                  </>
                )}
                {selectedBooking.razorpayPaymentId && (
                  <>
                    <span className="text-slate-400">Razorpay Payment ID</span>
                    <span className="font-mono text-xs text-slate-700">
                      {selectedBooking.razorpayPaymentId}
                    </span>
                  </>
                )}
                {selectedBooking.status === 'CANCELLED' && (
                  <>
                    <span className="text-slate-400">Refund Status</span>
                    <span className="font-semibold text-amber-700">
                      {selectedBooking.refundStatus} (₹{selectedBooking.refundAmount.toFixed(2)})
                    </span>
                    {selectedBooking.razorpayRefundId && (
                      <>
                        <span className="text-slate-400">Razorpay Refund ID</span>
                        <span className="font-mono text-xs text-slate-700">
                          {selectedBooking.razorpayRefundId}
                        </span>
                      </>
                    )}
                    {selectedBooking.refundedAt && (
                      <>
                        <span className="text-slate-400">Refunded At</span>
                        <span className="font-medium text-slate-900">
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
