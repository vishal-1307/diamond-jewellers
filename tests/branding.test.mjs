import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import sharp from 'sharp';

const root = join(import.meta.dirname, '../dist/client');
const read = file => readFileSync(join(root, file), 'utf8');
const manifest = JSON.parse(read('manifest.webmanifest'));

test('shop pages share a neutral install theme and the DJ knot identity', () => {
  const home = read('index.html');
  for (const html of [home, read('offline.html')]) {
    assert.match(html, /name="theme-color" content="#ffffff"/);
    assert.match(html, /src="\/brand\/dj-knot\.svg"/);
  }
  assert.match(home, /rel="manifest" href="\/manifest.webmanifest"/);
  assert.match(home, /rel="apple-touch-icon" sizes="180x180" href="\/icons\/dj-knot-180\.png"/);
  assert.match(home, /src="\/brand\/dj-knot-white\.svg"/);
  assert.ok(home.includes('"logo":"https://diamondjewellers.shop/icons/dj-knot-512.png"'));
  assert.equal(manifest.id, '/');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.theme_color, '#ffffff');
  assert.equal(manifest.background_color, '#ffffff');
});

test('standard icons have transparent corners and visible ink', async () => {
  const standard = manifest.icons.filter(icon => icon.purpose === 'any');
  assert.deepEqual(standard.map(icon => icon.src).sort(), ['/icons/dj-knot-192.png', '/icons/dj-knot-512.png']);
  for (const size of [32, 180, 192, 512]) {
    const image = sharp(join(root, 'icons', 'dj-knot-' + size + '.png'));
    const {width, height, hasAlpha} = await image.metadata();
    assert.deepEqual([width, height, hasAlpha], [size, size, true]);
    const alpha = await image.extractChannel('alpha').raw().toBuffer();
    for (const corner of [0, size-1, size*(size-1), size*size-1]) assert.equal(alpha[corner], 0);
    assert.ok(alpha.includes(255));
  }
});

test('adaptive icon keeps the entire knot inside the 80% safe circle', async () => {
  const mask = manifest.icons.find(icon => icon.purpose === 'maskable');
  assert.equal(mask.sizes, '512x512');
  const {data, info} = await sharp(join(root, mask.src)).raw().toBuffer({resolveWithObject:true});
  assert.deepEqual([info.width, info.height, info.channels], [512, 512, 3]);
  let ink = 0;
  for (let i = 0; i < 512 * 512; i++) {
    if (data[3*i] >= 250 && data[3*i+1] >= 250 && data[3*i+2] >= 250) continue;
    ink++;
    assert.ok(Math.hypot(i%512 - 255.5, Math.floor(i/512) - 255.5) <= 512*0.4);
  }
  assert.ok(ink > 0);
});

test('WhatsApp floats separately from navigation and leaves showroom mode clear', () => {
  const home = read('index.html');
  const header = home.match(/<header[^>]*>([\s\S]*?)<\/header>/)[1];
  assert.doesNotMatch(header, /whatsapp|wa\.me/i);
  assert.match(header, /Search designs/);
  assert.match(header, /Saved designs/);
  assert.match(home, /class="floating-whatsapp" href="https:\/\/wa\.me\/918544328394\?text=/);
  assert.doesNotMatch(read('showroom/index.html'), /class="floating-whatsapp"/);
});
