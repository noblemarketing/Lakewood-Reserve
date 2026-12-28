const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const IMAGE_ROOT = path.join(ROOT, "assets", "images");
const THUMB_ROOT = path.join(IMAGE_ROOT, "thumbs");
const SKIP_DIRS = new Set(["thumbs", "highlights"]);
const MAX_EDGE = 1920;
const THUMB_EDGE = 320;

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(full, out);
      continue;
    }
    if (/\.(jpe?g|png|webp)$/i.test(entry.name)) out.push(full);
  }
  return out;
}

function runFfmpeg(args) {
  execFileSync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", ...args], {
    stdio: "pipe",
  });
}

function compressFile(file) {
  const ext = path.extname(file).toLowerCase();
  const tmp = file + ".tmp" + (ext === ".png" ? ".png" : ".jpg");
  const scale = `scale='min(${MAX_EDGE},iw)':'min(${MAX_EDGE},ih)':force_original_aspect_ratio=decrease`;

  if (ext === ".png") {
    runFfmpeg(["-i", file, "-vf", scale, "-frames:v", "1", tmp]);
  } else {
    runFfmpeg(["-i", file, "-vf", scale, "-q:v", "4", "-frames:v", "1", tmp]);
  }

  const before = fs.statSync(file).size;
  const after = fs.statSync(tmp).size;
  if (after > 0 && after < before) {
    fs.renameSync(tmp, file);
    return { before, after, changed: true };
  }
  fs.unlinkSync(tmp);
  return { before, after: before, changed: false };
}

function writeThumb(file) {
  const rel = path.relative(IMAGE_ROOT, file);
  const dest = path.join(THUMB_ROOT, rel.replace(/\.(png|webp)$/i, ".jpg"));
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const scale = `scale='min(${THUMB_EDGE},iw)':'min(${THUMB_EDGE},ih)':force_original_aspect_ratio=decrease`;
  runFfmpeg(["-i", file, "-vf", scale, "-q:v", "6", "-frames:v", "1", dest]);
}

const files = walk(IMAGE_ROOT);
let beforeTotal = 0;
let afterTotal = 0;
let changed = 0;

for (const file of files) {
  beforeTotal += fs.statSync(file).size;
  try {
    const result = compressFile(file);
    afterTotal += result.after;
    if (result.changed) changed += 1;
    writeThumb(file);
    const rel = path.relative(ROOT, file);
    console.log(
      `${result.changed ? "compressed" : "kept"} ${rel} ${(result.before / 1024).toFixed(0)}KB -> ${(result.after / 1024).toFixed(0)}KB`
    );
  } catch (err) {
    afterTotal += fs.statSync(file).size;
    console.error(`failed ${path.relative(ROOT, file)}: ${err.message}`);
  }
}

console.log(
  `Done. ${changed}/${files.length} files compressed. ${(beforeTotal / 1024 / 1024).toFixed(1)}MB -> ${(afterTotal / 1024 / 1024).toFixed(1)}MB`
);
