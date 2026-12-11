import { useState } from 'react';

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArcSector(cx, cy, rInner, rOuter, startAngle, endAngle) {
  const outerStart = polarToCartesian(cx, cy, rOuter, startAngle);
  const outerEnd = polarToCartesian(cx, cy, rOuter, endAngle);
  const innerEnd = polarToCartesian(cx, cy, rInner, endAngle);
  const innerStart = polarToCartesian(cx, cy, rInner, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

const STADIUM_SECTORS = [
  // EAST STAND (TOP: -52° to 24°)
  {
    standId: 'ESG',
    label: 'EAST STAND\nGROUND FLOOR',
    rIn: 92,
    rOut: 142,
    start: -52,
    end: 24,
    fill: '#93c5fd',
    textFill: '#0f172a',
  },
  {
    standId: 'ES1',
    label: 'EAST STAND\nFIRST FLOOR',
    rIn: 145,
    rOut: 205,
    start: -52,
    end: 24,
    fill: '#38bdf8',
    textFill: '#0f172a',
  },

  // SOUTH PAVILION EAST (UPPER RIGHT: 28° to 88°)
  {
    standId: 'SPG',
    label: 'SOUTH PAV. EAST\nGR. FLR',
    rIn: 92,
    rOut: 122,
    start: 28,
    end: 88,
    fill: '#d946ef',
    textFill: '#ffffff',
  },
  {
    standId: 'SP1',
    label: 'SOUTH PAV. EAST\nFIRST FLR',
    rIn: 125,
    rOut: 162,
    start: 28,
    end: 88,
    fill: '#fbcfe8',
    textFill: '#0f172a',
  },
  {
    standId: 'SPT',
    label: 'SOUTH PAVILION\nEAST TERRACE',
    rIn: 165,
    rOut: 205,
    start: 28,
    end: 88,
    fill: '#fb7185',
    textFill: '#0f172a',
  },

  // SOUTH PAVILION WEST (LOWER RIGHT: 92° to 152°)
  {
    standId: 'SPG',
    label: 'SOUTH PAV. WEST\nGR. FLR',
    rIn: 92,
    rOut: 122,
    start: 92,
    end: 152,
    fill: '#d946ef',
    textFill: '#ffffff',
  },
  {
    standId: 'SP1',
    label: 'SOUTH PAV. WEST\nFIRST FLR',
    rIn: 125,
    rOut: 162,
    start: 92,
    end: 152,
    fill: '#fbcfe8',
    textFill: '#0f172a',
  },
  {
    standId: 'SPT',
    label: 'SOUTH PAVILION\nWEST TERRACE',
    rIn: 165,
    rOut: 205,
    start: 92,
    end: 152,
    fill: '#fb7185',
    textFill: '#0f172a',
  },

  // WEST STAND (BOTTOM: 156° to 232°)
  {
    standId: 'WSG',
    label: 'WEST STAND\nGROUND FLOOR',
    rIn: 92,
    rOut: 142,
    start: 156,
    end: 232,
    fill: '#c4b5fd',
    textFill: '#0f172a',
  },
  {
    standId: 'WS1',
    label: 'WEST STAND\nFIRST FLOOR',
    rIn: 145,
    rOut: 205,
    start: 156,
    end: 232,
    fill: '#8b5cf6',
    textFill: '#ffffff',
  },

  // NORTH PAVILION (LEFT: 236° to 304°)
  {
    standId: 'NPG',
    label: 'NORTH PAVILION\nGR. FLR',
    rIn: 92,
    rOut: 124,
    start: 236,
    end: 304,
    fill: '#fef08a',
    textFill: '#0f172a',
  },
  {
    standId: 'NP1',
    label: 'NORTH PAVILION\nFIRST FLOOR',
    rIn: 127,
    rOut: 164,
    start: 236,
    end: 304,
    fill: '#fde047',
    textFill: '#0f172a',
  },
  {
    standId: 'NPT',
    label: 'NORTH PAVILION\nTERRACE',
    rIn: 167,
    rOut: 205,
    start: 236,
    end: 304,
    fill: '#eab308',
    textFill: '#0f172a',
  },
];

const GATES = [
  { label: '4', angle: -15 },
  { label: '3', angle: 22 },
  { label: '2', angle: 68 },
  { label: '1', angle: 112 },
  { label: '11', angle: 150 },
  { label: '9', angle: 185 },
  { label: '8', angle: 218 },
  { label: '7', angle: 256 },
  { label: '6', angle: 286 },
  { label: '5', angle: 315 },
];

export default function CricketStadiumSvg({ stands, getStandStats, onSelectStand }) {
  const [hoveredStandId, setHoveredStandId] = useState(null);

  const cx = 260;
  const cy = 260;

  const hoveredStand = stands.find((s) => s.id === hoveredStandId) || null;
  const hoveredStats = hoveredStand ? getStandStats(hoveredStand) : null;

  return (
    <div className="rounded-3xl border border-zinc-800 bg-zinc-950/90 p-4 sm:p-5">
      {/* Live Hover Info Bar */}
      <div className="mb-3 flex min-h-[3.25rem] flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/90 px-4 py-2">
        {hoveredStand && hoveredStats ? (
          <>
            <div>
              <p className="text-sm font-bold text-white">
                {hoveredStand.name}{' '}
                <span className="text-xs font-normal text-zinc-400">
                  ({hoveredStand.gates})
                </span>
              </p>
              <p className="text-xs text-zinc-400">
                {hoveredStats.availableInStand.toLocaleString()} available •{' '}
                {hoveredStats.occupiedInStand.toLocaleString()} booked
              </p>
            </div>
            <span className="rounded-xl bg-violet-600/20 px-3 py-1 text-sm font-extrabold text-violet-300">
              ₹{hoveredStand.price.toLocaleString()} / seat
            </span>
          </>
        ) : (
          <p className="text-xs text-zinc-400">
            Hover or tap any stand sector on the circular stadium map to view pricing and select seats (45,000 total capacity).
          </p>
        )}
      </div>

      <div className="mx-auto max-w-[540px]">
        <svg viewBox="0 0 520 520" className="h-auto w-full select-none">
          {/* Outer Perimeter Labels */}
          <text
            x="260"
            y="16"
            textAnchor="middle"
            className="fill-zinc-500 text-[8px] font-bold tracking-[0.2em]"
          >
            PARKING - OUTSIDE SURVEY OF INDIA
          </text>
          <text
            x="260"
            y="510"
            textAnchor="middle"
            className="fill-zinc-500 text-[8px] font-bold tracking-[0.2em]"
          >
            PARKING - BEHIND HINDU OFFICE
          </text>
          <text
            x="14"
            y="260"
            textAnchor="middle"
            transform="rotate(-90 14 260)"
            className="fill-zinc-500 text-[8px] font-bold tracking-[0.18em]"
          >
            PARKING - OUTSIDE GATE NO. 6 &amp; 7
          </text>
          <text
            x="506"
            y="260"
            textAnchor="middle"
            transform="rotate(90 506 260)"
            className="fill-zinc-500 text-[8px] font-bold tracking-[0.18em]"
          >
            RAMANATHPUR - UPPAL ROAD
          </text>

          {/* Outer Stadium Ring Guide */}
          <circle
            cx={cx}
            cy={cy}
            r={228}
            fill="none"
            stroke="#27272a"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />

          {/* Interactive Stand Sectors */}
          {STADIUM_SECTORS.map((sec, idx) => {
            const d = describeArcSector(cx, cy, sec.rIn, sec.rOut, sec.start, sec.end);
            const midAngle = (sec.start + sec.end) / 2;
            const midR = (sec.rIn + sec.rOut) / 2;
            const labelPos = polarToCartesian(cx, cy, midR, midAngle);
            const isHovered = hoveredStandId === sec.standId;
            const lines = sec.label.split('\n');

            return (
              <g
                key={`${sec.standId}-${idx}`}
                className="cursor-pointer transition-opacity"
                onMouseEnter={() => setHoveredStandId(sec.standId)}
                onMouseLeave={() => setHoveredStandId(null)}
                onClick={() => onSelectStand(sec.standId)}
              >
                <path
                  d={d}
                  fill={sec.fill}
                  fillOpacity={isHovered ? 1 : 0.88}
                  stroke={isHovered ? '#ffffff' : '#09090b'}
                  strokeWidth={isHovered ? 2.5 : 1.5}
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y - (lines.length > 1 ? 3 : 0)}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={sec.textFill}
                  className="pointer-events-none text-[6.5px] font-extrabold tracking-tight"
                >
                  {lines.map((line, lIdx) => (
                    <tspan
                      key={line}
                      x={labelPos.x}
                      dy={lIdx === 0 ? 0 : 8}
                    >
                      {line}
                    </tspan>
                  ))}
                </text>
              </g>
            );
          })}

          {/* Center Green Outfield & Cricket Pitch */}
          <circle
            cx={cx}
            cy={cy}
            r={82}
            fill="#84cc16"
            fillOpacity="0.88"
            stroke="#bef264"
            strokeWidth="2"
          />
          <rect
            x={cx - 26}
            y={cy - 9}
            width="52"
            height="18"
            rx="2"
            fill="#fef08a"
            stroke="#ca8a04"
            strokeWidth="1.2"
          />
          <text
            x={cx}
            y={cy + 0.5}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#713f12"
            className="text-[7px] font-extrabold tracking-[0.25em]"
          >
            PITCH
          </text>

          {/* Gate Badges Around Perimeter */}
          {GATES.map((g) => {
            const pos = polarToCartesian(cx, cy, 228, g.angle);
            return (
              <g key={g.label}>
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r="11"
                  fill="#18181b"
                  stroke="#52525b"
                  strokeWidth="1.5"
                />
                <text
                  x={pos.x}
                  y={pos.y + 0.5}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#f4f4f5"
                  className="text-[7.5px] font-bold"
                >
                  G{g.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
