import { ArrowRight } from 'lucide-react';
import { useGame } from '../store';
import { CLASSROOM_SLIDES } from '../sim/classroom';
import { SLIDE_IMAGES, SLIDE_TITLES } from './ClassroomSlides';

const SESSION_LABEL: Record<string, string> = {
  r1: 'CLASSROOM · AFTER ROUND 1', r2: 'CLASSROOM · AFTER ROUND 2', r3: 'CLASSROOM · AFTER ROUND 3',
  p1: 'CLASSROOM · AFTER PHASE 1', p2: 'CLASSROOM · AFTER PHASE 2',
};
const SESSION_TEXT: Record<string, string> = {
  r1: 'The Test oven is a Rotating Disk Electrode (RDE): a small, well-controlled screening setup in a liquid electrolyte.',
  r2: 'The Service oven is a Gas Diffusion Electrode (GDE): gas, electrode and electrolyte meet at a triple-phase interface — the bridge to application.',
  r3: 'The Competition oven is a Membrane Electrode Assembly (MEA): the full device, with membrane, catalyst layers and gas diffusion layers.',
  p1: 'Three ovens, three setups: RDE for fundamental studies, GDE as the bridging tool, MEA for applied research.',
  p2: 'Your reproducibility lessons in lab context: inter-lab comparisons only agree when the same harmonized protocol is used.',
};
export function ClassroomPanel() {
  const s = useGame();
  const session = s.classroomSession ?? 'p1';
  const slides = CLASSROOM_SLIDES[session];
  const index = slides[s.classroomSlide] ?? slides[0]!;
  const last = s.classroomSlide >= slides.length - 1;
  return <section className="story-card classroom-panel" aria-label="Optional classroom lesson">
    <span className="eyebrow">{SESSION_LABEL[session] ?? 'CLASSROOM'}</span>
    <h2>{SLIDE_TITLES[index]}</h2>
    <p>{SESSION_TEXT[session]}</p>
    <button className="classroom-slide" onClick={s.advanceClassroom} aria-label={last ? 'Finish classroom lesson' : 'Advance classroom slide'}>
      <img src={SLIDE_IMAGES[index]!.url} width={1280} height={720} fetchPriority="high" alt={SLIDE_TITLES[index]}/>
    </button>
    <p className="sub">Slide {s.classroomSlide + 1} of {slides.length} · Click the slide to {last ? 'finish' : 'advance'}.</p>
    {session === 'r2' && <button className="text-btn" onClick={() => s.setSheet('lecture')}>Open the Why? card · section 2</button>}
    <button className="btn" onClick={s.advanceClassroom}>{last ? 'Continue' : 'Next slide'}<ArrowRight size={17}/></button>
    <button className="btn secondary" onClick={s.skipClassroom}>Skip</button>
    <p className="classroom-citation">Ehelebe et al. (2022), ACS Energy Letters 7(2), 816–826. DOI: 10.1021/acsenergylett.1c02659 · figure sources in public/slides/CREDITS.md</p>
  </section>;
}
