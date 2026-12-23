import type { ReactNode } from 'react';
import type { ProjectId } from '../content';

const Bar = ({ x, y, w, h = 6, tone = 'line' }: { x: number; y: number; w: number; h?: number; tone?: string }) => (
  <rect x={x} y={y} width={w} height={h} rx={h > 8 ? 4 : h / 2} fill={`var(--${tone})`} />
);

const Window = ({ children }: { children: ReactNode }) => (
  <>
    <rect x="40" y="36" width="380" height="264" rx="8" fill="var(--page)" stroke="var(--line)" />
    {children}
  </>
);

// Simplified interfaces, not screenshots: the real screens are under NDA.
const SKETCHES: Record<ProjectId, ReactNode> = {
  // An editor: tools, canvas with one selected block, properties.
  marketing: (
    <Window>
      <path d="M76 36 V300 M324 36 V300" stroke="var(--line)" />
      {[56, 80, 104, 128].map((y, i) => <Bar key={y} x={50} y={y} w={16} h={16} tone={i === 1 ? 'accent' : 'line'} />)}
      <rect x="100" y="60" width="200" height="216" rx="4" fill="var(--surface)" />
      <Bar x={116} y={78} w={96} h={10} tone="muted" />
      <Bar x={116} y={98} w={150} />
      <Bar x={116} y={222} w={78} h={36} />
      <Bar x={204} y={222} w={78} h={36} />
      <g className="nudge-right">
        <rect x="116" y="122" width="110" height="80" rx="3" fill="var(--page)" stroke="var(--accent)" strokeWidth="1.5" />
        {[[116, 122], [226, 122], [116, 202], [226, 202]].map(([x, y]) => (
          <rect key={`${x}${y}`} x={x - 3.5} y={y - 3.5} width="7" height="7" fill="var(--page)" stroke="var(--accent)" strokeWidth="1.5" />
        ))}
      </g>
      {[60, 100, 140, 180].map((y) => <g key={y}><Bar x={340} y={y} w={34} /><Bar x={340} y={y + 12} w={64} h={14} /></g>)}
    </Window>
  ),
  // A list of records where the sensitive column stays masked.
  healthcare: (
    <Window>
      <Bar x={60} y={56} w={92} h={10} tone="muted" />
      <Bar x={336} y={52} w={64} h={18} />
      {[0, 1, 2, 3, 4].map((row) => {
        const y = 88 + row * 40;
        return (
          <g key={row}>
            <path d={`M40 ${y} H420`} stroke="var(--line)" />
            <circle cx="70" cy={y + 20} r="9" fill="var(--line)" />
            <Bar x={90} y={y + 17} w={[74, 92, 64, 84, 70][row]} />
            <g className="mask-dots" fill={row === 1 ? 'var(--accent)' : 'var(--muted)'}>
              {[0, 1, 2, 3, 4, 5].map((dot) => <circle key={dot} cx={216 + dot * 11} cy={y + 20} r="2.6" />)}
            </g>
            <Bar x={352} y={y + 17} w={[48, 36, 48, 40, 48][row]} />
          </g>
        );
      })}
    </Window>
  ),
  // A long conversation, scrolled near the end.
  care: (
    <>
      <clipPath id="care-window"><rect x="41" y="37" width="378" height="222" rx="7" /></clipPath>
      <Window>
        <g clipPath="url(#care-window)">
          <g className="scroll-up">
            <Bar x={60} y={50} w={160} h={34} />
            <Bar x={246} y={98} w={138} h={34} tone="accent" />
            <Bar x={60} y={146} w={196} h={58} />
            <Bar x={222} y={218} w={162} h={34} tone="accent" />
            <Bar x={60} y={266} w={176} h={46} />
          </g>
        </g>
        <path d="M40 260 H420" stroke="var(--line)" />
        <Bar x={60} y={277} w={120} />
        <rect className="scroll-thumb" x="406" y="196" width="4" height="34" rx="2" fill="var(--muted)" />
      </Window>
    </>
  ),
  // Channels on the left, messages and who's around on the right.
  team: (
    <Window>
      <path d="M150 36 V300 M150 76 H420" stroke="var(--line)" />
      <Bar x={58} y={54} w={52} h={8} tone="muted" />
      <Bar x={50} y={98} w={90} h={22} />
      {[106, 138, 166, 194].map((y, i) => <Bar key={y} x={60} y={y} w={[56, 48, 62, 40][i]} tone={i ? 'line' : 'accent'} />)}
      <Bar x={168} y={53} w={70} h={8} tone="muted" />
      {[344, 362, 380].map((x, i) => <circle key={x} cx={x} cy="56" r="10" fill={i === 2 ? 'var(--accent)' : 'var(--line)'} stroke="var(--page)" strokeWidth="2" />)}
      {[98, 146, 194].map((y, i) => (
        <g key={y}>
          <circle cx="180" cy={y + 10} r="11" fill="var(--line)" />
          <Bar x={202} y={y} w={[44, 56, 38][i]} tone="muted" />
          <Bar x={202} y={y + 14} w={[170, 128, 186][i]} />
        </g>
      ))}
      <g className="arrive">
        <circle cx="180" cy="252" r="11" fill="var(--accent)" />
        <Bar x={202} y={242} w={48} tone="muted" />
        <Bar x={202} y={256} w={146} />
      </g>
    </Window>
  ),
};

export function ProjectSketch({ id }: { id: ProjectId }) {
  return (
    <svg viewBox="0 0 460 336" aria-hidden="true" className="sketch h-auto w-full">
      {SKETCHES[id]}
    </svg>
  );
}
