import type { ReactNode } from 'react';
import type { ProjectId } from '../content';

const Node = ({ x, y, w, text, strong = false }: { x: number; y: number; w: number; text: string; strong?: boolean }) => (
  <>
    <rect x={x} y={y} width={w} height="52" rx="8" className={`fill-page ${strong ? 'stroke-accent' : 'stroke-muted'}`} strokeWidth="1.5" />
    <text x={x + w / 2} y={y + 33} textAnchor="middle" className="fill-ink">{text}</text>
  </>
);

const Bubble = ({ y, w, text, mine = false }: { y: number; w: number; text: string; mine?: boolean }) => (
  <>
    <rect x={mine ? 432 - w : 28} y={y} width={w} height="52" rx="12" className={mine ? 'fill-line' : 'fill-page'} />
    <text x={mine ? 432 - w / 2 : 28 + w / 2} y={y + 33} textAnchor="middle" className="fill-ink">{text}</text>
  </>
);

// Sketches of what I built, not screenshots: the real screens are under NDA.
const SKETCHES: Record<ProjectId, ReactNode> = {
  // The workflow from the text. On hover it runs.
  marketing: (
    <>
      <g className="flow fill-none stroke-muted" strokeWidth="1.5">
        <path d="M230 84V130" />
        <path d="M230 182C230 218 122 204 122 244" />
        <path d="M230 182C230 218 338 204 338 244" />
      </g>
      <Node x={140} y={32} w={180} text="Fetch all leads" />
      <Node x={160} y={130} w={140} text="Under 20?" strong />
      <Node x={36} y={244} w={172} text="Gen Z version" />
      <Node x={252} y={244} w={172} text="Everyone else" />
      <g className="fill-muted" fontSize="18">
        <text x="126" y="208" textAnchor="end">yes</text>
        <text x="334" y="208">no</text>
      </g>
    </>
  ),
  // A chart being dropped under a table. On hover it lands.
  healthcare: (
    <>
      <g className="fill-muted">
        <text x="22" y="62">Dashboard</text>
        <text x="22" y="104">Table</text>
        <text x="22" y="146" className="fill-ink">Chart</text>
      </g>
      <path d="M142 0V336" className="stroke-line" strokeWidth="1.5" />
      <rect x="166" y="30" width="270" height="118" rx="8" className="fill-page stroke-muted" strokeWidth="1.5" />
      <path d="M166 60H436M166 89H436M166 118H436M256 30V148M346 30V148" className="stroke-line" strokeWidth="1.5" />
      <rect x="166" y="172" width="270" height="134" rx="8" className="fill-none stroke-accent" strokeWidth="1.5" strokeDasharray="6 6" />
      <g className="drag">
        <rect x="166" y="172" width="270" height="134" rx="8" className="fill-page stroke-accent" strokeWidth="1.5" />
        <path d="M190 282H412" className="stroke-muted" strokeWidth="1.5" />
        {[34, 58, 46, 76, 64].map((height, i) => (
          <rect key={height} x={200 + i * 43} y={282 - height} width="28" height={height} className="fill-accent" />
        ))}
        <path d="M400 190L428 209L415 211L422 225L414 229L407 215L398 223Z" className="fill-ink stroke-page" strokeWidth="2" strokeLinejoin="round" />
      </g>
    </>
  ),
  // A conversation that remembers how it started. On hover it scrolls on.
  care: (
    <g className="scroll-up">
      <Bubble y={30} w={222} text="So, where were we?" />
      <Bubble y={98} w={322} text="Remember what I said in March?" mine />
      <Bubble y={166} w={284} text="Yep. Want to pick up there?" />
      <Bubble y={234} w={126} text="Yes please" mine />
      <Bubble y={302} w={190} text="Good. You first." />
    </g>
  ),
};

export function ProjectSketch({ id }: { id: ProjectId }) {
  return (
    <svg viewBox="0 0 460 336" aria-hidden="true" fontSize="20" fontWeight="500" className="sketch h-auto w-full">
      {SKETCHES[id]}
    </svg>
  );
}
