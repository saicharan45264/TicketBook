import { useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';

const ROWS_PER_BLOCK = 5;

export default function SeatMap({
  layout,
  occupiedSeats = [],
  selectedSeats = [],
  onToggleSeat,
  maxSelectable = 6,
}) {
  const [activeStandId, setActiveStandId] = useState(null);
  const [activeBlockIdx, setActiveBlockIdx] = useState(0);

  if (!layout) return null;

  const occupiedSet = new Set(occupiedSeats);
  const selectedSet = new Set(selectedSeats);

  const activeStand = layout.stands.find((s) => s.id === activeStandId) || null;

  // Build 5-row blocks for the active stand so we never render 5,000 DOM nodes at once
  const blocks = [];
  if (activeStand) {
    for (let i = 0; i < activeStand.rows.length; i += ROWS_PER_BLOCK) {
      const slice = activeStand.rows.slice(i, i + ROWS_PER_BLOCK);
      const firstLabel = slice[0]?.rowLabel || '';
      const lastLabel = slice[slice.length - 1]?.rowLabel || '';
      blocks.push({
        label: firstLabel === lastLabel ? `Row ${firstLabel}` : `Rows ${firstLabel}–${lastLabel}`,
        rows: slice,
      });
    }
  }

  const currentBlock = blocks[activeBlockIdx] || blocks[0];

  return (
    <div className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            {activeStand ? activeStand.name : 'Hall Layout & Stands'}
          </h2>
          <p className="text-xs text-zinc-400">
            {activeStand
              ? `₹${activeStand.price.toFixed(2)} per seat • Choose a row block below`
              : `${layout.layoutName} • Click a stand to view & select available seats`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded border border-white/80 bg-white" />
            Available
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded border border-zinc-600 bg-zinc-700 opacity-60" />
            Occupied
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded border border-violet-300 bg-violet-600" />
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

      {!activeStand ? (
        /* HALL OVERVIEW: STAND CARDS */
        <div className="space-y-3.5">
          {layout.stands.map((stand, idx) => {
            const totalInStand = stand.totalSeats || stand.rows.reduce((s, r) => s + r.seats.length, 0);
            let occupiedInStand = 0;
            for (const row of stand.rows) {
              for (const seat of row.seats) {
                if (occupiedSet.has(seat.id)) occupiedInStand += 1;
              }
            }
            const availableInStand = totalInStand - occupiedInStand;
            const selectedInStand = stand.rows
              .flatMap((r) => r.seats)
              .filter((s) => selectedSet.has(s.id)).length;

            // Visually widen stands further back like a real amphitheatre/hall
            const widthClass =
              idx === 0 ? 'w-full sm:w-4/5 mx-auto' : idx === 1 ? 'w-full sm:w-11/12 mx-auto' : 'w-full';

            return (
              <button
                key={stand.id}
                type="button"
                onClick={() => {
                  setActiveStandId(stand.id);
                  setActiveBlockIdx(0);
                }}
                className={`${widthClass} flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-700/80 bg-zinc-950/80 p-4 text-left transition hover:border-violet-500/60 hover:bg-zinc-900`}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-white">{stand.name}</span>
                    {idx === 0 && (
                      <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                        Nearest Stage
                      </span>
                    )}
                    {selectedInStand > 0 && (
                      <span className="rounded-full bg-violet-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-violet-300">
                        {selectedInStand} selected
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    {availableInStand.toLocaleString()} available of {totalInStand.toLocaleString()} seats • {stand.rows.length} rows
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-lg font-extrabold text-violet-300">
                      ₹{stand.price.toFixed(2)}
                    </p>
                    <p className="text-[11px] text-zinc-500">per seat</p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-xl bg-violet-600/20 px-3 py-2 text-xs font-semibold text-violet-200">
                    View Seats
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        /* STAND DRILL-DOWN: ROW BLOCKS + SEAT GRID */
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveStandId(null)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Hall Layout
            </button>

            <div className="flex flex-wrap gap-1.5">
              {blocks.map((blk, idx) => (
                <button
                  key={blk.label}
                  type="button"
                  onClick={() => setActiveBlockIdx(idx)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    activeBlockIdx === idx
                      ? 'bg-violet-600 text-white'
                      : 'border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
                  }`}
                >
                  {blk.label}
                </button>
              ))}
            </div>
          </div>

          {currentBlock && (
            <div className="space-y-1.5 overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4">
              {currentBlock.rows.map((row) => (
                <div key={row.rowLabel} className="flex items-center gap-1.5">
                  <span className="w-7 shrink-0 text-center font-mono text-[10px] font-semibold text-zinc-500">
                    {row.rowLabel}
                  </span>
                  <div className="flex items-center gap-1">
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
                          title={`${seat.id} • ${activeStand.name} • ₹${seat.price}`}
                          className={`h-6 w-6 shrink-0 rounded border text-[9px] font-bold transition ${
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
          )}
        </div>
      )}
    </div>
  );
}
