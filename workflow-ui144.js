'use strict'
{
  const lab = $('workflow144')
  const route = $('workflowTarget144')
  const select = $('workflowRun144')
  const status = $('workflowStatus144')
  const records = new Map()
  let run
  let busy = false
  let project

  function show(next) {
    run = next
    $('workflowPreview144').textContent = run?.preview ?? ''
    $('workflowResult144').textContent = run?.result ?? ''
    $('workflowRecipient144').textContent = run?.target.name ?? ''
    $('workflowApprove144').disabled = run?.stage !== 'awaiting approval'
    $('workflowReject144').disabled = run?.stage !== 'awaiting approval'
    $('workflowDispatch144').disabled = run?.stage !== 'approved'
    status.textContent = run?.stage === 'dispatch recorded'
      ? 'Dispatch recorded. If no result arrives, its outcome is unknown. This run cannot be sent again.'
      : run?.stage ?? 'No workflow selected.'
  }

  async function send(action, details = {}) {
    if (busy) return
    const currentProject = state?.project
    if (!currentProject) { status.textContent = 'Open a LocalJoin project first.'; return }
    busy = true
    try {
      const result = await api('workflow144', { project: currentProject, action, ...details })
      if (state?.project !== currentProject) return
      if (result.error) { status.textContent = result.error; return }
      if (action !== 'list') {
        const option = new Option(result.id.slice(0, 8), result.id)
        if (![...select.options].some(item => item.value === result.id)) select.add(option)
        records.set(result.id, result)
        select.value = result.id
        show(result)
        return
      }
      const previous = project === currentProject ? select.value : ''
      project = currentProject
      select.replaceChildren(new Option('Choose a saved run', ''), ...result.runs.map(r => new Option(r.id.slice(0, 8) + ' · ' + r.stage, r.id)))
      select.value = [...select.options].some(item => item.value === previous) ? previous : ''
      const previousRoute = route.value
      route.replaceChildren(new Option('Local checklist', 'local'), ...result.targets.map(t => new Option(t.name + ' · ' + t.model, t.id)))
      if ([...route.options].some(item => item.value === previousRoute)) route.value = previousRoute
      records.clear()
      for (const saved of result.runs) records.set(saved.id, saved)
      select.onchange = () => show(records.get(select.value))
      show(result.runs.find(r => r.id === select.value))
    } catch { status.textContent = 'Workflow request failed. Refresh the Lab.' }
    finally { busy = false }
  }

  document.addEventListener('workflow-project-changed', () => {
    records.clear()
    select.replaceChildren(new Option('Choose a saved run', ''))
    route.replaceChildren(new Option('Local checklist', 'local'))
    workflowDraft144.value = ''
    workflowConsent144.checked = false
    show()
  })
  lab.addEventListener('toggle', () => { if (lab.open) void send('list') })
  $('workflowRefresh144').onclick = () => send('list')
  $('workflowStart144').onclick = () => send('start', {
    draft: $('workflowDraft144').value, target: route.value, confirm: $('workflowConsent144').checked,
  })
  for (const [button, action] of [['Approve', 'approve'], ['Reject', 'reject'], ['Dispatch', 'dispatch']]) {
    $('workflow' + button + '144').onclick = () => {
      if (run) void send(action, { id: run.id, revision: run.revision })
    }
  }
  show()
}
