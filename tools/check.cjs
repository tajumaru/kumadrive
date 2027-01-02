const fs=require('node:fs')
const {spawnSync}=require('node:child_process')
const assert=require('node:assert/strict')
process.chdir(require('node:path').join(__dirname,'..'))
const rows=[]
function check(name,fn){
  const start=Date.now()
  let ok=true
  try{fn()}catch(error){ok=false;console.error(error.message);process.exitCode=1}
  rows.push('| '+name+' | '+(ok?'合格':'不合格')+' | '+((Date.now()-start)/1000).toFixed(2)+' 秒 |')
}
function run(cmd,...args){
  const r=spawnSync(cmd,args,{encoding:'utf8',timeout:args.includes('--weight')?210000:90000})
  process.stdout.write(r.stdout||'')
  process.stderr.write(r.stderr||'')
  if(r.status!==0)throw r.error||Error(args.join(' ')+' 失敗')
  return r.stdout
}
check('直しの記録の形',()=>{
  const {shape,records}=require('./check_records.cjs')
  shape(records)
})
check('直しの記録の重複と対象',()=>{
  const {targets,records,files}=require('./check_records.cjs')
  // JSON.parse で同じキーの前の値が消えるため、元のファイルも調べる。
  run('python3','-c',`
import json, sys
def distinct(pairs):
    seen = set()
    for key, value in pairs:
        if key in seen:
            sys.exit(f"{path} 重複 {key}")
        seen.add(key)
for path in sys.argv[1:]:
    with open(path, encoding="utf-8") as source:
        json.load(source, object_pairs_hook=distinct)
`,...files.map(name=>'tools/'+name+'.json'))
  targets(records,require('../city.json'))
})
check('誤った記録を検出',()=>run(process.execPath,'tools/test_records.cjs'))
check('作り直しと全項目の一致',()=>{
  const published=fs.readFileSync('version.json','utf8')
  const before=fs.readFileSync('index.html')
  run(process.execPath,'tools/build_game.cjs')
  assert.equal(published,fs.readFileSync('version.json','utf8'),'公開用の版番号を更新しました')
  if(!before.equals(fs.readFileSync('index.html')))throw Error('index.html を更新しました。差分を確認してください')
})
check('版番号',()=>{
  const v='v'+require('./version.json').version
  assert.equal(fs.readFileSync('README.md','utf8').split(/\r?\n/)[0],'# ギャン行ってギャン '+v)
  for(const file of ['index.html','gyan-itte-gyan.html'])assert(fs.readFileSync(file,'utf8').includes('>'+v+'</small>'))
})
check('収録範囲と件数',()=>{
  const state=require('./area_state.json'),city=require('../city.json')
  assert.deepEqual(city.bounds,state.extent)
  for(const [key,count] of Object.entries(state.counts))assert.equal(city[key].length,count,key)
})
check('実物との照合（中心部）',()=>{
  const report=run('python3','tools/check_realism.py','tools/center.osm','--report-only')
  assert(report.includes('国道3号：入っている'))
  for(const line of report.split('\n'))if(line.startsWith(' -'))assert.equal(line,' - 市電「熊本市電幹線」：一部だけ')
})
check('信号の二重・建物の変更',()=>run(process.execPath,'tools/test_city.cjs'))
check('起動・地図・経路・路肩・衝突・横断',()=>run(process.execPath,'tools/verify_area.cjs','--label','健軍（ピアクレス）'))
check('重さ（単一版の大きさと起動時間）',()=>run(process.execPath,'tools/verify_area.cjs','--weight'))
const summary=['| 点検 | 結果 | 時間 |','|---|---|---|',...rows,''].join('\n')
console.log(summary)
if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary)
