// node tools/verify_area.cjs --weight で単一版の大きさと起動時間を点検。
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
// node tools/verify_area.cjs --photos tools/verify_points.json [--out 保存先]
// heading は北が0度、東が90度。x=(経度-130.7130651)*93465、n=(緯度-32.802176)*111195
const started = performance.now()
const photos = args.includes('--photos') && args[args.indexOf('--photos') + 1]
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'area-photos'
const weight = args.includes('--weight')
if ([label, photos, weight].filter(Boolean).length !== 1 || !out) {
  console.error('使い方: node tools/verify_area.cjs --photos 地点.json [--out 保存先]')
  console.error('使い方: node tools/verify_area.cjs --label 地名')
  process.exit(2)
}
const ROOT = path.join(__dirname, '..')
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' }

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH
  const base = path.join(os.homedir(), '.cache/puppeteer/chrome')
  for (const ver of fs.readdirSync(base)) {
    const p = path.join(base, ver, 'chrome-linux64/chrome')
    if (fs.existsSync(p)) return p
  }
  throw new Error('Chrome が見つかりません')
}

const sleep = ms => new Promise(r => setTimeout(r, ms))

// 配信するコピーだけに位置指定を追加。カメラはゲーム自身の次の描画で追従する。
function photoPage() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
  const marker = 'restart()}</script>'
  if (!html.includes(marker)) throw new Error('index.html の起動処理が見つかりません')
  return html.replace('antialias:true', 'antialias:false')
    .replaceAll('requestAnimationFrame(frame)', 'void 0')
    .replace(marker, `
    // 街路の部品はゲーム側で区画ごとに表示を絞る。
    cam.far=350
    window.__photo = async point => {
      if(point.x<west || point.x>east || point.n<south || point.n>north)
        throw new Error(point.name+' は街の範囲外です')
      if(streetMap.open)streetMap.close()
      if(patrol.parent) throw new Error('市電との衝突後は撮影できません')
      x=point.x
      n=point.n
      yaw=-point.heading*Math.PI/180
      nose=front()
      car.visible=!point.driver
      frame(performance.now())
      if(point.driver){
        const ux=-Math.sin(yaw),un=Math.cos(yaw),eye=ground(x,n)+1.3
        cam.position.set(x,eye,-n)
        cam.lookAt(x+ux*20,eye,-n-un*20)
        renderer.render(scene,cam)
      }
      if(point.map){streetMap.showModal();drawMap()}
      await new Promise(requestAnimationFrame)
      if(patrol.parent || x!==point.x || n!==point.n)
        throw new Error(point.name+' に停車できません')
    }
    restart()}</script>`)
}

function readPoints() {
  const points = JSON.parse(fs.readFileSync(photos, 'utf8'))
  if (!Array.isArray(points) || !points.length || !points.every(p =>
    typeof p?.name === 'string' && p.name.trim() && [p.x,p.n,p.heading].every(Number.isFinite)
  )) throw new Error('各地点に name と数値の x, n, heading が必要です')
  return points
}

async function main() {
  const points = photos && readPoints()
  const page = weight ? null : photos ? photoPage() : fs.readFileSync(path.join(ROOT,'index.html'),'utf8')
    .replace('const planted=[]', 'const planted=window.checkedTrees=[]')
    .replace('restart()}</script>', () => fs.readFileSync(path.join(__dirname,'game_checks.js'),'utf8')+'\nrestart()}</script>')
    // 地図の確認では WebGL の全画面描画を止める。
    .replaceAll('requestAnimationFrame(frame)', 'void 0')
  const executable = findChrome()
  const server = http.createServer((req, res) => {
    if (req.url.startsWith('/favicon.ico')) { res.writeHead(204); return res.end() }
    const file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0] === '/' ? '/index.html' : req.url.split('?')[0]))
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) { res.writeHead(404); return res.end() }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' })
    if (page && file === path.join(ROOT, 'index.html')) return res.end(page)
    fs.createReadStream(file).pipe(res)
  })
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  const port = server.address().port

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-chrome-'))
  const chrome = spawn(executable, [
    '--headless=new', '--no-sandbox', '--disable-gpu-sandbox',
    '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--disable-dev-shm-usage',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--remote-debugging-port=0', '--user-data-dir=' + profile,
    photos ? '--window-size=800,600' : '--window-size=1100,800', 'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] })
  try {
    await verify(chrome, port, points)
  } finally {
    server.close()
    if (chrome.exitCode === null && chrome.signalCode === null) {
      const exited = new Promise(resolve => chrome.once('close', resolve))
      chrome.kill()
      await exited
    }
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 })
  }
}

async function verify(chrome, port, points) {
  let wsUrl
  await new Promise((resolve, reject) => {
    let buf = ''
    chrome.stderr.on('data', d => {
      buf += d
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)/)
      if (m) { wsUrl = m[1]; resolve() }
    })
    setTimeout(() => reject(new Error('Chrome の起動待ちが時間切れ')), 30000).unref()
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
  if (weight) {
    try { await require('./check_weight.cjs')(call, port, errors) } finally { ws.close() }
    return
  }
  // 地図に描かれた文字を記録する仕掛けを、ページの読み込み前に仕込む。
  if (!photos) await call('Page.addScriptToEvaluateOnNewDocument', {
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
    const msg = await call('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })
    if (msg.error) throw new Error(msg.error.message)
    if (msg.result?.exceptionDetails) throw new Error(msg.result.exceptionDetails.exception?.description || '評価エラー')
    return msg.result?.result?.value
  }

  const results = []
  // スタートが押せるまで待つ。
  const ready = photos ? 'typeof window.__photo==="function"' : "document.getElementById('places')?.options.length>1"
  let booted = false
  for (let i = 0; i < (photos ? 720 : 160) && !booted; i++) {
    await sleep(photos ? 250 : 150)
    if (errors.length) break
    try { booted = await evaluate(`(${ready}) && document.getElementById('startGame')?.disabled===false`) } catch { /* 読み込み中 */ }
  }
  if (booted) await evaluate("document.getElementById('startGame').click()")
  results.push(['起動してエラーが出ない', booted && errors.length === 0])
  if (errors.length) console.log('  エラー:', errors.slice(0, 3).join(' / '))

  if (photos) {
    if (!booted || errors.length) throw new Error('ゲームの起動に失敗しました')
    fs.mkdirSync(out, { recursive: true })
    for (const [i, point] of points.entries()) {
      await evaluate(`window.__photo(${JSON.stringify(point)})`)
      const shot = await call('Page.captureScreenshot', { format: 'png' })
      if (shot.error || errors.length) throw new Error(shot.error?.message || errors[0])
      const name = point.name.replace(/[^\p{L}\p{N}_-]/gu, '_')
      const file = path.join(out, (i+1) + '-' + name + '.png')
      fs.writeFileSync(file, Buffer.from(shot.result.data, 'base64'))
      console.log(file)
    }
    ws.close()
    return
  }

  if (booted) {
    results.push(...await evaluate("window.gameChecks()"))
    const has = await evaluate(`[...document.getElementById('places').options].some(o=>o.text===${JSON.stringify(label)})`)
    results.push(['行き先の一覧に「' + label + '」がある', !!has])
    if (has) {
      await evaluate(`(()=>{const d=document.getElementById('streetMap');if(!d.open)d.showModal();
        const s=document.getElementById('places');s.selectedIndex=[...s.options].findIndex(o=>o.text===${JSON.stringify(label)});
        window.__mapCheck={labels:[]};s.dispatchEvent(new Event('change'));return true})()`)
      await sleep(150)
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
  process.exitCode = ok ? 0 : 1

}

main().then(() => {
  if (photos) console.log('合計 ' + ((performance.now()-started)/1000).toFixed(2) + ' 秒')
}).catch(e => { console.error('確認できませんでした:', e.message); process.exit(1) })
