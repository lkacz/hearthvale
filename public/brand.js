// A lit gable beneath a constellation. The same mark is used in the map,
// browser tab and local pairing window, with a hand-pixelled small version.
const colours={
  '*':'#fff7ca','+':'#ffdf89','o':'#ffb84e','v':'#d87635','-':'#a7683a',
  '#':'#683b31','@':'#351f27'
}
const pixels=[
  '         +         ',
  '    +   +*+   +    ',
  '   +*+--***--+*+   ',
  '   -+   +*+   +-   ',
  '  -      +      -  ',
  '  -      @      -  ',
  ' +      @+@      + ',
  '+*+    @+*o@   +@*+',
  ' +    @+*+vo@  oo+ ',
  '     @+*+##vo@ oo  ',
  '    @+*+#@@#vo@o@  ',
  '   @+*+#@++@#vo@   ',
  '  @+*+#@v++v@#vo@  ',
  ' @+o+#@######@#vo@ ',
  '   @ov##***###v@   ',
  '   @ov##+*+###v@   ',
  '   @ov##+++###v@   ',
  '  @+oo#vooo###ov@  ',
  '   @@@@#####@@@@   '
]

export function drawMark(canvas,pixel=true){
  canvas.width=canvas.height=pixel?38:114
  const ctx=canvas.getContext('2d')
  if(pixel){
    pixels.forEach((row,y)=>[...row].forEach((key,x)=>{
      if(key===' ')return
      ctx.fillStyle=colours[key]
      ctx.fillRect(x*2,y*2,2,2)
    }))
    return
  }
  ctx.scale(3,3)
  const shape=(d,paint)=>{
    ctx.fillStyle=paint
    ctx.fill(new Path2D(d))
  }
  const roof=ctx.createLinearGradient(10,12,25,32)
  roof.addColorStop(0,'#fffae0')
  roof.addColorStop(.4,'#ffcf6a')
  roof.addColorStop(1,'#da7340')
  const night='#33272a'
  ctx.lineWidth=1.5
  ctx.strokeStyle='#d58c45'
  ctx.stroke(new Path2D('M3 15 9 5 19 4 29 5 35 15'))
  for(const [x,y] of [[3,15],[9,5],[29,5],[35,15]]){
    ctx.fillStyle='#ffdc85'
    ctx.beginPath()
    ctx.arc(x,y,2.4,0,Math.PI*2)
    ctx.fill()
  }
  shape('M19 0Q20 4 24 4Q20 5 19 9Q18 5 14 4Q18 4 19 0','#fffce4')
  shape('M28 22V14H31V25Z',roof)
  shape('M2 27 19 10 36 27H31V36H7V27Z',night)
  shape('M1 27 19 10 37 27 32 27 19 15 6 27Z',roof)
  shape('M7 28 10 25V34H14V36H6L7 34ZM31 28 28 25V34H24V36H32L31 34Z',roof)
  shape('M19 18 21.5 21 19 24 16.5 21Z','#ffba4b')
  shape('M15.5 36V29a3.5 3.5 0 017 0V36Z',roof)
  shape('M17 37V30a2 2 0 014 0V37Z','#fff4ba')
}
