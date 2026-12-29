import { spawn } from "node:child_process";
import { renameSync, rmSync } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

/** Encodes PNG frames as an H.264 MP4 with the local ffmpeg. */
export async function encodeMp4(frames: Buffer[], fps: number, output: string): Promise<void> {
  // Written under another name first, so a failed export never leaves a broken video behind.
  const partial = `${output}.partial`;
  const ffmpeg = spawn(
    "ffmpeg",
    [
      ["-y", "-hide_banner", "-loglevel", "error"],
      ["-f", "image2pipe", "-framerate", String(fps), "-c:v", "png", "-i", "-"],
      // Convert and tag as BT.709; without this, players may show slightly wrong colours.
      ["-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"],
      ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"],
      ["-c:v", "libx264", "-crf", "18", "-movflags", "+faststart", "-f", "mp4", partial],
    ].flat(),
    { stdio: ["pipe", "ignore", "pipe"] },
  );
  let log = "";
  ffmpeg.stderr.on("data", (chunk) => (log += chunk));
  const finished = new Promise<void>((resolve, reject) => {
    ffmpeg.on("error", (error: NodeJS.ErrnoException) => {
      reject(error.code === "ENOENT" ? new Error("ffmpeg was not found on the PATH") : error);
    });
    ffmpeg.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg failed (${code}):\n${log}`))));
  });
  try {
    // If ffmpeg stops early, writing fails too; its own error is the useful one.
    const written = pipeline(Readable.from(frames), ffmpeg.stdin).catch(() => {});
    await finished;
    await written;
    renameSync(partial, output);
  } catch (error) {
    rmSync(partial, { force: true });
    throw error;
  }
}
