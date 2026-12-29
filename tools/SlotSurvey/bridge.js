// A separate practice patch. A quay closes, a side room is sealed and the ferry stops wrapping.
function bridgeData(){
 const {old,names}=example(),next=structuredClone(old)
 const poses=[[3,6],[2,2],[11,6],[0,2],[3,6],[3,6]]
 for(const db of [old,next]){
  const change=db===next
  db.Tilesets=[null,{id:1,flags:[16,0,15,change?15:0,change?6:16,change?8:0]}]
  const make=(w,h,loop,ground)=>{
   const data=Array(w*h*6).fill(0)
   for(let i=0;i<w*h;i++)data[i]=ground(i%w,Math.floor(i/w))?1:2
   return {width:w,height:h,tilesetId:1,data,scrollType:loop,events:[null]}
  }
  db.maps[1]=make(17,13,0,(x,y)=>x>0&&x<16&&y>0&&y<12&&(x!==8||y===6))
  const tiles=db.maps[1].data
  tiles[3*221+2*17+2]=3
  tiles[3*221+6*17+8]=4
  tiles[221+7*17+11]=5
  db.maps[2]=make(5,5,change?0:2,(x,y)=>y===2&&(x===0||x>=3))
 }
 const ps=poses.map(([x,y],i)=>({x,y,id:i===3?2:1,vehicle:i===4?'boat':'walk'}))
 const base={rows:[],total:0,names,bridge:true}
 return Transit.attach(base,old,next,ps)
}
