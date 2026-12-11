import { useRef, useState } from 'react';
import { ArrowLeft, ZoomIn, ZoomOut, RotateCcw, Sparkles, DoorOpen } from 'lucide-react';

const TIER_THEMES = [
  {
    border: 'border-amber-400/40 hover:border-amber-300',
    bg: 'from-amber-500/15 via-zinc-950 to-zinc-950',
    badge: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
    priceColor: 'text-amber-300',
    dotColor: 'bg-amber-200',
  },
  {
    border: 'border-violet-500/40 hover:border-violet-400',
    bg: 'from-violet-500/15 via-zinc-950 to-zinc-950',
    badge: 'bg-violet-500/20 text-violet-300 border-violet-400/30',
    priceColor: 'text-violet-300',
    dotColor: 'bg-violet-200',
  },
  {
    border: 'border-sky-500/35 hover:border-sky-400',
    bg: 'from-sky-500/10 via-zinc-950 to-zinc-950',
    badge: 'bg-sky-500/20 text-sky-300 border-sky-400/30',
    priceColor: 'text-sky-300',
    dotColor: 'bg-sky-200',
  },
];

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
  const isCricketStadium = layout.layoutType === 'cricket_stadium';

  function getStandStats(stand) {
    const gridTotal = stand.rows.reduce((s, r) => s + r.seats.length, 0);
    let gridOccupied = 0;
    for (const row of stand.rows) {
      for (const seat of row.seats) {
        if (occupiedSet.has(seat.id)) gridOccupied += 1;
      }
    }
    const totalInStand = stand.totalSeats || gridTotal;
    const occupancyRatio = gridTotal > 0 ? gridOccupied / gridTotal : 0;
    const occupiedInStand = Math.round(totalInStand * occupancyRatio);
    const availableInStand = Math.max(0, totalInStand - occupiedInStand);
    const selectedInStand = stand.rows
      .flatMap((r) => r.seats)
      .filter((s) => selectedSet.has(s.id)).length;
    return {
      totalInStand,
      occupiedInStand,
      availableInStand,
      occupancyPct: Math.round(occupancyRatio * 100),
      selectedInStand,
    };
  }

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
            {activeStand ? activeStand.name : 'Interactive Hall Blueprint'}
          </h2>
          <p className="text-xs text-zinc-400">
            {activeStand
              ? `₹${activeStand.price.toFixed(2)} per seat • Scroll or use + / - to zoom, drag to pan`
              : `${layout.layoutName} • Tap any stand zone to zoom into its seats`}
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

      {/* ARCHITECTURAL STAGE / PITCH */}
      {!isCricketStadium && (
        <div className="relative mb-6 flex flex-col items-center">
          <div className="flex h-14 w-3/4 items-center justify-center rounded-b-[48px] border border-violet-500/30 bg-gradient-to-b from-violet-600/30 via-fuchsia-600/15 to-zinc-950/90 shadow-[0_12px_35px_rgba(139,92,246,0.25)]">
            <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.22em] text-violet-200">
              <Sparkles className="h-3.5 w-3.5 text-fuchsia-400" />
              {layout.stageLabel}
              <Sparkles className="h-3.5 w-3.5 text-fuchsia-400" />
            </span>
          </div>
          <span className="mt-1.5 text-[10px] font-medium uppercase tracking-widest text-zinc-500">
            All eyes this way
          </span>
        </div>
      )}

      {!activeStand && isCricketStadium ? (
        /* RAJIV GANDHI INTL CRICKET STADIUM 4-WING CIRCULAR BLUEPRINT */
        <div className="rounded-3xl border border-zinc-800 bg-zinc-950/90 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            <span>Parking: Outside Gate No. 6 & 7</span>
            <span>45,000 Stadium Capacity • Click any stand to select seats</span>
            <span>Parking: Survey of India / Uppal Rd</span>
          </div>

          {/* EAST STAND (TOP) */}
          <div className="mx-auto mb-3 max-w-2xl space-y-1.5">
            {['ES1', 'ESG'].map((standId, i) => {
              const stand = layout.stands.find((s) => s.id === standId);
              if (!stand) return null;
              const stats = getStandStats(stand);
              return (
                <button
                  key={stand.id}
                  type="button"
                  onClick={() => {
                    setActiveStandId(stand.id);
                    handleResetView();
                  }}
                  className={`flex w-full items-center justify-between rounded-t-2xl border px-4 py-2.5 text-left transition hover:scale-[1.01] ${
                    i === 0
                      ? 'border-sky-400/50 bg-sky-600/25 hover:bg-sky-600/35'
                      : 'mx-auto w-[92%] border-sky-300/50 bg-sky-400/20 hover:bg-sky-400/30'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold text-white sm:text-sm">
                      {stand.name}{' '}
                      <span className="text-[10px] font-normal text-sky-200">({stand.gates})</span>
                    </p>
                    <p className="text-[11px] text-zinc-300">
                      {stats.availableInStand.toLocaleString()} avail / {stats.occupiedInStand.toLocaleString()} booked
                    </p>
                  </div>
                  <span className="text-sm font-extrabold text-sky-200">₹{stand.price}</span>
                </button>
              );
            })}
          </div>

          {/* MIDDLE ROW: NORTH PAVILION (LEFT) + PITCH (CENTER) + SOUTH PAVILION (RIGHT) */}
          <div className="grid grid-cols-1 items-center gap-3 lg:grid-cols-12">
            {/* NORTH PAVILION (LEFT) */}
            <div className="space-y-1.5 lg:col-span-4">
              {['NPT', 'NP1', 'NPG'].map((standId, i) => {
                const stand = layout.stands.find((s) => s.id === standId);
                if (!stand) return null;
                const stats = getStandStats(stand);
                const bg =
                  i === 0
                    ? 'border-amber-400/50 bg-amber-500/25 hover:bg-amber-500/35'
                    : i === 1
                    ? 'border-yellow-400/50 bg-yellow-500/20 hover:bg-yellow-500/30'
                    : 'border-amber-300/60 bg-amber-400/20 hover:bg-amber-400/30';
                return (
                  <button
                    key={stand.id}
                    type="button"
                    onClick={() => {
                      setActiveStandId(stand.id);
                      handleResetView();
                    }}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition hover:scale-[1.01] ${bg}`}
                  >
                    <div>
                      <p className="text-xs font-bold text-white">{stand.name}</p>
                      <p className="text-[10px] text-zinc-300">
                        {stats.availableInStand.toLocaleString()} avail • {stand.gates}
                      </p>
                    </div>
                    <span className="text-xs font-extrabold text-amber-200">₹{stand.price}</span>
                  </button>
                );
              })}
            </div>

            {/* GREEN CRICKET PITCH (CENTER) */}
            <div className="flex flex-col items-center justify-center lg:col-span-4">
              <div className="flex h-36 w-full max-w-[230px] items-center justify-center rounded-full border-2 border-emerald-400/50 bg-gradient-to-b from-emerald-600/40 to-emerald-800/50 shadow-[0_0_30px_rgba(16,185,129,0.25)]">
                <div className="flex h-8 w-24 items-center justify-center rounded border border-amber-300/60 bg-amber-200/25 text-[10px] font-extrabold tracking-[0.25em] text-amber-100">
                  PITCH
                </div>
              </div>
            </div>

            {/* SOUTH PAVILION (RIGHT) */}
            <div className="space-y-1.5 lg:col-span-4">
              {['SPG', 'SP1', 'SPT'].map((standId, i) => {
                const stand = layout.stands.find((s) => s.id === standId);
                if (!stand) return null;
                const stats = getStandStats(stand);
                const bg =
                  i === 0
                    ? 'border-fuchsia-400/60 bg-fuchsia-600/25 hover:bg-fuchsia-600/35'
                    : i === 1
                    ? 'border-pink-400/50 bg-pink-500/20 hover:bg-pink-500/30'
                    : 'border-rose-400/50 bg-rose-500/25 hover:bg-rose-500/35';
                return (
                  <button
                    key={stand.id}
                    type="button"
                    onClick={() => {
                      setActiveStandId(stand.id);
                      handleResetView();
                    }}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition hover:scale-[1.01] ${bg}`}
                  >
                    <div>
                      <p className="text-xs font-bold text-white">{stand.name}</p>
                      <p className="text-[10px] text-zinc-300">
                        {stats.availableInStand.toLocaleString()} avail • {stand.gates}
                      </p>
                    </div>
                    <span className="text-xs font-extrabold text-pink-200">₹{stand.price}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* WEST STAND (BOTTOM) */}
          <div className="mx-auto mt-3 max-w-2xl space-y-1.5">
            {['WSG', 'WS1'].map((standId, i) => {
              const stand = layout.stands.find((s) => s.id === standId);
              if (!stand) return null;
              const stats = getStandStats(stand);
              return (
                <button
                  key={stand.id}
                  type="button"
                  onClick={() => {
                    setActiveStandId(stand.id);
                    handleResetView();
                  }}
                  className={`flex w-full items-center justify-between rounded-b-2xl border px-4 py-2.5 text-left transition hover:scale-[1.01] ${
                    i === 0
                      ? 'mx-auto w-[92%] border-purple-300/50 bg-purple-500/20 hover:bg-purple-500/30'
                      : 'border-purple-500/50 bg-purple-700/25 hover:bg-purple-700/35'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold text-white sm:text-sm">
                      {stand.name}{' '}
                      <span className="text-[10px] font-normal text-purple-200">({stand.gates})</span>
                    </p>
                    <p className="text-[11px] text-zinc-300">
                      {stats.availableInStand.toLocaleString()} avail / {stats.occupiedInStand.toLocaleString()} booked
                    </p>
                  </div>
                  <span className="text-sm font-extrabold text-purple-200">₹{stand.price}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : !activeStand ? (
        /* ARCHITECTURAL HALL OVERVIEW */
        <div className="relative rounded-3xl border border-zinc-800 bg-zinc-950/80 p-4 sm:p-6">
          {/* Entry Gates Top */}
          <div className="mb-4 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            <span className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1">
              <DoorOpen className="h-3 w-3 text-emerald-400" />
              Gate A (West)
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1">
              <DoorOpen className="h-3 w-3 text-emerald-400" />
              Gate B (East)
            </span>
          </div>

          <div className="space-y-4">
            {layout.stands.map((stand, idx) => {
              const theme = TIER_THEMES[idx] || TIER_THEMES[2];
              const totalInStand =
                stand.totalSeats || stand.rows.reduce((s, r) => s + r.seats.length, 0);
              let occupiedInStand = 0;
              for (const row of stand.rows) {
                for (const seat of row.seats) {
                  if (occupiedSet.has(seat.id)) occupiedInStand += 1;
                }
              }
              const availableInStand = totalInStand - occupiedInStand;
              const occupancyPct = Math.round((occupiedInStand / totalInStand) * 100);
              const selectedInStand = stand.rows
                .flatMap((r) => r.seats)
                .filter((s) => selectedSet.has(s.id)).length;

              const widthClass =
                idx === 0
                  ? 'w-full sm:w-[76%] mx-auto rounded-b-3xl rounded-t-xl'
                  : idx === 1
                  ? 'w-full sm:w-[90%] mx-auto rounded-b-[28px] rounded-t-xl'
                  : 'w-full rounded-b-[36px] rounded-t-xl';

              return (
                <button
                  key={stand.id}
                  type="button"
                  onClick={() => {
                    setActiveStandId(stand.id);
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  className={`${widthClass} group relative block overflow-hidden border bg-gradient-to-b ${theme.bg} ${theme.border} p-4 text-left transition duration-300 hover:scale-[1.015] hover:shadow-xl`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-white">{stand.name}</span>
                        {idx === 0 && (
                          <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${theme.badge}`}>
                            Nearest Stage
                          </span>
                        )}
                        {selectedInStand > 0 && (
                          <span className="rounded-full bg-violet-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                            {selectedInStand} selected
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-zinc-400">
                        {availableInStand.toLocaleString()} / {totalInStand.toLocaleString()} seats available • {occupancyPct}% filled
                      </p>
                    </div>

                    <div className="text-right">
                      <p className={`text-xl font-extrabold ${theme.priceColor}`}>
                        ₹{stand.price.toFixed(2)}
                      </p>
                      <p className="text-[11px] font-medium text-zinc-400 group-hover:text-white">
                        Tap to zoom & pick seats →
                      </p>
                    </div>
                  </div>

                  {/* Mini architectural seat-density preview bar */}
                  <div className="mt-3 flex items-center gap-1 opacity-70">
                    {Array.from({ length: 28 }).map((_, dotIdx) => {
                      const isGrey = (dotIdx * 13 + idx * 7) % 10 < Math.round(occupancyPct / 10);
                      return (
                        <span
                          key={dotIdx}
                          className={`h-1.5 flex-1 rounded-full ${
                            isGrey ? 'bg-zinc-700' : theme.dotColor
                          }`}
                        />
                      );
                    })}
                  </div>
                </button>
              );
            })}
          </div>

          {/* FOH / Sound Console & Rear Exit */}
          <div className="mt-5 flex items-center justify-center gap-3 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
            <span className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1">
              FOH Sound & Lighting Console
            </span>
          </div>
        </div>
      ) : (
        /* FULL STAND ZOOMABLE & PANNABLE SEAT CANVAS WITH CENTER AISLE */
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
              Back to Hall Blueprint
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
              {activeStand.rows.map((row) => {
                const mid = Math.ceil(row.seats.length / 2);
                const leftWing = row.seats.slice(0, mid);
                const rightWing = row.seats.slice(mid);

                const renderSeat = (seat) => {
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
                };

                return (
                  <div key={row.rowLabel} className="flex items-center gap-1">
                    <span className="w-6 shrink-0 text-right font-mono text-[8px] font-semibold text-zinc-500">
                      {row.rowLabel}
                    </span>
                    <div className="flex items-center gap-0.5">{leftWing.map(renderSeat)}</div>
                    <div className="w-3 shrink-0" aria-hidden="true" />
                    <div className="flex items-center gap-0.5">{rightWing.map(renderSeat)}</div>
                    <span className="w-6 shrink-0 text-left font-mono text-[8px] font-semibold text-zinc-500">
                      {row.rowLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
