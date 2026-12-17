const fs = require('node:fs')
const { createHash } = require('node:crypto')
const { execFileSync } = require('node:child_process')
const { Readable } = require('node:stream')
const { pipeline } = require('node:stream/promises')

const platform = process.argv[2]
const version = require('../package.json').devDependencies.electron
const checksums = {
  'darwin-arm64': '953b6663354bfe9cc51a2a75eb272d1f661a5c508bb0dab0f00cc94325d595ac',
  'darwin-x64': '437f2d5572d70ba33109620f246045075849a2042bc2f3c487cf04adb1f5752f',
  'win32-x64': '79952d052efe63056a11e868b1261585222a2bad42591d92ee90e7c0e10d1178'
}

async function runtime(target) {
  const file = 'electron-v' + version + '-' + target + '.zip'
  const out = 'build/' + file
  if (!fs.existsSync(out)) {
    const response = await fetch('https://github.com/electron/electron/releases/download/v' + version + '/' + file)
    if (!response.ok) throw Error('Download ' + file + ' fehlgeschlagen: ' + response.status)
    await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(out + '.part'))
    fs.renameSync(out + '.part', out)
  }
  const hash = createHash('sha256')
  for await (const chunk of fs.createReadStream(out)) hash.update(chunk)
  if (hash.digest('hex') !== checksums[target]) throw Error('Prüfsumme stimmt nicht. Bitte Datei prüfen: ' + out)
}

async function main() {
  if (!['win','mac'].includes(platform)) throw Error('Bitte win oder mac angeben.')
  for (const dir of ['build','dist']) fs.mkdirSync(dir,{recursive:true})
  const targets = platform === 'mac' ? ['darwin-arm64','darwin-x64'] : ['win32-x64']
  await Promise.all(targets.map(runtime))
  const run = (cmd, args, options={}) => execFileSync(cmd, args, {stdio:'inherit', ...options})
  run(process.execPath, ['scripts/icons.cjs'])
  for (const file of require('./app-files.json')) fs.accessSync('app/' + file)
  run(process.execPath, ['--max-old-space-size=4096','scripts/package.cjs',platform])
  if (platform === 'win') {
    if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('Bitte unter Windows x64 bauen.')
    const opts = {cwd:'launcher',env:{...process.env,CGO_ENABLED:'0'}}
    run('go',['run','github.com/akavel/rsrc@v0.10.2','-arch','amd64','-ico','../build/club.ico','-o','club.syso'],opts)
    run('go',['test','-count=1','.'],opts)
    run('go',['build','-trimpath','-ldflags','-H=windowsgui -s -w','-o','../dist/Neujahrsturnier-Windows.exe','.'],opts)
  }
}

main().catch(error=>{console.error(error.message);process.exitCode=1})
