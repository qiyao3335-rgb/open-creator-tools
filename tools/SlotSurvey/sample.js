function example(){
 const names=['file1.rmmzsave','file2.rmmzsave','file3.rmmzsave','file4.rmmzsave','file5.rmmzsave','file6.rmmzsave']
 const table=(...args)=>[null,...args.map((name,i)=>({name,id:i+1}))]
 const old={
  System:{advanced:{gameId:571},switches:['','Ferry bell','Oath'],variables:['','Tickets','Tide']},
  Actors:table('Haru'),Classes:table('Courier'),Skills:table('Beacon','North wind'),States:table('Rain'),
  Items:table('Compass','Cabin key','Shell'),Weapons:table('Oar','Glass hook'),Armors:table('Coat'),
  MapInfos:table('East quay','Customs'),
  maps:{1:{width:28,height:18,events:[null,{id:1,x:3,y:5,name:'Gate',pages:[]},{id:2,x:9,y:3,name:'Blue chest',pages:[]}]},2:{width:18,height:16,events:[null]}}
 }
 const next=structuredClone(old)
 next.Items=table('Compass','Tea','Shell','Cabin key')
 next.Weapons[2]=null
 next.System.switches[1]='Harbor open'
 next.maps[1].events[2]=null
 next.maps[2].width=10
 next.Skills[2].mpCost=5
 old.Skills[2].mpCost=3
 // A pair of test saves together covers all six cases, while choosing the biggest one first requires three.
 function slot(tags){
  const has=k=>tags.includes(k)
  const actor={'@':'Game_Actor',_actorId:1,_classId:1,_skills:has('k')?[1,2]:[1],_states:[],_equips:[{_dataClass:'weapon',_itemId:has('w')?2:1}]}
  return {party:{_actors:[1],_items:has('i')?{2:1}:{1:2},_weapons:{},_armors:{}},actors:{_data:[null,actor]},switches:{_data:[null,has('s')]},variables:{_data:[null,7]},selfSwitches:{_data:has('e')?{'1,2,A':true}:{}},map:{_mapId:has('p')?2:1},player:{_x:has('p')?14:5,_y:6}}
 }
 const slots=['wesi','wep','isk','ei','s','w'].map(slot)
 return {old,next,slots,names}
}
function demoData(){
 const {old,next,slots,names}=example()
 const lists=slots.map(Engine.refs)
 return {...Engine.survey(old,next,lists),names,counts:lists.map(r=>r.length)}
}
