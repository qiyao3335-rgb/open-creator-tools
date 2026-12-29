'use strict';
// Rank tiny equal shifts of both boundaries. No increase in the raw step on either channel.
const Seam=(()=>{
 function measure(channels,a,b){
  const steps=[];let score=0;
  for(const x of channels){
   const y=x[a]-x[b-1],before=x[b-1]-x[b-2],after=x[a+1]-x[a];
   steps.push(Math.abs(y));
   const bend=Math.abs(y-before)+Math.abs(after-y);
   score=Math.max(score,Math.abs(y)+.25*bend)
  }
  return {score,steps,step:Math.max(...steps)}
 }
 function find(channels,rate,pair,ms=5){
  if(!channels.length||!channels.every(ch=>ch.length===channels[0].length))return null;
  const [a,b]=pair,n=channels[0].length;
  if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b>n||b-a<4||![1,5,10,25].includes(ms))return null;
  const reach=Math.round(ms*rate/1000),base=measure(channels,a,b);
  let best=base.score,winner=null;
  for(let d=1;d<=reach;d++)for(const sign of [-1,1]){
   const k=sign*d;
   if(a+k<0||b+k>n)continue;
   const cand=measure(channels,a+k,b+k);
   if(cand.step>=base.step||cand.steps.some((step,i)=>step>base.steps[i]))continue;
   const score=cand.score+base.score*.06*(d/reach);
   if(score+1e-9<best){
    best=score;winner={delta:k,range:[a+k,b+k],old:base.step,now:cand.step}
   }
  }
  return winner
 }
 return {find,measure}
})();

