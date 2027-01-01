const fs=require('fs'),path=require('path'),z=require('yauzl'),yazl=require('yazl'),assert=require('assert/strict')
const root='dist/'
const appVersion=require('../package.json').version
const appVersionParts=appVersion.split('.').map(Number)
const archZip=arch=>'build/electron-v45.8.1-'+arch+'.zip'
const opts={compressionLevel:9}
function load(arch){
 return new Promise((resolve,reject)=>z.open(archZip(arch),{lazyEntries:true},(e,zip)=>{
  if(e)return reject(e)
  const map=new Map()
  zip.on('error',reject)
  zip.on('entry',entry=>{
   const name=entry.fileName
   if(name.endsWith('/')||name.endsWith('default_app.asar'))return zip.readEntry()
   zip.openReadStream(entry,(err,stream)=>{
    if(err)return reject(err)
    const chunks=[]
    stream.on('data',c=>chunks.push(c)).on('error',reject).on('end',()=>{
     const data=Buffer.concat(chunks)
     assert.equal(require('buffer-crc32').unsigned(data),entry.crc32)
     map.set(name,{data,mode:(entry.externalFileAttributes>>>16)||0o100644})
     zip.readEntry()
    })
   })
  })
  zip.on('end',()=>resolve(map))
  zip.readEntry()
 }))
}
function merge(x,a){
 const align=n=>Math.ceil(n/16384)*16384
 assert.equal(x.readUInt32LE(4),0x1000007)
 assert.equal(a.readUInt32LE(4),0x100000c)
 const start=16384,next=align(start+x.length)
 const head=Buffer.alloc(start)
 head.writeUInt32BE(0xcafebabe,0);head.writeUInt32BE(2,4)
 for(const [bin,p,offset] of [[x,8,start],[a,28,next]]){
  head.writeUInt32BE(bin.readUInt32LE(4),p);head.writeUInt32BE(bin.readUInt32LE(8),p+4)
  head.writeUInt32BE(offset,p+8);head.writeUInt32BE(bin.length,p+12);head.writeUInt32BE(14,p+16)
 }
 return Buffer.concat([head,x,Buffer.alloc(next-start-x.length),a])
}
const allowed=new Set(require('./app-files.json'))
function files(out,prefix){
 for(const f of fs.readdirSync('app',{recursive:true})){
  if(!fs.statSync('app/'+f).isFile())continue
  const rel=f.replaceAll('\\','/')
  if(!allowed.has(rel))continue
  out.addFile('app/'+f,prefix+f.replaceAll('\\','/'),opts)
 }
}
async function windows(){
 const runtime=await load('win32-x64')
 const zip=new yazl.ZipFile()
 zip.outputStream.pipe(fs.createWriteStream('launcher/bundle.zip'))
 const direct=new yazl.ZipFile()
 direct.outputStream.pipe(fs.createWriteStream(root+'Neujahrsturnier-Windows-Direkt.zip'))
 // An empty folder selects the same portable storage as the launcher.
 // Never package a real Turnierdaten directory from the build machine.
 direct.addEmptyDirectory('Turnierdaten/')
 files(zip,'resources/app/')
 files(direct,'resources/app/')
 const R=await import('resedit')
 for(const [file,{data}] of runtime){
  if(file.startsWith('locales/')&&!/^locales\/(de|en-US)\.pak$/.test(file))continue
  if(file==='electron.exe'){
   const pe=R.NtExecutable.from(data,{ignoreCert:true}),res=R.NtExecutableResource.from(pe)
   const icon=R.Data.IconFile.from(fs.readFileSync('build/club.ico'))
   const original=R.Resource.IconGroupEntry.fromEntries(res.entries)[0]
   R.Resource.IconGroupEntry.replaceIconsForResource(res.entries,original.id,original.lang,icon.icons.map(item=>item.data))
   const vi=R.Resource.VersionInfo.fromEntries(res.entries)[0]
   if(vi){
    vi.setFileVersion(...appVersionParts,0,1033)
    vi.setProductVersion(...appVersionParts,0,1033)
    vi.setStringValues({lang:1033,codepage:1200},{FileDescription:'Neujahrsturnier',OriginalFilename:'Neujahrsturnier.exe',ProductName:'Neujahrsturnier',CompanyName:'TTV Grün-Weiß Schultendorf e. V.'})
    vi.outputToResourceEntries(res.entries)
   }
   res.outputResource(pe)
   const buf=Buffer.from(pe.generate())
   zip.addBuffer(buf,'Neujahrsturnier.exe',opts)
   direct.addBuffer(buf,'Neujahrsturnier.exe',opts)
   continue
  }
  zip.addBuffer(data,file,opts)
  direct.addBuffer(data,file,opts)
 }
 zip.end()
 direct.end()
}
async function mac(){
 const [x,a]=await Promise.all([load('darwin-x64'),load('darwin-arm64')])
 const zip=new yazl.ZipFile()
 zip.outputStream.pipe(fs.createWriteStream(root+'Neujahrsturnier-Mac-Universal.zip'))
 const macprefix='Neujahrsturnier.app/Contents/'
 files(zip,macprefix+'Resources/app/')
 let binaries=0,links=0
 for(const file of new Set([...x.keys(),...a.keys()])){
  const intel=x.get(file),arm=a.get(file)
  let {data,mode}=intel||arm
  const to=file.replace(/^Electron.app\//,'Neujahrsturnier.app/')
  if((mode&0o170000)===0o120000){links++;assert(intel.data.equals(arm.data))}
  else if(data.length>4&&data.readUInt32LE(0)===0xfeedfacf){
   data=merge(intel.data,arm.data);binaries++;mode=0o100755
  }else if(!intel||!arm){
   console.log('Arch',file)
   assert(file.includes('snapshot'))
  }else if(!intel.data.equals(arm.data))console.log('Different',file,data.length,arm.data.length)
  if(to===macprefix+'Info.plist')data=Buffer.from(data.toString().replace(/(CFBundle(?:Display)?Name<\/key>\s*<string>)Electron/g,'$1Neujahrsturnier').replace('com.github.Electron','de.turnier.neujahrsturnier').replaceAll('>45.8.1<','>'+appVersion+'<'))
  if(to===macprefix+'Resources/electron.icns')data=fs.readFileSync('build/club.icns')
  zip.addBuffer(data,to,{...opts,mode})
 }
 console.log({binaries,links});zip.end()
}
if(process.argv[2]==='mac')mac()
if(process.argv[2]==='win')windows()
