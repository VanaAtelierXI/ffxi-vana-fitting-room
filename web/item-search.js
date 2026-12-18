import {items} from './items.js';
export const WEAPON_TYPES=[
 ['1','格闘'],
 ['2','短剣'],
 ['3','片手剣'],
 ['4','両手剣'],
 ['5','片手斧'],
 ['6','両手斧'],
 ['7','両手鎌'],
 ['8','両手槍'],
 ['9','片手刀'],
 ['10','両手刀'],
 ['11','片手棍'],
 ['12','両手棍'],
 ['shield','盾'],
];
export const WEAPON_TYPE_NAMES=Object.fromEntries(WEAPON_TYPES);
export const normalize=text=>String(text).normalize('NFKC').toLowerCase().replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+0x60)).replace(/\s+/g,'');
export const searchableItems=[];
const compareJa=new Intl.Collator('ja').compare;
const compareEn=new Intl.Collator('en').compare;
let englishItems;
export function orderedItems(english){
 if(!english)return searchableItems;
 return englishItems??=[...searchableItems].sort((a,b)=>compareEn(a.en||a.name,b.en||b.name));
}
export function installEquipment(extra=[]){
 searchableItems.length=0;
 for(const item of [...items,...extra])searchableItems.push({...item,key:normalize(item.name+' '+item.en)});
 searchableItems.sort((a,b)=>compareJa(a.name,b.name));
 englishItems=null;
}
installEquipment();
export function searchItems(query,race,models,slot='',weaponType='',english=false){
 const key=normalize(query);
 return orderedItems(english)
  .filter(i=>(!slot||String(i.slot)===slot)&&(!weaponType||i.wtype===weaponType)&&(!key||i.key.includes(key))&&Object.hasOwn(models[`${race}:${i.slot}`]||{},i.model));
}
