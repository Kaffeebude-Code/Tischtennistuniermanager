const {app,BrowserWindow,ipcMain,Menu,shell,dialog,session}=require('electron')
const {Store,decode,read,atomic}=require('./store.cjs')
const path=require('node:path'),fs=require('node:fs')
const url=require('node:url').pathToFileURL(path.join(__dirname,'web','index.html')).href
app.setName('Neujahrsturnier')
const local=path.join(app.getPath('userData'),'Turnierdaten')
const launcher=process.platform==='win32'&&process.env.NT_PORTABLE_EXE
const base=launcher&&path.isAbsolute(launcher)?path.dirname(launcher):process.platform==='darwin'?path.resolve(path.dirname(process.execPath),'../../..'):path.dirname(process.execPath)
const near=path.join(base,'Turnierdaten')
const prefs=path.join(app.getPath('userData'),'speicher-v2.json')
let main,display,store,closing=false,dirty=false,warning=''
const info=()=>({dir:store.dir,mode:store.dir===local?'local':'portable',state:store.current,blocked:store.blocked,recovered:store.recovered,warning})
const active=w=>w&&!w.isDestroyed()
function isMain(e){return active(main)&&e.sender===main.webContents&&e.senderFrame.url===url}
function isScreen(e){return active(display)&&e.sender===display.webContents&&e.senderFrame.url===url+'?anzeige'}
function broadcast(){if(active(display))display.webContents.send('live',store.current)}
function choose(){
 const selected=dialog.showOpenDialogSync(main,{title:'USB-Stick oder Ordner für Turnierdaten auswählen',properties:['openDirectory','createDirectory']})
 if(!selected)return
 const dir=selected[0]
 return path.basename(dir).toLowerCase()==='turnierdaten'?dir:path.join(dir,'Turnierdaten')
}
function startStore(){
 let dir=local
 try{
  if(launcher||fs.existsSync(near))dir=near
  else if(fs.existsSync(prefs)){
   const saved=JSON.parse(read(prefs)).dir
   if(path.isAbsolute(saved)&&path.basename(saved).toLowerCase()==='turnierdaten')dir=saved
   if(!fs.existsSync(dir))throw Error('Das zuletzt gewählte Laufwerk ist nicht verfügbar.')
  }
  store=new Store(dir)
 }catch(e){
  const ok=dialog.showMessageBoxSync({type:'warning',title:'Speicherort nicht verfügbar',message:'Der Datenordner ist nicht verfügbar oder schreibgeschützt.',detail:dir+'\n\n'+e.message+'\n\nLokal fortfahren öffnet die Daten dieses Rechners.',buttons:['Beenden','Lokal fortfahren'],defaultId:0,cancelId:0})
  if(ok!==1)return false
  store=new Store(local)
  warning='Speicherort nicht verfügbar. Dieses Turnier wird auf dem Rechner gespeichert.'
 }
 return true
}
function change(mode){
 const dir=mode==='local'?local:mode==='choose'?choose():null
 if(!dir||dir===store.dir)return
 const target=new Store(dir)
 if(target.blocked)throw Error('Dieser Ordner enthält einen beschädigten Spielstand. Wähle einen anderen Ordner oder öffne eine Sicherung über das Archiv.')
 const carry=!target.current&&!!store.current
 const prompt=target.current?'„'+target.current.title+'“ aus diesem Ordner öffnen?':carry?'Den aktuellen Spielstand in den neuen Ordner kopieren und dort fortsetzen?':'Diesen Datenordner verwenden?'
 const detail=dir+'\n\nDie Daten im bisherigen Ordner bleiben unverändert. Jeder Ordner hat sein eigenes Archiv. Erst beim Turnierabschluss wird ein Endstand archiviert.'+
  (launcher||fs.existsSync(near)?'\n\nBeim nächsten Start gilt wieder der Datenordner neben der App.':'')
 if(dialog.showMessageBoxSync(main,{type:'question',message:prompt,detail,buttons:['Abbrechen','Wechseln'],defaultId:0,cancelId:0})!==1)return
 if(carry)target.save(store.current,'replace')
 if(!launcher&&!fs.existsSync(near))atomic(prefs,JSON.stringify({dir}))
 warning=''
 store=target
 broadcast()
 return info()
}
function show(){
 if(active(display)){if(display.isMinimized())display.restore();display.focus();return}
 display=create(true)
}
function guard(e){
 if(closing)return
 if(dirty||store?.current&&!store.current.final){
  const response=dialog.showMessageBoxSync(main,{type:'question',message:'Neujahrsturnier schließen?',detail:dirty?'Die Meldeliste ist noch nicht übernommen. Beim Schließen gehen diese Eingaben verloren.':'Die aktuelle Runde ist gespeichert. Du kannst später an derselben Stelle weitermachen.',buttons:['Weiterarbeiten','Schließen'],cancelId:0,defaultId:0})
  if(response!==1){e.preventDefault();return}
 }
 closing=true
}
function create(screen=false){
 const win=new BrowserWindow({width:1320,height:910,minWidth:660,minHeight:500,show:false,backgroundColor:'#f3f6f5',icon:path.join(__dirname,'web','logo.png'),autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}})
 win.once('ready-to-show',()=>win.show())
 win.webContents.on('will-navigate',e=>e.preventDefault())
 win.webContents.setWindowOpenHandler(({url:to})=>{
  if(win===main&&to===url+'?anzeige')show()
  return {action:'deny'}
 })
 win.webContents.on('render-process-gone',(_event,details)=>{
  if(closing||!active(win)||details.reason==='clean-exit')return
  if(dialog.showMessageBoxSync(win,{message:'Fenster wurde unerwartet beendet.',buttons:['Spielstand neu laden','Schließen']})===0)win.reload()
  else win.close()
 })
 win.loadURL(url+(screen?'?anzeige':'')).catch(err=>dialog.showErrorBox('Start fehlgeschlagen',err.message))
 return win
}
if(!app.requestSingleInstanceLock())app.quit()
else{
 app.on('second-instance',()=>{if(active(main)){if(main.isMinimized())main.restore();main.focus()}})
 app.whenReady().then(()=>{
 if(!startStore()){app.quit();return}
 session.defaultSession.setPermissionRequestHandler((wc,p,cb)=>cb(p==='fullscreen'))
 ipcMain.on('task',(e,action,arg)=>{
  try{
   let value
   if(action==='load'&&isScreen(e))value={state:store.current,mode:'screen'}
   else if(!isMain(e))throw Error('Nur für die Turnierleitung verfügbar.')
   else switch(action){
    case 'load':value=info();break
    case 'save':{
     if(!['normal','replace','finish','recover'].includes(arg.kind))throw Error('Unbekannter Speichervorgang.')
     store.save(arg.state,arg.kind);dirty=false;warning='';broadcast();break
    }
    case 'list':value=store.list();break
    case 'get':value=store.get(arg);break
    case 'switch':value=change(arg);break
    case 'file':{
     const pick=dialog.showOpenDialogSync(main,{title:'Turniersicherung auswählen',defaultPath:path.join(app.getPath('userData'),'Sicherungen'),properties:['openFile'],filters:[{name:'Turniersicherung',extensions:['turnier','json']}]})
     if(pick)value=decode(read(pick[0]),true)
     break
    }
    default:throw Error('Unbekannter Vorgang.')
   }
   e.returnValue={ok:true,value}
  }catch(err){e.returnValue={ok:false,error:err.message}}
 })
 ipcMain.on('tool',(e,tool,value)=>{
  if(isScreen(e)&&tool==='advance'){main.webContents.send('advance',value);return}
  if(!isMain(e))return
  if(tool==='dirty')dirty=!!value
  if(tool==='show')show()
  if(tool==='folder')shell.openPath(store.dir).then(error=>{if(error)dialog.showErrorBox('Datenordner',error)})
 })
 ipcMain.handle('pdf',async(event,data)=>{
  if(!isMain(event)||!store.current?.final||!data?.rows?.length) throw Error('Keine Ergebnisse')
  const title=data.title.replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').slice(0,80)
  const {canceled,filePath}=await dialog.showSaveDialog(main,{title:'Ergebnisse speichern',defaultPath:path.join(store.pdf,'Endstand - '+title+'.pdf'),filters:[{name:'PDF',extensions:['pdf']}]})
  if(canceled||!filePath)return false
  if(!filePath.toLowerCase().endsWith('.pdf'))throw Error('Bitte die Dateiendung .pdf verwenden.')
  const bytes=await require('./report.cjs')(data)
  atomic(filePath,Buffer.from(bytes))
  return true
 })
 Menu.setApplicationMenu(Menu.buildFromTemplate([
 ...(process.platform==='darwin'?[{role:'appMenu'}]:[]),
 {label:'Turnier',submenu:[{label:'Teilnehmeransicht',click:show},{label:'Datenordner öffnen',click:()=>shell.openPath(store.dir)},{role:'close',label:'Fenster schließen'}]},
 {label:'Bearbeiten',submenu:['undo','redo','cut','copy','paste','selectAll'].map(role=>({role}))},
 {label:'Ansicht',submenu:['resetZoom','zoomIn','zoomOut','togglefullscreen'].map(role=>({role}))}
 ]))
 main=create()
 main.on('close',guard)
 main.on('closed',()=>{if(active(display))display.destroy();app.quit()})
 }).catch(err=>{dialog.showErrorBox('Neujahrsturnier',err.message);app.quit()})
}

