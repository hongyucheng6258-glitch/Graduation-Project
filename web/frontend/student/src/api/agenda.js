import request from './request'
import { prepareWeek } from '../utils/agenda.mjs'
export async function loadWeek() {
  return prepareWeek(await request.get('/agenda/week', { silent:true, skipMaintenanceRedirect:true }))
}
export const listPlans = page => request.get('/agenda/plans',{params:{page}})
export const createPlans = items => request.post('/agenda/plans',{ items })
export const changePlan = (id,action) => request.post('/agenda/plans/'+id+'/'+action)
