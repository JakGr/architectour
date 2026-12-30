import type { DecisionAction, Scene, SceneStep, TextAction } from "./types.ts";

const FADE = 0.4;
const TEXT_FADE = 0.25;
/** Longest time a flow spends on one relation. Shorter if the scene ends earlier. */
const FLOW_STEP = 1.1;

export interface FrameState {
  /** 0 to 1 per element or relation ID; a missing entry means 0. */
  shown: Map<string, number>;
  dimmed: Map<string, number>;
  highlighted: Map<string, number>;
  /** Relations a flow is passing through, with the progress along the relation. */
  flows: Map<string, number>;
  /** 0 to 1 per relation whose call has failed. */
  failed: Map<string, number>;
  /** 0 to 1 per element that has been explained. */
  marked: Map<string, number>;
  callouts: { action: TextAction | DecisionAction; opacity: number }[];
}

export function totalDuration(scene: Scene): number {
  return scene.scenes.reduce((sum, step) => sum + step.duration, 0);
}

/** Smooth ramp from 0 to 1 that begins at `start`. With a length of 0 it is a hard step. */
export function ramp(t: number, start: number, length: number): number {
  if (t < start) return 0;
  if (t >= start + length) return 1;
  const x = (t - start) / length;
  return x * x * (3 - 2 * x);
}

function add(map: Map<string, number>, id: string, value: number): void {
  if (value > 0) map.set(id, Math.min(1, (map.get(id) ?? 0) + value));
}

/** When a text disappears, relative to the start of the scene: at the next text or the scene end. */
export function textEnd(step: SceneStep, action: TextAction | DecisionAction): number {
  const later = step.actions.filter((a) => (a.type === "text" || a.type === "decision") && a.at > action.at);
  return Math.min(step.duration, ...later.map((a) => a.at));
}

/** One trip along one relation. Times are relative to the start of the scene. */
interface Pass {
  id: string;
  start: number;
  length: number;
  fails: boolean;
}

function passesOf(step: SceneStep): Pass[] {
  return step.actions.flatMap((action) => {
    if (action.type !== "flow" && action.type !== "fail") return [];
    const fails = action.type === "fail";
    // A failure keeps one extra slot free, so that its mark is visible before the scene ends.
    const slots = action.targets.length + (fails ? 1 : 0);
    const length = Math.min(FLOW_STEP, (step.duration - action.at) / slots);
    return action.targets.map((id, i) => ({ id, start: action.at + i * length, length, fails }));
  });
}

/** Derives everything visible at time `t` from the scene alone, without looking at earlier frames. */
export function stateAt(scene: Scene, t: number, reducedMotion: boolean): FrameState {
  const fade = reducedMotion ? 0 : FADE;
  const textFade = reducedMotion ? 0 : TEXT_FADE;
  const total = totalDuration(scene);
  const state: FrameState = {
    shown: new Map(),
    dimmed: new Map(),
    highlighted: new Map(),
    flows: new Map(),
    failed: new Map(),
    marked: new Map(),
    callouts: [],
  };

  let sceneStart = 0;
  for (const step of scene.scenes) {
    const sceneEnd = sceneStart + step.duration;

    for (const action of step.actions) {
      const start = sceneStart + action.at;
      switch (action.type) {
        case "show":
          for (const id of action.targets) add(state.shown, id, ramp(t, start, fade));
          break;
        case "mark":
          for (const id of action.targets) add(state.marked, id, ramp(t, start, fade));
          break;
        case "dim":
        case "highlight": {
          // Fading out after the scene end lets an effect that continues in the next scene stay constant.
          const level = ramp(t, start, fade) - (sceneEnd < total ? ramp(t, sceneEnd, fade) : 0);
          for (const id of action.targets) add(action.type === "dim" ? state.dimmed : state.highlighted, id, level);
          break;
        }
        case "text":
        case "decision": {
          const end = sceneStart + textEnd(step, action);
          const fadeOut = end < total ? ramp(t, end - textFade, textFade) : 0;
          const opacity = ramp(t, start, textFade) - fadeOut;
          if (opacity > 0) state.callouts.push({ action, opacity });
          break;
        }
      }
    }

    const passes = passesOf(step);
    for (const { id, start, length, fails } of passes) {
      const progress = (t - sceneStart - start) / length;
      if (progress >= 0 && progress < 1) state.flows.set(id, progress);
      if (!fails) continue;
      // The mark stays until the relation is used again or the scene ends.
      const reused = passes.filter((p) => p.id === id && p.start > start).map((p) => p.start);
      const end = sceneStart + Math.min(step.duration, ...reused);
      const fadeOut = end < total ? ramp(t, end - textFade, textFade) : 0;
      add(state.failed, id, ramp(t, sceneStart + start + length, textFade) - fadeOut);
    }
    sceneStart = sceneEnd;
  }
  return state;
}
