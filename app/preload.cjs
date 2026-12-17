const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('turnier',{
 task:(action,arg)=>ipcRenderer.sendSync('task',action,arg),
 tool:(action,arg)=>ipcRenderer.send('tool',action,arg),
 pdf:data=>ipcRenderer.invoke('pdf',data),
 onAdvance:fn=>ipcRenderer.on('advance',(_,data)=>fn(data)),
 onLive:fn=>ipcRenderer.on('live',(_,data)=>fn(data))
})
