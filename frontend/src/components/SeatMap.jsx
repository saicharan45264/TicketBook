import { useRef, useState } from 'react';
import { ArrowLeft, ZoomIn, ZoomOut, RotateCcw, Sparkles, DoorOpen } from 'lucide-react';
import CricketStadiumSvg from './CricketStadiumSvg';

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
  const isCinemaLayout = layout.layoutType === 'cinema';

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
            {activeStand
              ? activeStand.name
              : isCinemaLayout
              ? 'Select Cinema Seats'
              : 'Interactive Hall Blueprint'}
          </h2>
          <p className="text-xs text-zinc-400">
            {activeStand
              ? `₹${activeStand.price.toFixed(2)} per seat • Scroll or use + / - to zoom, drag to pan`
              : isCinemaLayout
              ? `${layout.layoutName} • Platinum (₹295) & Gold (₹177)`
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
      {!isCricketStadium && !isCinemaLayout && (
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

      {!activeStand && isCinemaLayout ? (
        /* CINEMA AUDITORIUM LAYOUT: PLATINUM (14, ₹295) + GOLD (60, ₹177) + SCREEN AT BOTTOM */
        <div className="rounded-3xl border border-zinc-800 bg-zinc-950/90 p-4 sm:p-6">
          <div className="space-y-6 overflow-x-auto">
            {layout.stands.map((stand) => (
              <div key={stand.id} className="space-y-2">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                    {stand.name}{' '}
                    <span className="font-normal text-zinc-500">({stand.totalSeats} seats)</span>
                  </span>
                  <span className="text-xs font-extrabold text-violet-300">
                    ₹{stand.price.toFixed(2)}
                  </span>
                </div>

                <div className="space-y-2">
                  {stand.rows.map((row) => {
                    const hasRightAisle = row.seats.length === 15;
                    const mainSeats = hasRightAisle ? row.seats.slice(0, 13) : row.seats;
                    const rightWingSeats = hasRightAisle ? row.seats.slice(13) : [];

                    const renderCinemaSeat = (seat) => {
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
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-[11px] font-bold transition ${
                            isOccupied
                              ? 'cursor-not-allowed border-zinc-700 bg-zinc-800 text-zinc-500'
                              : isSelected
                              ? 'border-violet-300 bg-violet-600 text-white shadow-md shadow-violet-600/30'
                              : limitReached
                              ? 'cursor-not-allowed border-white/40 bg-white/60 text-zinc-700'
                              : 'border-white/90 bg-white text-zinc-900 hover:bg-violet-100'
                          }`}
                        >
                          {isOccupied ? '×' : seat.label}
                        </button>
                      );
                    };

                    return (
                      <div key={row.rowLabel} className="flex items-center justify-center gap-2">
                        <span className="w-6 shrink-0 text-right font-mono text-xs font-bold text-zinc-500">
                          {row.rowLabel}-
                        </span>
                        <div className="flex items-center gap-1.5">
                          {mainSeats.map(renderCinemaSeat)}
                        </div>
                        {hasRightAisle && (
                          <>
                            <div className="w-6 shrink-0" aria-hidden="true" />
                            <div className="flex items-center gap-1.5">
                              {rightWingSeats.map(renderCinemaSeat)}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* CURVED PURPLE SCREEN AT BOTTOM (MATCHING CINEMA SCREENSHOT) */}
          <div className="mt-8 flex flex-col items-center">
            <div className="h-3 w-3/5 rounded-t-[100%] border-t-4 border-violet-400 bg-gradient-to-b from-violet-500/40 to-transparent shadow-[0_-8px_24px_rgba(139,92,246,0.4)]" />
            <span className="mt-2 text-[10px] font-extrabold uppercase tracking-[0.28em] text-violet-300">
              SCREEN THIS WAY
            </span>
          </div>
        </div>
      ) : !activeStand && isCricketStadium ? (
        <CricketStadiumSvg
          stands={layout.stands}
          getStandStats={getStandStats}
          onSelectStand={(standId) => {
            setActiveStandId(standId);
            handleResetView();
          }}
        />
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
            className={`relative h-[400px] overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950/90 p-4 select-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <div
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                transformOrigin: 'center center',
              }}
              className={`flex h-full w-full items-center justify-center ${
                isDragging ? '' : 'transition-transform duration-300 ease-out'
              }`}
            >
              {isCricketStadium ? (
                /* CURVED ARC SEAT LAYOUT MATCHING THE STADIUM STAND SHAPE */
                <svg
                  viewBox="0 0 640 420"
                  className="h-full w-full overflow-visible"
                >
                  {/* Pitch-facing inner curve */}
                  <path
                    d="M 190 365 A 220 220 0 0 1 450 365"
                    fill="none"
                    stroke="#84cc16"
                    strokeOpacity="0.65"
                    strokeWidth="3"
                  />
                  <text
                    x="320"
                    y="392"
                    textAnchor="middle"
                    fill="#bef264"
                    fontSize="10"
                    fontWeight="700"
                    letterSpacing="0.2em"
                  >
                    ▲ PITCH / GROUND FACING ▲
                  </text>

                  {activeStand.rows.map((row, rIdx) => {
                    const cx = 320;
                    const cy = 540;
                    const r = 195 + rIdx * 16;
                    const totalSpanDeg = 68;
                    const halfAisleDeg = 1.6;
                    const seatsCount = row.seats.length;
                    const mid = Math.ceil(seatsCount / 2);

                    return (
                      <g key={row.rowLabel}>
                        {row.seats.map((seat, cIdx) => {
                          const isLeft = cIdx < mid;
                          const halfCount = isLeft ? mid : seatsCount - mid;
                          const localIdx = isLeft ? cIdx : cIdx - mid;
                          const halfSpan = totalSpanDeg / 2 - halfAisleDeg;
                          const angleDeg = isLeft
                            ? -totalSpanDeg / 2 +
                              (localIdx / Math.max(1, halfCount - 1)) * halfSpan
                            : halfAisleDeg +
                              (localIdx / Math.max(1, halfCount - 1)) * halfSpan;

                          const rad = ((angleDeg - 90) * Math.PI) / 180;
                          const sx = cx + r * Math.cos(rad);
                          const sy = cy + r * Math.sin(rad);

                          const isOccupied = occupiedSet.has(seat.id);
                          const isSelected = selectedSet.has(seat.id);
                          const limitReached =
                            !isSelected && selectedSeats.length >= maxSelectable;

                          const fill = isOccupied
                            ? '#3f3f46'
                            : isSelected
                            ? '#7c3aed'
                            : '#ffffff';
                          const stroke = isOccupied
                            ? '#52525b'
                            : isSelected
                            ? '#ddd6fe'
                            : '#e4e4e7';

                          return (
                            <g
                              key={seat.id}
                              transform={`translate(${sx.toFixed(1)}, ${sy.toFixed(
                                1
                              )}) rotate(${angleDeg.toFixed(1)})`}
                              onClick={() => {
                                if (!isOccupied && !limitReached) {
                                  handleSeatClick(seat);
                                }
                              }}
                              className={
                                isOccupied || limitReached
                                  ? 'cursor-not-allowed opacity-65'
                                  : 'cursor-pointer'
                              }
                            >
                              <title>
                                {`${seat.id} • ${activeStand.name} • ₹${seat.price}`}
                              </title>
                              <rect
                                x="-5.5"
                                y="-5.5"
                                width="11"
                                height="11"
                                rx="2.5"
                                fill={fill}
                                stroke={stroke}
                                strokeWidth={isSelected ? 1.8 : 1}
                              />
                              {zoom >= 1.5 && (
                                <text
                                  x="0"
                                  y="0.5"
                                  textAnchor="middle"
                                  dominantBaseline="middle"
                                  fill={isOccupied ? '#a1a1aa' : isSelected ? '#ffffff' : '#18181b'}
                                  fontSize="4.2"
                                  fontWeight="700"
                                  className="pointer-events-none"
                                >
                                  {seat.label}
                                </text>
                              )}
                            </g>
                          );
                        })}
                      </g>
                    );
                  })}
                </svg>
              ) : (
                <div className="flex flex-col items-center gap-1">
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
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
