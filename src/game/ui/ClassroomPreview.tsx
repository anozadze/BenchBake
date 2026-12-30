import { useEffect } from "react";
import { useGame } from "../store";
import { World } from "../scene/World";
import { CLASSROOM_SLIDES, type ClassroomSession } from "../sim/classroom";
import { SLIDE_IMAGES, SLIDE_TITLES } from "./ClassroomSlides";

const SESSIONS: readonly ClassroomSession[] = ["r1", "r2", "r3", "p1", "p2"];

/** Standalone preview of the classroom scenes only (no game flow): /classroom */
export default function ClassroomPreview() {
  const s = useGame();
  const session = s.classroomSession ?? "p1";
  useEffect(() => {
    useGame.setState({ screen: "classroom", classroomSession: "p1", classroomSlide: 0, classroomQueue: [], classroomResumeTo: null, sheet: null, popup: null });
  }, []);
  const pick = (sess: ClassroomSession) => useGame.setState({ classroomSession: sess, classroomSlide: 0 });
  const index = (CLASSROOM_SLIDES[session][s.classroomSlide] ?? CLASSROOM_SLIDES[session][0])!;
  return (
    <main className={`game-shell theme-${s.theme} screen-classroom`}>
      <World />
      <section className="story-card classroom-panel" aria-label="Classroom preview">
        <span className="eyebrow">CLASSROOM PREVIEW · /classroom</span>
        <h2>{SLIDE_TITLES[index]}</h2>
        <div className="action-row" style={{ flexWrap: "wrap" }}>
          {SESSIONS.map((sess) => (
            <button key={sess} className={`btn ${sess === session ? "" : "secondary"}`} onClick={() => pick(sess)}>{sess}</button>
          ))}
        </div>
        <img src={SLIDE_IMAGES[index]!.url} width={1280} height={720} alt={SLIDE_TITLES[index]} style={{ maxWidth: "100%", borderRadius: 12 }} />
        <p className="sub">Slide {s.classroomSlide + 1} of {CLASSROOM_SLIDES[session].length} · <a href="/">Back to the game</a></p>
      </section>
    </main>
  );
}
