import { Copy } from 'lucide-react';
import { TankSlot } from '../components/TankSlot';
import { useToast } from '../components/Toast';
import { EMAIL, LINKEDIN } from '../content';

export function Contact() {
  const { toast, show } = useToast();

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      show('Email copied');
    } catch {
      show("Couldn't copy, sorry");
    }
  };

  // Together with the footer this fills the screen. Below 390px the footer takes two lines, so there's less left.
  return (
    <section id="contact" className="shell flex min-h-[calc(100svh-5.5rem)] max-[389px]:min-h-[calc(100svh-7.5rem)] flex-col pt-24 text-center lg:block lg:min-h-[calc(100vh-5.5rem)] lg:pb-4 lg:pt-[13vh]">
      <h2 className="font-semibold leading-[1.02] tracking-display [font-size:clamp(2.5rem,5.2vw,5rem)]">Got something in mind? Say hi.</h2>
      <div className="mt-5 flex text-lg flex-wrap items-center justify-center gap-x-8 gap-y-3">
        <span className="flex items-center gap-1">
          <a href={`mailto:${EMAIL}`} className="link">{EMAIL}</a>
          <button type="button" onClick={copyEmail} className="icon-btn" aria-label="Copy email address" title="Copy email address">
            <Copy size={17} />
          </button>
        </span>
        <a href={LINKEDIN} target="_blank" rel="noopener noreferrer" className="link">
          LinkedIn
        </a>
      </div>
      <TankSlot scene="contact" className="mt-4 min-h-[14rem]" />
      {toast}
    </section>
  );
}
