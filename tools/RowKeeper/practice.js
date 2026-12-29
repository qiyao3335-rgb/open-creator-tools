function lighthouse(j){
 const t=(a,b)=>j?b:a;
 const talk=(s,text,f='Harbor')=>[{code:101,indent:0,parameters:[f,0,0,2,s]},...text.map(v=>({code:401,indent:0,parameters:[v]}))];
 const end={code:0,indent:0,parameters:[]},capt=t('Nell','ネル'),boy=t('Finn','フィン'),pt=t('North light','北の灯台');
 const first=t(['The last ferry leaves before the light in the tower turns blue.','Are you coming?'],['灯台の明かりが青に変わる前に、最後の船が出てしまうよ。','一緒に行こう。']);
 const pick=[{code:102,indent:0,parameters:[[t('Sail','乗る'),t('Wait','待つ')],-2,0,2,0]}];
 for(let i=0;i<2;i++)pick.push({code:402,indent:0,parameters:[i,pick[0].parameters[0][i]]},{...end,indent:1});
 pick.push({code:404,indent:0,parameters:[]});
 const decks=[null];
 function event(name,...msg){
   const id=decks.length;decks.push({id,name,x:id,y:2,pages:[{list:[...msg.flat(),end]}]})
 }
 event(pt,talk(capt,first),pick,talk(capt,t(['Bring \\I[42] the brass key to the \\C[3]eastern lookout\\C[0] before dusk.','I will wait here.'],['\\I[42] 真鍮の鍵を日が暮れる前に\\C[3]東の見張り台\\C[0]まで届けてね。','ここで待ってる。'])));
 event(t('Pier','船着場'),talk(boy,t(['\\N[1] is on the passenger list for the night crossing.','Only \\V[2] seats left.'],['\\N[1]の名前が最終便の乗船名簿に書かれているよ。','あと\\V[2]人だ。'])),talk(boy,t(['The signal bell will ring twice when the channel is clear.'],['航路の安全が確認できたら、合図の鐘を二度鳴らします。'])));
 event(t('Radio','無線室'),talk(capt,t(['\\FS[36]Stay ashore!'],['\\FS[36]岸を離れるな！'])),talk('',t(['The radio falls silent.'],['無線が途切れた。']),'')); 
 event(t('Logbook','航海日誌'),talk(boy,['「島に着いたら、まず昔の灯台の下にある古い船小屋を調べて。','地図も忘れずにね。」']),talk('',t(['A beam of yellow light sweeps across the shore.'],['黄色い光が岸辺をなぞっていく。']),''));
 const common=[null,{id:1,name:t('Ticket','切符'),list:[...talk('',t(['Fare to the north shore: \\V[7]\\G'],['北岸までの運賃は\\V[7]\\Gです。']),''),end]}];
 return [readData('Map012.json',JSON.stringify({events:decks},null,2)),readData('CommonEvents.json',JSON.stringify(common))]
}
// Draw an original lighthouse keeper mascot in the practice windows only.
function portrait(c,x,y,d,guest){
 c.save();c.translate(x,y);c.scale(d/32,d/32);
 const r=(l,t,w,h,f)=>{c.fillStyle=f;c.fillRect(l,t,w,h)};
 const navy='#102534',gold='#ffc564',hair=guest?'#8d5344':'#473d4b',skin='#ffe1bc',sea='#269b99',rust='#e5754a';
 r(0,0,32,32,'#20485a');r(0,0,32,20,'#346173');
 for(let i=0;i<8;i++)r(i*5-2,2+(i*7)%16,1,1,'#f7daa0');
 r(0,18,11,1,'#73b6b1');r(26,19,6,1,'#ecc47b');r(0,21,32,1,'#55959b');
 for(let i=0;i<5;i++)r(6-i,26+i,20+i*2,6,navy);
 r(6,26,20,6,guest?rust:sea);r(4,29,4,3,'#45727c');r(25,29,3,3,'#45727c');
 r(12,24,9,5,skin);r(8,25,15,3,navy);r(8,26,14,3,guest?sea:rust);r(10,29,4,3,gold);
 r(7,9,17,14,navy);r(6,12,18,10,hair);r(9,11,16,11,skin);r(10,21,13,3,skin);
 r(9,11,3,7,hair);r(7,15,4,5,skin);r(7,15,2,2,'#d28369');r(9,20,2,3,hair);
 r(13,15,3,1,hair);r(21,15,4,1,hair);r(15,17,2,3,navy);r(22,17,2,3,navy);r(12,20,3,1,'#e68c71');r(18,22,3,1,hair);r(21,21,1,1,hair);
 r(9,4,13,8,navy);r(7,6,17,6,guest?rust:gold);r(8,5,14,2,guest?rust:gold);
 r(5,10,21,4,navy);r(5,10,21,2,guest?gold:sea);r(14,12,14,2,navy);r(18,6,4,4,navy);r(19,7,2,2,'#ffffd3');
 c.restore()
}
