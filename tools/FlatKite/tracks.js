// The preview always uses the real solver. Only Apply commits the complete draft.
function trackDialog(base,inputs,current){
  const panel=$('tracking');
  let state=base,idx=Math.max(1,current),left=-1,right=-1,pickA,pickB;
  function nextFlag(){
    if(twin()&&!focused())return twin();
    return state.twins.find(f=>f.i>idx)||state.twins[0]
  }
  const graph=()=>[state.graphs[idx-1],state.graphs[idx]];
  const twin=()=>state.twins.find(v=>v.i===idx);
  function focused(){
    const f=twin();
    return f&&((f.a===left&&f.x===right)||(f.b===left&&f.y===right))?f:null
  }
  const colors=(list,j)=>list[j].c===null?'?':safeColor(list[j].c);
  const signature=edit=>JSON.stringify(edit.map(e=>[!!e.cut,e.links||[]]));
  const before=signature(base.edit);
  function showBoard(side,g,row,selected,alt){
    const canvas=$('tr'+side),menu=$('trChoose'+side);
    const pix=pixelsFor(g,row,'composite');
    for(let p=0;p<pix.length;p++){
      const j=g.ids[p]-1;
      if(j<0)continue;
      const stripe=(p%g.w+Math.floor(p/g.w))%9;
      if(row[j].c===null)pix[p]=stripe<4?0xFF9C7AFF:0xFFF0BDFF
    }
    canvas.width=g.w;canvas.height=g.h;canvas.style.width='min(100%, '+(g.w/g.h*38)+'vh)';
    const ctx=canvas.getContext('2d');ctx.putImageData(new ImageData(toRGBA(pix),g.w,g.h),0,0);
    const u=Math.max(1,Math.min(g.w,g.h)/260);
    function mark(j,secondary){
      const r=g.regs[j];if(!r)return;
      const d=2*u;
      ctx.save();ctx.setLineDash(secondary?[3*u,2*u]:[]);
      ctx.lineWidth=3*u;ctx.strokeStyle='#161c36';
      ctx.strokeRect(r.x0-d,r.y0-d,r.w+2*d,r.h+2*d);
      ctx.lineWidth=1.4*u;ctx.strokeStyle=secondary?'#fff1c2':side==='A'?'#70ffd2':'#ff9772';
      ctx.strokeRect(r.x0-d,r.y0-d,r.w+2*d,r.h+2*d);
      ctx.restore()
    }
    if(alt!==selected)mark(alt,true);
    mark(selected,false);
    const items=[node('option','—')];items[0].value=-1;
    g.regs.forEach((r,j)=>{
      const o=node('option','#'+r.id+'  ·  '+colors(row,j)+'  ·  '+r.s+' px');o.value=j;
      items.push(o)
    });
    menu.replaceChildren(...items);menu.value=selected;menu.disabled=!row.length
  }
  function countChanges(){
    let changed=0;
    for(let i=0;i<inputs.length;i++)for(let j=0;j<base.rows[i].length;j++)
      if(base.rows[i][j].c!==state.rows[i][j].c)changed++;
    return changed
  }
  function refresh(){
    const [a,b]=graph(),e=state.edit[idx],flag=focused(),join=state.joins[idx-1];
    const link=join.right[left],back=join.left[right],isPair=link&&link.best===right;
    const linked=isPair&&link.manual;
    $('trJump').replaceChildren(...inputs.slice(1).map((_,j)=>{
      const f=state.edit[j+1],o=node('option',pad(j)+' → '+pad(j+1)+(f.cut?'  Ⅱ':f.links?.length?'  ⇄':'')+(state.twins.some(v=>v.i===j+1&&v.hint)?'  !':''));
      o.value=j+1;return o
    }));
    $('trJump').value=idx;
    $('trPrev').disabled=idx===1;$('trNext').disabled=idx===inputs.length-1;
    put('trLabelA',pad(idx-1));put('trLabelB',pad(idx));
    showBoard('A',a,state.rows[idx-1],left,flag&&(flag.a===left?flag.b:flag.a));
    showBoard('B',b,state.rows[idx],right,flag&&(flag.x===right?flag.y:flag.x));
    const candidate=nextFlag(),hint=state.twins.find(v=>v.hint&&v!==flag);
    put('trTwin',t('findTwin')+'  ·  '+state.twins.length);
    $('trGo').hidden=!hint;
    if(hint)put('trGo',t('jumpMotion')+' → '+pad(hint.i));
    $('trMotion').hidden=!flag?.hint;
    if(flag?.hint)put('trMotion',t('moveNote')+'   '+flag.hint.same+' → '+flag.hint.swap+' px');
    $('trTwin').disabled=!candidate||candidate===flag;
    put('trNote',e.cut?t('cutNote'):t('pairNote'));
    $('trPair').hidden=!flag;$('trQuestion').hidden=!flag;
    if(flag)put('trQuestion',t('twinAsk')+'   #'+(flag.a+1)+' → #'+(flag.x+1)+'    /    #'+(flag.b+1)+' → #'+(flag.y+1));
    $('trSet').disabled=!!(e.cut||left<0||right<0||linked);
    $('trRemove').disabled=!link?.manual;
    $('trClear').disabled=!e.links?.length;
    $('trBreak').classList.toggle('on',!!e.cut);
    put('trBreak',t(e.cut?'reconnect':'pauseLink'));
    const status=e.cut?'paused':linked?'linked':isPair&&link.safe?'guessPair':(link?.manual||back?.manual)?'replaceLink':'draftPair';
    put('trStatus',t(status)+'   ·   '+t('savedPairs')+' '+(e.links?.length||0));
    const changed=countChanges(),miss=tally(state.rows).missing;
    put('trImpact',changed+' '+t('colorChanges')+'   ·   '+miss+' '+t('remaining'));
    $('trApply').disabled=before===signature(state.edit)
  }
  function jump(i){
    idx=i;const [a,b]=graph(),flag=twin();
    const first=state.edit[idx].links?.[0];
    left=flag?.a??(first?a.ids[first[0]]-1:a.regs.length?0:-1);
    right=state.joins[idx-1].right[left]?.best??-1;
    pickA=a.regs[left]?.at;pickB=b.regs[right]?.at;
    refresh()
  }
  function choose(side,j,p){
    const [a,b]=graph();
    if(side==='A'){
      left=j;pickA=p??a.regs[j]?.at;
      right=state.joins[idx-1].right[j]?.best??-1;
      pickB=b.regs[right]?.at
    }else{
      right=j;pickB=p??b.regs[j]?.at
    }
    refresh()
  }
  function change(action){
    const edits=structuredClone(state.edit),e=edits[idx],[a,b]=graph();
    action(e,a,b);
    if(!e.links?.length)delete e.links;
    state=solve(inputs,edits,state);refresh()
  }
  function order(swap){
    const f=focused();if(!f)return;
    left=f.a;right=swap?f.y:f.x;
    change((e,a,b)=>{
      pickA=a.regs[left].at;pickB=b.regs[right].at;
      addLink(e,a,b,pickA,pickB);
      addLink(e,a,b,a.regs[f.b].at,b.regs[swap?f.x:f.y].at)
    })
  }
  for(const side of ['A','B']){
    const menu=$('trChoose'+side);
    menu.onchange=()=>choose(side,Number(menu.value));
    $('tr'+side).onclick=ev=>{
      const g=graph()[side==='A'?0:1],[x,y]=position(ev.currentTarget,ev),p=x+y*g.w,j=g.ids[p]-1;
      if(j<0){put('trStatus',t('onWall'));return}
      choose(side,j,p)
    }
  }
  $('trSet').onclick=()=>change((e,a,b)=>addLink(e,a,b,pickA,pickB));
  $('trRemove').onclick=()=>change((e,a)=>e.links=e.links.filter(([p])=>a.ids[p]!==left+1));
  $('trClear').onclick=()=>{change(e=>delete e.links);jump(idx)};
  $('trBreak').onclick=()=>{change(e=>{if(e.cut)delete e.cut;else e.cut=true});jump(idx)};
  $('trSame').onclick=()=>order(false);
  $('trSwap').onclick=()=>order(true);
  $('trGo').onclick=()=>{const v=state.twins.find(v=>v.hint&&v!==focused());if(v)jump(v.i)};
  $('trTwin').onclick=()=>{const v=nextFlag();if(v)jump(v.i)};
  $('trJump').onchange=()=>jump(Number($('trJump').value));
  $('trPrev').onclick=()=>jump(idx-1);
  $('trNext').onclick=()=>jump(idx+1);
  $('trCancel').onclick=()=>panel.close('cancel');
  $('trApply').onclick=()=>panel.close('apply');
  panel.returnValue='cancel';jump(idx);panel.showModal();
  return new Promise(resolve=>{
    panel.onclose=()=>{
      const out=panel.returnValue==='apply'?{edit:state.edit,i:idx}:null;
      panel.onclose=null;
      for(const elem of panel.querySelectorAll('button,select,canvas'))elem.onclick=elem.onchange=null;
      for(const id of ['trA','trB'])$(id).width=1;
      resolve(out)
    }
  })
}
