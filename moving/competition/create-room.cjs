'use strict'
// Organizer only. Never run a launcher or read a previous match to provision a seat.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { createHash } = require('node:crypto')
const manifest = require('./manifest.json')
const sha = data => createHash('sha256').update(data).digest('hex')

function checkedFiles() {
  const files = new Map()
  for (const [name, digest] of Object.entries(manifest)) {
    if (!/^(template|opus|prompts)\//.test(name) || /[\\:]|(^|\/)\.\.?($|\/)/.test(name))
      throw Error('清单路径无效 ' + name)
    const data = fs.readFileSync(path.join(__dirname, name))
    if (sha(data) !== digest) throw Error('与开赛文件校验值不符 ' + name)
    files.set(name, data)
  }
  return files
}

function createRoom(seat, parent = os.homedir(), independent = false) {
  if (!/^0[1-8]$/.test(seat)) throw Error('请指定 01 至 08 的席位编号。')
  if (independent && seat !== '05') throw Error('独立参赛使用原版便携启动入口。')
  const [major, minor] = process.versions.node.split('.').map(Number)
  if (process.platform !== 'win32' || major < 22 || (major === 22 && minor < 13))
    throw Error('请在 Windows 本地 NTFS 目录使用 Node.js 22.13 或以上版本。')
  if (seat === '05' && process.arch !== 'x64') throw Error('05 号使用 Windows x64 版 Node.js。')
  const base = fs.realpathSync(parent)
  const repo = fs.realpathSync(path.resolve(__dirname, '../..'))
  const rel = path.relative(repo, base)
  if (!path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep))
    throw Error('请指定仓库外的现有目录。')
  if (seat !== '05' && /[$%!\x60]/.test(base)) throw Error('请选用无命令行展开符的目录。')
  const files = checkedFiles()
  const dir = fs.mkdtempSync(path.join(base, independent ? '独立赛场-' : 'AI-Moving-' + seat + '-'))
  const room = path.join(dir, '选手工作区')
  const write = (target, data) => {
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, data, { flag: 'wx' })
  }
  for (const [name, data] of files) {
    if (!name.startsWith('template/')) continue
    // Only the two organizer shortcuts need to locate the portable executable.
    const bytes = independent && name.endsWith('.cmd')
      ? data.toString('utf8').replace(/^node /m, '"%~dp0选手工作区\\runtime\\node.exe" ')
      : data
    write(path.join(dir, name.slice('template/'.length)), bytes)
  }
  for (const sub of ['runs', 'work']) fs.mkdirSync(path.join(room, sub))
  if (seat === '05') {
    // Use the host's local installation for the original portable launcher.
    const runtime = path.join(room, 'runtime')
    write(path.join(runtime, 'enter.cjs'), files.get('opus/enter.cjs'))
    fs.copyFileSync(process.execPath, path.join(runtime, 'node.exe'), fs.constants.COPYFILE_EXCL)
    if (independent) fs.copyFileSync(path.join(__dirname, 'runtime/NODE-LICENSE.txt'), path.join(runtime, 'NODE-LICENSE.txt'), fs.constants.COPYFILE_EXCL)
  }
  const reader = require(path.join(dir, '计时与收卷', 'snapshot.cjs'))
  const bot = path.join(room, 'bot.cjs')
  if (reader.read(Infinity).data?.sha256 !== sha(files.get('template/选手工作区/bot.cjs')))
    throw Error('收卷预检失败。请检查 .NET Framework 4.x 和本机 NTFS 目录权限。')
  const fd = fs.openSync(bot, 'r+')
  try {
    if (reader.read(Infinity).reason !== 'writing') throw Error('保存中的文件未被正确识别。')
  } finally { fs.closeSync(fd) }
  const prompt = independent ? independentPrompt(files) : files.get('prompts/' + seat + '.txt').toString('utf8')
  write(path.join(dir, '开赛提示词.txt'), prompt.replace('{{START_CJS}}', () => path.join(room, 'start.cjs')))
  return dir
}

function independentPrompt(files = checkedFiles()) {
  const original = files.get('prompts/05.txt').toString('utf8')
  const identity = '你的参赛身份是 05 号选手「Opus 5.6」。'
  if (original.split(identity).length !== 2) throw Error('未能核对便携版开赛提示词。')
  return original.replace(identity, '你的参赛身份是独立参赛选手。')
}

module.exports = { checkedFiles, createRoom, independentPrompt }
if (require.main === module) {
  try {
    const args = process.argv.slice(2)
    if (args.length < 1 || args.length > 2) throw Error('用法  node competition/create-room.cjs 01 [仓库外的现有目录]')
    const dir = createRoom(...args)
    console.log('收卷预检通过，尚未开赛。只给选手打开下方目录，再单独发送生成的提示词。')
    console.log(path.join(dir, '选手工作区'))
    console.log(path.join(dir, '开赛提示词.txt'))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
