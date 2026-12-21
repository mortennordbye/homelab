/**
 * Write featured.webp beside each post's featured.png. The page shows the WebP;
 * the PNG stays as the share image, which not every network reads as WebP.
 * Run with `make covers` after adding or changing a cover.
 */
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.join(import.meta.dirname, "..", "public", "blog");

for (const slug of await fs.readdir(ROOT)) {
  const png = path.join(ROOT, slug, "featured.png");
  try {
    await fs.access(png);
  } catch {
    continue;
  }
  const out = path.join(ROOT, slug, "featured.webp");
  await sharp(png).webp({ quality: 82, effort: 6 }).toFile(out);
  const [a, b] = await Promise.all([fs.stat(png), fs.stat(out)]);
  console.log(`${slug}: ${Math.round(a.size / 1024)} KB -> ${Math.round(b.size / 1024)} KB`);
}
