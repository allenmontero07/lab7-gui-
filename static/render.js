import { state }   from './state.js'
import { emitter } from './eventemitter.js'

// ─── Client-side validation (mirrors server rules) ───────────────────────

function validateForm(payload) {
  const errs = []

  if (!payload.name)  errs.push('Name is required.')
  if (!payload.email) errs.push('Email is required.')

  if (!payload.date) {
    errs.push('Event date is required.')
  } else {
    const chosen = new Date(payload.date)
    const today  = new Date(); today.setHours(0,0,0,0)
    if (isNaN(chosen) || chosen <= today) errs.push('Event date must be in the future.')
  }

  const t = Number(payload.tickets)
  if (!Number.isInteger(t) || t < 1 || t > 5) errs.push('Tickets must be between 1 and 5.')

  if (!payload.terms) errs.push('You must accept the terms.')

  return errs
}

// ─── Sub-renders ──────────────────────────────────────────────────────────

function renderErrors() {
  if (!state.errors.length) return ''
  return `<ul class="error-list">${state.errors.map(e => `<li>${e}</li>`).join('')}</ul>`
}

function renderForm() {
  return `
    <section class="panel form-panel">
      <div class="panel-label">01 / REGISTER</div>
      <h2 class="panel-title">Claim your seat</h2>

      ${renderErrors()}

      <form id="reg-form">
        <div class="field-row">
          <div class="field">
            <label for="name">Full name</label>
            <input id="name" name="name" type="text" placeholder="Ada Lovelace" autocomplete="name" />
          </div>
          <div class="field">
            <label for="email">Email</label>
            <input id="email" name="email" type="email" placeholder="ada@example.com" autocomplete="email" />
          </div>
        </div>

        <div class="field-row">
          <div class="field">
            <label for="date">Event date</label>
            <input id="date" name="date" type="date" />
            <span class="field-hint">Must be a future date</span>
          </div>
          <div class="field">
            <label for="tickets">Tickets <span class="field-hint">(1–5)</span></label>
            <input id="tickets" name="tickets" type="number" min="1" max="5" placeholder="1" />
          </div>
        </div>

        <label class="checkbox-row">
          <input id="terms" name="terms" type="checkbox" />
          <span>I agree to the <a href="#" class="link">terms &amp; conditions</a></span>
        </label>

        <button class="btn-submit" type="submit" ${state.loading ? 'disabled' : ''}>
          ${state.loading
            ? '<span class="dot-loader"><span></span><span></span><span></span></span>'
            : 'Register →'}
        </button>
      </form>
    </section>`
}

function renderSuccess() {
  return `
    <section class="panel success-panel">
      <div class="panel-label">✓ CONFIRMED</div>
      <h2 class="panel-title">You're in.</h2>
      <p class="success-sub">Check your inbox — a confirmation is on its way.</p>
      <div class="code-block">
        <span class="code-label">confirmation code</span>
        <span class="code-value">${state.lastCode ?? '—'}</span>
      </div>
      <button class="btn-ghost" id="btn-back">← Register another</button>
    </section>`
}

function renderRegistrations() {
  const list = state.registrations
  return `
    <section class="panel list-panel">
      <div class="panel-label">02 / ATTENDEES</div>
      <h2 class="panel-title">Who's coming <span class="count-pill">${list.length}</span></h2>

      ${list.length === 0
        ? '<p class="empty">No registrations yet.</p>'
        : `<ul class="attendee-list">
            ${list.map(r => `
              <li class="attendee-row" data-id="${r.id}">
                <div class="attendee-info">
                  <span class="attendee-name">${r.name}</span>
                  <span class="attendee-meta">${r.email} · ${r.tickets} ticket${r.tickets > 1 ? 's' : ''} · ${r.date}</span>
                </div>
                <div class="attendee-right">
                  <span class="attendee-code">${r.code}</span>
                  <button class="btn-delete" data-id="${r.id}" title="Remove">✕</button>
                </div>
              </li>`).join('')}
           </ul>`}
    </section>`
}

// ─── Main render + event wiring ───────────────────────────────────────────

export function render() {
  const app = document.querySelector('#app')
  if (!app) return

  app.innerHTML = `
    <div class="layout">
      ${state.view === 'success' ? renderSuccess() : renderForm()}
      ${renderRegistrations()}
    </div>`

  // Form submit
  const form = document.querySelector('#reg-form')
  if (form) {
    form.addEventListener('submit', e => {
      e.preventDefault()
      const fd = new FormData(e.target)
      const payload = {
        name:    fd.get('name').trim(),
        email:   fd.get('email').trim(),
        date:    fd.get('date'),
        tickets: parseInt(fd.get('tickets'), 10),
        terms:   fd.get('terms') === 'on',
      }

      // Client-side validation first
      const errs = validateForm(payload)
      if (errs.length) {
        state.errors = errs
        render()
        return
      }

      state.errors = []
      emitter.emit('registration:submit', payload)
    })
  }

  // Back button
  const back = document.querySelector('#btn-back')
  if (back) {
    back.addEventListener('click', () => {
      state.view    = 'form'
      state.lastCode = null
      render()
    })
  }

  // Delete buttons
  document.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      emitter.emit('registration:delete', Number(btn.dataset.id))
    })
  })
}