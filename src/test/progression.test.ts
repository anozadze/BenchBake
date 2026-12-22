import {describe,it,expect} from 'vitest';
import {useGame,bakerName} from '@/game/store';
import {RECIPES,idealMix,mixScore,setRecipe} from '@/game/sim/bake';
import {ROUNDS,OVEN_COST,minutes} from '@/game/sim/campaign';
import {freshRound} from '@/game/sim/campaign';
import {INK_BUDGET,inkUsed} from '@/game/sim/franchise';
describe('progression and protocol limits',()=>{
 it('the franchise remains locked until the solo jury passes',()=>{
  useGame.getState().newGame();
  expect(useGame.getState().phase).toBe(1);
  useGame.setState({mix:idealMix(),dials:{heat:58,fan:70,steam:60},evenness:95,rs:freshRound(2)});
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
 it('a restart draws a different ideal recipe',()=>{
  for(let n=0;n<10;n++){const before=useGame.getState().recipe;useGame.getState().newGame();const now=useGame.getState().recipe;expect(now).not.toBe(before);expect(mixScore(RECIPES[now]!)).toBe(100);expect(mixScore(RECIPES[before]!)).toBeLessThan(85);}
  setRecipe(0);
 });
 it('the rounds give 100, 200 and 300 minutes of oven time, enough for the competition oven in each',()=>{
  expect(ROUNDS.map(r=>minutes(r.budget))).toEqual([100,200,300]);
  for(const r of ROUNDS)expect(r.budget).toBeGreaterThanOrEqual(OVEN_COST.competition);
 });
 it('finishing a round congratulates, running out of oven time encourages',()=>{
  useGame.getState().newGame();
  useGame.setState({rs:{...useGame.getState().rs,testBest:100}});
  useGame.getState().nextRound();
  expect(useGame.getState().popup?.tone).toBe('win');
  useGame.getState().outOfTime();
  expect(useGame.getState().popup?.tone).toBe('retry');
  useGame.setState({popup:null});setRecipe(0);
 });
 it('a baker without a name gets a stand-in name per run; a typed name wins',()=>{
  useGame.getState().setPlayerName('');
  useGame.getState().newGame();
  const first=bakerName(useGame.getState());
  expect(first).toMatch(/^\w+ \w+ \d{3}$/);
  useGame.getState().setPlayerName('  Alex  ');
  useGame.getState().newGame();
  expect(bakerName(useGame.getState())).toBe('Alex');
  useGame.getState().setPlayerName('');setRecipe(0);
 });
});
