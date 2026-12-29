'use strict';
const Pixels=(()=>{
const fail=(code,info='')=>{throw Object.assign(new Error(code+(info!==''?' · '+String(info).slice(0,75):'')),{code,info})};
const need=(x,c,i)=>{if(!x)fail(c,i)};
const PNG=Uint8Array.of(137,80,78,71,13,10,26,10);
const concat=items=>{const b=new Uint8Array(items.reduce((n,a)=>n+a.length,0));let pos=0;for(const a of items){b.set(a,pos);pos+=a.length}return b};
const num=n=>Uint8Array.of(n>>>24,n>>>16,n>>>8,n);
function chunk(type,content){const b=concat([new TextEncoder().encode(type),content]);return concat([num(content.length),b,num(crc32(b))])}
async function compress(bytes,decompress,n){
 const stream=decompress?new DecompressionStream('deflate'):new CompressionStream('deflate');
 const reader=new Blob([bytes]).stream().pipeThrough(stream).getReader(),parts=[];let total=0;
 try{
  for(;;){const {value,done}=await reader.read();if(done)break;
    total+=value.length;need(!decompress||total<=n,'pngData');parts.push(value)
  }
  need(!decompress||total===n,'pngData');return concat(parts)
 }catch{try{await reader.cancel()}catch{}fail('pngData')}
}
async function encode({w,h,rgba}){
 need(w>0&&h>0&&w*h*4===rgba.length,'pngSize');
 const rows=new Uint8Array((w*4+1)*h);
 for(let i=0;i<h;i++)rows.set(rgba.subarray(i*w*4,(i+1)*w*4),1+i*(w*4+1));
 return concat([PNG,chunk('IHDR',concat([num(w),num(h),Uint8Array.of(8,6,0,0,0)])),chunk('IDAT',await compress(rows,false)),chunk('IEND',new Uint8Array())])
}
function paeth(a,b,c){
 const p=a+b-c,l=Math.abs(p-a),u=Math.abs(p-b),d=Math.abs(p-c);
 return l<=u&&l<=d?a:u<=d?b:c
}
async function decode(b,W,H){
 need(b instanceof Uint8Array&&b.length>32&&PNG.every((x,i)=>x===b[i]),'pngSig');
 const data=new DataView(b.buffer,b.byteOffset,b.byteLength),blocks=[];
 let pal,alpha,w,h,ch,type,i=8,end=false,depth,closed=false;
 while(i+12<=b.length){
  const n=data.getUint32(i);need(n<=b.length-i-12&&blocks.length<16384,'pngData');
  const k=String.fromCharCode(...b.subarray(i+4,i+8)),p=i+8,q=p+n,a=b.subarray(p,q);
  need(crc32(b,i+4,q)===data.getUint32(q),'pngCRC');need(w||k==='IHDR','pngSig');
  if(blocks.length&&k!=='IDAT')closed=true;
  if(k==='IHDR'){
    need(n===13&&!w,'pngSig');w=data.getUint32(p);h=data.getUint32(p+4);depth=a[8];type=a[9];
    need(w>0&&h>0&&w<=4096&&h<=4096&&w*h<=16777216&&(!W||W===w)&&(!H||H===h),'pngSize',w+'×'+h);
    ch=({0:1,2:3,3:1,4:2,6:4})[type];
    need(ch&&(depth===8||(type===3&&[1,2,4].includes(depth)))&&a[10]===0&&a[11]===0&&a[12]===0,'pngType')
  }else if(k==='PLTE'){need(!pal&&!blocks.length&&!alpha&&type!==0&&type!==4&&n>0&&n%3===0&&n<=768&&(type!==3||n<=3*(1<<depth)),'pngType');pal=a}
  else if(k==='tRNS'){need(!alpha&&!blocks.length&&((type===0&&n===2&&!a[0])||(type===2&&n===6&&!a[0]&&!a[2]&&!a[4])||(type===3&&pal&&n<=pal.length/3)),'pngType');alpha=a}
  else if(k==='IDAT'){need(!closed&&(type!==3||pal),'pngData');blocks.push(a)}
  else if(k==='IEND'){need(!n&&q+4===b.length,'pngData');end=true;break}
  else need(k!=='acTL'&&k[0]>='a'&&k[0]<='z','pngType',k);
  i=q+4
 }
 need(end&&blocks.length&&(type!==3||pal),'pngData');
 const stride=Math.ceil(w*ch*depth/8),src=await compress(concat(blocks),true,(stride+1)*h);
 const rgba=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++){
  const pos=y*(stride+1),f=src[pos];need(f<=4,'pngData');
  for(let x=0;x<stride;x++){
   const j=pos+1+x,l=x>=ch?src[j-ch]:0,u=y?src[j-1-stride]:0,d=y&&x>=ch?src[j-1-stride-ch]:0;
   if(f)src[j]+=f===1?l:f===2?u:f===3?(l+u)>>>1:paeth(l,u,d)
  }
  if(type===6){rgba.set(src.subarray(pos+1,pos+1+stride),y*w*4);continue}
  for(let x=0;x<w;x++){
   const at=(y*w+x)*4,k=pos+1+Math.floor(x*ch*depth/8),v=src[k];let r=v,g=v,b=v,a=255;
   if(type===3){
    const id=(v>>>(8-depth-((x*depth)%8)))&((1<<depth)-1);need(id*3+2<pal.length,'pngData');
    r=pal[id*3];g=pal[id*3+1];b=pal[id*3+2];a=alpha?.[id]??255
   }else if(type===2){g=src[k+1];b=src[k+2];if(alpha&&!alpha[0]&&!alpha[2]&&!alpha[4]&&alpha[1]===r&&alpha[3]===g&&alpha[5]===b)a=0}
   else if(type===4)a=src[k+1];else if(alpha&&!alpha[0]&&alpha[1]===v)a=0;
   rgba[at]=r;rgba[at+1]=g;rgba[at+2]=b;rgba[at+3]=a
  }
 }
 return {w,h,rgba}
}
function crop({rgba,w,h},x,y,width,height){
 need(x>=0&&y>=0&&x+width<=w&&y+height<=h,'bbox');
 const out=new Uint8Array(width*height*4);
 for(let i=0;i<height;i++){const f=((y+i)*w+x)*4;out.set(rgba.subarray(f,f+width*4),i*width*4)}
 return out
}
function blit(dest,src,x,y){
 need(x>=0&&y>=0&&x+src.w<=dest.w&&y+src.h<=dest.h,'bbox');
 for(let i=0;i<src.h;i++)dest.rgba.set(src.rgba.subarray(i*src.w*4,(i+1)*src.w*4),((i+y)*dest.w+x)*4)
}
const ink=a=>{for(let i=3;i<a.length;i+=4)if(a[i])return true;return false};
return {need,fail,encode,decode,blit,crop,ink,concat}
})();

