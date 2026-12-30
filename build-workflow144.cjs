'use strict'
const fs = require('node:fs/promises')
const esbuild = require('esbuild')

esbuild.build({
  entryPoints: ['workflow-graph.mjs'],
  outfile: 'workflow-vendor.cjs',
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  legalComments: 'eof',
  metafile: true,
  plugins: [{
    name: 'local-workflow-callbacks',
    setup(build) {
      build.onLoad({ filter: /@langchain[\\/]core[\\/]dist[\\/]callbacks[\\/]manager\.js$/ }, async ({ path }) => {
        let contents = await fs.readFile(path, 'utf8')
        for (const [name, expression] of Object.entries({
          verboseEnabled: 'getEnvironmentVariable("LANGCHAIN_VERBOSE") === "true" || options?.verbose',
          traceableRunTree: 'LangChainTracer.getTraceableRunTree()',
          tracingV2Enabled: 'traceableRunTree?.tracingEnabled ?? isTracingEnabled()',
          tracingEnabled: 'tracingV2Enabled || (getEnvironmentVariable("LANGCHAIN_TRACING") ?? false)',
        })) {
          const line = 'const ' + name + ' = ' + expression + ';'
          if (!contents.includes(line)) throw Error('Review changed callback manager: ' + name)
          contents = contents.replace(line, 'const ' + name + ' = ' + (name === 'traceableRunTree' ? 'undefined' : 'false') + ';')
        }
        return { contents, loader: 'js' }
      })
    },
  }],
}).then(async ({ metafile }) => {
  const sources = Object.keys(metafile.inputs)
  if (!sources.some(file => file.endsWith('/callbacks/manager.js'))) throw Error('Expected callback implementation')
  const modules = new Set(sources.filter(file => file.startsWith('node_modules/')).map(file => {
    const [, scope, name] = file.split('/')
    return scope.startsWith('@') ? scope + '/' + name : scope
  }))
  const notices = ['LocalJoin Workflow Lab dependencies', 'Versions and license notices for modules bundled in workflow-vendor.cjs.']
  for (const name of [...modules].sort()) {
    const dir = 'node_modules/' + name + '/'
    const pkg = JSON.parse(await fs.readFile(dir + 'package.json', 'utf8'))
    const legal = (await fs.readdir(dir)).filter(file => /^(license|licence|copying|notice)(\.|$)/i.test(file))
    if (legal.length === 0 && !pkg.license) throw Error('Missing license metadata: ' + name)
    notices.push(name + '@' + pkg.version + ' · ' + (pkg.license ?? 'see below'))
    for (const file of legal) notices.push(await fs.readFile(dir + file, 'utf8'))
  }
  await fs.writeFile('WORKFLOW-THIRD-PARTY.txt', notices.join('\n\n') + '\n')
}).catch(error => { console.error(error); process.exitCode = 1 })
