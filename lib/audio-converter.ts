export const MAX_INPUT = 64 * 1024 * 1024;
export const MOBILE_INPUT = 32 * 1024 * 1024;
export const MAX_OUTPUT = 96 * 1024 * 1024;
export const MAX_SECONDS = 900;
export const ENGINE_PATH = "/audio-engine/0.13.0";
export const inputs: Record<string,string> = {
  wav:"wav", wave:"wav", mp3:"mp3", flac:"flac", m4a:"mov", mp4:"mov", mov:"mov", m4v:"mov", "3gp":"mov", "3g2":"mov", aac:"aac", ogg:"ogg", oga:"ogg", opus:"ogg", wma:"asf", asf:"asf", aif:"aiff", aiff:"aiff", aifc:"aiff", amr:"amr", mkv:"matroska", webm:"matroska", avi:"avi", mpeg:"mpeg", mpg:"mpeg", flv:"flv", caf:"caf", ac3:"ac3", mka:"matroska", ts:"mpegts",
};
export const formats = {
  mp3: { ext:"mp3", codec:"libmp3lame", mux:"mp3", mime:"audio/mpeg", lossy:true, label:"MP3", rates:[64,96,128,160,192,256,320] },
  wav: { ext:"wav", codec:"pcm_s16le", mux:"wav", mime:"audio/wav", lossy:false, label:"WAV (PCM 16-bit)", rates:[] },
  flac: { ext:"flac", codec:"flac", mux:"flac", mime:"audio/flac", lossy:false, label:"FLAC", rates:[] },
  m4a: { ext:"m4a", codec:"aac", mux:"ipod", mime:"audio/mp4", lossy:true, label:"M4A (AAC)", rates:[64,96,128,160,192,256,320] },
  aac: { ext:"aac", codec:"aac", mux:"adts", mime:"audio/aac", lossy:true, label:"AAC (ADTS)", rates:[64,96,128,160,192,256,320] },
  ogg: { ext:"ogg", codec:"libvorbis", mux:"ogg", mime:"audio/ogg", lossy:true, label:"OGG Vorbis", rates:[64,96,128,160,192,256] },
  opus: { ext:"opus", codec:"libopus", mux:"opus", mime:"audio/ogg", lossy:true, label:"Opus", rates:[32,48,64,96,128,160,192,256] },
  aiff: { ext:"aiff", codec:"pcm_s16be", mux:"aiff", mime:"audio/aiff", lossy:false, label:"AIFF (PCM 16-bit)", rates:[] },
  alac: { ext:"m4a", codec:"alac", mux:"ipod", mime:"audio/mp4", lossy:false, label:"M4A (ALAC lossless)", rates:[] },
} as const;
export type Format = keyof typeof formats;
export type Settings = { format:Format; bitrate:number; rate:number; channels:1|2; start:number; end:number|null };
export function extension(name:string){return name.toLowerCase().split(".").pop() || "";}
export function safeName(name:string){return name.replace(/\.[^.]+$/,"").replace(/[^\p{L}\p{N} _.-]/gu,"_").slice(0,90).trim()||"audio";}
export function conversionArgs(inputFormat:string,s:Settings,duration:number){
  if (!Object.values(inputs).includes(inputFormat)) throw Error("Format input tidak didukung.");
  if (!Object.hasOwn(formats,s.format)) throw Error("Format output tidak didukung.");
  const f=formats[s.format];
  const end=s.end??duration;
  if(!Number.isFinite(duration)||!Number.isFinite(s.start)||!Number.isFinite(end)||duration<=0||duration>MAX_SECONDS||s.start<0||end<=s.start||end>duration+0.05) throw Error("Durasi/trim tidak valid (maks. 15 menit).");
  if(![22050,24000,32000,44100,48000].includes(s.rate)||![1,2].includes(s.channels)) throw Error("Sample rate/kanal tidak valid.");
  if(s.format==="opus"&&s.rate!==48000) throw Error("Opus menggunakan 48 kHz.");
  if(f.lossy&&!(f.rates as readonly number[]).includes(s.bitrate)) throw Error("Bitrate tidak valid.");
  const length=end-s.start;
  // Worst-case PCM/FLAC overhead budget; no accidental oversized result.
  const bytesPerSec=f.lossy?s.bitrate*1000/8*1.2:s.rate*s.channels*3.2;
  if(length*bytesPerSec>MAX_OUTPUT-1024*1024) throw Error("Estimasi hasil terlalu besar. Potong durasi atau pilih MP3.");
  return ["-hide_banner","-v","warning","-protocol_whitelist","file,pipe","-f",inputFormat,"-i","input.media","-ss",s.start.toFixed(3),"-t",length.toFixed(3),"-map","0:a:0","-vn","-sn","-dn","-map_metadata","-1","-map_chapters","-1","-c:a",f.codec,"-ar",String(s.rate),"-ac",String(s.channels),...(f.lossy?["-b:a",s.bitrate+"k"]:[]),"-fs",String(MAX_OUTPUT),"-f",f.mux,"output."+f.ext];
}
