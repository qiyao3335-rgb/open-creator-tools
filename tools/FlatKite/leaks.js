// Simulate short horizontal and vertical seals. A candidate must separate an edge
// flood from a second pocket that was previously connected to that edge.
function leaks(g){
  const {ids,w,h,ink}=g,n=w*h;
  if(!g.wall||g.ext<10)return [];
  const maps=new Uint8Array(n),bits=new Uint8Array(n),stack=new Uint32Array(n);
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
    if(ids[i]!==-1)continue;
    function probe(step,len,shift){
      if(len<2||ids[i+step]!==0)return;
      for(let j=2;j<=4&&j<=len;j++){
        if(ids[i+j*step]<0){
          for(let k=1;k<j;k++)maps[i+k*step]=1;
          bits[i+step]|=(j-1)<<shift;return
        }
        if(ids[i+j*step]!==0)return
      }
    }
    probe(1,w-1-x,0);probe(w,h-1-y,2)
  }
  let top=0;
  function put(i){if(!ids[i]&&!maps[i]){maps[i]=2;stack[top++]=i}}
  for(let x=0;x<w;x++){put(x);put(n-w+x)}
  for(let y=0;y<h;y++){put(w*y);put(w*y+w-1)}
  function flood(){
    for(let j=0;j<top;j++){
      const i=stack[j];if(i>=w)put(i-w);if(i+w<n)put(i+w);if(i%w)put(i-1);if(i%w!==w-1)put(i+1)
    }
  }
  flood();
  for(let i=0;i<n;i++)if(!ids[i]&&!maps[i]){
    top=0;put(i);flood();if(top>=12)for(let j=0;j<top;j++)maps[stack[j]]=3
  }
  const gaps=[];
  function side(i,delta){
    let value=0;
    for(let j=1;j<=15;j++){
      const z=i+j*delta;
      if(z<0||z>=n||Math.abs(delta)===1&&Math.floor(z/w)!==Math.floor(i/w))return 2;
      if(ids[z])return 0;
      value=maps[z];if(value!==1)return value;
    }
    return 0
  }
  for(let i=0;i<n&&gaps.length<128;i++)if(bits[i]){
    for(let axis=0;axis<2;axis++){
      const count=(bits[i]>>(axis*2))&3;if(!count)continue;
      const step=axis?w:1,perp=axis?1:w;
      let outside=false,trap=false;
      for(let j=0;j<count;j++)for(const sign of [-1,1]){
        const d=side(i+j*step,sign*perp);outside||=d===2;trap||=d===3
      }
      if(!outside||!trap)continue;
      const x=i%w,y=Math.floor(i/w);
      const line=[i,i+(count-1)*step,ink[i-step]];
      const same=gaps.find(v=>v.step===step&&v.count===count&&v.lines.length<12&&
         (axis?v.y===y&&v.x+v.lines.length===x:v.x===x&&v.y+v.lines.length===y));
      if(same)same.lines.push(line);else gaps.push({x,y,step,count,line,lines:[line]})
    }
  }
  return gaps
}
if(typeof module!=='undefined')module.exports=leaks;
