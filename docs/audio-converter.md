# Audio Converter (beta)
Browser-local file conversion on /apps/audio-converter. It does not accept URLs,
upload user media, save files to storage, or use a paid API. The FFmpeg worker
has no network support. Inputs are forced to an allowlisted demuxer, output is
limited to the first audio track; metadata and chapters are removed.
Maximum input 64 MiB desktop / 32 MiB touch or mobile, duration 15 min, output
96 MiB, and five-minute wall clock timeout. Cancel terminates the worker;
successful and failed jobs also terminate it. Engine assets are copied from
npm lockfile-pinned @ffmpeg/core and @ffmpeg/ffmpeg 0.13.0 before build/dev;
not checked into Git. The initial download is ~35 MB. CSP only permits
WebAssembly on converter routes and the same-origin worker assets, not global.
The single-thread core does not require cross-origin isolation/SharedArrayBuffer.
The output file is offered as a Blob link, not delivered through a server.

## Smoke tests
Use a synthetic sine tone (not music) and a solid-color video:
```
ffmpeg -f lavfi -i sine=frequency=723:duration=2 -c:a pcm_s16le tone.wav
ffmpeg -f lavfi -i color=c=blue:s=80x80:r=10:d=2 -i tone.wav -c:v mpeg4 -c:a aac -shortest tone.mp4
npm ci
npm run build
npm start
```
Open /apps, find Audio Converter; convert tone.mp4 to MP3, inspect the
download with ffprobe; trim tone.wav to 0.3–1.2 s, FLAC mono 48 kHz.
Try a corrupt MP3, video with no audio, invalid trim, and cancel/retry.
The pinned engine was smoke-tested with 13 input formats (MP3, FLAC, M4A,
AAC, OGG, Opus, AIFF, WMA, MP4, MOV, MKV, AVI, WebM) and WAV input, and 9
output choices (MP3, WAV, FLAC, M4A/AAC, AAC/ADTS, OGG/Vorbis, Opus,
AIFF, M4A/ALAC), 22 conversions in total; every resulting file was
independently checked using native FFprobe and full FFmpeg decode.
Actual mobile-size Chromium tested catalog link, MP4→MP3, no POST or
third-party requests. Physical iOS/Android and all codecs/profiles remain
untested. Formats including AMR are best-effort candidates, not verified.
Upstream license info: /audio-engine-license.txt.
