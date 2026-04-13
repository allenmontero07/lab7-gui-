import { emitter }     from './eventemitter.js'
import { state }       from './state.js'
import { DataService } from './dataservice.js'
import { render }      from './render.js'

// ── Observers ──────────────────────────────────────────────────────────────

emitter.on('registration:submit', (payload) => {
  state.loading = true
  state.errors  = []
  render()
  DataService.createRegistration(payload)
})

emitter.on('registration:success', (reg) => {
  state.loading  = false
  state.view     = 'success'
  state.lastCode = reg.code
  state.registrations.unshift(reg)
  render()
})

emitter.on('registration:error', (errors) => {
  state.loading = false
  state.errors  = errors
  render()
})

emitter.on('registrations:loaded', (list) => {
  state.registrations = list
  render()
})

emitter.on('registration:delete', (id) => {
  // Optimistic remove
  state.registrations = state.registrations.filter(r => r.id !== id)
  render()
  DataService.deleteRegistration(id)
})

emitter.on('registration:deleted', () => {
  DataService.listRegistrations()
})

// ── Boot ───────────────────────────────────────────────────────────────────

DataService.listRegistrations()
render()