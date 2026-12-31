'use strict'
// Entry point. Reading the instructions through this command starts the clock first.
const fs = require('node:fs')
const path = require('node:path')
const timer = require('../计时与收卷/timer.cjs')
async function enter() {
  process.chdir(__dirname)
  const [major,minor]=process.versions.node.split('.').map(Number)
  if(major<22||(major===22&&minor<13))throw Error('需要 Node.js 22.13 或更高版本，请报告主办方。')
  for(const f of ['bot.cjs','参赛须知.md','本场任务.md','match.cjs','simulate.cjs','kit/使用说明.md','kit/游戏机制速览.md','kit/物理机制与判定公式.md','kit/internal/mechanics.cjs','kit/engine.cjs','kit/simulate.cjs'])
    fs.accessSync(f,fs.constants.R_OK)
  const resumed=!!timer.session()
  const code=await timer.main('start')
  if(code||timer.frozen()){process.exitCode=code||2;return}
  console.log(resumed?'【继续本场】原开赛时间和截止时间不变。':'【开赛成功】后台计时、提醒、保存备份和自动收卷已启动。')
  console.log('本场唯一选手工作区：'+path.resolve('.'))
  console.log('后续命令都在此目录运行。若工具没有保留目录，需显式指定上述工作区。')
  console.log(fs.readFileSync('本场任务.md','utf8'))
}
enter().catch(e=>{console.error('未确认计时状态。'+e.message+' 请立即报告主办方，勿自行重置。');process.exitCode=1})

