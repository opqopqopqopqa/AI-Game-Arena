'use strict'
// Called by the Windows launcher. Never starts the timer or loads any contestant code.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { createHash, randomUUID } = require('node:crypto')
const { createRoom, independentPrompt, checkedFiles } = require('./create-room.cjs')
const digest = buffer => createHash('sha256').update(buffer).digest('hex')
const nodeHash = '247e9693d316da9857e44990e5e11709f596f18112251b8026ec6eed80bdf38a'
const licenseHash = 'a8283e5ddced972b4c52b7a3df0c5b2ce7bb25c93d2d3952823fe13daf192963'

function validateRoom(room) {
  const kit = checkedFiles()
  const check = (file, expected) => {
    const target = path.join(room, file)
    if (!fs.lstatSync(target).isFile() || digest(fs.readFileSync(target)) !== expected)
      throw Error('上次赛场中的文件未通过校验，请保留原目录。' + file)
  }
  for (const [name, bytes] of kit) {
    // bot.cjs is intentionally writable and can be open in the editor.
    if (name.startsWith('template/') && name !== 'template/选手工作区/bot.cjs' && !name.endsWith('.cmd'))
      check(name.slice(9), digest(bytes))
  }
  check('开赛提示词.txt', digest(independentPrompt(kit)))
  check('选手工作区/runtime/enter.cjs', digest(kit.get('opus/enter.cjs')))
  check('选手工作区/runtime/node.exe', nodeHash)
  check('选手工作区/runtime/NODE-LICENSE.txt', licenseHash)
}

function prepare(base, fresh = false) {
  if (digest(fs.readFileSync(process.execPath)) !== nodeHash)
    throw Error('请使用压缩包中的 Windows x64 便携版 Node.js。')
  fs.mkdirSync(base, { recursive: true })
  const current = path.join(base, '当前赛场.txt')
  if (!fresh && fs.existsSync(current)) {
    const name = fs.readFileSync(current, 'utf8').trim()
    if (!/^独立赛场-[A-Za-z0-9_-]{6}$/.test(name)) throw Error('找不到上一次的赛场记录。')
    const prev = path.join(base, name)
    if (fs.existsSync(prev)) {
      if (!fs.lstatSync(prev).isDirectory()) throw Error('赛场目录无效。')
      validateRoom(prev)
      return prev
    }
  }
  const dir = createRoom('05', base, true)
  validateRoom(dir)
  const tmp = current + '.' + randomUUID()
  fs.writeFileSync(tmp, path.basename(dir), { flag: 'wx' })
  fs.renameSync(tmp, current)
  return dir
}
module.exports = { prepare, validateRoom, nodeHash, licenseHash }
if (require.main === module) {
  try {
    const base = path.join(os.homedir(), 'AI搬家大作战', 'v1.5.1')
    process.stdout.write(prepare(base, process.argv[2] === '--new'))
  } catch (error) {
    process.stderr.write(error.message)
    process.exitCode = 1
  }
}
