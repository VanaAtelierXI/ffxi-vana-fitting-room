export const MAX_FILE = 16 * 1024 * 1024;
export function checkPath(path) {
 if(!/^ROM(?:[2-9])?\/\d{1,4}\/\d{1,3}\.dat$/i.test(path)) throw Error('許可されていないDATパスです');
 return path;
}
export function preflight(buffer) {
 if(!(buffer instanceof ArrayBuffer) || buffer.byteLength<16 || buffer.byteLength>MAX_FILE) throw Error('DATのサイズが範囲外です');
 const v=new DataView(buffer); let offset=0, blocks=0, pixels=0;
 while(offset+16<=v.byteLength) {
  const p=v.getUint32(offset+4,true), type=p&127, size=((p>>>7)&0x7ffff)*16;
  if(++blocks>512) throw Error('DATのブロック数が上限を超えています');
  if(size===0) break;
  if(size<16 || offset+size>v.byteLength) throw Error('DATが途中で切れています');
  if(type===0x20) {
   if(size<45) throw Error('画像ヘッダーが不正です');
   const w=v.getInt32(offset+37,true),h=v.getInt32(offset+41,true);
   if(w<=0||h<=0||w>2048||h>2048||(pixels+=w*h)>8*1024*1024) throw Error('画像サイズが上限を超えています');
  }
  offset+=size;
 }
}
export async function readDat(root,path) {
 checkPath(path);
 const [rom,folder,file]=path.split('/');
 const dir=await (await root.getDirectoryHandle(rom)).getDirectoryHandle(folder);
 let handle;
 try {handle=await dir.getFileHandle(file.toUpperCase());}
 catch(error){ if(error.name!=='NotFoundError') throw error; handle=await dir.getFileHandle(file.toLowerCase()); }
 const f=await handle.getFile();
 if(f.size>MAX_FILE) throw Error('DATが大きすぎます');
 return f.arrayBuffer();
}
