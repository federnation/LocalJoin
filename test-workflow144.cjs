'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { once } = require('node:events')

async function test(release) {
  const linux = process.platform === 'linux'
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lj144-test-'))
  const env = {
    ...process.env, LANGSMITH_TRACING: 'true', LANGCHAIN_TRACING_V2: 'true',
    LANGSMITH_API_KEY: 'synthetic-no-credential',
  }
  if (linux) env.LOCALJOIN_WORKFLOW_HOME = root
  else {
    env.LOCALAPPDATA = root
    env.NODE_OPTIONS = '--require="' + path.join(__dirname, 'test-network144.cjs').split(path.sep).join('/') + '"'
  }
  const children = new Set()
  async function boot() {
    const child = linux
      ? spawn('bash', ['start-linux.sh', '--headless'], { cwd: release, env, detached: true })
      : spawn(process.env.ComSpec, ['/d', '/c', 'call "Start LocalJoin.cmd" --headless'], { cwd: release, env, windowsHide: true, windowsVerbatimArguments: true })
    children.add(child)
    child.stdin.end()
    let output = ''
    child.stderr.on('data', data => process.stderr.write(data))
    const [url, ticket] = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('Launcher did not provide its loopback URL')), 35000)
      child.once('error', error => { clearTimeout(timeout); reject(error) })
      child.once('exit', code => { clearTimeout(timeout); reject(Error('Launcher exited: ' + code)) })
      child.stdout.on('data', data => {
        output += data.toString()
        const match = /(http:\/\/127\.0\.0\.1:[0-9]+)\/#([a-f0-9]{64})/.exec(output)
        if (match) { clearTimeout(timeout); resolve(match.slice(1)) }
      })
    })
    const post = (name, headers, body) => fetch(url + name, {
      method: 'POST', headers: { origin: url, 'content-type': 'application/json', ...headers },
      body: body && JSON.stringify(body), signal: AbortSignal.timeout(20000),
    })
    const claim = await post('/claim', { 'x-launch': ticket })
    assert.equal(claim.status, 200)
    const page = await fetch(url)
    assert.match(await page.text(), /Workflow Lab/)
    const script = await fetch(url + '/workflow-ui144.js')
    assert.match(script.headers.get('content-type'), /javascript/)
    assert.equal((await post('/control', {}, { op: 'workflow144' })).status, 403)
    const { token } = await claim.json()
    const control = async body => {
      const response = await post('/control', { 'x-link': token }, body)
      assert.equal(response.status, 200)
      return response.json()
    }
    const project = 'Private · Personal'
    return {
      workflow: (action, fields) => control({ op: 'workflow144', project, action, ...fields }),
      async stop() {
        const closed = once(child, 'exit')
        assert.equal((await control({ op: 'exit' })).closed, true)
        if (!linux && child.exitCode === null) {
          const kill = spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true })
          await once(kill, 'exit')
        }
        await closed
        children.delete(child)
      },
    }
  }

  try {
    let app = await boot()
    assert.equal((await app.workflow('list')).runs.length, 0)
    assert.match((await app.workflow('start', { target: 'local', draft: 'Example draft' })).error, /Confirm/)
    let run = await app.workflow('start', { target: 'local', draft: 'Example draft', confirm: true })
    assert.equal(run.stage, 'awaiting approval')
    const ref = ({ id, revision }) => ({ id, revision })
    assert.match((await app.workflow('dispatch', ref(run))).error, /cannot be dispatched/)
    await app.stop()
    app = await boot()
    assert.deepEqual((await app.workflow('list')).runs, [run])
    assert.match((await app.workflow('approve', { ...ref(run), project: 'Private · Other' })).error, /refused/)
    run = await app.workflow('approve', ref(run))
    assert.equal(run.stage, 'approved')
    await app.stop()
    app = await boot()
    assert.deepEqual((await app.workflow('list')).runs, [run])
    const sent = await Promise.all([app.workflow('dispatch', ref(run)), app.workflow('dispatch', ref(run))])
    assert.equal(sent.filter(result => result.stage === 'completed').length, 1)
    assert.equal(sent.filter(result => result.error).length, 1)
    run = sent.find(result => result.stage === 'completed')
    assert.match(run.result, /Local checklist/)
    let rejected = await app.workflow('start', { target: 'local', draft: 'Reject example', confirm: true })
    rejected = await app.workflow('reject', ref(rejected))
    assert.equal(rejected.stage, 'rejected')
    assert.match((await app.workflow('dispatch', ref(rejected))).error, /cannot be dispatched/)
    await app.stop()
    app = await boot()
    assert.match((await app.workflow('dispatch', ref(run))).error, /cannot be dispatched/)
    const history = (await app.workflow('list')).runs
    assert.deepEqual(history.sort((a,b) => a.id.localeCompare(b.id)), [run, rejected].sort((a,b) => a.id.localeCompare(b.id)))
    await app.stop()
    console.log('PASS ' + process.platform + ' launcher, authorization, approval and completion across restarts, duplicate dispatch refusal and rejection')
  } finally {
    for (const child of children) {
      if (linux) { try { process.kill(-child.pid, 'SIGTERM') } catch {} }
      else if (child.exitCode === null) {
        const cleanup = spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true })
        await once(cleanup, 'exit')
      }
    }
  }
}

test(path.resolve(process.argv[2] || __dirname)).catch(error => { console.error(error); process.exitCode = 1 })
