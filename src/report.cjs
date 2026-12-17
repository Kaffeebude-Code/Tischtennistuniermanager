const fs=require('node:fs'),path=require('node:path')
const {PDFDocument,rgb}=require('pdf-lib')
const fontkit=require('@pdf-lib/fontkit')
module.exports=async({title,rows})=>{
 const doc=await PDFDocument.create()
 doc.registerFontkit(fontkit)
 doc.setTitle(title+' – Endstand')
 // PDF readers may ignore the byteOffset of a pooled Node Buffer.
 const asset=f=>Uint8Array.from(fs.readFileSync(path.join(__dirname,f)))
 let logo
 try { logo=await doc.embedPng(asset('web/logo.png')) }
 catch (err) { console.warn('Vereinswappen nicht lesbar',err.message) }
 const reg=await doc.embedFont(asset('fonts/DejaVuSans.ttf'),{subset:true})
 const bold=await doc.embedFont(asset('fonts/DejaVuSans-Bold.ttf'),{subset:true})
 const ink=rgb(.05,.23,.19),green=rgb(0,.39,.27),mint=rgb(.91,.97,.94),gray=rgb(.29,.41,.37),white=rgb(1,1,1)
 const count=rows[0].scores.length, capacity=10
 const fmt=n=>n.toLocaleString('de-DE',{maximumFractionDigits:8})
 const line=(page,str,x,y,max,size,font=reg,color=ink,right=false)=>{
   str=String(str)
   const w=font.widthOfTextAtSize(str,size)
   if(w>max)size*=max/w
   page.drawText(str,{x:right?x-font.widthOfTextAtSize(str,size):x,y,size,font,color})
 }
 const per=16, chunks=Math.ceil(count/capacity)
 for(let block=0;block<chunks;block++){
  const start=block*capacity,end=Math.min(count,start+capacity),width=Math.min(62,382/(end-start))
  for(let offset=0;offset<rows.length;offset+=per){
   const page=doc.addPage([842,595])
   const put=(...args)=>line(page,...args)
   const rect=(y,h,color)=>page.drawRectangle({x:34,y,width:774,height:h,color})
   if(logo)page.drawImage(logo,{x:32,y:510,width:62,height:62})
   put('TTV GRÜN-WEISS SCHULTENDORF E. V.',103,551,415,9,bold,green)
   put(title,102,519,494,23,bold)
   put('Endstand',805,545,175,18,bold,green,true)
   put(rows.length+' Teilnehmer  ·  '+count+(count===1?' Runde':' Runden'),805,521,198,10,reg,gray,true)
   rect(473,27,green)
   put('Platz',46,483,40,9,bold,white)
   put('Name',91,483,180,9,bold,white)
   put('TTR',316,483,40,9,bold,white,true)
   for(let j=start;j<end;j++)put('R'+(j+1),706-width*(end-1-j),483,width-4,9,bold,white,true)
   put('Gesamt',795,483,75,9,bold,white,true)
   rows.slice(offset,offset+per).forEach(({name,ttr,total,scores,lot},i)=>{
    const y=448-25*i,k=i+offset
    if(!k||k%2===0)rect(y,25,!k?mint:rgb(.965,.978,.972))
    if(!k)page.drawRectangle({x:34,y,width:4,height:25,color:rgb(1,.57,.25)})
    put(String(k+1)+(lot?' *':''),48,y+8,33,10,bold,green)
    put(name,91,y+8,179,10,k<3?bold:reg)
    put(ttr,316,y+8,39,9,reg,gray,true)
    for(let j=start;j<end;j++)put(fmt(scores[j]),706-width*(end-1-j),y+8,width-6,9,reg,ink,true)
    put(fmt(total),795,y+8,75,11,bold,green,true)
   })
   rect(57,1,green)
   if(rows.slice(offset,offset+per).some(r=>r.lot))put('* Losentscheid bei Punktgleichheit',34,18,500,9,bold,green)
   put(chunks===1?'R = Rundenpunkte':'Runden '+(start+1)+'–'+end+' von '+count+'   ·   Gesamtpunkte über alle Runden',34,35,600,9,reg,gray)
   put('Seite '+doc.getPageCount()+' / '+(chunks*Math.ceil(rows.length/per)),808,35,118,9,bold,green,true)
  }
 }
 return doc.save()
}
