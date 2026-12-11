import { useState } from 'react';
import { CalendarDays, MapPin, Users, Sparkles } from 'lucide-react';

const CATEGORY_GRADIENTS = {
  concert: 'from-violet-600/80 via-fuchsia-600/60 to-zinc-900',
  conference: 'from-sky-600/80 via-indigo-600/60 to-zinc-900',
  sports: 'from-emerald-600/80 via-teal-600/60 to-zinc-900',
  theatre: 'from-amber-600/80 via-rose-600/60 to-zinc-900',
};

const CATEGORY_PILLS = {
  concert: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/30',
  conference: 'bg-sky-500/20 text-sky-200 border-sky-400/30',
  sports: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30',
  theatre: 'bg-amber-500/20 text-amber-200 border-amber-400/30',
};

export default function EventCard({ event, onBook, bookingBusy }) {
  const [tickets, setTickets] = useState(1);

  const hasStarted = new Date(event.dateTime) <= new Date();
  const isSoldOut = event.seatsAvailable <= 0;
  const isDisabled = hasStarted || isSoldOut || bookingBusy;

  const catKey = event.category?.toLowerCase();
  const fallbackGradient =
    CATEGORY_GRADIENTS[catKey] || 'from-violet-700/70 via-zinc-800 to-zinc-900';
  const pillStyle =
    CATEGORY_PILLS[catKey] || 'bg-zinc-700/60 text-zinc-200 border-zinc-600';

  function handleSubmit(e) {
    e.preventDefault();
    if (!isDisabled) {
      onBook(event.id, Number(tickets));
    }
  }

  return (
    <div className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900/90 shadow-lg transition duration-300 hover:-translate-y-1 hover:border-violet-500/50 hover:shadow-violet-950/40">
      <div>
        <div className="relative h-48 w-full overflow-hidden bg-zinc-800">
          {event.imageUrl ? (
            <img
              src={event.imageUrl}
              alt={event.name}
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
          ) : (
            <div
              className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${fallbackGradient}`}
            >
              <Sparkles className="h-10 w-10 text-white/40" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-900 via-zinc-900/30 to-transparent" />

          <div className="absolute left-3.5 right-3.5 top-3.5 flex items-center justify-between gap-2">
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize backdrop-blur-md ${pillStyle}`}
            >
              {event.category}
            </span>
            <span className="rounded-full bg-black/60 px-2.5 py-1 font-mono text-[11px] text-zinc-300 backdrop-blur-md">
              {event.eventCode}
            </span>
          </div>

          <div className="absolute bottom-3 left-3.5 right-3.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-violet-300">
              <CalendarDays className="h-3.5 w-3.5" />
              <span>
                {new Date(event.dateTime).toLocaleDateString(undefined, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </p>
            <h3 className="mt-0.5 line-clamp-1 text-lg font-bold text-white">
              {event.name}
            </h3>
          </div>
        </div>

        <div className="space-y-2 px-5 pt-4 text-sm text-zinc-400">
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-zinc-500" />
            <span className="truncate">{event.venue}</span>
          </p>
          <p className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-zinc-500" />
            <span>
              {isSoldOut ? (
                <span className="font-semibold text-rose-400">Sold Out</span>
              ) : (
                <span className="text-zinc-300">{event.seatsAvailable} seats available</span>
              )}
            </span>
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 border-t border-zinc-800/80 px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-zinc-500">Starts at</span>
            <p className="text-xl font-bold text-white">₹{event.ticketPrice.toFixed(2)}</p>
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
              className="w-16 rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-center text-sm font-semibold text-white focus:border-violet-500 focus:outline-none disabled:opacity-40"
            />
            <button
              type="submit"
              disabled={isDisabled}
              className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-violet-600/20 transition hover:from-violet-500 hover:to-fuchsia-500 disabled:cursor-not-allowed disabled:from-zinc-700 disabled:to-zinc-700 disabled:text-zinc-400 disabled:shadow-none"
            >
              {hasStarted ? 'Started' : isSoldOut ? 'Sold Out' : 'Book'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
