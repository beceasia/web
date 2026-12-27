import { mkdirSync, copyFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const dir='public/audio-engine/0.13.0';
mkdirSync(dir,{recursive:true});
for (const f of ['ffmpeg-core.js','ffmpeg-core.wasm'])
  copyFileSync(join('node_modules/@ffmpeg/core/dist/esm',f),join(dir,f));
for (const f of ['worker.js','const.js','errors.js','utils.js'])
  copyFileSync(join('node_modules/@ffmpeg/ffmpeg/dist/esm',f),join(dir,f));
copyFileSync('node_modules/@ffmpeg/ffmpeg/LICENSE',join(dir,'LICENSE-wrapper.txt'));
for (const p of ['core','ffmpeg'])
  if(JSON.parse(readFileSync(`node_modules/@ffmpeg/${p}/package.json`)).version!=='0.13.0') throw Error('Unexpected encoder version');
