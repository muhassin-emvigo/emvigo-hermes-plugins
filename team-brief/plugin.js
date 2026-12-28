import { ROUTES_AREA, SIDEBAR_NAV_AREA } from '@hermes/plugin-sdk'
import { jsx, jsxs } from 'react/jsx-runtime'
import { useEffect, useState } from 'react'

// Shows the CONNECTED gateway's own team brief and notes. Each team's Hermes home
// serves its own /api/plugins/team-brief, so a sales gateway only ever returns sales.

function Card({ title, result }) {
  return jsxs('section', {
    className: 'rounded border border-border p-4',
    children: [
      jsx('h3', { className: 'font-semibold mb-1', children: title }),
      result && result.generated ? jsx('p', { className: 'text-xs opacity-60 mb-2', children: 'Generated ' + result.generated }) : null,
      result && result.content
        ? jsx('pre', { className: 'whitespace-pre-wrap text-sm font-sans', children: result.content })
        : jsx('p', { className: 'text-sm opacity-60', children: (result && result.message) || 'Loading…' })
    ]
  })
}

function TeamBriefPage({ ctx }) {
  const [brief, setBrief] = useState(null)
  const [notes, setNotes] = useState(null)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    let live = true
    ctx.rest('/brief')
      .then((b) => { if (live) setBrief(b) })
      .catch(() => { if (live) setMissing(true) })
    ctx.rest('/notes')
      .then((n) => { if (live) setNotes(n) })
      .catch(() => {})
    return () => { live = false }
  }, [])

  if (missing) {
    return jsx('div', { className: 'p-4 opacity-70', children: 'This gateway has no team brief. Team briefs show on each team’s own gateway.' })
  }
  const name = (brief && brief.name) || 'Team'
  return jsxs('div', {
    className: 'grid gap-4 p-4',
    children: [
      jsx(Card, { title: "Today's brief · " + name, result: brief }),
      jsx(Card, { title: name + ' notes', result: notes })
    ]
  })
}

export default {
  id: 'team-brief',
  name: 'Team Brief',
  register(ctx) {
    ctx.registerMany([
      { id: 'page', area: ROUTES_AREA, data: { path: '/team-brief' }, render: () => jsx(TeamBriefPage, { ctx }) }
    ])
    // Show the menu item only while the connected gateway is a team gateway with a brief.
    let shown = null
    const setNav = (on) => {
      if (on === shown) return
      shown = on
      ctx.registerMany([
        { id: 'nav', area: SIDEBAR_NAV_AREA, enabled: on, data: { path: '/team-brief', label: 'Team Brief', codicon: 'note' } }
      ])
    }
    const probe = () => ctx.rest('/info').then(() => setNav(true), () => setNav(false))
    setNav(false)
    probe()
    ctx.setInterval(probe, 5000)
  }
}
