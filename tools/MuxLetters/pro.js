let job=0
function msg(s=''){$('problem').hidden=!s;$('problem').textContent=s}
const lock=on=>{for(const k of ['scriptIn','aIn','bIn','run'])$(k).disabled=on}
function cancel(){job++;busy=false;lock(false);$('choose').close()}
$('open').onclick=()=>{if(!busy){msg();$('choose').showModal()}}
$('cancel').onclick=cancel
$('choose').oncancel=e=>{if(e.target===$('choose')){e.preventDefault();cancel()}}
$('run').onclick=async()=>{
 if(busy)return
 const script=$('scriptIn').files[0],a=Array.from($('aIn').files),b=Array.from($('bIn').files)
 if(!script||!/\.ass$/i.test(script.name)||!a.length||!b.length){msg(L('Select an ASS script and two font sets.','ASS ファイルと 2 組のフォントを指定してください。'));return}
 const id=++job,stop=()=>id!==job;lock(true);busy=true
 let step='ASS'
 try{
  msg(L('Reading the script…','字幕を読み込み中…'));Intake.need(script.size<=2097152,'size')
  const doc=Cues.parse(Intake.readText(await script.arrayBuffer()))
  if(stop())return
  async function load(name,files){
   step=name;msg(name+' · '+L('Reading fonts…','フォントを読み込み中…'))
   const v=await Intake.pack(files,stop);Intake.need(!stop(),'stop');return v
  }
  const aPack=await load('A',a),bPack=await load('B',b);step='A/B'
  if(stop())return
  const result=Proof.compare(doc,aPack,bPack);openData(result,false,script.name);$('choose').close()
 }catch(e){
  if(stop())return
  const why={
   collection:'Invalid TTC / OTC directory or shared table.|TTC・OTC の構造または共有テーブルが不正です。',faces:'Use up to 128 faces in each set, including all collection members.|各組の書体数はコレクション内も含めて 128 までです。',size:'File or font set too large or empty.|空ファイルまたは上限超過です。',count:'Select 1–128 files.|1～128 ファイルを選択してください。',kind:'Choose one MKV / MKS or separate TTF / OTF / TTC / OTC files.|MKV・MKS 1 本または TTF・OTF・TTC・OTC を選択してください。',utf8:'UTF-8 required.|UTF-8 で保存してください。',style:'Check style names, resets and Bold / Italic flags.|スタイル名・リセット・太字や斜体を確認してください。',fields:'Check Format columns and dialogue fields.|Format と台詞の各項目を確認してください。',tag:'Malformed override tag.|行内タグを確認してください。',time:'Invalid ASS timestamp.|字幕の時刻を確認してください。',script:'Use a UTF-8 V4+ ASS script with dialogue and styles.|台詞とスタイルを含む UTF-8 の ASS V4+ を使用してください。',limit:'Input limit exceeded. See Guide.txt.|上限超過。Guide.txt を確認してください。',mkv:'Cannot read this Matroska structure.|この Matroska 構造には対応していません。',unknownSize:'Unknown-size element. Use a finalized MKV or loose fonts.|長さが不明な要素があります。完成版 MKV または単体のフォントを選択してください。',variable:'Variable fonts unsupported.|可変フォントには対応していません。',empty:'No text runs in dialogue.|照合対象の台詞がありません。'
  }
  const fallback=L('Cannot check this file. Use static Unicode TTF / OTF / TTC / OTC fonts.','確認できません。静的な Unicode TTF・OTF・TTC・OTC をお使いください。')
  msg(step+' · '+(Object.hasOwn(why,e.message)?str(why[e.message]):fallback)+' '+L('Previous view kept.','前の結果を保持しました。'))
 }finally{if(!stop()){busy=false;lock(false)}}
}
