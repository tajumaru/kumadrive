// node tools/verify_area.cjs --weight
const fs = require('node:fs')
const path = require('node:path')

module.exports = async function checkWeight(call, port, errors) {
  const file = 'gyan-itte-gyan.html'
  const bytes = fs.statSync(path.join(__dirname, '..', file)).size
  async function command(method, params) {
    const {result, error} = await call(method, params)
    if (error) throw Error(method + ' ' + error.message)
    return result
  }
  await command('Emulation.setDeviceMetricsOverride', {width:390,height:844,deviceScaleFactor:2,mobile:true})
  await command('Emulation.setCPUThrottlingRate', {rate:4})
  await command('Network.enable')
  await command('Network.setCacheDisabled', {cacheDisabled:true})
  await command('Network.emulateNetworkConditions', {
    offline:false, latency:100, downloadThroughput:5000000/8, uploadThroughput:1500000/8
  })
  await command('Page.addScriptToEvaluateOnNewDocument', {source:`
    function ready() {
      if (document.querySelector('#startGame:enabled')) window.readyMs = performance.now()
      else requestAnimationFrame(ready)
    }
    requestAnimationFrame(ready)
  `})
  const times = []
  for (let i=0;i<3;i++) {
    const {errorText} = await command('Page.navigate', {url:'http://127.0.0.1:'+port+'/'+file+'?run='+i})
    if (errorText) throw Error(errorText)
    const deadline = Date.now()+60000
    while (true) {
      await new Promise(resolve=>setTimeout(resolve,100))
      if (errors.length) throw Error(errors.join('\n'))
      const {result} = await command('Runtime.evaluate', {expression:`location.search === '?run=${i}' && window.readyMs`})
      if (Number.isFinite(result.value)) {
        times.push(Math.round(result.value))
        console.log(file,bytes,'バイト',times.at(-1),'ミリ秒')
        break
      }
      if (Date.now()>deadline) throw Error('出発ボタンが60秒以内に有効になりませんでした')
    }
  }
  const startupMs = times.sort((a,b)=>a-b)[1]
  const limits = require('./weight_limits.json')
  for (const [name,value,limit,unit] of [
    ['単一版',bytes,limits.bytes,'バイト'],
    ['起動時間の中央値',startupMs,limits.startupMs,'ミリ秒']
  ]) {
    if (!Number.isFinite(limit)) throw Error(name+'の上限が不正です')
    console.log(name, value, unit, '上限', limit, unit)
    if (value>limit) {
      console.error(name, +(value-limit).toFixed(1), unit, '超過')
      process.exitCode = 1
    }
  }
}
