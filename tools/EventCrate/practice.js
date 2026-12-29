function exercise(id){
 const c=(code,parameters=[],indent=0)=>({code,parameters,indent})
 const event=(id,name,list=[],trigger=0,switchId=1)=>({id,name,list:[...list,c(0)],trigger,switchId})
 const idle=n=>[null,...Array.from({length:n},(_,i)=>event(i+1,''))]
 const labels=(entries,n=20)=>Object.assign(Array(n+1).fill(''),entries)
 const src={gameTitle:'Lantern Arcade',advanced:{gameId:610},versionId:109,
   switches:labels({2:'Booth open',3:'Lamp A',4:'Lamp B',9:'Stamp awarded'}),
   variables:labels({1:'Tickets',6:'First die',7:'Second die',8:'Third die',13:'Bonus',17:'Claim'})}
 const dst={gameTitle:'Harbor Days',advanced:{gameId:711},versionId:303,
   switches:labels({2:'Door locked',4:'Nightfall',9:'Quest complete'}),
   variables:labels({1:'Boat speed',6:'HP preview',7:'Dock fee',13:'Map number',17:'Chapter'})}
 const from=idle(9),to=idle(5)
 to[1]=event(1,'Dock gate',[c(121,[2,2,0])])
 to[4]=event(4,'Boat ticket',[c(122,[1,1,0,0,5])])
 from[1]=event(1,'Lantern draw',[c(121,[2,4,0]),c(117,[4]),c(111,[1,6,1,7,1]),
    c(117,[8],1),c(0,[],1),c(411),c(122,[1,1,1,0,1],1),c(0,[],1),c(412),
    c(101,['',0,0,2,'Clerk']),c(401,['Tickets left  '+'\\V[1]'])])
 from[4]=event(4,'Roll three dice',[c(122,[6,8,0,2,1,6]),c(122,[13,13,0,1,8]),
    c(250,[{name:'Counter',volume:75,pitch:100,pan:0}])])
 from[8]=event(8,'Stamp card',[c(121,[9,9,0]),c(122,[1,1,1,1,13]),c(121,[2,2,1])])
 from[9]=event(9,'Redeem prize',[c(103,[17,2]),c(117,[8])])
 if(id==='stop'){
  from[4].list.splice(1,0,c(357,['ExamplePlugin','Roll','Roll',{}]))
  from[8].list.splice(1,0,c(117,[1]))
 }
 if(id==='parallel'){
  from[1]=event(1,'Night bell',[c(111,[0,2,0]),c(117,[4],1),c(117,[8],1),c(0,[],1),c(412),c(230,[30])],2,2)
  from[4].list.splice(1,0,c(231,[3,'Lights',0,1,6,7,100,100,255,0]))
 }
 if(id==='boundary'){
  from[2]=event(2,'Open the arcade',[c(121,[2,2,0]),c(122,[5,7,0,0,3]),c(117,[1])])
  from[3]=event(3,'Ticket display',[c(101,['',0,0,2,'']),c(401,['Tickets  '+'\\V[1]'])])
  to[2]=event(2,'Old gate controls',[c(117,[6]),c(122,[21,21,0,0,72]),c(121,[40,40,0])])
 }
 const pair=(s,e)=>project(JSON.stringify(s),JSON.stringify(e))
 const source=pair(src,from),target=pair(dst,to)
 if(id==='boundary'){
  const sample=(pr,m,gate,list)=>{
   const conditions={switch1Valid:false,switch2Valid:false,variableValid:false,...gate}
   addMap(pr,m,JSON.stringify({events:[null,{id:1,name:'Arcade gate',pages:[{conditions,list:[...list,c(0)]}]}]}))
   pr.pageNames=indexMapPages(pr)
  }
  sample(source,3,{},[c(117,[1])])
  sample(target,7,{switch1Valid:true,switch1Id:22},[c(230,[2])])
 }
 return {src:source,dst:target}
}
