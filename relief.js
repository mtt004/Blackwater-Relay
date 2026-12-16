import {shore,bounds,height,clamp} from './world.js'
const {left,right,top,bottom}=bounds
// Paint the relief in a single bitmap. A four-metre sample matches the
// terrain mesh. Previous north and west samples give an oblique hillshade.
export function relief(width,heightPx){
  const tile=document.createElement('canvas')
  tile.width=width/4;tile.height=heightPx/4
  const ctx=tile.getContext('2d'),pixels=ctx.createImageData(tile.width,tile.height)
  const column=new Float32Array(tile.width)
  let k=0
  for(let z=top;z<bottom;z+=4){
    let west=0,i=0
    for(let x=left;x<right;x+=4,i++){
      const d=shore(x,z),h=d>0?height(x,z,d):0
      const colour=d< -35?0x245365:d<0?0x347487:d<26?0xe2cd9f:h>18&&h%10<.8?0x728a7c:
        h>87?0xb3ab8b:h>55?0x92a080:h>35?0x819777:0x688975
      const light=d>26?clamp((h*2-west-column[i])*17,-28,31):0
      pixels.data[k++]=(colour>>16)+light
      pixels.data[k++]=((colour>>8)&255)+light
      pixels.data[k++]=(colour&255)+light
      pixels.data[k++]=255
      west=column[i]=h
    }
  }
  ctx.putImageData(pixels,0,0)
  return tile
}
