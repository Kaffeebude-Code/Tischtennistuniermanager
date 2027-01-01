// Run in Electron, using the shipped renderer, preload bridge, Store and PDF bundle.
// A private profile, a simulated write failure and test participants keep user data untouched.
const {app,BrowserWindow,ipcMain}=require('electron')
const {Store}=require('../app/store.cjs')
const {strict:assert}=require('node:assert')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const root=fs.mkdtempSync(path.join(os.tmpdir(),'neujahr-test-'))
app.setPath('userData',root)
app.disableHardwareAcceleration()
const dir=path.join(root,'Testdaten')
const web=path.resolve(__dirname,'../app/web/index.html')
const preload=path.resolve(__dirname,'../app/preload.cjs')
let store=new Store(dir),fail=false
ipcMain.on('task',(event,task,arg)=>{
  try{
    let value
    if(task==='load')value={state:store.current,mode:'local',dir,blocked:store.blocked}
    else if(task==='save'){
      if(fail){fail=false;throw Error('Testfehler')}
      store.save(arg.state,arg.kind)
    }else if(task==='list')value=store.list()
    else if(task==='get')value=store.get(arg)
    else throw Error('Unerwartete Aktion '+task)
    event.returnValue={ok:true,value}
  }catch(e){event.returnValue={ok:false,error:e.message}}
})
const browser=()=>new BrowserWindow({show:false,webPreferences:{preload,sandbox:true,contextIsolation:true,nodeIntegration:false}})
async function run(){
  const win=browser()
  async function load(){
    await win.loadFile(web)
    await win.webContents.executeJavaScript(`window.alerts=[]; window.alert=x=>alerts.push(x); window.confirm=()=>true; true`)
  }
  const ui=fn=>win.webContents.executeJavaScript('('+fn.toString()+')()')
  await load()
  assert.deepEqual(await ui(()=>{
    const input=document.querySelector('#rows input')
    function paste(text){
      const dt=new DataTransfer()
      dt.setData('text/plain',text)
      input.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:dt}))
    }
    paste('Alma\t1400\r\nBert\t1600\r\n')
    paste('Clara\t1500\r\nDavid\t\r\n')
    document.querySelector('#setup').requestSubmit()
    const result=[document.querySelectorAll('#rows input')[3].value,alerts.at(-1)]
    paste(Array.from({length:7},(_,i)=>'Spieler '+(i+1)+'\t'+(1500+i*50)).join('\r\n'))
    document.querySelector('[name=noExtraSingles]').checked=true
    document.querySelector('#setup').requestSubmit()
    return result
  }),['','Bitte den TTR-Wert für David prüfen.'])
  assert.equal(store.current.players.length,7)
  await ui(()=>{window.confirm=()=>false;document.querySelector('[data-action=draw]').click()})
  assert.equal(store.current.rounds.length,0)
  await ui(()=>{window.confirm=()=>true;document.querySelector('[data-action=draw]').click()})
  const first=store.current.rounds[0]
  assert.equal(first.extraByes.length,2)
  assert.equal(first.matches.length,1)
  const screen=browser()
  await screen.loadFile(web,{search:'?anzeige'})
  const rest=await screen.webContents.executeJavaScript("document.querySelector('.aw-rest').textContent")
  for(const id of [first.bye,...first.extraByes])assert(rest.includes(store.current.players[id].name))
  assert(!rest.includes('Aussetzend'))
  screen.destroy()
  const saved=structuredClone(store.current)
  saved.rounds[0].matches[0].results=['3:1','1:3','3:2']
  saved.rounds[0].matches[0].override=[9,8,7,6]
  saved.rounds[0].done=true
  store.save(saved)
  store=new Store(dir)
  await load()
  const openHistory=()=>{const sel=document.querySelector('#history');sel.value='0';sel.dispatchEvent(new Event('change',{bubbles:true}))}
  await ui(openHistory)
  await ui(()=>{document.querySelector('[data-action="clear:0"]').click()})
  assert(!store.current.rounds[0].matches[0].override)
  const partial=structuredClone(saved)
  partial.rounds[0].matches[0].results[1]=null
  store.save(partial)
  await load()
  await ui(openHistory)
  await ui(()=>{document.querySelector('[data-action="clear:0"]').click();document.querySelector('#storageBox [data-op=cancel]').click()})
  assert.deepEqual(store.current,partial)
  await ui(()=>{
    document.querySelector('[data-action="clear:0"]').click()
    document.querySelectorAll('#storageBox select')[1].value='0:3'
    document.querySelector('#storageBox form').requestSubmit()
  })
  assert(!store.current.rounds[0].matches[0].override)
  assert.deepEqual(store.current.rounds[0].matches[0].results,['3:1','0:3','3:2'])
  await ui(()=>{document.querySelector('[data-jump=current]').click();document.querySelector('[data-action=draw]').click()})
  assert.equal(store.current.rounds.length,2)
  await ui(openHistory)
  const before=structuredClone(store.current)
  fail=true
  const typeScore=()=>{
    document.querySelector('select[data-match]').focus()
    for(const key of ['0','3'])document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}))
    return [document.querySelector('#history').value,document.activeElement.dataset.row]
  }
  assert.deepEqual(await ui(typeScore),['0','0'])
  assert.deepEqual(store.current,before)
  assert.deepEqual(await ui(typeScore),['0','1'])
  assert.equal(store.current.rounds[0].matches[0].results[0],'0:3')
  assert.deepEqual(store.current.rounds[1],before.rounds[1])
  const pdf=await require('../app/report.cjs')({title:'Turniertest',rows:[
    {name:'Anna',ttr:1420,total:22,lot:false,scores:[22]},
    {name:'Ömer',ttr:1390,total:11,lot:false,scores:[11]}
  ]})
  assert.equal(Buffer.from(pdf).subarray(0,5).toString(),'%PDF-')
  console.log('PASS Electron: paste, byes, display, overrides, write failure, history, PDF')
}
app.whenReady().then(run).then(()=>app.exit(0),err=>{console.error(err);app.exit(1)})
