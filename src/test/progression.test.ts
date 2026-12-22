import {describe,it,expect} from 'vitest';
import {useGame} from '@/game/store';
import {IDEAL_MIX} from '@/game/sim/bake';
import {freshRound} from '@/game/sim/campaign';
import {INK_BUDGET,inkUsed} from '@/game/sim/franchise';
describe('progression and protocol limits',()=>{
 it('the franchise remains locked until the solo jury passes',()=>{
  useGame.getState().newGame();
  expect(useGame.getState().phase).toBe(1);
  useGame.setState({mix:IDEAL_MIX,dials:{heat:58,fan:70,steam:60},evenness:95,rs:freshRound(2)});
  useGame.getState().callJury();
  expect(useGame.getState().jury?.passed).toBe(true);
  useGame.getState().afterJury();
  expect(useGame.getState().screen).toBe('phase2Intro');
  useGame.getState().startPhase2();
  expect(useGame.getState().screen).toBe('map');
  expect(useGame.getState().phase).toBe(2);
 });
 it('kitchen visits cost no probes and are repeatable',()=>{
  const before=useGame.getState().probesLeft;
  for(const id of ['corner','butter','mill','sunny'] as const){useGame.getState().visit(id);expect(useGame.getState().visiting).toBe(id);useGame.getState().visit(null);}
  expect(useGame.getState().probesLeft).toBe(before);
 });
 it('protocol edits cannot exceed the ink budget',()=>{
  for(const step of ['mix','spread','heat','air','time'] as const)useGame.getState().setStep(step,2);
  expect(inkUsed(useGame.getState().protocol)).toBeLessThanOrEqual(INK_BUDGET);
 });
});
