type Quad=[{x:number;y:number},{x:number;y:number},{x:number;y:number},{x:number;y:number}];
type ScanFilter="original"|"clean"|"gray"|"bw";
type Normalize={kind:"normalize";blob:Blob};
type Scan={kind:"scan";blob:Blob;q:Quad;rotation:number;filter:ScanFilter;max:number;type:string;quality:number};
export type WorkerRaster={blob:Blob;width:number;height:number};
export type WorkerNormalized=WorkerRaster&{corners:Quad;detected:boolean};
export function localScannerWorker(job:Normalize,cancelled?:()=>boolean):Promise<WorkerNormalized>;
export function localScannerWorker(job:Scan,cancelled?:()=>boolean):Promise<WorkerRaster>;
