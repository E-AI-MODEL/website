import {BarcodeFormat,BinaryBitmap,DecodeHintType,HybridBinarizer,MultiFormatReader,RGBLuminanceSource} from '@zxing/library';

const allowed = [BarcodeFormat.EAN_13,BarcodeFormat.EAN_8,BarcodeFormat.UPC_A];
export function validPrintedGtin(s) {
  if(typeof s!=='string'||! /^(?:\d{8}|\d{12}|\d{13})$/.test(s)) return false;
  return [...s].reverse().reduce((a,c,i)=>a+Number(c)*(i%2?3:1),0)%10===0;
}
const decode = (pixels,w,h) => {
  const hints=new Map([[DecodeHintType.POSSIBLE_FORMATS,allowed],[DecodeHintType.TRY_HARDER,true]]);
  const reader=new MultiFormatReader();reader.setHints(hints);
  const gray=new Uint8ClampedArray(w*h);
  for(let i=0;i<gray.length;i++){
    const j=i*4;gray[i]=(pixels[j]*77+pixels[j+1]*150+pixels[j+2]*29)>>8;
  }
  try {
    const result=reader.decodeWithState(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(gray,w,h))));
    return validPrintedGtin(result.getText()) ? result.getText() : null;
  } catch(e) { if(e?.name==='NotFoundException' || e?.getKind?.()==='NotFoundException') return null; throw e; }
};
export async function scanSelectedBarcode(photo, region={x:0,y:0,w:1,h:1}) {
  if(!(photo instanceof Blob)||photo.size>15000000||!['image/png','image/jpeg','image/webp'].includes(photo.type))
    return {status:'onleesbaar',gtin:null};
  const {x,y,w,h}=region;
  if(![x,y,w,h].every(Number.isFinite)||x<0||y<0||w<=0||h<=0||x+w>1||y+h>1)
    return {status:'onleesbaar',gtin:null};
  let bmp;
  try {
    bmp=await createImageBitmap(photo);
    const cropW=Math.floor(bmp.width*w), cropH=Math.floor(bmp.height*h);
    if(cropW<60||cropH<25) return {status:'onleesbaar',gtin:null};
    const scale=Math.min(1,1400/Math.max(cropW,cropH)), outW=Math.floor(cropW*scale),outH=Math.floor(cropH*scale);
    const canvas=new OffscreenCanvas(outW,outH), ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='#fff';ctx.fillRect(0,0,outW,outH);
    ctx.drawImage(bmp,Math.floor(bmp.width*x),Math.floor(bmp.height*y),cropW,cropH,0,0,outW,outH);
    const pix=ctx.getImageData(0,0,outW,outH).data;
    const gtin=decode(pix,outW,outH);
    return gtin?{status:'gelezen',gtin}:{status:'onleesbaar',gtin:null};
  } catch {return {status:'onleesbaar',gtin:null};}
  finally {bmp?.close();}
}
