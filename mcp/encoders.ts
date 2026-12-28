import { readFileSync } from 'node:fs';
import initWebP from '../codecs/webp/enc/webp_enc.js';
import initMozJPEG from '../codecs/mozjpeg/enc/mozjpeg_enc.js';
import initAvif from '../codecs/avif/enc/avif_enc.js';
import initOxiPNG, { optimise } from '../codecs/oxipng/pkg/squoosh_oxipng.js';
import { defaultOptions as webp } from '../src/features/encoders/webP/shared/meta.js';
import { defaultOptions as jpeg } from '../src/features/encoders/mozJPEG/shared/meta.js';
import { defaultOptions as avif } from '../src/features/encoders/avif/shared/meta.js';
import { defaultOptions as png } from '../src/features/encoders/oxiPNG/shared/meta.js';

// The browser builds read self.location even when given the WASM bytes.
if (!('self' in globalThis)) {
  Object.assign(globalThis, { self: { location: { href: import.meta.url } } });
}

// Compiled under mcp/build/mcp. Load the original binaries on first use.
function wasm(path: string) {
  return readFileSync(new URL('../../../codecs/' + path, import.meta.url));
}

function options(name: string) {
  return {
    wasmBinary: wasm(`${name}/enc/${name}_enc.wasm`),
    noInitialRun: true,
    print: console.error, // stdout is reserved for MCP
  };
}

let webpReady: ReturnType<typeof initWebP>;
let jpegReady: ReturnType<typeof initMozJPEG>;
let avifReady: ReturnType<typeof initAvif>;
let pngReady: ReturnType<typeof initOxiPNG>;

export const defaults = { webp, jpeg, avif, png };
export type Format = keyof typeof defaults;

export async function encode(
  format: Format,
  pixels: Uint8ClampedArray<ArrayBuffer>,
  width: number,
  height: number,
  quality?: number,
) {
  const args = [pixels, width, height] as const;
  let result: Uint8Array | null;
  switch (format) {
    case 'webp':
      webpReady ??= initWebP(options('webp'));
      result = (await webpReady).encode(...args, {
        ...webp,
        quality: quality ?? webp.quality,
      });
      break;
    case 'jpeg':
      jpegReady ??= initMozJPEG(options('mozjpeg'));
      result = (await jpegReady).encode(...args, {
        ...jpeg,
        quality: quality ?? jpeg.quality,
      });
      break;
    case 'avif':
      avifReady ??= initAvif(options('avif'));
      result = (await avifReady).encode(...args, {
        ...avif,
        quality: quality ?? avif.quality,
      });
      break;
    case 'png':
      pngReady ??= initOxiPNG(wasm('oxipng/pkg/squoosh_oxipng_bg.wasm'));
      await pngReady;
      result = optimise(...args, png.level, png.interlace);
      break;
  }
  if (!result?.byteLength)
    throw new Error('Squoosh failed to encode ' + format);
  return result;
}
