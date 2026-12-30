import { ArrowRight } from 'lucide-react';
import { useGame } from '../store';
import { CLASSROOM_SLIDES } from '../sim/classroom';
import { SLIDE_IMAGES, SLIDE_TITLES } from './ClassroomSlides';

export function ClassroomPanel() {
  const s = useGame();
  const round = s.classroomRound ?? 1;
  const slides = CLASSROOM_SLIDES[round];
  const index = slides[s.classroomSlide] ?? slides[0];
  const last = s.classroomSlide >= slides.length - 1;
  return <section className="story-card classroom-panel" aria-label="Optional classroom lesson">
    <span className="eyebrow">CLASSROOM · AFTER ROUND {round}</span>
    <h2>{SLIDE_TITLES[index]}</h2>
    <p>{round === 1 ? 'From brownies to electrocatalysis: compare the three setups, then look more closely at the GDE.' : 'Put your reproducibility lessons into lab context. The two paper figures are awaiting the originals.'}</p>
    <button className="classroom-slide" onClick={s.advanceClassroom} aria-label={last ? 'Finish classroom lesson' : 'Advance classroom slide'}>
      <img src={SLIDE_IMAGES[index]!.url} width={1280} height={720} fetchPriority="high" alt={SLIDE_TITLES[index]}/>
    </button>
    <p className="sub">Slide {s.classroomSlide + 1} of {slides.length} · Click the slide to {last ? 'finish' : 'advance'}.</p>
    {round === 1 && <button className="text-btn" onClick={() => s.setSheet('lecture')}>Open the Why? card · section 2</button>}
    <button className="btn" onClick={s.advanceClassroom}>{last ? 'Back to the kitchen' : 'Next slide'}<ArrowRight size={17}/></button>
    <button className="btn secondary" onClick={s.skipClassroom}>Skip</button>
    <p className="classroom-citation">Ehelebe et al. (2022), ACS Energy Letters 7(2), 816–826.<br/>DOI: 10.1021/acsenergylett.1c02659</p>
  </section>;
}
