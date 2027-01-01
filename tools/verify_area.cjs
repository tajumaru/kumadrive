// 拡張後の確認を自動でやる。運転はせず、画面を開いて確かめるだけ（速さ優先）。
// 使い方: node tools/verify_area.cjs --label 健軍（ピアクレス）
// 確かめること:
//   1. 起動してエラーが出ない
//   2. 行き先の一覧に目的の地名がある
//   3. 地図にその地名の文字が描かれる
//   4. その目的地までのルートが引ける（地図の青い線が目的地の丸に届く）
const fs = require('node:fs')
const http = require('node:http')
const os = require('node:os')
const path = require('node:path')
const { spawn } = require('node:child_process')

const args = process.argv.slice(2)
const label = args.includes('--label') && args[args.indexOf('--label') + 1]
if (!label) {
  console.error('使い方: node tools/verify_area.cjs --label 地名')
  process.exit(2)
}
const ROOT = path.join(__dirname, '..')
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg' }

function findChrome() {
  const base = path.join(os.homedir(), '.cache/puppeteer/chrome')
  for (const ver of fs.readdirSync(base)) {
    const p = path.join(base, ver, 'chrome-linux64/chrome')
    if (fs.existsSync(p)) return p
  }
  throw new Error('Chrome が見つかりません')
}

const sleep = ms => new Promise(r => setTimeout(r, ms))

async function main() {
  const server = http.createServer((req, res) => {
    if (req.url.startsWith('/favicon.ico')) { res.writeHead(204); return res.end() }
    const file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0] === '/' ? '/index.html' : req.url.split('?')[0]))
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); return res.end() }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' })
    fs.createReadStream(file).pipe(res)
  })
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  const port = server.address().port

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-chrome-'))
  const chrome = spawn(findChrome(), [
    '--headless=new', '--no-sandbox', '--disable-gpu-sandbox',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--remote-debugging-port=0', '--user-data-dir=' + profile,
    '--window-size=1100,800', 'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] })
  let wsUrl
  await new Promise((resolve, reject) => {
    let buf = ''
    chrome.stderr.on('data', d => {
      buf += d
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/)
      if (m) { wsUrl = m[1]; resolve() }
    })
    setTimeout(() => reject(new Error('Chrome の起動待ちが時間切れ')), 30000)
  })

  const ws = new WebSocket(wsUrl)
  await new Promise(r => ws.addEventListener('open', r, { once: true }))
  let seq = 0
  const pending = new Map()
  const errors = []
  let targetId
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data)
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id) }
    if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text || '不明なエラー')
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(msg.params.args.map(a => a.value || a.description || '').join(' '))
    }
    if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      errors.push(msg.params.entry.text)
    }
  })
  const send = (method, params = {}, sessionId) => new Promise(resolve => {
    const id = ++seq
    pending.set(id, resolve)
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }))
  })

  const { result: { targetId: tid } } = await send('Target.createTarget', { url: 'about:blank' })
  targetId = tid
  const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true })
  const call = (method, params) => send(method, params, sessionId)
  await call('Page.enable')
  await call('Runtime.enable')
  await call('Log.enable')
  // 地図に描かれた文字を記録する仕掛けを、ページの読み込み前に仕込む。
  await call('Page.addScriptToEvaluateOnNewDocument', {
    source: `{
      const proto=CanvasRenderingContext2D.prototype
      const paths=new WeakMap()
      for(const k of ['fillText','beginPath','moveTo','lineTo','arc','stroke']){
        const original=proto[k]
        proto[k]=function(...args){
          const result=original.apply(this,args)
          if(this.canvas.id!=='mapCanvas'||!window.__mapCheck)return result
          const check=window.__mapCheck
          if(k==='fillText')check.labels.push(String(args[0]))
          if(k==='beginPath')paths.set(this,{})
          const p=paths.get(this)
          if(!p)return result
          if(k==='moveTo')p.start=args
          if(k==='lineTo')p.end=args
          if(k==='arc')p.circle=args
          if(k==='stroke'&&this.strokeStyle==='#0061ff'){
            if(p.start&&p.end&&Math.hypot(p.start[0]-p.end[0],p.start[1]-p.end[1])>0)check.end=p.end
            if(p.circle&&check.end)check.reached=Math.hypot(p.circle[0]-check.end[0],p.circle[1]-check.end[1])<1
          }
          return result
        }
      }
    }`
  })
  await call('Page.navigate', { url: `http://127.0.0.1:${port}/index.html` })

  const evaluate = async expr => {
    const msg = await call('Runtime.evaluate', { expression: expr, returnByValue: true })
    if (msg.result?.exceptionDetails) throw new Error(msg.result.exceptionDetails.exception?.description || '評価エラー')
    return msg.result?.result?.value
  }

  const results = []
  // 起動待ち: 行き先の一覧が埋まるまで待つ。
  let booted = false
  for (let i = 0; i < 60 && !booted; i++) {
    await sleep(3000)
    try { booted = await evaluate(`document.getElementById('places').options.length>1`) } catch { /* 読み込み中 */ }
  }
  results.push(['起動してエラーが出ない', booted && errors.length === 0])
  if (errors.length) console.log('  エラー:', errors.slice(0, 3).join(' / '))

  if (booted) {
    const has = await evaluate(`[...document.getElementById('places').options].some(o=>o.text===${JSON.stringify(label)})`)
    results.push(['行き先の一覧に「' + label + '」がある', !!has])
    if (has) {
      await evaluate(`(()=>{const d=document.getElementById('streetMap');if(!d.open)d.showModal();
        const s=document.getElementById('places');s.selectedIndex=[...s.options].findIndex(o=>o.text===${JSON.stringify(label)});
        window.__mapCheck={labels:[]};s.dispatchEvent(new Event('change'));return true})()`)
      await sleep(3000)
      const drawn = await evaluate(`window.__mapCheck.labels.includes(${JSON.stringify(label)})`)
      results.push(['地図に「' + label + '」の文字が描かれる', !!drawn])
      // ルートが引けた証拠は、目的地の表示と、地図に青いルートの線が描かれること。
      // （案内の文は運転が始まってから出るので、ここでは見ない）
      const dest = await evaluate(`document.getElementById('destination').textContent`)
      const routed = await evaluate(`window.__mapCheck.reached`)
      results.push(['目的地までのルートが引ける', dest === '目的地　' + label && !!routed])
    }
  }

  results.push(['確認終了までエラーが出ない', errors.length === 0])
  let ok = true
  for (const [name, pass] of results) {
    console.log((pass ? '○' : '×') + ' ' + name)
    if (!pass) ok = false
  }
  ws.close()
  chrome.kill()
  server.close()
  process.exit(ok ? 0 : 1)
}

main().catch(e => { console.error('確認できませんでした:', e.message); process.exit(1) })
