import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-700.css";
import { makeFilm, type Film } from "../film.ts";
import type { Overview, Scene } from "../renderer/types.ts";
import { isOverview, validate, validateOverview } from "../renderer/validate.ts";

// Drafts are included, so they can be watched before the approval.
const files = import.meta.glob<Scene | Overview>(["../../examples/*/scenes/*.json", "../../examples/*/overviews/*.json"], {
  eager: true,
  import: "default",
});
const names = Object.keys(files);

const stage = document.querySelector<HTMLDivElement>("#stage")!;
const playButton = document.querySelector<HTMLButtonElement>("#play")!;
const timeline = document.querySelector<HTMLInputElement>("#timeline")!;
const picker = document.querySelector<HTMLSelectElement>("#scene")!;
const time = document.querySelector<HTMLOutputElement>("#time")!;
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

let film: Film;
let t = 0;
let playing = false;
let lastTick = 0;

function format(seconds: number): string {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function open(name: string): void {
  const content = files[name]!;
  film = makeFilm(isOverview(content) ? validateOverview(content) : validate(content), name.endsWith(".draft.json"));
  timeline.max = String(film.duration);
  t = 0;
  playing = false;
  draw();
}

function draw(): void {
  // The renderer escapes all text from the file, so its output is safe to insert.
  stage.innerHTML = film.frame(t, { reducedMotion: motionPreference.matches });
  timeline.value = String(t);
  timeline.setAttribute("aria-valuetext", `${format(t)} of ${format(film.duration)}`);
  time.value = `${format(t)} / ${format(film.duration)}`;
  playButton.textContent = playing ? "Pause" : "Play";
}

function tick(now: number): void {
  if (!playing) return;
  t = Math.min(film.duration, t + Math.max(0, now - lastTick) / 1000);
  lastTick = now;
  if (t >= film.duration) playing = false;
  draw();
  if (playing) requestAnimationFrame(tick);
}

playButton.addEventListener("click", () => {
  playing = !playing;
  if (playing) {
    if (t >= film.duration) t = 0;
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
  const [, example, kind, file] = /examples\/(.+)\/(scenes|overviews)\/(.+)\.json$/.exec(name)!;
  picker.add(new Option(`${example}: ${file}${kind === "overviews" ? " (overview)" : ""}`, name));
}
picker.addEventListener("change", () => open(picker.value));
open(picker.value);
