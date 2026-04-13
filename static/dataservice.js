import { emitter } from './eventemitter.js'

const BASE = '/api'

export const DataService = {
  async createRegistration(payload) {
    try {
      const res = await fetch(`${BASE}/registrations`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(payload),
      })

      const data = await res.json()

      if (!res.ok) {
        emitter.emit('registration:error', data.errors ?? ['Something went wrong.'])
        return
      }

      emitter.emit('registration:success', data)
    } catch (err) {
      emitter.emit('registration:error', ['Network error — is the server running?'])
    }
  },

  async listRegistrations() {
    try {
      const res  = await fetch(`${BASE}/registrations`)
      const data = await res.json()
      emitter.emit('registrations:loaded', data)
    } catch (err) {
      console.error('Failed to load registrations:', err)
    }
  },

  async deleteRegistration(id) {
    try {
      await fetch(`${BASE}/registrations/${id}`, { method: 'DELETE' })
      emitter.emit('registration:deleted', id)
    } catch (err) {
      console.error('Failed to delete registration:', err)
    }
  },
}   