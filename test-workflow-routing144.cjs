'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const release = path.resolve(process.argv[2] || __dirname)
const { Router } = require(path.join(release, 'routes.cjs'))
const { Projects } = require(path.join(release, 'projects.cjs'))
const { model } = require(path.join(release, 'engine.cjs'))
const { createWorkflow } = require(path.join(release, 'workflow144.cjs'))

function fixture(root, crash) {
  const metrics = () => ({ model, ready: true, device: 'cpu', load: 5, free: 24576, threads: 4 })
  const r = new Router({ metrics, reserve: 3072 })
  const projects = new Projects(r)
  projects.select('Workflow Test', true)
  r.mode = 'Cluster'
  r.service = {}
  let received = []
  const makeRow = id => ({
    id, name: id, allowed: true, local: false, requiresGuard: true,
    grant: { model, live: () => true, available: () => true, disabled: false },
    probe: async () => metrics(),
    async run(prompt) {
      if (crash) {
        fs.appendFileSync(path.join(root, 'dispatched'), id + '\n')
        process.exit(34)
      }
      received.push({ id, prompt })
      return 'Fixture review result'
    },
  })
  r.rows = [makeRow('approved Cell'), makeRow('other Cell')]
  return { r, received, control: q => createWorkflow(root, projects, () => !r.active)({ project: projects.current.id, ...q }) }
}

async function test() {
  const crashRoot = process.argv[3]
  if (crashRoot) {
    const { control } = fixture(crashRoot, true)
    const run = (await control({ action: 'list' })).runs.find(r => r.stage === 'approved')
    await control({ action: 'dispatch', id: run.id, revision: run.revision })
    throw Error('Crash injection did not reach the selected route')
  }
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lj144-route-'))
  const { r, received, control } = fixture(root, false)
  const create = () => control({ action: 'start', target: r.rows[0].id, confirm: true, draft: 'Review these synthetic facts.' })
  const command = (action, { id, revision }) => control({ action, id, revision })
  let run = await create()
  await assert.rejects(command('dispatch', run), /cannot be dispatched/)
  run = await command('approve', run)
  r.rows[0].grant.disabled = true
  await assert.rejects(command('dispatch', run), /unavailable/)
  assert.equal(received.length, 0)
  r.rows[0].grant.disabled = false
  const completed = await command('dispatch', run)
  assert.equal(completed.stage, 'completed')
  assert.deepEqual(received, [{ id: 'approved Cell', prompt: run.preview }])
  run = await command('approve', await create())
  const child = spawnSync(process.execPath, [__filename, release, root], { encoding: 'utf8' })
  assert.equal(child.status, 34, child.stderr)
  const restarted = fixture(root, false)
  const pending = (await restarted.control({ action: 'list' })).runs.find(record => record.id === run.id)
  assert.equal(pending.stage, 'dispatch recorded')
  await assert.rejects(restarted.control({ action: 'dispatch', id: run.id, revision: pending.revision }), /cannot be dispatched/)
  assert.deepEqual(restarted.received, [])
  assert.equal(fs.readFileSync(path.join(root, 'dispatched'), 'utf8'), 'approved Cell\n')
  console.log('PASS ' + process.platform + ' real router with synthetic peer, revocation, exact recipient and no replay after process exit at dispatch')
}

test().catch(error => { console.error(error); process.exitCode = 1 })
