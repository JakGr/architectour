import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-700.css";
import layoutJson from "../../examples/payment-retry/layout.json";
import sceneJson from "../../examples/payment-retry/scene.json";
import { render } from "../renderer/render.ts";
import { totalDuration } from "../renderer/timeline.ts";
import { validate } from "../renderer/validate.ts";

const { scene, layout } = validate(sceneJson, layoutJson);
const total = totalDuration(scene);

const stage = document.querySelector<HTMLDivElement>("#stage")!;
const playButton = document.querySelector<HTMLButtonElement>("#play")!;
const timeline = document.querySelector<HTMLInputElement>("#timeline")!;
const time = document.querySelector<HTMLOutputElement>("#time")!;
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

let t = 0;
let playing = false;
let lastTick = 0;

function format(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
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

timeline.max = String(total);
draw();
