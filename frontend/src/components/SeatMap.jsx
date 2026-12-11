export default function SeatMap({
  layout,
  occupiedSeats = [],
  selectedSeats = [],
  onToggleSeat,
  maxSelectable = 6,
}) {
  if (!layout) return null;

  const occupiedSet = new Set(occupiedSeats);
  const selectedSet = new Set(selectedSeats);

  return (
    <div className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Select Your Seats</h2>
          <p className="text-xs text-zinc-400">
            {layout.layoutName} • Stands nearer the stage are priced higher
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded bg-white border border-white/80" />
            Available
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded bg-zinc-700 border border-zinc-600 opacity-60" />
            Occupied
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded bg-violet-600 border border-violet-300" />
            Selected
          </span>
        </div>
      </div>

      {/* STAGE BANNER */}
      <div className="mb-6 flex flex-col items-center">
        <div className="h-2 w-3/4 rounded-full bg-gradient-to-r from-violet-500/20 via-fuchsia-500 to-violet-500/20 shadow-[0_0_20px_rgba(168,85,247,0.45)]" />
        <span className="mt-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1 text-[11px] font-bold uppercase tracking-widest text-violet-300">
          {layout.stageLabel}
        </span>
      </div>

      {/* STANDS */}
      <div className="space-y-6">
        {layout.stands.map((stand, idx) => (
          <div
            key={stand.id}
            className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white">{stand.name}</span>
                {idx === 0 && (
                  <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                    Nearest Stage
                  </span>
                )}
              </div>
              <span className="text-sm font-bold text-violet-300">
                ₹{stand.price.toFixed(2)} / seat
              </span>
            </div>

            <div className="space-y-2 overflow-x-auto pb-1">
              {stand.rows.map((row) => (
                <div key={row.rowLabel} className="flex items-center justify-center gap-1.5">
                  <span className="w-5 shrink-0 text-center font-mono text-[11px] font-semibold text-zinc-500">
                    {row.rowLabel}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {row.seats.map((seat) => {
                      const isOccupied = occupiedSet.has(seat.id);
                      const isSelected = selectedSet.has(seat.id);
                      const limitReached = !isSelected && selectedSeats.length >= maxSelectable;

                      return (
                        <button
                          key={seat.id}
                          type="button"
                          disabled={isOccupied || limitReached}
                          onClick={() => onToggleSeat(seat)}
                          title={`${seat.id} • ${stand.name} • ₹${seat.price}`}
                          className={`h-7 w-7 rounded-md border text-[10px] font-bold transition sm:h-8 sm:w-8 ${
                            isOccupied
                              ? 'cursor-not-allowed border-zinc-600 bg-zinc-700 text-zinc-500 opacity-60'
                              : isSelected
                              ? 'border-violet-300 bg-violet-600 text-white ring-2 ring-violet-400/50'
                              : limitReached
                              ? 'cursor-not-allowed border-white/40 bg-white/60 text-zinc-700'
                              : 'border-white/90 bg-white text-zinc-900 hover:bg-violet-100'
                          }`}
                        >
                          {seat.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
