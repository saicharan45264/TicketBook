import { useState } from 'react';
import { CalendarDays, MapPin, Users, Tag } from 'lucide-react';

const CATEGORY_STYLES = {
  concert: 'bg-purple-100 text-purple-700',
  conference: 'bg-sky-100 text-sky-700',
  sports: 'bg-emerald-100 text-emerald-700',
  theatre: 'bg-amber-100 text-amber-700',
};

export default function EventCard({ event, onBook, bookingBusy }) {
  const [tickets, setTickets] = useState(1);

  const hasStarted = new Date(event.dateTime) <= new Date();
  const isSoldOut = event.seatsAvailable <= 0;
  const isDisabled = hasStarted || isSoldOut || bookingBusy;

  const badgeStyle =
    CATEGORY_STYLES[event.category?.toLowerCase()] || 'bg-slate-100 text-slate-700';

  function handleSubmit(e) {
    e.preventDefault();
    if (!isDisabled) {
      onBook(event.id, Number(tickets));
    }
  }

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${badgeStyle}`}
          >
            <Tag className="h-3 w-3" />
            {event.category}
          </span>
          <span className="font-mono text-xs text-slate-400">{event.eventCode}</span>
        </div>

        <h3 className="text-lg font-bold text-slate-900">{event.name}</h3>

        <div className="mt-3 space-y-2 text-sm text-slate-600">
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-slate-400" />
            <span>{event.venue}</span>
          </p>
          <p className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-slate-400" />
            <span>{new Date(event.dateTime).toLocaleString()}</span>
          </p>
          <p className="flex items-center gap-2">
            <Users className="h-4 w-4 text-slate-400" />
            <span>
              {isSoldOut ? (
                <span className="font-semibold text-rose-600">Sold Out</span>
              ) : (
                <span>{event.seatsAvailable} seats available</span>
              )}
            </span>
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="text-xs text-slate-500">Price / ticket</span>
            <p className="text-xl font-bold text-slate-900">${event.ticketPrice.toFixed(2)}</p>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor={`qty-${event.id}`} className="sr-only">
              Tickets
            </label>
            <input
              id={`qty-${event.id}`}
              type="number"
              min={1}
              max={Math.max(1, event.seatsAvailable)}
              value={tickets}
              disabled={isDisabled}
              onChange={(e) => setTickets(Math.max(1, Number(e.target.value)))}
              className="w-16 rounded-lg border border-slate-300 px-2.5 py-2 text-center text-sm font-medium focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
            />
            <button
              type="submit"
              disabled={isDisabled}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {hasStarted ? 'Started' : isSoldOut ? 'Sold Out' : 'Book'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
