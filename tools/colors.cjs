// 高さを除いた輪郭（10cm単位の差分列）を使い、追加・並べ替えの影響を避ける。
const {createHash}=require('node:crypto')
function outlineKey(row){
  return createHash('sha256').update(JSON.stringify(row.slice(1))).digest('hex').slice(0,12)
}
function colors(rows){
  const saved=require('./colors-v74.json')
  return rows.map(row=>{
    const key=outlineKey(row)
    return saved[key]??(parseInt(key,16)%20)
  })
}
module.exports={colors,outlineKey}
