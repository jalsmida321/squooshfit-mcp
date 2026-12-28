import assert from 'node:assert/strict';
import {
  copyFile,
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import sharp from 'sharp';

// Release fixture file handles before deleting the temporary directory on Windows.
sharp.cache(false);
const dir = await mkdtemp(join(tmpdir(), 'squooshfit-mcp-'));
const inputPath = join(dir, '原图 test.png');
const client = new Client({ name: 'test', version: '1' });

before(async () => {
  await copyFile(
    new URL('../../icon-large-maskable.png', import.meta.url),
    inputPath,
  );
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [fileURLToPath(new URL('..', import.meta.url))],
      cwd: dir,
    }),
  );
});

after(async () => {
  await client.close();
  await rm(dir, { recursive: true, force: true, maxRetries: 3 });
});

function call(args) {
  return client.callTool({
    name: 'compress_image',
    arguments: { inputPath, ...args },
  });
}

async function compress(args) {
  const result = await call(args);
  assert.ok(!result.isError, result.content[0].text);
  assert.deepEqual(
    result.structuredContent,
    JSON.parse(result.content[0].text),
  );
  const data = result.structuredContent;
  assert.equal(data.outputBytes, (await stat(data.outputPath)).size);
  const metadata = await sharp(data.outputPath).metadata();
  assert.equal(metadata.width, data.width);
  assert.equal(metadata.height, data.height);
  assert.equal(metadata.format, data.format === 'avif' ? 'heif' : data.format);
  return data;
}

test('discovers the tool and compresses with the WebP defaults', async () => {
  assert.equal(client.getServerVersion().name, 'squooshfit-mcp');
  const { tools } = await client.listTools();
  assert.equal(tools[0].name, 'compress_image');
  assert.deepEqual(tools[0].inputSchema.required, ['inputPath']);
  const original = await readFile(inputPath);
  const result = await compress({});
  assert.equal(result.outputPath, join(dir, '原图 test.squoosh.webp'));
  assert.equal(result.inputBytes, original.length);
  assert.equal(result.quality, 75);
  assert.equal(
    result.savedPercent,
    Math.round((1 - result.outputBytes / original.length) * 10000) / 100,
  );
  assert.deepEqual(await readFile(inputPath), original);
});

test('preserves transparency and fits inside the requested dimensions', async () => {
  const source = join(dir, 'alpha.png');
  await sharp({
    create: { width: 80, height: 40, channels: 4, background: '#0000' },
  })
    .png()
    .toFile(source);
  for (const format of ['png', 'webp', 'avif']) {
    const result = await compress({
      inputPath: source,
      format,
      maxWidth: 60,
      maxHeight: 20,
    });
    assert.deepEqual([result.width, result.height], [40, 20]);
    const pixels = await sharp(result.outputPath)
      .ensureAlpha()
      .raw()
      .toBuffer();
    assert.equal(pixels[3], 0);
  }
  const jpg = await compress({
    inputPath: source,
    outputPath: join(dir, 'out', 'white.JPG'),
    maxWidth: 90,
  });
  assert.equal(jpg.width, 80);
  const rgb = await sharp(jpg.outputPath).raw().toBuffer();
  assert.ok(rgb.every((channel) => channel >= 250));
});

test('corrects EXIF orientation before resizing and strips metadata', async () => {
  const source = join(dir, 'rotated.jpg');
  await sharp(inputPath)
    .resize(120, 60)
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toFile(source);
  const result = await compress({ inputPath: source, maxHeight: 90 });
  assert.deepEqual([result.width, result.height], [45, 90]);
  assert.equal((await sharp(result.outputPath).metadata()).exif, undefined);
});

test('reduces quality to meet targetBytes and writes nothing for an impossible target', async () => {
  const base = await compress({
    quality: 92,
    outputPath: join(dir, 'base.webp'),
  });
  const targetBytes = Math.floor(base.outputBytes * 0.75);
  const result = await compress({
    quality: 92,
    targetBytes,
    outputPath: join(dir, 'fit.webp'),
  });
  assert.ok(result.outputBytes <= targetBytes);
  assert.ok(result.quality < 92);
  const outputPath = join(dir, 'impossible.webp');
  const error = await call({ targetBytes: 1, outputPath });
  assert.ok(error.isError);
  assert.match(error.content[0].text, /targetBytes/);
  await assert.rejects(stat(outputPath), { code: 'ENOENT' });
});

test('never replaces the input or another existing file', async () => {
  const existing = join(dir, 'existing.webp');
  await writeFile(existing, 'keep');
  for (const outputPath of [existing, inputPath]) {
    const before = await readFile(outputPath);
    assert.ok((await call({ outputPath, maxWidth: 64 })).isError);
    assert.deepEqual(await readFile(outputPath), before);
  }
});

test('rejects invalid requests and animated images, then continues serving', async () => {
  const animated = join(dir, 'animation.webp');
  const frames = Buffer.concat([Buffer.alloc(48, 20), Buffer.alloc(48, 180)]);
  await sharp(frames, {
    raw: { width: 4, height: 8, channels: 3, pageHeight: 4 },
  })
    .webp({ delay: [50, 50] })
    .toFile(animated);
  for (const args of [
    { inputPath: 'relative.png' },
    { inputPath: animated },
    { inputPath: join(dir, 'missing.jpeg') },
    { format: 'png', quality: 20 },
    { format: 'jpeg', outputPath: join(dir, 'mismatch.png') },
    { quality: 101 },
    { maxWidth: 0 },
  ]) {
    assert.ok((await call(args)).isError, JSON.stringify(args));
  }
  await compress({ outputPath: join(dir, 'still-alive.webp'), maxWidth: 64 });
});
