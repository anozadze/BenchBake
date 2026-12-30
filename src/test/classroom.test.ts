import { beforeEach, describe, expect, it } from 'vitest';
import { useGame } from '@/game/store';
import { freshRound } from '@/game/sim/campaign';
import { classmates, classroomAfter, CLASSROOM_SLIDES, AFTER_PHASE_1, AFTER_PHASE_2 } from '@/game/sim/classroom';
import { musicSceneFor } from '@/game/audio';

beforeEach(() => { useGame.getState().newGame(); useGame.setState({sheet:null, popup:null}); });
describe('optional classroom progression', () => {
  for (const round of [0, 1]) {
    it(`shows after round ${round + 1} popup, skips to the next introduction`, () => {
      useGame.setState({screen:'kitchen',rs:{...freshRound(round),testBest:100,serviceBest:100}});
      useGame.getState().nextRound();
      expect(useGame.getState().screen).toBe('roundIntro');
      expect(useGame.getState().popup?.title).toBe(`Round ${round + 1} complete!`);
      useGame.getState().closePopup();
      expect(useGame.getState().screen).toBe('classroom');
      expect(useGame.getState().classroomSession).toBe(round === 0 ? 'r1' : 'r2');
      useGame.getState().skipClassroom();
      expect(useGame.getState().screen).toBe('roundIntro');
      expect(useGame.getState().rs.round).toBe(round + 1);
      useGame.getState().beginRound();
      expect(useGame.getState().screen).toBe('kitchen');
    });
    it(`finishes the round ${round + 1} slide sequence without blocking`, () => {
      useGame.setState({screen:'classroom',classroomSession:round === 0 ? 'r1' : 'r2',classroomSlide:0,classroomQueue:[],classroomResumeTo:'roundIntro'});
      for(let i=0;i<CLASSROOM_SLIDES[round === 0 ? 'r1' : 'r2'].length;i++)useGame.getState().advanceClassroom();
      expect(useGame.getState().screen).toBe('roundIntro');
    });
  }
  it('queues the MEA session and the phase-1 recap after the jury (round 3) instead of round 3 itself', () => {
    expect(classroomAfter(2)).toBeNull();
    expect(AFTER_PHASE_1).toEqual(['r3', 'p1']);
    expect(AFTER_PHASE_2).toEqual(['p2']);
    useGame.setState({screen:'jury',rs:{...freshRound(2),testBest:100,serviceBest:100}});
    useGame.getState().nextRound();
    expect(useGame.getState().screen).toBe('jury');
    expect(useGame.getState().rs.round).toBe(2);
  });
  it('a new playthrough resets classroom progress and remains skippable', () => {
    useGame.setState({screen:'classroom',classroomSession:'r2',classroomSlide:1});
    useGame.getState().newGame();
    expect(useGame.getState().classroomSession).toBeNull();
    expect(useGame.getState().classroomSlide).toBe(0);
    expect(useGame.getState().classroomQueue).toEqual([]);
    useGame.setState({screen:'classroom',classroomSession:'r1',classroomQueue:[],classroomResumeTo:'roundIntro'});
    useGame.getState().skipClassroom();
    expect(useGame.getState().screen).toBe('roundIntro');
  });
  it('uses the existing reflective music and twelve valid classmates', () => {
    expect(musicSceneFor('classroom')).toBe('reflective');
    expect(classmates(17)).toHaveLength(12);
    expect(classmates(17)).toEqual(classmates(17));
  });
});
