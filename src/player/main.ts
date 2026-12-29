import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-700.css";
import { computeLayout } from "../layout/layout.ts";
import { render } from "../renderer/render.ts";
import { totalDuration } from "../renderer/timeline.ts";
import type { Layout, Scene } from "../renderer/types.ts";
import { validate } from "../renderer/validate.ts";

// Drafts are included, so they can be watched before the approval.
const files = import.meta.glob("../../examples/*/scenes/*.json", { eager: true, import: "default" });
const names = Object.keys(files);

const stage = document.querySelector<HTMLDivElement>("#stage")!;
const playButton = document.querySelector<HTMLButtonElement>("#play")!;
const timeline = document.querySelector<HTMLInputElement>("#timeline")!;
const picker = document.querySelector<HTMLSelectElement>("#scene")!;
const time = document.querySelector<HTMLOutputElement>("#time")!;
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

let scene: Scene;
let layout: Layout;
let total = 0;
let t = 0;
let playing = false;
let lastTick = 0;

function format(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function open(name: string): void {
  scene = validate(files[name]);
  if (name.endsWith(".draft.json")) scene = { ...scene, title: `Draft: ${scene.title}` };
  layout = computeLayout(scene);
  total = totalDuration(scene);
  timeline.max = String(total);
  t = 0;
  playing = false;
  draw();
}

function draw(): void {
  // render() escapes all text from the scene, so its output is safe to insert.
  stage.innerHTML = render(scene, layout, t, { reducedMotion: motionPreference.matches });
  timeline.value = String(t);
  timeline.setAttribute("aria-valuetext", `${format(t)} of ${format(total)}`);
  time.value = `${format(t)} / ${format(total)}`;
  playButton.textContent = playing ? "Pause" : "Play";
}

function tick(now: number): void {
  if (!playing) return;
  t = Math.min(total, t + Math.max(0, now - lastTick) / 1000);
  lastTick = now;
  if (t >= total) playing = false;
  draw();
  if (playing) requestAnimationFrame(tick);
}

playButton.addEventListener("click", () => {
  playing = !playing;
  if (playing) {
    if (t >= total) t = 0;
    lastTick = performance.now();
    requestAnimationFrame(tick);
  }
  draw();
});

timeline.addEventListener("input", () => {
  t = Number(timeline.value);
  draw();
});

motionPreference.addEventListener("change", draw);

for (const name of names) {
  const [, example, file] = /examples\/(.+)\/scenes\/(.+)\.json$/.exec(name)!;
  picker.add(new Option(`${example}: ${file}`, name));
}
picker.addEventListener("change", () => open(picker.value));
open(picker.value);
