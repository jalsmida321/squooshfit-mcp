import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, extname, isAbsolute, join, parse } from 'node:path';
import sharp from 'sharp';
import { z } from 'zod';
import { defaults, encode, type Format } from './encoders.js';

const format = z.enum(['webp', 'jpeg', 'avif', 'png']);
const quality = z.int().min(1).max(100);
const positive = z.int().positive();
const localPath = z
  .string()
  .refine(
    (path) => isAbsolute(path) && !/^[\\/]{2}/.test(path),
    'Provide an absolute local file path.',
  );

export const inputSchema = z.strictObject({
  inputPath: localPath.describe(
    'Absolute path to a still JPEG, PNG, WebP or AVIF.',
  ),
  outputPath: localPath
    .optional()
    .describe('New file. Defaults to <name>.squoosh.<ext> next to the input.'),
  format: format
    .optional()
    .describe(
      'Inferred from outputPath, otherwise webp. JPEG uses a white background.',
    ),
  quality: quality
    .optional()
    .describe(
      'Quality ceiling. Defaults to 75 for WebP/JPEG and 50 for AVIF. Omit for PNG.',
    ),
  targetBytes: positive
    .optional()
    .describe(
      'Reduce quality to fit this byte limit. Fails without writing if unmet. Omit for PNG.',
    ),
  maxWidth: positive
    .optional()
    .describe(
      'Maximum width in pixels. Keeps aspect ratio and never enlarges.',
    ),
  maxHeight: positive
    .optional()
    .describe(
      'Maximum height in pixels. Keeps aspect ratio and never enlarges.',
    ),
});

export const outputSchema = z.object({
  outputPath: z.string(),
  format,
  width: positive,
  height: positive,
  quality: quality.optional(),
  inputBytes: positive,
  outputBytes: positive,
  savedPercent: z
    .number()
    .describe('Percent smaller than the input. Negative means larger.'),
});

type Request = z.infer<typeof inputSchema>;

function destination({ inputPath, outputPath, format: requested }: Request) {
  if (outputPath) {
    const ext = extname(outputPath).slice(1).toLowerCase();
    const inferred = format.safeParse(ext === 'jpg' ? 'jpeg' : ext);
    if (!inferred.success || (requested && requested !== inferred.data)) {
      throw new Error(
        'Use a matching .webp, .jpg, .jpeg, .avif or .png output extension.',
      );
    }
    return { outputPath, format: inferred.data };
  }
  const { dir, name } = parse(inputPath);
  const selected = requested ?? 'webp';
  const ext = selected === 'jpeg' ? 'jpg' : selected;
  return { outputPath: join(dir, name + '.squoosh.' + ext), format: selected };
}

// libvips reports APNG as a single PNG. Animation control precedes the first IDAT.
function isAnimatedPng(input: Buffer) {
  for (let i = 8; i + 8 <= input.length; i += 12 + input.readUInt32BE(i)) {
    const chunk = input.toString('ascii', i + 4, i + 8);
    if (chunk === 'acTL') return true;
    if (chunk === 'IDAT') break;
  }
  return false;
}

async function compressPixels(
  format: Format,
  pixels: Uint8ClampedArray<ArrayBuffer>,
  width: number,
  height: number,
  request: Request,
) {
  if (format === 'png') {
    return {
      bytes: await encode(format, pixels, width, height),
      quality: undefined,
    };
  }

  // Decode once. Only keep a candidate when its measured size fits the budget.
  const { targetBytes } = request;
  let low = 1;
  let high = request.quality ?? defaults[format].quality;
  let quality = high;
  let best;
  while (low <= high) {
    const bytes = await encode(format, pixels, width, height, quality);
    if (!targetBytes || bytes.byteLength <= targetBytes) {
      best = { bytes, quality };
      low = quality + 1;
    } else {
      high = quality - 1;
    }
    quality = Math.floor((low + high) / 2);
  }
  if (!best)
    throw new Error(
      'Cannot meet targetBytes. Raise it or specify smaller maxWidth/maxHeight.',
    );
  return best;
}

export async function compress(request: Request) {
  const { inputPath, maxWidth, maxHeight } = request;
  const { outputPath, format } = destination(request);
  if (format === 'png' && (request.quality || request.targetBytes)) {
    throw new Error(
      'OxiPNG is lossless. Omit quality and targetBytes or choose another format.',
    );
  }
  const file = await stat(inputPath);
  if (!file.isFile() || file.size > 100 * 1024 * 1024) {
    throw new Error('Expected a local image file up to 100 MiB.');
  }
  const input = await readFile(inputPath);
  const image = sharp(input, { limitInputPixels: 40_000_000 });
  const meta = await image.metadata();
  if (
    (meta.pages ?? 1) > 1 ||
    (meta.format === 'png' && isAnimatedPng(input)) ||
    (meta.format === 'heif' && input.toString('ascii', 8, 12) === 'avis')
  ) {
    throw new Error('Animated and multi-page images are unsupported.');
  }
  if (
    !['jpeg', 'webp', 'png'].includes(meta.format) &&
    !(meta.format === 'heif' && meta.compression === 'av1')
  ) {
    throw new Error('Expected a still JPEG, PNG, WebP or AVIF.');
  }
  image.autoOrient();
  if (maxWidth || maxHeight) {
    image.resize({
      width: maxWidth,
      height: maxHeight,
      fit: 'inside',
      withoutEnlargement: true,
    });
  }
  if (format === 'jpeg') image.flatten({ background: '#fff' });
  const { data, info } = await image
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  if (info.channels !== 4) throw new Error('Failed to decode RGBA pixels.');
  const pixels = new Uint8ClampedArray(
    data.buffer,
    data.byteOffset,
    data.byteLength,
  );
  const { bytes, quality } = await compressPixels(
    format,
    pixels,
    width,
    height,
    request,
  );

  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, bytes, { flag: 'wx' });
  return {
    outputPath,
    format,
    width,
    height,
    quality,
    inputBytes: input.length,
    outputBytes: bytes.byteLength,
    savedPercent:
      Math.round((1 - bytes.byteLength / input.length) * 10000) / 100,
  };
}
