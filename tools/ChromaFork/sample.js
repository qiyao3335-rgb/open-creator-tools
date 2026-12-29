// The messenger’s hat and feathers share two colors in the morning palette.
function practice(){
 const palettes=[
 ['Daybreak','302544','fff0b8','f7b052','d06150','8659ba','513665','73d5c0','fff0b8','f7b052','fdfaff'],
 ['Monsoon','2d2442','d4f7ff','76c6d0','ef596d','f95e65','9f3d65','ffcc52','ffca42','fa7648','fff7db'],
 ['Lilac','362442','ffe7fa','e786bd','f28c52','6ce4db','458bac','ef9bcb','b397ff','8054cb','fffaff']
 ]
 const art=[
 '.............##...........',
 '............#ss#..........',
 '..........##h##hh#........',
 '.........#hhwhhhhh#.......',
 '........#hhwhhhhhhh#......',
 '.......#hhhhhhhhhhhs#.....',
 '.......#sssssssss#####....',
 '......############hhh#....',
 '.....#g##cccccwcc####.....',
 '....#gg#tccccccccc#.......',
 '....###tcccccccc#c#.......',
 '......#tcccccccc#cc###....',
 '......#tccccccccccc#bb#...',
 '......#ttcccccccc#####....',
 '.....##tttccccccccc#......',
 '....#vv#############......',
 '...#vvv#vvvvvvvvvvv#......',
 '...####d###########.......',
 '......#tttccccccct#.......',
 '..###.#tttcccccctt#.......',
 '..#ct##tttttccctt#........',
 '...#cttttttttttt#.........',
 '....############..........',
 '........#b#..#b#..........',
 '........###..###..........']
 const wings=[
 ['..###.....','.#ccc###..','.#cwcccc#.','..#cccctt#','...#tttt#.', '....####..'],
 ['.........','....####.','..##cccc#','.#wwccct#','.#cccttt#','..######.'],
 ['..........','.....###..','....#ccc#.','...#ccct#.','..#wcct#..','..#ctt#...','...###....']]
 return palettes.map(([name,...pal])=>{
  const w=96,h=32,rgba=new Uint8Array(w*h*4)
  for(let i=0;i<3;i++){
   function layer(rows,x0,y0){
    rows.forEach((line,y)=>[...line].forEach((c,x)=>{
     if(c==='.')return
     put(rgba,(y+y0)*w+i*32+x+x0,parseInt(pal['#ctbvdghsw'.indexOf(c)]+'ff',16))
    }))
   }
   const y=[2,4,3][i];layer(art,3,y);layer(wings[i],6,y+16)
  }
  return {w,h,rgba,name}
 })
}
