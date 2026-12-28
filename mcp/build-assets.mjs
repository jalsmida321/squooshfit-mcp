import { copyFileSync, cpSync, readFileSync, writeFileSync } from 'node:fs';

// tsc emits the JS loaders. Each loader needs its matching upstream binary.
for (const file of [
  'webp/enc/webp_enc.wasm',
  'mozjpeg/enc/mozjpeg_enc.wasm',
  'avif/enc/avif_enc.wasm',
  'oxipng/pkg/squoosh_oxipng_bg.wasm',
]) {
  copyFileSync('../codecs/' + file, 'build/codecs/' + file);
}

if (process.argv.includes('--package')) {
  const { private: local, scripts, devDependencies, ...pkg } = JSON.parse(
    readFileSync('package.json', 'utf8'),
  );
  const target = '.tmp/package/';
  cpSync('npm', target, { recursive: true });
  cpSync('build', target + 'build', { recursive: true });
  copyFileSync('../LICENSE', target + 'LICENSE');
  for (const name of ['mozjpeg', 'webp', 'oxipng']) {
    copyFileSync(
      '../codecs/' + name + '/LICENSE.codec.md',
      target + 'licenses/' + name + '-LICENSE.md',
    );
  }
  writeFileSync(target + 'package.json', JSON.stringify(pkg, null, 2) + '\n');
}
