import { Annotation, Command, END, MemorySaver, START, StateGraph, interrupt } from '@langchain/langgraph'
import { deserialize, serialize } from 'node:v8'

const state = Annotation.Root({
  draft: Annotation(),
  approved: Annotation(),
  result: Annotation(),
})

export async function step(id, checkpoint, action, draft, review) {
  const saver = new MemorySaver()
  if (checkpoint) Object.assign(saver, deserialize(checkpoint))
  const graph = new StateGraph(state)
    .addNode('approval', () => ({ approved: interrupt('Review the exact draft') === true }))
    .addNode('review', async ({ draft: input }) => {
      interrupt('Ready for explicit dispatch')
      return { result: await review(input) }
    })
    .addEdge(START, 'approval')
    .addConditionalEdges('approval', ({ approved }) => approved ? 'review' : END, ['review', END])
    .addEdge('review', END)
    .compile({ checkpointer: saver })
  const config = { configurable: { thread_id: id }, recursionLimit: 8 }
  const input = action === 'start' ? { draft } : new Command({ resume: action !== 'reject' })
  const result = await graph.invoke(input, { ...config, durability: 'sync' })
  const snapshot = await graph.getState(config)
  const expected = action === 'start' ? 'approval' : action === 'approve' ? 'review' : undefined
  if (snapshot.next.length !== (expected ? 1 : 0) || snapshot.next[0] !== expected) {
    throw Error('Workflow did not reach its expected checkpoint')
  }
  return { checkpoint: serialize({ storage: saver.storage, writes: saver.writes }), result: result.result }
}
