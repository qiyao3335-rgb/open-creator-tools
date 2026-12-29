// The unmodified Japanese feature table from BudouX is bundled as data.
// Copyright Google LLC. Apache-2.0. See NOTICE.txt and Apache-2.0.txt.
// Our own scorer soft-ranks permitted breaks. Controls have no glyph,
// icons and names use one placeholder each, and line length remains binding.
const totalWeights=Object.values(weights).reduce((v,d)=>v+Object.values(d).reduce((s,a)=>s+a,0),0);
function natural(chars,i){
 let score=-totalWeights;
 for(const [order,count,start] of [[1,6,-3],[2,3,-2],[3,4,-3]]){
   for(let j=0;j<count;j++){
     const a=i+start+j,b=a+order;
     if(a<0||b>chars.length)continue;
     const table=weights[['','UW','BW','TW'][order]+(j+1)];
     score+=2*(table[chars.slice(a,b).join('')]||0)
   }
 }
 return score>0
}
function cadence(tokens,cuts){
 const chars=[],offsets=[0];
 for(const token of tokens){chars.push(...Array.from(token.ink));offsets.push(chars.length)}
 return cuts.map(end=>{
   const i=offsets[end];
   if(!i||i===chars.length)return 0;
   if(/[。！？、」』]/.test(chars[i-1]))return 0;
   if(!jpPart.test(chars[i-1])&&!jpPart.test(chars[i]))return 0;
   return natural(chars,i)?.055:.36
 })
}
