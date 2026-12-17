const fs=require('fs'),{PNG}=require('pngjs')
const image=PNG.sync.read(fs.readFileSync('assets/wappen.png'))
// Downsample premultiplied RGBA for native icon sizes.
function sized(n){
 const data=Buffer.alloc(n*n*4),k=image.width/n
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const sum=[0,0,0],x0=x*k,y0=y*k,x1=(x+1)*k,y1=(y+1)*k
  let a=0
  for(let j=Math.floor(y0);j<Math.ceil(y1);j++)for(let i=Math.floor(x0);i<Math.ceil(x1);i++){
   const ix=(j*image.width+i)*4
   const w=(Math.min(x1,i+1)-Math.max(x0,i))*(Math.min(y1,j+1)-Math.max(y0,j))*image.data[ix+3]
   a+=w
   for(let c=0;c<3;c++)sum[c]+=image.data[ix+c]*w
  }
  for(let c=0;c<3;c++)data[(y*n+x)*4+c]=a?Math.round(sum[c]/a):0
  data[(y*n+x)*4+3]=Math.round(a/(k*k))
 }
 return PNG.sync.write({width:n,height:n,data})
}
const pics=[16,32,64,128,256,512,1024].map(sized)
fs.writeFileSync('app/web/logo.png',pics[5])

const ico=Buffer.alloc(86)
ico.writeUInt16LE(1,2);ico.writeUInt16LE(5,4)
let pos=ico.length
for(let i=0;i<5;i++){
 const j=6+16*i
 ico[j]=ico[j+1]=16<<i
 ico.writeUInt16LE(1,j+4);ico.writeUInt16LE(32,j+6)
 ico.writeUInt32LE(pics[i].length,j+8);ico.writeUInt32LE(pos,j+12)
 pos+=pics[i].length
}
fs.writeFileSync('build/club.ico',Buffer.concat([ico,...pics.slice(0,5)]))
const join=(id,buf)=>{const head=Buffer.alloc(8);head.write(id);head.writeUInt32BE(buf.length+8,4);return Buffer.concat([head,buf])}
fs.writeFileSync('build/club.icns',join('icns',Buffer.concat(['icp4','icp5','icp6','ic07','ic08','ic09','ic10'].map((id,i)=>join(id,pics[i])))))
