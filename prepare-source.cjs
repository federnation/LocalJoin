'use strict'
const fs = require('node:fs')
const { createHash } = require('node:crypto')
process.chdir(__dirname)

const optionalBuildFiles = new Set([
  'loader.exe',
  'loader-linux',
  'llama-b13665-bin-win-cpu-x64.zip',
  'llama-b13665-bin-win-vulkan-x64.zip',
  'llama-b13665-bin-ubuntu-x64.tar.gz',
])
const text = /\.(c|h|cjs|js|json|md|txt|cmd|ps1|sh|svg|html|css)$/i
const names = fs.readdirSync('.').filter(name =>
  /^[a-z0-9][a-z0-9_. -]+$/i.test(name)
  && (text.test(name) || optionalBuildFiles.has(name))
)
const checksums = []
for (const name of names.sort()) {
  if (!fs.lstatSync(name).isFile()) throw new Error('Expected a regular file: ' + name)
  const hash = createHash('sha256').update(fs.readFileSync(name)).digest('hex')
  checksums.push(hash + '  ' + name)
}
fs.writeFileSync('SHA256SUMS', checksums.join('\n') + '\n')
console.log('Prepared the local source manifest for ' + names.length + ' files.')

