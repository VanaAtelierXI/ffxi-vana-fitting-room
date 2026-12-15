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
export function installEquipment(extra=[]){
 searchableItems.length=0;
 for(const item of [...items,...extra])searchableItems.push({...item,key:normalize(item.name+' '+item.en)});
}
installEquipment();
export function searchItems(query,race,models,slot='',weaponType=''){
 const key=normalize(query);
 return searchableItems
  .filter(i=>(!slot||String(i.slot)===slot)&&(!weaponType||i.wtype===weaponType)&&(!key||i.key.includes(key))&&Object.hasOwn(models[`${race}:${i.slot}`]||{},i.model))
  .sort((a,b)=>a.name.localeCompare(b.name,'ja'));
}
