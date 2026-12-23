import { TankSlot } from '../components/TankSlot';
import { experience } from '../content';

export function Experience() {
  return (
    <section id="experience" className="shell py-24 lg:pb-[24vh] lg:pt-[20vh]">
      <div className="lg:ml-[43%]">
        <h2 className="heading">Work Experience</h2>
        <TankSlot scene="experience" className="mt-10" />
        <ol className="mt-12 lg:mt-16">
          {experience.map((job) => (
            <li key={job.company} className="border-t border-line py-12 first:pt-8 last:pb-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h3 className="text-2xl font-semibold tracking-tight">{job.company}</h3>
                <p className="meta tabular-nums">{job.period}</p>
              </div>
              <p className="mt-1 text-muted">
                {job.role}
                {job.place && <>, {job.place}</>}
              </p>
              <p className="mt-6 text-lg leading-normal">{job.summary}</p>
              <ul className="mt-4 list-disc space-y-2 pl-5 text-muted marker:text-muted">
                {job.highlights.map((line) => (
                  <li key={line} className="pl-1">{line}</li>
                ))}
              </ul>
              <p className="meta mt-6">{job.tech.join(', ')}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
