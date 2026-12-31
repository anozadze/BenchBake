import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useGame } from '../store';
import { World } from '../scene/World';
import { CLASSROOM_SLIDES, type ClassroomSession } from '../sim/classroom';
import { SLIDE_IMAGES, SLIDE_TITLES } from './ClassroomSlides';

/** The classroom on its own, for previewing every session and slide without playing the game. */
export default function ClassroomPreview() {
  const session = useGame(s => s.classroomSession) ?? 'r1';
  const slide = useGame(s => s.classroomSlide);
  const theme = useGame(s => s.theme);
  const [entrance, setEntrance] = useState(0);
  const [skipped, setSkipped] = useState(false);
  useEffect(() => {
    // borrow the game's store for the scene, then hand the saved game back untouched
    const { screen, classroomSession, classroomSlide, classroomQueue, classroomResumeTo, popup, sheet } = useGame.getState();
    useGame.setState({ screen: 'classroom', classroomSession: 'r1', classroomSlide: 0, classroomQueue: [], classroomResumeTo: null, popup: null, sheet: null });
    return () => { useGame.setState({ screen, classroomSession, classroomSlide, classroomQueue, classroomResumeTo, popup, sheet }); };
  }, []);
  const show = (to: ClassroomSession, at: number) => { setSkipped(false); useGame.setState({ classroomSession: to, classroomSlide: at }); };
  const slides = CLASSROOM_SLIDES[session];
  const index = slides[slide] ?? slides[0] ?? 0;
  const last = slide >= slides.length - 1;
  return <main className={`game-shell theme-${theme} screen-classroom`}>
    <World key={entrance}/>
    <header className="game-header"><div className="brand">Bench<span className="brand-bake">Bake</span></div></header>
    <section className="story-card classroom-panel" aria-label="Classroom preview">
      <span className="eyebrow">CLASSROOM PREVIEW · {session.toUpperCase()}</span>
      <h2>{SLIDE_TITLES[index]}</h2>
      <img className="classroom-full-slide" style={{ display: 'block', width: '100%', height: 'auto', aspectRatio: '16 / 9', objectFit: 'contain', borderRadius: 8, background: 'var(--bake-cream)' }} src={SLIDE_IMAGES[index]!.url} width={1280} height={720} fetchPriority="high" alt={SLIDE_TITLES[index]}/>
      <p>Choose a session below. Replay entrance shows the baker walking in and sitting down.</p>
      <div className="classroom-picker" role="group" aria-label="Choose a session and slide" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, margin: '14px 0' }}>
        {(['r1', 'r2', 'r3', 'p1', 'p2'] as const).map(key => <div key={key} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'flex-start' }}><small style={{ flexBasis: '100%', fontSize: 9, letterSpacing: 1, color: 'var(--bake-muted)' }}>{key.toUpperCase()}</small>
          {CLASSROOM_SLIDES[key].map((image, at) => {
            const active = key === session && at === slide;
            return <button key={image} className={active ? 'active' : ''} aria-pressed={active} onClick={() => show(key, at)} style={{ width: 84, padding: 0, border: `2px solid ${active ? 'var(--bake-orange)' : 'var(--bake-line)'}`, borderRadius: 6, overflow: 'hidden', background: 'var(--bake-cream)' }}>
              <img src={SLIDE_IMAGES[image]!.url} width={1280} height={720} alt={SLIDE_TITLES[image]} style={{ display: 'block', width: '100%', height: 'auto', aspectRatio: '16 / 9', objectFit: 'contain' }}/>
            </button>;
          })}
        </div>)}
      </div>
      <p className="sub">Slide {slide + 1} of {slides.length} in this session.{skipped ? ` Skipped in preview. Choose another session or replay the entrance.` : ''}</p>
      {!last && <button className="btn" onClick={() => show(session, slide + 1)}>Next slide<ArrowRight size={17}/></button>}
      <button className="btn secondary" onClick={() => { setSkipped(true); }}>Skip</button>
      <button className="btn secondary" onClick={() => { setSkipped(false); setEntrance(n => n + 1); }}>Replay entrance</button>
    </section>
    <div className="bottom-hint">WATCH → CONNECT → TRY · SKIP ANYTIME</div>
  </main>;
}
