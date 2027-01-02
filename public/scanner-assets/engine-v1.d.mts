type Point={x:number;y:number};
type Quad=[Point,Point,Point,Point];
type ScanFilter="original"|"clean"|"gray"|"bw";
export function outputSize(sw:number,sh:number,q:Quad,max?:number):{w:number;h:number};
export function processPixels(input:Uint8ClampedArray,sw:number,sh:number,q:Quad,w:number,h:number,filter:ScanFilter,cooperate?:()=>Promise<void>):Promise<Uint8ClampedArray<ArrayBuffer>>;
export function detectPaperPixels(rgba:Uint8ClampedArray,w:number,h:number):Quad|null;
