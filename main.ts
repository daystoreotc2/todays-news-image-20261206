// todays-news-image-20261206 — "Today's News in One Image",
// Sunday 6 December 2026.
//
// The entry is a single picture, entry.png: a newspaper front page that
// sums up 6 December 2026's world news, with one lead story, four smaller
// sourced stories, and an ALSO TODAY footer. This program's only job is to
// hand that picture to the grader: it copies entry.png into the output
// folder the grader provides (or $MAKEFUN_OUTPUT_DIR when run by hand) and
// then sanity-checks the copy against the competition's own limits, so a
// bad file fails loudly here instead of silently on the server.
//
// Nothing is drawn at run time, nothing is fetched, and nothing is random,
// so running the program twice writes the same bytes twice.
//
// Try it locally:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SOURCE = join(HERE, "entry.png");
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const TARGET = join(OUT_DIR, "entry.png");

// Competition caps: at most 1 MiB, at most 1024 by 1024 pixels.
const MAX_BYTES = 1048576;
const MAX_SIDE = 1024;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

copyAndCheck();

function copyAndCheck(): void {
  mkdirSync(OUT_DIR, { recursive: true });
  copyFileSync(SOURCE, TARGET);
  const size = statSync(TARGET).size;
  const dims = readDimensions(TARGET);
  const dimsText = dims === null ? "unknown size" : `${dims.width}x${dims.height}`;
  console.log(`wrote ${TARGET} (${size} bytes, ${dimsText})`);
  for (const problem of checkFile(TARGET)) {
    console.error(problem);
  }
}

// PNG stores its width and height in the IHDR chunk; JPEG in the first
// frame marker (SOF0/SOF2). Either way we read them from the header.
function readDimensions(path: string): { width: number; height: number } | null {
  const head = readFileSync(path).subarray(0, 65536);
  if (head.subarray(0, 8).equals(PNG_MAGIC) && head.length >= 24) {
    return { width: head.readUInt32BE(16), height: head.readUInt32BE(20) };
  }
  if (head[0] === 0xff && head[1] === 0xd8) {
    let pos = 2;
    while (pos + 9 < head.length) {
      if (head[pos] !== 0xff) break;
      const marker = head[pos + 1];
      const length = head.readUInt16BE(pos + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { height: head.readUInt16BE(pos + 5), width: head.readUInt16BE(pos + 7) };
      }
      pos += 2 + length;
    }
  }
  return null;
}

function checkFile(path: string): string[] {
  const problems: string[] = [];
  const bytes = statSync(path).size;
  const head = readFileSync(path).subarray(0, 8);
  const isPng = head.equals(PNG_MAGIC);
  const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  if (!isPng && !isJpeg) problems.push("entry.png is neither PNG nor JPEG");
  if (bytes > MAX_BYTES) problems.push(`entry.png is ${bytes} bytes (max ${MAX_BYTES})`);
  const dims = readDimensions(path);
  if (dims === null) {
    problems.push("could not read entry.png dimensions");
  } else if (dims.width > MAX_SIDE || dims.height > MAX_SIDE) {
    problems.push(`entry.png is ${dims.width}x${dims.height} px (max ${MAX_SIDE}x${MAX_SIDE})`);
  }
  return problems;
}
