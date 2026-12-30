import { beforeEach, describe, expect, it } from 'vitest';
import { useGame } from '@/game/store';
import { freshRound } from '@/game/sim/campaign';
import { classmates, classroomAfter } from '@/game/sim/classroom';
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
      expect(useGame.getState().classroomRound).toBe(round + 1);
      useGame.getState().skipClassroom();
      expect(useGame.getState().screen).toBe('roundIntro');
      expect(useGame.getState().rs.round).toBe(round + 1);
      useGame.getState().beginRound();
      expect(useGame.getState().screen).toBe('kitchen');
    });
    it(`finishes the round ${round + 1} slide sequence without blocking`, () => {
      useGame.setState({screen:'classroom',classroomRound:round === 0 ? 1 : 2,classroomSlide:0});
      for(let i=0;i<(round===0?3:2);i++)useGame.getState().advanceClassroom();
      expect(useGame.getState().screen).toBe('roundIntro');
    });
  }
  it('never inserts a classroom after round 3', () => {
    expect(classroomAfter(2)).toBeNull();
    useGame.setState({screen:'jury',rs:{...freshRound(2),testBest:100,serviceBest:100}});
    useGame.getState().nextRound();
    expect(useGame.getState().screen).toBe('jury');
    expect(useGame.getState().rs.round).toBe(2);
  });
  it('a new playthrough resets lecture progress and remains skippable', () => {
    useGame.setState({screen:'classroom',classroomRound:2,classroomSlide:1});
    useGame.getState().newGame();
    expect(useGame.getState().classroomRound).toBeNull();
    expect(useGame.getState().classroomSlide).toBe(0);
    useGame.setState({screen:'classroom',classroomRound:1});
    useGame.getState().skipClassroom();
    expect(useGame.getState().screen).toBe('roundIntro');
  });
  it('uses the existing reflective music and twelve valid classmates', () => {
    expect(musicSceneFor('classroom')).toBe('reflective');
    expect(classmates(17)).toHaveLength(12);
    expect(classmates(17)).toEqual(classmates(17));
  });
});
