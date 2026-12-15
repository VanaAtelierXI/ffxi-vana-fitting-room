// FFXI 種族別の抜刀構えモーションDAT対応表（読み取り専用）
export const BATTLE_MOTIONS = {"1":["ROM/32/13.dat","ROM/32/14.dat","ROM/32/15.dat","ROM/32/16.dat","ROM/32/17.dat","ROM/32/18.dat","ROM/32/19.dat","ROM/98/55.dat","ROM/32/20.dat","ROM/32/13.dat","ROM/32/21.dat","ROM/32/13.dat","ROM/32/13.dat","ROM/32/13.dat","ROM/32/13.dat","ROM/32/13.dat"],"2":["ROM/36/117.dat","ROM/36/118.dat","ROM/36/119.dat","ROM/36/120.dat","ROM/36/121.dat","ROM/36/122.dat","ROM/98/86.dat","ROM/36/123.dat","ROM/36/117.dat","ROM/36/117.dat","ROM/36/124.dat","ROM/36/117.dat","ROM/36/117.dat","ROM/36/117.dat","ROM/36/117.dat","ROM/36/117.dat"],"3":["ROM/41/84.dat","ROM/41/85.dat","ROM/41/86.dat","ROM/98/117.dat","ROM/41/87.dat","ROM/41/88.dat","ROM/41/89.dat","ROM/41/90.dat","ROM/41/91.dat","ROM/41/92.dat","ROM/41/93.dat","ROM/41/84.dat","ROM/41/84.dat","ROM/41/84.dat","ROM/41/84.dat","ROM/41/84.dat"],"4":["ROM/46/57.dat","ROM/46/58.dat","ROM/46/59.dat","ROM/46/60.dat","ROM/46/57.dat","ROM/99/20.dat","ROM/46/61.dat","ROM/99/21.dat","ROM/46/57.dat","ROM/46/57.dat","ROM/46/62.dat","ROM/46/57.dat","ROM/46/57.dat","ROM/46/57.dat","ROM/46/57.dat","ROM/46/57.dat"],"5":["ROM/51/19.dat","ROM/51/20.dat","ROM/51/21.dat","ROM/99/55.dat","ROM/51/22.dat","ROM/51/23.dat","ROM/51/19.dat","ROM/51/19.dat","ROM/51/19.dat","ROM/51/19.dat","ROM/51/24.dat","ROM/51/19.dat","ROM/51/19.dat","ROM/51/19.dat","ROM/51/19.dat","ROM/51/19.dat"],"6":["ROM/51/19.dat","ROM/51/20.dat","ROM/51/21.dat","ROM/99/55.dat","ROM/51/22.dat","ROM/51/23.dat","ROM/51/19.dat","ROM/51/19.dat","ROM/51/19.dat","ROM/51/19.dat","ROM/51/24.dat","ROM/51/19.dat","ROM/51/19.dat","ROM/51/19.dat","ROM/51/19.dat","ROM/51/19.dat"],"7":["ROM/56/14.dat","ROM/56/15.dat","ROM/56/16.dat","ROM/99/86.dat","ROM/56/17.dat","ROM/56/18.dat","ROM/56/19.dat","ROM/56/20.dat","ROM/56/21.dat","ROM/56/14.dat","ROM/56/22.dat","ROM/56/14.dat","ROM/56/14.dat","ROM/56/14.dat","ROM/56/14.dat","ROM/56/14.dat"],"8":["ROM/60/112.dat","ROM/60/113.dat","ROM/60/114.dat","ROM/60/115.dat","ROM/99/117.dat","ROM/60/116.dat","ROM/60/117.dat","ROM/60/118.dat","ROM/99/118.dat","ROM/60/112.dat","ROM/60/119.dat","ROM/60/112.dat","ROM/60/112.dat","ROM/60/112.dat","ROM/60/112.dat","ROM/60/112.dat"]};
const MOTION_B_BASE = [32013, 36117, 41084, 46057, 51019, 51019, 56014, 60112];
const MOTION_B_NUM = [9, 8, 10, 6, 6, 6, 9, 8];
const MOTION_B2_BASE = [98055, 98086, 98117, 99020, 99055, 99055, 99086, 99117];
const MOTION_B2_NUM = [1, 1, 1, 2, 1, 1, 1, 2];
function pathToFileNo(p){
 const m=String(p||'').match(/\/(\d+)\/(\d+)\.dat$/i);
 return m?Number(m[1])*1000+Number(m[2]):null;
}
function fileNoToPath(n){
 let folder=Math.floor(n/1000),file=n%1000;
 if(file>127){folder+=1;file-=128;}
 return `ROM/${folder}/${file}.dat`;
}
export function getBattleMotionPaths(race,weaponType,waistVariant=0){
 const table=BATTLE_MOTIONS[String(race)]||[];
 const idx=Number.isInteger(weaponType)&&weaponType>=0&&weaponType<table.length?weaponType:10;
 const main=table[idx]||table[10]||table[0]||null;
 if(!main)return [];
 const out=[main];
 const rIdx=Number(race)-1,n=pathToFileNo(main);
 if(rIdx>=0&&rIdx<8&&n!=null){
  const k=waistVariant===2?2:1;
  const b=MOTION_B_BASE[rIdx],bn=MOTION_B_NUM[rIdx];
  const b2=MOTION_B2_BASE[rIdx],b2n=MOTION_B2_NUM[rIdx];
  if(n>=b&&n<b+bn)out.push(fileNoToPath(n+k*bn));
  else if(n>=b2&&n<b2+Math.max(b2n,2))out.push(fileNoToPath(n+k*b2n));
 }
 return out;
}
