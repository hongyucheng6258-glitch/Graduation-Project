import { createPlanner } from './navigationGrid.mjs'

let planner
self.onmessage = ({ data }) => {
  const { id, method, args, manifest } = data
  if (manifest) {
    planner = createPlanner(manifest)
    return
  }
  const result = method === 'route' ? planner.route(...args) : planner.nearest(...args)
  self.postMessage({ id, result })
}
