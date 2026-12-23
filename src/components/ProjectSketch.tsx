import type { ReactNode } from 'react';
import type { ProjectId } from '../content';

// The same colours as the tank: fish, leaves, stone and sand.
const ORANGE = '#e2622a';
const DEEP = '#1f3a2e';
const GREEN = '#3e7055';
const SAGE = '#adc294';
const CREAM = '#f3eddf';
const SAND = '#e4d9c0';
const INK = '#202822';

const Bubble = ({ y, w, text, mine = false }: { y: number; w: number; text: string; mine?: boolean }) => (
  <>
    <rect x={mine ? 424 - w : 36} y={y} width={w} height="54" rx="27" fill={mine ? GREEN : CREAM} />
    <text x={mine ? 424 - w / 2 : 36 + w / 2} y={y + 34} textAnchor="middle" fill={mine ? CREAM : INK}>{text}</text>
  </>
);

const Face = ({ x, y, r, fill, look = 0 }: { x: number; y: number; r: number; fill: string; look?: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={r} fill={fill} />
    <g fill="none" stroke={fill === CREAM ? INK : CREAM} strokeWidth="5" strokeLinecap="round">
      <path d={`M${look - 13} -8V-2M${look + 13} -8V-2M${look - 12} 14Q${look} 25 ${look + 12} 14`} />
    </g>
  </g>
);

// Posters, not screenshots: the real screens are under NDA.
const POSTERS: Record<ProjectId, { background: string; art: ReactNode }> = {
  // Something being designed, with the headline picked up.
  marketing: {
    background: ORANGE,
    art: (
      <>
        <rect x="136" y="34" width="206" height="276" rx="4" fill="#bd4b1a" transform="rotate(5 239 172)" />
        <g transform="rotate(-3 239 172)">
          <rect x="134" y="28" width="206" height="276" rx="4" fill={CREAM} />
          <circle cx="237" cy="206" r="66" fill={SAGE} />
          <path d="M237 304V164M237 262C205 262 188 244 184 216C214 217 234 234 237 260M237 232C268 230 285 212 288 184C260 187 240 204 237 230M237 190C216 188 203 176 200 156C220 158 234 170 237 188" fill={GREEN} stroke={GREEN} strokeWidth="5" strokeLinejoin="round" />
          <g className="drag">
            <text x="154" y="82" fontSize="38" fontWeight="700" letterSpacing="-1" fill={INK}>Big news</text>
            <rect x="146" y="46" width="172" height="48" fill="none" stroke={INK} strokeWidth="2" />
            {[[146, 46], [318, 46], [146, 94], [318, 94]].map(([x, y]) => (
              <rect key={`${x} ${y}`} x={x - 5} y={y - 5} width="10" height="10" fill={CREAM} stroke={INK} strokeWidth="2" />
            ))}
            <path d="M322 98L350 122L336 124L344 140L336 144L328 128L318 137Z" fill={INK} stroke={CREAM} strokeWidth="2.5" strokeLinejoin="round" />
          </g>
        </g>
        <rect x="40" y="82" width="44" height="172" rx="22" fill={INK} />
        {[CREAM, SAGE, GREEN, ORANGE].map((fill, i) => <circle key={fill} cx="62" cy={108 + i * 40} r="12" fill={fill} />)}
      </>
    ),
  },
  // A heartbeat, kept behind a lock.
  healthcare: {
    background: DEEP,
    art: (
      <>
        <path d="M0 196H84L104 160L128 244L148 196H312L334 128L362 262L382 196H460" fill="none" stroke={ORANGE} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        <g className="unlocked">
          <path d="M188 160V112A42 42 0 0 1 272 112V160" fill="none" stroke={SAGE} strokeWidth="19" />
        </g>
        <rect x="156" y="146" width="148" height="122" rx="20" fill={CREAM} />
        <path d="M230 188A14 14 0 0 1 238 213L243 236H217L222 213A14 14 0 0 1 230 188Z" fill={DEEP} />
      </>
    ),
  },
  // A conversation that remembers how it started.
  care: {
    background: SAND,
    art: (
      <g className="scroll-up" fontSize="21" fontWeight="600">
        <Bubble y={30} w={270} text="So, where were we?" />
        <Bubble y={102} w={364} text="Remember what I said in March?" mine />
        <Bubble y={174} w={322} text="Yep. Want to pick up there?" />
        <Bubble y={246} w={150} text="Yes please" mine />
        <Bubble y={318} w={236} text="Good. You first." />
      </g>
    ),
  },
  // Everyone in one place, and someone is typing.
  team: {
    background: SAGE,
    art: (
      <>
        <Face x={96} y={232} r={58} fill={GREEN} look={8} />
        <Face x={364} y={226} r={64} fill={ORANGE} look={-9} />
        <Face x={230} y={250} r={72} fill={CREAM} />
        <path d="M172 52H288A34 34 0 0 1 288 120H252L230 146L212 120H172A34 34 0 0 1 172 52Z" fill={INK} />
        <g className="leave" fill={CREAM}>
          {[200, 230, 260].map((x) => <circle key={x} cx={x} cy="86" r="7.5" />)}
        </g>
        <g className="arrive hidden [@media(hover:hover)]:block">
          <text x="230" y="95" textAnchor="middle" fontSize="26" fontWeight="700" fill={CREAM}>On it!</text>
        </g>
      </>
    ),
  },
};

export function ProjectSketch({ id }: { id: ProjectId }) {
  const { background, art } = POSTERS[id];
  return (
    <svg viewBox="0 0 460 336" aria-hidden="true" className="poster h-auto w-full" style={{ background }}>
      {art}
    </svg>
  );
}
