import { useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';

export default function SeatMap({
  layout,
  occupiedSeats = [],
  selectedSeats = [],
  onToggleSeat,
  maxSelectable = 6,
}) {
  const [activeStandId, setActiveStandId] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0, moved: false });

  if (!layout) return null;

  const occupiedSet = new Set(occupiedSeats);
  const selectedSet = new Set(selectedSeats);
  const activeStand = layout.stands.find((s) => s.id === activeStandId) || null;

  function clampZoom(val) {
    return Math.min(2.8, Math.max(0.6, Number(val.toFixed(2))));
  }

  function handleZoomIn() {
    setZoom((z) => clampZoom(z + 0.35));
  }

  function handleZoomOut() {
    setZoom((z) => clampZoom(z - 0.35));
  }

  function handleResetView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  function handleWheel(e) {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.18 : -0.18;
    setZoom((z) => clampZoom(z + delta));
  }

  function handleMouseDown(e) {
    if (e.button !== 0) return;
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
  }

  function handleMouseMove(e) {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragStartRef.current.moved = true;
    }
    setPan({
      x: dragStartRef.current.panX + dx,
      y: dragStartRef.current.panY + dy,
    });
  }

  function handleMouseUp() {
    setIsDragging(false);
  }

  function handleSeatClick(seat) {
    if (dragStartRef.current.moved) return;
    onToggleSeat(seat);
  }

  return (
    <div className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            {activeStand ? activeStand.name : 'Hall Layout & Stands'}
          </h2>
          <p className="text-xs text-zinc-400">
            {activeStand
              ? `₹${activeStand.price.toFixed(2)} per seat • Scroll or use + / - to zoom, drag to pan`
              : `${layout.layoutName} • Click any stand to zoom in and pick seats`}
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
      <div className="mb-5 flex flex-col items-center">
        <div className="h-2 w-3/4 rounded-full bg-gradient-to-r from-violet-500/20 via-fuchsia-500 to-violet-500/20 shadow-[0_0_20px_rgba(168,85,247,0.45)]" />
        <span className="mt-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1 text-[11px] font-bold uppercase tracking-widest text-violet-300">
          {layout.stageLabel}
        </span>
      </div>

      {!activeStand ? (
        /* HALL OVERVIEW: STAND CARDS */
        <div className="space-y-3.5 transition-all duration-300">
          {layout.stands.map((stand, idx) => {
            const totalInStand =
              stand.totalSeats || stand.rows.reduce((s, r) => s + r.seats.length, 0);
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

            const widthClass =
              idx === 0
                ? 'w-full sm:w-4/5 mx-auto'
                : idx === 1
                ? 'w-full sm:w-11/12 mx-auto'
                : 'w-full';

            return (
              <button
                key={stand.id}
                type="button"
                onClick={() => {
                  setActiveStandId(stand.id);
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                className={`${widthClass} flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-700/80 bg-zinc-950/80 p-4 text-left transition duration-300 hover:scale-[1.01] hover:border-violet-500/60 hover:bg-zinc-900`}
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
                    {availableInStand.toLocaleString()} available of{' '}
                    {totalInStand.toLocaleString()} seats • {stand.rows.length} rows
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
                    Zoom In
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        /* FULL STAND ZOOMABLE & PANNABLE SEAT CANVAS */
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveStandId(null);
                handleResetView();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Hall Layout
            </button>

            <div className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
              <button
                type="button"
                onClick={handleZoomOut}
                aria-label="Zoom out"
                className="rounded-lg p-1.5 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="min-w-[3.2rem] text-center font-mono text-xs font-semibold text-zinc-200">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                aria-label="Zoom in"
                className="rounded-lg p-1.5 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleResetView}
                aria-label="Reset zoom"
                className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            className={`relative h-[380px] overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950/90 p-4 select-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <div
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                transformOrigin: 'top center',
              }}
              className={`flex flex-col items-center gap-1 ${
                isDragging ? '' : 'transition-transform duration-300 ease-out'
              }`}
            >
              {activeStand.rows.map((row) => (
                <div key={row.rowLabel} className="flex items-center gap-1">
                  <span className="w-6 shrink-0 text-right font-mono text-[8px] font-semibold text-zinc-500">
                    {row.rowLabel}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {row.seats.map((seat) => {
                      const isOccupied = occupiedSet.has(seat.id);
                      const isSelected = selectedSet.has(seat.id);
                      const limitReached = !isSelected && selectedSeats.length >= maxSelectable;

                      return (
                        <button
                          key={seat.id}
                          type="button"
                          disabled={isOccupied || limitReached}
                          onClick={() => handleSeatClick(seat)}
                          title={`${seat.id} • ${activeStand.name} • ₹${seat.price}`}
                          className={`h-3.5 w-3.5 shrink-0 rounded-[3px] border text-[6px] font-bold transition-transform duration-150 ${
                            isOccupied
                              ? 'cursor-not-allowed border-zinc-600 bg-zinc-700 text-zinc-500 opacity-60'
                              : isSelected
                              ? 'z-10 scale-125 border-violet-300 bg-violet-600 text-white ring-1 ring-violet-400'
                              : limitReached
                              ? 'cursor-not-allowed border-white/40 bg-white/60 text-zinc-700'
                              : 'border-white/90 bg-white text-zinc-900 hover:z-10 hover:scale-125 hover:bg-violet-100'
                          }`}
                        >
                          {zoom >= 1.5 ? seat.label : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
