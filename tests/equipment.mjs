import assert from 'node:assert/strict';
import {tone,rankColors} from '../web/color.js';
import {resolveEquipment,validSnapshot,unpack,baseIds} from '../web/equipment.js';
import {installEquipment,searchItems} from '../web/item-search.js';
import {models} from '../web/catalog.js';
import {items} from '../web/items.js';

for(const [rgb,expected] of Object.entries({
 'ff0000':3,ffc0cb:10,f07099:10,'132853':12,'4880ce':8,ffd700:13,ffec00:5,
 c0c0c0:14,ffffff:2,'808080':1,'000000':0,'62ac70':6,'935dcc':9
}))assert.equal(tone(...rgb.match(/../g).map(x=>parseInt(x,16))),expected,rgb);
const counts=[1,40,8,13,4,1,0,0,0,0,29,3,0,0,0];
assert.equal(rankColors(counts,99)[0],10);
assert.throws(()=>unpack(new Uint8Array(10),0,false));
assert.throws(()=>unpack(new Uint8Array(200*6144),0,false));
assert.ok(!validSnapshot({extra:[]}));
const original=items.find(i=>i.id===13760);
const row={id:original.id,slot:3,mask:32,name:original.name,en:original.en,ref:original.id};
const id=Array.from({length:1024},(_,i)=>24940-i).find(i=>!baseIds.has(i));
const upgrade={...row,id,name:row.name+'+9',en:row.en+' +9'};
const icons=new Map([row.id,id].map(i=>[i,{bytes:new Uint8Array(2048).fill(12)}]));
const resolve=i=>resolveEquipment(new Map([[row.id,row],[id,i]]),icons);
const result=resolve(upgrade);
assert.equal(result.extra.length,1);
assert.equal(result.extra[0].model,original.model);
installEquipment(result.extra);
assert.equal(searchItems(upgrade.name,'1',models)[0].id,id);
assert.equal(searchItems(upgrade.en,'1',models)[0].id,id);
installEquipment();
assert.equal(searchItems(upgrade.name,'1',models).length,0);
assert.equal(resolve({...row,id}).extra.length,0);
for(const patch of [{ref:0},{slot:2},{name:'New item'},{en:'Unknown'}]){
 assert.equal(resolve({...upgrade,...patch}).missing.length,1);
}
icons.get(id).bytes[0]=1;
assert.equal(resolve(upgrade).missing.length,1);
console.log('Equipment matching, rollback, name search and color tests passed');
