import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const logo = await readFile(new URL("../public/logo.svg", import.meta.url));
const exports = [
  { path: "app/apple-icon.png", size: 180, scale: 0.84 },
  { path: "public/icons/icon-192.png", size: 192, scale: 0.84 },
  { path: "public/icons/icon-512.png", size: 512, scale: 0.84 },
  { path: "public/icons/icon-maskable-512.png", size: 512, scale: 0.64 },
];

await mkdir(new URL("../public/icons/", import.meta.url), { recursive: true });
for (const { path, size, scale } of exports) {
  const width = Math.round(size * scale);
  const { data, info } = await sharp(logo, { density: 300 })
    .resize({ width })
    .png()
    .toBuffer({ resolveWithObject: true });
  await sharp({
    create: { width: size, height: size, channels: 3, background: "white" },
  })
    .composite([{
      input: data,
      left: Math.round((size - info.width) / 2),
      top: Math.round((size - info.height) / 2 - size * 0.025),
    }])
    .png()
    .toFile(fileURLToPath(new URL(`../${path}`, import.meta.url)));
}
