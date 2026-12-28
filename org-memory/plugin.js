import { host, ROUTES_AREA, SIDEBAR_NAV_AREA } from '@hermes/plugin-sdk'
import { jsx, jsxs } from 'react/jsx-runtime'
import { useEffect, useState } from 'react'

const SECTION_OPTIONS = [
  { id: 'decisions', label: 'Key decisions' },
  { id: 'open', label: 'Open questions' },
  { id: 'notes', label: 'Notes' }
]

function Item({ item }) {
  const meta = [item.owner, item.date].filter(Boolean).join(' · ')
  return jsxs('li', {
    className: 'py-2 border-b border-border last:border-0',
    children: [
      jsx('div', { className: 'font-medium', children: item.title }),
      item.detail ? jsx('div', { className: 'text-sm opacity-70', children: item.detail }) : null,
      meta ? jsx('div', { className: 'text-xs opacity-60 mt-1', children: meta }) : null
    ]
  })
}

function OrgMemoryPage({ ctx }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)
  const [form, setForm] = useState({ section: 'notes', title: '', detail: '', owner: '' })
  const [saving, setSaving] = useState(false)
  const [brief, setBrief] = useState(null)
  const [teams, setTeams] = useState([])
  const [team, setTeam] = useState('founders')

  useEffect(() => {
    let live = true
    ctx.rest('/data')
      .then((d) => { if (live) { setData(d); setError('') } })
      .catch((e) => { if (live) setError(String(e && e.message || e)) })
    ctx.rest('/teams')
      .then((t) => { if (live) setTeams(t.teams || []) })
      .catch(() => {})
    return () => { live = false }
  }, [tick])

  useEffect(() => {
    let live = true
    setBrief(null)
    ctx.rest('/brief?team=' + encodeURIComponent(team))
      .then((b) => { if (live) setBrief(b) })
      .catch(() => { if (live) setBrief({ content: null, message: 'Could not load this team brief.' }) })
    return () => { live = false }
  }, [tick, team])

  function briefSection() {
    const body = brief && brief.content
      ? jsx('pre', { className: 'whitespace-pre-wrap text-sm font-sans', children: brief.content })
      : jsx('p', { className: 'text-sm opacity-60', children: (brief && brief.message) || 'Loading brief…' })
    const picker = teams.length > 1
      ? jsx('select', {
          className: 'bg-transparent border border-border rounded px-2 py-1 text-sm mb-2',
          value: team,
          onChange: (e) => setTeam(e.target.value),
          children: teams.map((t) => jsx('option', { key: t.id, value: t.id, children: t.name }))
        })
      : null
    return jsxs('section', {
      className: 'rounded border border-border p-4',
      children: [
        jsx('h3', { className: 'font-semibold mb-1', children: "Today's brief" + (teams.length ? ' · ' + ((teams.find((t) => t.id === team) || {}).name || team) : '') }),
        picker,
        brief && brief.generated ? jsx('p', { className: 'text-xs opacity-60 mb-2', children: 'Generated ' + brief.generated }) : null,
        body
      ]
    })
  }

  function save() {
    if (!form.title.trim()) { setError('Title is required.'); return }
    setSaving(true)
    ctx.rest('/item', { method: 'POST', body: form })
      .then(() => {
        setForm({ section: form.section, title: '', detail: '', owner: '' })
        setSaving(false)
        setTick((n) => n + 1)
      })
      .catch((e) => { setSaving(false); setError(String(e && e.message || e)) })
  }

  // A team's own gateway does not serve Org Memory (founders only); say so instead of an error.
  if (error && !data) return jsx('div', { className: 'p-4 opacity-70', children: 'Org Memory is only available on the founders’ gateway.' })
  if (!data) return jsx('div', { className: 'p-4 opacity-70', children: 'Loading org memory…' })

  const input = (key, placeholder) => jsx('input', {
    className: 'bg-transparent border border-border rounded px-2 py-1 text-sm',
    placeholder,
    value: form[key],
    onChange: (e) => setForm({ ...form, [key]: e.target.value })
  })

  return jsxs('div', {
    className: 'grid gap-4 p-4',
    children: [
      briefSection(),
      jsxs('section', {
        className: 'rounded border border-border p-4',
        children: [
          jsx('h2', { className: 'text-lg font-semibold', children: data.company.name }),
          jsx('p', { className: 'opacity-70', children: data.company.tagline }),
          data.company.updated ? jsx('p', { className: 'text-xs opacity-60 mt-2', children: 'Last updated ' + data.company.updated }) : null
        ]
      }),
      ...data.sections.map((sec) => jsxs('section', {
        key: sec.id,
        className: 'rounded border border-border p-4',
        children: [
          jsx('h3', { className: 'font-semibold mb-2', children: sec.title + ' (' + sec.items.length + ')' }),
          sec.items.length
            ? jsx('ul', { children: sec.items.map((it, i) => jsx(Item, { key: i, item: it })) })
            : jsx('p', { className: 'text-sm opacity-60', children: 'Nothing here yet.' })
        ]
      })),
      jsxs('section', {
        className: 'rounded border border-border p-4 grid gap-2',
        children: [
          jsx('h3', { className: 'font-semibold', children: 'Add to org memory' }),
          jsx('select', {
            className: 'bg-transparent border border-border rounded px-2 py-1 text-sm',
            value: form.section,
            onChange: (e) => setForm({ ...form, section: e.target.value }),
            children: SECTION_OPTIONS.map((o) => jsx('option', { key: o.id, value: o.id, children: o.label }))
          }),
          input('title', 'Title'),
          input('detail', 'Detail (optional)'),
          input('owner', 'Owner (optional)'),
          error ? jsx('div', { className: 'text-sm text-red-400', children: error }) : null,
          jsx('button', {
            className: 'justify-self-start rounded border border-border px-3 py-1 text-sm',
            disabled: saving,
            onClick: save,
            children: saving ? 'Saving…' : 'Save'
          })
        ]
      })
    ]
  })
}

export default {
  id: 'org-memory',
  name: 'Org Memory',
  register(ctx) {
    ctx.registerMany([
      { id: 'page', area: ROUTES_AREA, data: { path: '/org-memory' }, render: () => jsx(OrgMemoryPage, { ctx }) }
    ])
    // Show the menu item only while the connected gateway serves Org Memory (founders).
    // Team gateways (e.g. Sales) don't, so the item is hidden there.
    let shown = null
    const setNav = (on) => {
      if (on === shown) return
      shown = on
      ctx.registerMany([
        { id: 'nav', area: SIDEBAR_NAV_AREA, enabled: on, data: { path: '/org-memory', label: 'Org Memory', codicon: 'book' } }
      ])
    }
    const probe = () => ctx.rest('/teams').then(() => setNav(true), () => setNav(false))
    setNav(false)
    probe()
    ctx.setInterval(probe, 5000)
  }
}
