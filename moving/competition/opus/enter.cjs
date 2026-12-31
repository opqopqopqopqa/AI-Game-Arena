'use strict'
// Windows PowerShell may keep a caller's capture pipe open for the guard's whole lifetime.
// Give the official start command its own windowless process, then relay its UTF-8 output.
// No separate timer, no change to the official session, no network or elevated privileges.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),util=require('node:util')
const {spawnSync}=require('node:child_process')
const room=path.dirname(__dirname)
process.chdir(room)
const log=id=>path.join(room,'work','entry-'+id+'.log')
if(process.argv[2]==='relay'){
 const id=process.argv[3]
 if(!/^[0-9a-f]{24}$/.test(id))throw new Error('启动参数无效')
 const write=(...v)=>fs.appendFileSync(log(id),util.format(...v)+'\n','utf8')
 console.log=console.error=write
 require('../start.cjs')
}else{
 const id=crypto.randomBytes(12).toString('hex')
 const file=log(id)
 fs.mkdirSync(path.dirname(file),{recursive:true})
 fs.writeFileSync(file,'',{flag:'wx'})
 const shell=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
 const script="$ErrorActionPreference='Stop';$p=Start-Process -FilePath (Resolve-Path -LiteralPath '.\\runtime\\node.exe').Path -ArgumentList @('runtime/enter.cjs','relay','"+id+"') -WorkingDirectory (Get-Location).Path -WindowStyle Hidden -PassThru;$p.WaitForExit();exit $p.ExitCode"
 const child=spawnSync(shell,['-NoProfile','-NonInteractive','-Command',script],{cwd:room,windowsHide:true,stdio:['ignore','pipe','pipe'],timeout:45000})
 const reply=fs.readFileSync(file,'utf8')
 process.stdout.write(reply)
 if(child.error||child.status!==0||!/【开赛成功】|【继续本场】/.test(reply)){
  console.error('未确认开赛。请保留目录，并让协助人重新双击比赛助手核验状态。请勿另开新场。')
  if(child.error)console.error(child.error.message)
  if(child.stderr?.length)process.stderr.write(child.stderr)
  process.exitCode=child.status||2
 }
}
