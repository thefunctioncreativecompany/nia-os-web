// Pulls frames from a clip at the given seconds into video/out/check/frames: node frames.mjs name 1 5 9
import { ffmpeg, OUT } from "./rec.mjs";
import fs from "node:fs";
import path from "node:path";
const [name, ...ts] = process.argv.slice(2);
const S = path.join(OUT, "..", "check", "frames");
fs.mkdirSync(S, { recursive: true });
for (const t of ts) ffmpeg(["-ss", t, "-i", path.join(OUT, "clips", name + ".mp4"), "-frames:v", "1", "-vf", "scale=960:540", "-q:v", "5", `${S}/${name}-${t}.jpg`]);
