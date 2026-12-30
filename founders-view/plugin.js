// Founders view - Hermes Desktop half.
// Plain ESM, no JSX, no build step. Only these specifiers resolve:
//   @hermes/plugin-sdk, react, react/jsx-runtime
//
// Data comes from the plugin's own routes (ctx.rest). Hermes writes the words: the page sends it the
// facts the backend computed and asks for plain sentences, in a hidden session (host.request).
// Numbers always come from code; if Hermes is unavailable a sentence built here is shown instead.
import * as SDK from '@hermes/plugin-sdk'
import { host, ROUTES_AREA, SIDEBAR_NAV_AREA, PALETTE_AREA } from '@hermes/plugin-sdk'
import { createElement as h, useCallback, useEffect, useRef, useState } from 'react'

const ID = 'founders-view'
const PATH = '/founders-view'
const POLL_MS = 5 * 60 * 1000
const BRIEF_TTL_MS = 30 * 60 * 1000
const AGENT_TIMEOUT_MS = 120 * 1000

// Neutrals and accent come from the Hermes theme. Hermes documents no status colours, so red and
// amber fall back to fixed hues. The page never sets its own background.
const CSS = `
.ecd{--risk:var(--ui-danger,#d4553f);--warn:var(--ui-warning,#c58a1d);--good:var(--ui-success,#3f9a64);
  --info:var(--ui-accent,#2f8fa3);--muted:var(--ui-text-tertiary,color-mix(in srgb,currentColor 55%,transparent));
  --line:var(--ui-stroke-secondary,color-mix(in srgb,currentColor 13%,transparent));
  --dim:var(--ui-text-secondary,color-mix(in srgb,currentColor 65%,transparent));
  --faint:var(--ui-text-quaternary,color-mix(in srgb,currentColor 45%,transparent));
  --soft:color-mix(in srgb,currentColor 5%,transparent);
  height:100%;display:flex;flex-direction:column;min-height:0;overflow-y:auto;font-size:13.5px;line-height:1.5}
.ecd *{box-sizing:border-box}
.ecd button,.ecd input,.ecd select,.ecd textarea{font:inherit;color:inherit}
.ecd-head{display:flex;align-items:baseline;gap:12px;padding:20px 28px 0;flex-wrap:wrap}
.ecd-head h1{font-size:21px;font-weight:650;margin:0;letter-spacing:-.01em}
.ecd-upd{color:var(--faint);font-size:12px}.ecd-upd[data-stale=true]{color:var(--warn)}
.ecd-grow{flex:1}
.ecd-btn{border:1px solid var(--line);background:var(--soft);border-radius:8px;padding:6px 12px;cursor:pointer}
.ecd-btn:hover{border-color:var(--dim)}.ecd-btn[disabled]{opacity:.5;cursor:default}
.ecd-btn.primary{border-color:var(--info);color:var(--info)}
.ecd-link{border:0;background:none;padding:0;color:var(--info);cursor:pointer;font-size:12.5px}
.ecd-brief{margin:16px 28px 0;padding:14px 18px;border-radius:14px;border:1px solid var(--line);display:flex;gap:12px}
.ecd-who{flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:13px;
  color:var(--info);background:color-mix(in srgb,var(--info) 14%,transparent)}
.ecd-brief p{margin:0;font-size:14.5px;line-height:1.6;white-space:pre-line}
.ecd-brief ul{margin:0;padding-left:18px}.ecd-brief li{margin:2px 0;line-height:1.5}
.ecd-brief .top{display:flex;align-items:center;gap:8px;margin-bottom:4px}
.ecd-brief .top b{font-size:13px}
.ecd-brief.min{padding:8px 14px}.ecd-brief.min .ecd-who{width:22px;height:22px;font-size:11px}
.ecd-brief .foot{margin-top:6px;color:var(--faint);font-size:12px;display:flex;gap:12px;align-items:center}
.ecd-nums{display:flex;gap:28px;padding:16px 28px 4px;flex-wrap:wrap}
.ecd-num .v{font-size:26px;font-weight:650;font-variant-numeric:tabular-nums;line-height:1.1}
.ecd-num .k{color:var(--dim);font-size:12.5px}
.ecd-num[data-alert=true] .v{color:var(--risk)}
.ecd-bar{display:flex;gap:6px;align-items:center;padding:14px 28px 10px;flex-wrap:wrap}
.ecd-tab{border:0;background:none;padding:5px 10px;border-radius:8px;cursor:pointer;color:var(--dim);font-weight:600}
.ecd-tab[aria-selected=true]{background:var(--soft);color:inherit}
.ecd-bar select{border:1px solid var(--line);background:transparent;border-radius:8px;padding:4px 8px}
/* The open list is drawn by the system in its own light or dark scheme, which can differ from the theme: use its matching pair. */
.ecd option{background-color:Canvas;color:CanvasText}
.ecd-search{position:relative;margin-left:auto;width:min(300px,100%)}
.ecd-search input{width:100%;border:1px solid var(--line);background:transparent;border-radius:8px;padding:6px 10px}
.ecd-results{position:absolute;top:110%;left:0;right:0;z-index:6;border:1px solid var(--line);border-radius:10px;
  background:var(--ui-bg-elevated,Canvas);box-shadow:0 8px 24px rgba(0,0,0,.18);max-height:340px;overflow:auto}
.ecd-results button{display:block;width:100%;text-align:left;border:0;background:none;padding:8px 12px;cursor:pointer}
.ecd-results button:hover{background:var(--soft)}
.ecd-split{flex:1 0 460px;min-height:0;display:grid;grid-template-columns:minmax(290px,380px) 1fr;border-top:1px solid var(--line)}
.ecd-list{border-right:1px solid var(--line);overflow-y:auto;min-height:0;padding-bottom:24px}
.ecd-lane-h{display:flex;align-items:center;gap:8px;width:100%;text-align:left;border:0;background:none;
  padding:14px 16px 6px;cursor:pointer;color:var(--dim)}
.ecd-lane-h b{font-size:13px;color:var(--t)}
.ecd-lane-h .n{font-variant-numeric:tabular-nums}
.ecd-lane-h .chev{transition:transform .15s;font-size:11px}
.ecd-lane-h[aria-expanded=false] .chev{transform:rotate(-90deg)}
.ecd-lane-empty{padding:4px 16px 10px;color:var(--faint);font-size:12.5px}
.ecd-item{display:block;width:100%;text-align:left;border:0;background:none;padding:9px 16px 9px 18px;cursor:pointer;
  position:relative;border-radius:0}
.ecd-item:hover{background:var(--soft)}
.ecd-item[aria-current=true]{background:color-mix(in srgb,var(--info) 11%,transparent)}
.ecd-item::before{content:"";position:absolute;left:6px;top:15px;width:6px;height:6px;border-radius:50%;background:var(--t)}
.ecd-item .r1{display:flex;gap:8px;align-items:baseline}
.ecd-item .nm{font-weight:600;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ecd-item .why{color:var(--dim);font-size:12.5px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.ecd-more{width:100%;border:0;background:none;padding:6px 18px;text-align:left;color:var(--info);cursor:pointer;font-size:12.5px}
.ecd-ico{display:inline-flex;gap:3px;flex:none}
.ecd-ico span{font-size:10.5px;color:var(--faint);border:1px solid var(--line);border-radius:4px;padding:0 4px;line-height:15px}
.ecd-detail{overflow-y:auto;min-height:0;padding:22px 30px 48px}
.ecd-detail h2{font-size:21px;margin:0;font-weight:650;letter-spacing:-.01em}
.ecd-sub{color:var(--dim);font-size:13px;margin-top:2px}
.ecd-card{margin-top:16px;padding:14px 16px;border-radius:12px;border:1px solid var(--line)}
.ecd-card h3{margin:0 0 6px;font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:var(--faint);font-weight:650}
.ecd-card p{margin:0;white-space:pre-line}
.ecd-card.status{border-left:4px solid var(--t)}
.ecd-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.ecd-out{margin-top:12px;padding:12px 14px;border-radius:10px;background:var(--soft);white-space:pre-line}
.ecd-ask{display:flex;gap:8px;margin-top:12px}
.ecd-ask input{flex:1;border:1px solid var(--line);background:transparent;border-radius:8px;padding:6px 10px}
.ecd-note{color:var(--faint);font-size:12px;margin-top:6px}
.ecd-err{color:var(--risk);font-size:12.5px;margin-top:6px}
.ecd details{margin-top:14px;border-top:1px solid var(--line);padding-top:10px}
.ecd summary{cursor:pointer;color:var(--dim);font-weight:600;list-style:none}
.ecd summary::before{content:"▸ ";font-size:11px}.ecd details[open] summary::before{content:"▾ "}
.ecd-tbl{width:100%;border-collapse:collapse;margin-top:8px}
.ecd-tbl th{text-align:left;font-size:12px;color:var(--faint);font-weight:600;padding:2px 8px 6px 0}
.ecd-tbl td{padding:6px 8px 6px 0;border-top:1px solid var(--line);vertical-align:top}
.ecd-tbl .num{text-align:right;font-variant-numeric:tabular-nums}
.ecd-tbl tr[data-quiet=true] td{color:var(--faint)}
.ecd-tl{list-style:none;margin:8px 0 0;padding:0}
.ecd-tl li{display:grid;grid-template-columns:80px 1fr;gap:10px;padding:7px 0;border-top:1px solid var(--line)}
.ecd-tl .when{color:var(--faint);font-size:12px}
.ecd-tl .x{color:var(--dim);font-size:12.5px;white-space:pre-line;overflow-wrap:anywhere}
.ecd-empty{padding:40px 16px;color:var(--faint);text-align:center}
.ecd-dots::after{content:"…";animation:ecd-d 1.2s steps(3) infinite}
@keyframes ecd-d{0%{content:"."}50%{content:".."}100%{content:"..."}}
.ecd-cal{margin:12px 28px 0;padding:12px 18px;border-radius:14px;border:1px solid var(--line)}
.ecd-cal .top{display:flex;align-items:center;gap:8px}
.ecd-cal .top b{font-size:13px}
.ecd-cal ul{list-style:none;margin:8px 0 0;padding:0;max-height:220px;overflow-y:auto}
.ecd-cal .day{margin-top:10px;font-size:12px;font-weight:600;color:var(--dim)}
.ecd-cal .day+ul{max-height:170px}
.ecd-cal li{display:grid;grid-template-columns:118px 1fr auto;gap:12px;align-items:baseline;padding:6px 0;border-top:1px solid var(--line)}
.ecd-cal li:first-child{border-top:0}
.ecd-cal .t{font-variant-numeric:tabular-nums;color:var(--dim);font-size:12.5px;white-space:nowrap}
.ecd-cal .ti{font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ecd-cal .w{color:var(--faint);font-size:12px;font-weight:400;margin-left:8px}
.ecd-cal .go{display:flex;gap:12px;white-space:nowrap}
.ecd-cal li[data-past=true] .ti,.ecd-cal li[data-past=true] .t{color:var(--faint);font-weight:400}
.ecd-cal .tag{font-size:11px;font-weight:650;border-radius:5px;padding:0 6px;margin-right:6px;
  color:var(--info);background:color-mix(in srgb,var(--info) 14%,transparent)}
.ecd-cal .tag.now{color:var(--good);background:color-mix(in srgb,var(--good) 16%,transparent)}
.ecd-chat{margin-top:10px;border-top:1px solid var(--line);padding-top:10px}
.ecd-chat .msgs{max-height:260px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;margin-bottom:8px}
.ecd-chat .m{padding:8px 12px;border-radius:10px;white-space:pre-line;max-width:85%;line-height:1.5}
.ecd-chat .m.you{align-self:flex-end;background:color-mix(in srgb,var(--info) 14%,transparent)}
.ecd-chat .m.bot{align-self:flex-start;background:var(--soft)}
.ecd-chat .hint{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.ecd-chat .hint button{border:1px solid var(--line);background:none;border-radius:999px;padding:2px 10px;cursor:pointer;color:var(--dim);font-size:12px}
.ecd-chat .hint button:hover{border-color:var(--dim)}
@media (max-width:900px){.ecd-split{flex-basis:90vh;grid-template-columns:1fr}.ecd-list{max-height:45vh;border-right:0;border-bottom:1px solid var(--line)}}
`

const tone = (t) => `var(--${t || 'muted'})`
const LANES = {
  now: { label: 'Needs you today', tone: 'risk', open: true, show: 50 },
  week: { label: 'This week', tone: 'warn', open: false, show: 15 },
  watch: { label: 'Keep an eye on', tone: 'muted', open: false, show: 15 },
}
const SOURCE = { crm: 'Zoho', whatsapp: 'WhatsApp', email: 'Email' }

function when(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  const mins = (Date.now() - d.getTime()) / 60000
  if (mins < 1) return 'just now'
  if (mins < 60) return `${Math.round(mins)} min ago`
  if (mins < 24 * 60) return `${Math.round(mins / 60)} h ago`
  const opts = d.getFullYear() === new Date().getFullYear()
    ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }
  return d.toLocaleDateString(undefined, opts)
}

const errText = (e) => {
  const d = e && (e.detail || (e.body && e.body.detail))
  return (d && (d.message || d)) || (e && e.message) || String(e)
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`

// ---------------------------------------------------------------- Hermes ------
// One hidden session per question, so answers never pile up in the user's session list.
// Event frames are read defensively: params may arrive flat or wrapped.
function openHiddenSession(title) {
  return host.request('session.create', { title: title || 'Founders view', hidden: true, source: ID }).then((created) => {
    const sid = created && (created.session_id || (created.result && created.result.session_id))
    if (!sid) throw new Error('Hermes did not open a session')
    return sid
  })
}

function askHermes(prompt, onText) {
  return openHiddenSession().then((sid) => askInSession(sid, prompt, onText))
}

// One turn in an existing hidden session: follow-up questions keep Hermes' memory of the chat.
function askInSession(sid, prompt, onText) {
  let text = ''
  return new Promise((resolve, reject) => {
    const offs = []
    let timer = null
    const finish = (fn, v) => { offs.forEach((off) => { try { off && off() } catch (_) { /* already gone */ } }); clearTimeout(timer); fn(v) }
    const frame = (ev) => (ev && ev.params) || ev || {}
    const mine = (ev) => frame(ev).session_id === sid
    const body = (ev) => frame(ev).payload || {}
    offs.push(host.onEvent('message.delta', (ev) => {
      if (!mine(ev)) return
      text += body(ev).text || ''
      onText(text)
    }))
    offs.push(host.onEvent('message.complete', (ev) => {
      if (!mine(ev)) return
      const p = body(ev)
      if (p.status === 'error' || p.status === 'failed') return finish(reject, new Error(p.text || p.error || 'Hermes could not answer'))
      const final = typeof p.text === 'string' && p.text.trim() ? p.text : text
      onText(final)
      finish(resolve, final)
    }))
    timer = setTimeout(() => finish(reject, new Error('Hermes took too long to answer')), AGENT_TIMEOUT_MS)
    host.request('prompt.submit', { session_id: sid, text: prompt }).catch((e) => finish(reject, e))
  })
}

const STYLE = 'Write for a busy founder who is not technical. Plain, short sentences. No headings, no bullet points, ' +
  'no markdown, no jargon (do not say CRM, signal, lane, pipeline stage, enquiry). Use only the facts given; ' +
  'never invent names, numbers or dates. Do not call any tools.'

function briefPrompt(data) {
  const scope = data.owner ? `These are ${data.owner}'s customers only.` : 'These are all customers.'
  const rows = data.queue.filter((r) => r.lane === 'now').slice(0, 10)
    .map((r) => ({ who: r.name, why: r.signals.filter((s) => s.lane === 'now').map((s) => s.reason), via: r.channels }))
  const facts = {
    needYouToday: data.lanes.now, thisWeek: data.lanes.week, keepAnEyeOn: data.lanes.watch,
    waitingForReply: data.glance.waiting.customers, longestWaitDays: data.glance.waiting.oldestDays,
    peopleTalkedToLast14Days: data.glance.conversations.people, mostUrgent: rows,
  }
  return `${STYLE} This time, write 3 to 5 bullet points, one line each, each starting with "- ". ` +
    `Who needs me today and why, most urgent first. ${scope}\n\nFacts (JSON):\n${JSON.stringify(facts)}`
}

function customerFacts(c, history) {
  return {
    name: c.name, inZoho: c.kind !== 'not_in_crm', owner: c.owner, status: c.health, why: c.signals.map((s) => s.reason),
    suggestedNextStep: c.nextAction,
    openDeals: c.deals.filter((d) => d.state === 'open').slice(0, 5).map((d) => ({ name: d.name, stage: d.stage, value: d.amountLabel, closes: d.closing })),
    conversations: c.conversations.slice(0, 5).map((e) => ({ subject: e.subject, type: e.category, urgency: e.urgency, status: e.status })),
    recentHistory: (history || []).slice(0, 12).map((i) => i.kind === 'message'
      ? { when: i.at, [i.direction === 'in' ? 'theySaid' : 'weSaid']: `${i.subject ? i.subject + ': ' : ''}${i.text}`, via: i.channel }
      : { when: i.at, change: i.text }),
  }
}

// Shown when Hermes is unavailable, and while it writes. Built from the same numbers.
function fallbackBrief(data) {
  const now = data.queue.filter((r) => r.lane === 'now')
  if (!now.length) return `- Nothing needs you today.\n- ${plural(data.lanes.week, 'customer')} to look at this week.`
  const w = data.glance.waiting
  const parts = [`${plural(now.length, 'customer')} need${now.length === 1 ? 's' : ''} you today.`]
  now.slice(0, 2).forEach((r) => parts.push(r.top.reason + '.'))
  if (w.customers) parts.push(`${plural(w.customers, 'person is', 'people are')} waiting for a reply, the longest for ${plural(w.oldestDays, 'day')}.`)
  return parts.map((x) => `- ${x}`).join('\n')
}

// ---------------------------------------------------------------- pieces ------
function Sources({ r }) {
  const keys = (r.inCrm === false ? [] : ['crm']).concat(r.channels || [])
  return h('span', { className: 'ecd-ico', 'aria-label': `From ${keys.map((k) => SOURCE[k]).join(', ')}` },
    keys.map((k) => h('span', { key: k }, SOURCE[k])))
}

function Search({ api, onPick }) {
  const [q, setQ] = useState('')
  const [hits, setHits] = useState(null)
  useEffect(() => {
    if (q.trim().length < 2) { setHits(null); return undefined }
    const t = setTimeout(() => {
      api(`/search?q=${encodeURIComponent(q.trim())}`).then((r) => setHits(r.results)).catch(() => setHits([]))
    }, 250)
    return () => clearTimeout(t)
  }, [q, api])
  return h('div', { className: 'ecd-search' },
    h('input', { type: 'search', placeholder: 'Find a customer', value: q, 'aria-label': 'Find a customer',
      onChange: (e) => setQ(e.target.value), onKeyDown: (e) => { if (e.key === 'Escape') setQ('') } }),
    hits && h('div', { className: 'ecd-results', role: 'listbox' },
      hits.length === 0 ? h('div', { className: 'ecd-empty', style: { padding: 14 } }, 'No match')
        : hits.map((r) => h('button', { key: r.key, role: 'option', onClick: () => { setQ(''); onPick(r.key) } },
            h('div', { style: { fontWeight: 600 } }, r.name), h('div', { className: 'ecd-note', style: { marginTop: 0 } }, r.detail)))))
}

const bullets = (text) => text.split('\n').map((l) => l.replace(/^\s*([-•*]|\d+[.)])\s*/, '').trim()).filter(Boolean)

function Brief({ ctx, data }) {
  const cacheKey = `brief:${data.viewer.role}:${data.owner || 'all'}`
  const [min, setMin] = useState(() => ctx.storage.get('briefMin', false))
  const [text, setText] = useState(() => {
    const saved = ctx.storage.get(cacheKey, null)
    return saved && Date.now() - saved.at < BRIEF_TTL_MS ? saved.text : null
  })
  const [state, setState] = useState(text ? 'done' : 'idle')
  const [err, setErr] = useState(null)
  const run = useCallback(() => {
    setState('writing'); setErr(null); setText('')
    askHermes(briefPrompt(data), (t) => setText(t))
      .then((t) => { setState('done'); ctx.storage.set(cacheKey, { text: t, at: Date.now() }) })
      .catch((e) => { setState('failed'); setText(null); setErr(errText(e)) })
  }, [ctx, data, cacheKey])
  useEffect(() => { if (state === 'idle' && !min) run() }, [state, run, min])
  const toggle = () => { setMin(!min); ctx.storage.set('briefMin', !min) }
  const items = bullets(text || fallbackBrief(data))
  return h('section', { className: `ecd-brief${min ? ' min' : ''}`, 'aria-label': 'Brief from Hermes' },
    h('span', { className: 'ecd-who', 'aria-hidden': true }, 'H'),
    h('div', { style: { flex: 1, minWidth: 0 } },
      h('div', { className: 'top' },
        h('b', null, 'Today'),
        min && h('span', { className: 'ecd-upd', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 } }, items[0]),
        h('span', { className: 'ecd-grow' }),
        !min && state !== 'writing' && h('button', { className: 'ecd-link', onClick: run }, 'Rewrite'),
        h('button', { className: 'ecd-link', onClick: toggle, 'aria-expanded': !min }, min ? 'Show' : 'Hide')),
      !min && h('ul', { 'aria-live': 'polite' }, items.map((t, i) => h('li', { key: i }, t))),
      !min && h('div', { className: 'foot' },
        state === 'writing' ? h('span', { className: 'ecd-dots' }, 'Hermes is writing')
          : state === 'failed' ? h('span', null, `Hermes could not write this (${err}); built from the numbers instead.`)
            : h('span', null, 'Written by Hermes from the numbers below'))))
}

function Numbers({ g, lanes, amounts }) {
  const w = g.waiting
  return h('div', { className: 'ecd-nums' },
    h('div', { className: 'ecd-num', 'data-alert': lanes.now > 0 },
      h('div', { className: 'v' }, lanes.now), h('div', { className: 'k' }, 'need you today')),
    h('div', { className: 'ecd-num', 'data-alert': w.customers > 0 },
      h('div', { className: 'v' }, w.customers),
      h('div', { className: 'k' }, w.customers ? `waiting for our reply · longest ${plural(w.oldestDays, 'day')}` : 'waiting for our reply')),
    amounts
      ? h('div', { className: 'ecd-num' },
          h('div', { className: 'v' }, g.pipeline.label || '—'),
          h('div', { className: 'k' }, `in open deals · only ${g.pipeline.valued} of ${g.pipeline.deals} have a value`))
      : h('div', { className: 'ecd-num' },
          h('div', { className: 'v' }, g.pipeline.deals), h('div', { className: 'k' }, 'open deals')))
}

function Lane({ id, rows, sel, onPick, open, onToggle }) {
  const meta = LANES[id]
  const [limit, setLimit] = useState(meta.show)
  if (!rows.length && id !== 'now') return null
  return h('section', { 'aria-label': meta.label },
    h('button', { className: 'ecd-lane-h', 'aria-expanded': open, style: { '--t': tone(meta.tone) }, onClick: onToggle },
      h('span', { className: 'chev', 'aria-hidden': true }, '▾'), h('b', null, meta.label), h('span', { className: 'n' }, rows.length)),
    open && rows.length === 0 && h('div', { className: 'ecd-lane-empty' }, 'Nothing needs you today.'),
    open && rows.slice(0, limit).map((r) => h('button', {
      key: r.key, className: 'ecd-item', 'aria-current': r.key === sel, style: { '--t': tone(r.top.tone) }, onClick: () => onPick(r.key) },
      h('div', { className: 'r1' }, h('span', { className: 'nm' }, r.name), h(Sources, { r })),
      h('div', { className: 'why' }, r.top.reason))),
    open && rows.length > limit && h('button', { className: 'ecd-more', onClick: () => setLimit(rows.length) }, `Show all ${rows.length}`))
}

// ---------------------------------------------------------------- customer ----
function useAgentText() {
  const [text, setText] = useState('')
  const [state, setState] = useState('idle')
  const [err, setErr] = useState(null)
  // Each run is numbered; a reply that arrives after a newer run or a reset (another customer was opened) is dropped.
  const turn = useRef(0)
  const run = useCallback((prompt) => {
    const mine = ++turn.current
    const live = () => mine === turn.current
    setState('writing'); setErr(null); setText('')
    return askHermes(prompt, (t) => { if (live()) setText(t) })
      .then((t) => { if (!live()) return null; setState('done'); return t })
      .catch((e) => { if (live()) { setState('failed'); setErr(errText(e)) } return null })
  }, [])
  const show = useCallback((t) => { turn.current++; setText(t); setState('done'); setErr(null) }, [])
  const reset = useCallback(() => { turn.current++; setText(''); setState('idle'); setErr(null) }, [])
  return { text, state, err, run, show, reset }
}

function AgentOut({ a, label }) {
  if (a.state === 'idle') return null
  return h('div', null,
    a.text && h('div', { className: 'ecd-out', 'aria-live': 'polite' }, a.text),
    a.state === 'writing' && h('div', { className: 'ecd-note ecd-dots' }, 'Hermes is writing'),
    a.state === 'failed' && h('div', { className: 'ecd-err' }, `Hermes could not ${label}: ${a.err}`))
}

function copyText(ctx, text) {
  const done = () => host.notify({ kind: 'info', message: 'Copied' })
  if (ctx.os && ctx.os.writeClipboard) return Promise.resolve(ctx.os.writeClipboard(text)).then(done)
  return navigator.clipboard.writeText(text).then(done)
}

function Customer({ ctx, api, ckey }) {
  const [c, setC] = useState(null)
  const [loaded, setLoaded] = useState(null)  // the ckey that c and history belong to
  const [history, setHistory] = useState(null)
  const [more, setMore] = useState(false)
  const [err, setErr] = useState(null)
  const [question, setQuestion] = useState('')
  const summary = useAgentText()
  const draft = useAgentText()
  const answer = useAgentText()
  const cache = useRef({})

  useEffect(() => {
    if (!ckey) return undefined
    let gone = false  // a quicker click on another customer: this answer is no longer wanted
    setC(null); setLoaded(null); setHistory(null); setErr(null); setQuestion('')
    summary.reset(); draft.reset(); answer.reset()
    Promise.all([api(`/customer/${encodeURIComponent(ckey)}`), api(`/customer/${encodeURIComponent(ckey)}/timeline`)])
      .then(([cu, tl]) => { if (!gone) { setC(cu.customer); setHistory(tl.items); setMore(tl.more); setLoaded(ckey) } })
      .catch((e) => { if (!gone) setErr(errText(e)) })
    return () => { gone = true }
  }, [api, ckey])

  // Summary is written once per customer per page visit, and only from that customer's own facts: right after a
  // click, c and history still hold the previous customer's until the new ones arrive.
  useEffect(() => {
    if (!c || !history || loaded !== ckey) return
    if (cache.current[ckey]) { summary.show(cache.current[ckey]); return }
    summary.run(`${STYLE}\n\nIn 2 or 3 sentences: what is going on with this customer, and what should we do next?\n\n` +
      `Facts (JSON):\n${JSON.stringify(customerFacts(c, history))}`)
      .then((t) => { if (t) cache.current[ckey] = t })
  }, [c, history, loaded, ckey])

  if (!ckey) return h('div', { className: 'ecd-empty' }, 'Pick a customer on the left.')
  if (err) return h('div', { className: 'ecd-empty' }, `Could not open this customer: ${err}`)
  if (!c || loaded !== ckey) return h('div', { className: 'ecd-empty' }, 'Opening…')

  const inZoho = c.kind !== 'not_in_crm'
  const via = Object.keys(c.channels || {}).map((k) => SOURCE[k]).join(' and ')
  const sub = inZoho
    ? [c.kind === 'lead' ? 'Lead in Zoho' : 'In Zoho', c.owner && `looked after by ${c.owner}`].filter(Boolean).join(' · ')
    : `Not yet in Zoho · known from ${via || 'messages'}`
  const lastIn = (history || []).find((i) => i.kind === 'message' && i.direction === 'in')
  const open = c.deals.filter((d) => d.state === 'open' || d.state === 'on_hold')
  const fallback = [c.health + '.', c.nextAction && `Next: ${c.nextAction}.`].filter(Boolean).join(' ')

  const doDraft = () => draft.run(`${STYLE}\n\nDraft a short, friendly reply to ${c.name}'s last message ` +
    `(${lastIn.channel === 'whatsapp' ? 'WhatsApp, so keep it brief' : 'email'}). Reply text only, ready to send. ` +
    `Do not promise prices, dates or anything not in the facts. Sign off as the Emvigo team.\n\nFacts (JSON):\n${JSON.stringify(customerFacts(c, history))}`)
  const doAsk = (e) => {
    e.preventDefault()
    if (!question.trim()) return
    answer.run(`${STYLE}\n\nQuestion about ${c.name}: ${question.trim()}\nIf the facts do not answer it, say so.\n\n` +
      `Facts (JSON):\n${JSON.stringify(customerFacts(c, history))}`)
  }

  return h('div', null,
    h('h2', null, c.name),
    h('div', { className: 'ecd-sub' }, sub),

    h('div', { className: 'ecd-card status', style: { '--t': tone(c.healthTone) } },
      h('h3', null, "What's going on"),
      h('p', { 'aria-live': 'polite' }, summary.text || fallback),
      summary.state === 'writing' && h('div', { className: 'ecd-note ecd-dots' }, 'Hermes is reading the history'),
      summary.state === 'failed' && h('div', { className: 'ecd-note' }, `Hermes could not summarise (${summary.err}); shown from the numbers.`),

      h('div', { className: 'ecd-actions' },
        lastIn && h('button', { className: 'ecd-btn primary', disabled: draft.state === 'writing', onClick: doDraft },
          draft.state === 'done' ? 'Draft again' : `Draft a reply to ${c.name.split(' ')[0]}`)),
      h(AgentOut, { a: draft, label: 'draft a reply' }),
      draft.state === 'done' && draft.text && h('div', { className: 'ecd-actions' },
        h('button', { className: 'ecd-btn', onClick: () => copyText(ctx, draft.text) }, 'Copy'),
        h('span', { className: 'ecd-note' }, 'Nothing is sent. Check it, then paste it into WhatsApp or email.')),

      h('form', { className: 'ecd-ask', onSubmit: doAsk },
        h('input', { value: question, placeholder: `Ask Hermes about ${c.name}`, 'aria-label': 'Ask Hermes',
          onChange: (e) => setQuestion(e.target.value) }),
        h('button', { className: 'ecd-btn', type: 'submit', disabled: answer.state === 'writing' || !question.trim() }, 'Ask')),
      h(AgentOut, { a: answer, label: 'answer' })),

    c.signals.length > 0 && h('details', null, h('summary', null, `Why this customer is listed (${c.signals.length})`),
      h('table', { className: 'ecd-tbl' }, h('tbody', null, c.signals.map((s, i) => h('tr', { key: i },
        h('td', { style: { color: tone(s.tone), whiteSpace: 'nowrap' } }, s.label), h('td', null, s.reason),
        h('td', { className: 'num', style: { color: 'var(--faint)' } }, when(s.at))))))),

    c.conversations.length > 0 && h('details', null, h('summary', null, `Conversations (${c.conversations.length})`),
      h('table', { className: 'ecd-tbl' },
        h('thead', null, h('tr', null, ['About', 'Urgency', 'Status', 'Last'].map((x) => h('th', { key: x }, x)))),
        h('tbody', null, c.conversations.slice(0, 15).map((e) => h('tr', { key: e.id, 'data-quiet': (e.status || '').toLowerCase() !== 'open' },
          h('td', null, e.subject || '(no subject)', h('div', { className: 'ecd-note', style: { marginTop: 0 } },
            [(e.category || '').replace(/_/g, ' '), (e.channels || []).map((x) => SOURCE[x] || x).join(', ')].filter(Boolean).join(' · '))),
          h('td', { style: /urgent|high/i.test(e.urgency || '') ? { color: 'var(--risk)' } : null }, e.urgency || '—'),
          h('td', null, e.status || '—'), h('td', null, when(e.lastAt))))))),

    c.deals.length > 0 && h('details', null, h('summary', null, `Deals (${open.length} open, ${c.deals.length - open.length} closed)`),
      h('table', { className: 'ecd-tbl' },
        h('thead', null, h('tr', null, ['Deal', 'Stage', 'Value', 'Closes'].map((x, i) => h('th', { key: x, className: i === 2 ? 'num' : '' }, x)))),
        h('tbody', null, open.concat(c.deals.filter((d) => !open.includes(d))).slice(0, 25).map((d) => h('tr', { key: d.id, 'data-quiet': d.state !== 'open' || d.dormant },
          h('td', null, d.name), h('td', null, d.stage), h('td', { className: 'num' }, d.amountLabel || '—'), h('td', null, d.closing || '—')))))),

    c.contacts.length > 0 && h('details', null, h('summary', null, `People (${c.contacts.length})`),
      h('table', { className: 'ecd-tbl' }, h('tbody', null, c.contacts.slice(0, 12).map((p, i) => h('tr', { key: i },
        h('td', null, h('b', null, p.name || '—'), p.title && h('div', { className: 'ecd-note', style: { marginTop: 0 } }, p.title)),
        h('td', null, p.email || ''), h('td', null, p.phone || '')))))),

    history && history.length > 0 && h('details', null, h('summary', null, 'History'),
      h('ul', { className: 'ecd-tl' }, history.map((i, n) => h('li', { key: n },
        h('span', { className: 'when', title: new Date(i.at).toLocaleString() }, when(i.at)),
        h('div', null,
          i.kind === 'message'
            ? h('div', null, `${i.direction === 'in' ? `${i.who || 'They'} wrote` : 'We wrote'} on ${SOURCE[i.channel] || i.channel}${i.subject ? `: ${i.subject}` : ''}`)
            : h('div', null, i.text),
          i.kind === 'message' && i.text && h('div', { className: 'x' }, i.text))))),
      more && h('div', { className: 'ecd-note' }, 'Older history is not shown.')))
}

// ---------------------------------------------------------------- calendar ----
// Behind the company gateway: today's and tomorrow's events of the signed-in person's own Google Calendar, with a state that says
// what to show (connected, not_connected, reconnect, unavailable, not_set_up). On a personal Hermes: read by the backend
// through Hermes' native Google Calendar connector, no state. Times come from the calendar; nothing here is written by Hermes.
const CAL_POLL_MS = 5 * 60 * 1000

const CAL_WAIT_MS = 5 * 1000
const CAL_WAIT_FOR_MS = 5 * 60 * 1000
const CAL_NOTES = {
  not_connected: 'See today\'s and tomorrow\'s meetings here. Hermes can only view your calendar, and only you see it.',
  reconnect: 'Google no longer allows access to your calendar. Please connect it again.',
  unavailable: 'Could not read your calendar just now. Press Refresh to try again.',
  not_set_up: 'Google Calendar is not set up for your company yet.',
}
const timeZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' } catch (_) { return 'UTC' } }

const hhmm = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
const openLink = (url) => {
  if (!url) return
  if (typeof SDK.openExternalLink === 'function') SDK.openExternalLink(url)
  else window.open(url, '_blank', 'noopener')
}

function calTiming(e, now) {
  if (e.allDay) return { label: 'All day', past: false, live: false }
  const s = new Date(e.start).getTime()
  const en = e.end ? new Date(e.end).getTime() : s
  return { label: e.end ? `${hhmm(e.start)} – ${hhmm(e.end)}` : hhmm(e.start), past: en <= now, live: s <= now && now < en, startsAt: s }
}

// The page's own route reads the calendar when this Hermes process holds the connector. Otherwise Hermes'
// agent (which always holds it) runs the plugin's read-only calendar tool in a hidden session and passes its
// JSON back unchanged; the page shows only what parses as that JSON.
const CAL_PROMPT = 'Call the founders_view_calendar_today tool exactly once with no arguments' +
  ' and reply with only its JSON output, unchanged. No other words, no code fences.'

function parseCalendarReply(text) {
  const start = text.indexOf('{'), end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('Hermes did not return the calendar')
  const d = JSON.parse(text.slice(start, end + 1))
  if (d.error) throw new Error(d.message || d.error)
  if (!Array.isArray(d.events)) throw new Error('Hermes did not return the calendar')
  return d
}

const routeMissing = (e) => {
  const code = e && ((e.detail && e.detail.code) || (e.body && e.body.detail && e.body.detail.code))
  return code !== 'not_allowed'
}

// "jane.doe@example.com" -> "Jane" when the calendar has no display name.
const personName = (s) => {
  if (!s || s.indexOf('@') < 0) return s
  const first = s.split('@')[0].split(/[._-]/)[0]
  return first ? first.charAt(0).toUpperCase() + first.slice(1) : s
}

const CAL_CHAT_RULES = 'You are answering inside the Founders view calendar card. Plain, short sentences, no markdown. ' +
  'You may look things up with read-only tools: founders_view_calendar_today, the Google Calendar tools that only read ' +
  '(list_events, get_event, search_events, list_calendars, suggest_time), founders_view_customer and founders_view_attention. ' +
  'Never create, change, delete or reply to calendar events and never send any message from here; if asked, say that ' +
  'this card is read-only and the change can be made in a normal Hermes chat. Do not invent attendees, times or facts.'

// Behind the gateway the agent has no access to the person's calendar, so it answers from the events on the card only.
const CAL_CHAT_RULES_OWN = 'You are answering inside the Founders view calendar card. Plain, short sentences, no markdown. ' +
  'The events below are the person\'s own calendar for the days listed and are all you know about it: do not call any calendar tool. ' +
  'Never create, change, delete or reply to calendar events and never send any message from here; if asked, say that ' +
  'this card is read-only. Do not invent attendees, times or facts.'

function calendarContext(events) {
  return events.map((e) => ({ title: e.title, start: e.start, end: e.end, allDay: e.allDay,
    location: e.location, invited: e.with, moreInvited: Math.max(0, e.attendees - (e.with || []).length) }))
}

function CalendarChat({ events, tomorrow, rules, seed, onSeedUsed }) {
  const [msgs, setMsgs] = useState([])
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const sid = useRef(null)
  const box = useRef(null)
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight }, [msgs])
  const send = useCallback((text) => {
    const question = (text || '').trim()
    if (!question || busy) return
    setBusy(true); setQ('')
    setMsgs((m) => m.concat({ who: 'you', text: question }, { who: 'bot', text: '' }))
    const update = (t) => setMsgs((m) => m.slice(0, -1).concat({ who: 'bot', text: t }))
    const first = !sid.current
    const prompt = first
      ? `${rules}\n\nToday is ${new Date().toDateString()}. Today's calendar (JSON):\n` +
        `${JSON.stringify(calendarContext(events))}\n\n` +
        (tomorrow ? `Tomorrow's calendar, ${tomorrow.date} (JSON):\n${JSON.stringify(calendarContext(tomorrow.events))}\n\n` : '') +
        `Question: ${question}`
      : question
    const session = sid.current ? Promise.resolve(sid.current) : openHiddenSession('Founders view calendar')
    session
      .then((id) => { sid.current = id; return askInSession(id, prompt, update) })
      .catch((e) => update(`Hermes could not answer: ${errText(e)}`))
      .finally(() => setBusy(false))
  }, [busy, events, tomorrow, rules])
  useEffect(() => { if (seed) { send(seed); onSeedUsed() } }, [seed, send, onSeedUsed])
  const reset = () => { sid.current = null; setMsgs([]) }
  const examples = ['What should I prepare for my next meeting?', 'Do any of today\'s meetings involve a customer who needs attention?', tomorrow ? 'What do I have tomorrow?' : 'When am I free today?']
  const ask = tomorrow ? 'Ask Hermes about today or tomorrow' : 'Ask Hermes about today\'s calendar'
  return h('div', { className: 'ecd-chat' },
    msgs.length > 0 && h('div', { className: 'msgs', ref: box, 'aria-live': 'polite' },
      msgs.map((m, i) => h('div', { key: i, className: `m ${m.who}` },
        m.text || (m.who === 'bot' ? h('span', { className: 'ecd-dots' }, 'Hermes is thinking') : '')))),
    msgs.length === 0 && h('div', { className: 'hint' }, examples.map((x) => h('button', { key: x, onClick: () => send(x) }, x))),
    h('form', { className: 'ecd-ask', style: { marginTop: 0 }, onSubmit: (e) => { e.preventDefault(); send(q) } },
      h('input', { value: q, placeholder: ask, 'aria-label': ask,
        onChange: (e) => setQ(e.target.value) }),
      h('button', { className: 'ecd-btn', type: 'submit', disabled: busy || !q.trim() }, 'Ask'),
      msgs.length > 0 && h('button', { className: 'ecd-btn', type: 'button', disabled: busy, onClick: reset }, 'New chat')))
}

function Schedule({ ctx, api, tick }) {
  const [min, setMin] = useState(() => ctx.storage.get('calMin', false))
  const [data, setData] = useState(null)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(Date.now())
  const viaAgent = useRef(false)
  const load = useCallback((refresh) => {
    setBusy(true)
    const fromAgent = () => { viaAgent.current = true; return askHermes(CAL_PROMPT, () => {}).then(parseCalendarReply) }
    const read = viaAgent.current ? fromAgent()
      : api(`/calendar/today?tz=${encodeURIComponent(timeZone())}${refresh ? '&refresh=true' : ''}`).catch((e) => { if (routeMissing(e)) return fromAgent(); throw e })
    return read
      .then((d) => { setData(d); setErr(null) })
      .catch((e) => setErr(errText(e)))
      .finally(() => setBusy(false))
  }, [api])
  useEffect(() => { load(tick > 0) }, [load, tick])
  useEffect(() => {
    // Through the agent each read costs a model call, so then only Refresh reads again.
    const id = setInterval(() => { if (!viaAgent.current && document.visibilityState === 'visible') load(false) }, CAL_POLL_MS)
    const clock = setInterval(() => setNow(Date.now()), 60 * 1000)
    return () => { clearInterval(id); clearInterval(clock) }
  }, [load])
  // After Connect the person is in the browser; look every few seconds until the calendar is there.
  const state = data && data.state
  const [waitUntil, setWaitUntil] = useState(0)
  const waiting = waitUntil > 0 && state !== 'connected'
  useEffect(() => { if (state === 'connected') setWaitUntil(0) }, [state])
  useEffect(() => {
    if (!waiting) return undefined
    const id = setInterval(() => { if (Date.now() > waitUntil) setWaitUntil(0); else load(false) }, CAL_WAIT_MS)
    return () => clearInterval(id)
  }, [waiting, waitUntil, load])
  const connect = () => { openLink(data.connectUrl); setWaitUntil(Date.now() + CAL_WAIT_FOR_MS) }
  const toggle = () => { setMin(!min); ctx.storage.set('calMin', !min) }
  const [seed, setSeed] = useState(null)
  const clearSeed = useCallback(() => setSeed(null), [])

  const events = (data && data.events) || []
  const tomorrow = (data && data.tomorrow) || null // only behind the gateway
  const title = tomorrow ? 'Your calendar' : "Today's calendar"
  const rows = events.map((e) => ({ e, t: calTiming(e, now) }))
  const next = rows.find((r) => !r.e.allDay && !r.t.past && !r.t.live)
  const left = rows.filter((r) => !r.t.past).length
  const summary = !data ? (err ? 'Could not read your calendar' : 'Loading')
    : CAL_NOTES[state] ? (state === 'unavailable' ? 'Could not read your calendar' : 'Not connected')
    : events.length === 0 ? 'Nothing on your calendar today'
      : next ? `${plural(left, 'event')} left · next ${hhmm(next.e.start)} ${next.e.title}`
        : left ? `${plural(left, 'event')} left` : `${plural(events.length, 'event')} today, all done`

  const row = ({ e, t }, when) => h('li', { key: e.id, 'data-past': t.past },
    h('span', { className: 't' }, t.label),
    h('span', { className: 'ti', title: e.location || e.title },
      t.live && h('span', { className: 'tag now' }, 'Now'),
      next && next.e === e && h('span', { className: 'tag' }, 'Next'),
      e.title,
      (e.with && e.with.length > 0) && h('span', { className: 'w', title: e.with.join(', ') },
        `with ${e.with.slice(0, 2).map(personName).join(', ')}${e.attendees > 2 ? ` +${e.attendees - 2}` : ''}`)),
    h('span', { className: 'go' },
      e.meetLink && !t.past && h('button', { className: 'ecd-link', onClick: () => openLink(e.meetLink) }, 'Join'),
      h('button', { className: 'ecd-link', onClick: () => setSeed(`Prepare me for "${e.title}" ${when} ${t.label}: who is attending, ` +
        'what we know about them, and what I should have ready.') }, 'Ask'),
      e.openLink && h('button', { className: 'ecd-link', onClick: () => openLink(e.openLink) }, 'Open')))

  return h('section', { className: 'ecd-cal', 'aria-label': title },
    h('div', { className: 'top' },
      h('b', null, title),
      h('span', { className: 'ecd-upd', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 } }, summary),
      h('span', { className: 'ecd-grow' }),
      !min && state === 'connected' && data.connectUrl && h('button', { className: 'ecd-link', title: data.account, onClick: () => openLink(data.connectUrl) }, 'Manage'),
      !min && h('button', { className: 'ecd-link', disabled: busy, onClick: () => load(true) }, busy ? 'Refreshing…' : 'Refresh'),
      h('button', { className: 'ecd-link', onClick: toggle, 'aria-expanded': !min }, min ? 'Show' : 'Hide')),
    !min && err && h('div', { className: 'ecd-err' }, err),
    !min && !data && !err && h('div', { className: 'ecd-note ecd-dots' }, 'Reading your calendar'),
    !min && CAL_NOTES[state] && h('div', { className: 'ecd-note' }, waiting ? 'Finish connecting in your browser. This card updates by itself.' : CAL_NOTES[state]),
    !min && CAL_NOTES[state] && data.connectUrl && h('button', { className: 'ecd-btn', style: { marginTop: 8 }, onClick: connect }, waiting ? 'Open the browser page again' : 'Connect Google Calendar'),
    !min && tomorrow && h('div', { className: 'day' }, 'Today'),
    !min && tomorrow && rows.length === 0 && h('div', { className: 'ecd-note' }, 'Nothing on your calendar today.'),
    !min && rows.length > 0 && h('ul', null, rows.map((r) => row(r, 'at'))),
    !min && tomorrow && h('div', { className: 'day' }, 'Tomorrow'),
    !min && tomorrow && (tomorrow.events.length === 0 ? h('div', { className: 'ecd-note' }, 'Nothing on your calendar tomorrow.')
      : h('ul', null, tomorrow.events.map((e) => row({ e, t: calTiming(e, now) }, 'tomorrow at')))),
    !min && data && !CAL_NOTES[state] && h(CalendarChat, { events, tomorrow, rules: state ? CAL_CHAT_RULES_OWN : CAL_CHAT_RULES, seed, onSeedUsed: clearSeed }))
}

// ---------------------------------------------------------------- page --------
function FoundersView({ ctx }) {
  const api = useCallback((path) => ctx.rest(path), [ctx])
  const [tab, setTab] = useState(() => ctx.storage.get('tab', 'customers'))
  const [owner, setOwner] = useState(() => ctx.storage.get('owner', ''))
  const [data, setData] = useState(null)
  const [leads, setLeads] = useState(null)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const [calTick, setCalTick] = useState(0)
  const [sel, setSel] = useState(() => ctx.storage.get('selected', null))
  const loadSeq = useRef(0)
  const laneDefaults = { customers: { now: true, week: false, watch: false }, leads: { now: true, week: true, watch: false } }
  const [laneOpenBy, setLaneOpenBy] = useState(() => ctx.storage.get('lanesOpen', laneDefaults))
  const laneOpen = laneOpenBy[tab] || laneDefaults[tab]

  // Only the newest request may update the page: switching person quickly must not let an
  // older answer arrive last and overwrite the newer one.
  const load = useCallback(async (refresh) => {
    const seq = ++loadSeq.current
    setBusy(true)
    try {
      const qs = new URLSearchParams()
      if (refresh) qs.set('refresh', 'true')
      if (owner) qs.set('owner', owner)
      const [ov, pr] = await Promise.all([api(`/overview?${qs}`), api('/prospects')])
      if (seq !== loadSeq.current) return
      // An older backend sends no viewer; show its data unchanged rather than failing to render.
      setData({ ...ov, viewer: ov.viewer || { role: 'founder', owner: null, amounts: true }, lanes: ov.lanes || { now: 0, week: 0, watch: 0 } })
      setLeads(pr); setErr(null)
    } catch (e) {
      if (seq === loadSeq.current) setErr(errText(e))
    } finally {
      if (seq === loadSeq.current) setBusy(false)
    }
  }, [api, owner])

  useEffect(() => { load(false) }, [load])
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === 'visible') load(false) }, POLL_MS)
    return () => clearInterval(id)
  }, [load])

  const pick = (key) => { setSel(key); ctx.storage.set('selected', key) }
  const pickTab = (t) => { setTab(t); ctx.storage.set('tab', t) }
  const pickOwner = (o) => { setOwner(o); ctx.storage.set('owner', o) }
  const toggleLane = (id) => {
    const next = { ...laneOpenBy, [tab]: { ...laneOpen, [id]: !laneOpen[id] } }
    setLaneOpenBy(next); ctx.storage.set('lanesOpen', next)
  }

  if (!data) {
    return h('div', { className: 'ecd' }, h('div', { className: 'ecd-empty' },
      err ? h('div', null, h('div', null, `Could not load your customers: ${err}`),
              h('button', { className: 'ecd-btn', style: { marginTop: 10 }, onClick: () => load(true) }, 'Try again'))
        : h('span', { className: 'ecd-dots' }, 'Loading your customers')))
  }

  const rows = tab === 'customers' ? data.queue : (leads ? leads.prospects : [])
  const stale = Object.entries(data.sources).filter(([, s]) => s.state !== 'fresh').map(([k]) => SOURCE[k === 'gmail' ? 'email' : k] || k)
  const updated = data.stale || err
    ? `Could not reach the database; showing what we had ${when(data.fetchedAt)}`
    : stale.length ? `Updated ${when(data.fetchedAt)} · nothing new from ${stale.join(' or ')} for over a day`
      : `Updated ${when(data.fetchedAt)}`

  return h('div', { className: 'ecd' },
    h('div', { className: 'ecd-head' },
      h('h1', null, data.sample ? 'Customers (sample data)' : 'Customers'),
      h('span', { className: 'ecd-upd', 'data-stale': !!(data.stale || err || stale.length) }, updated),
      h('span', { className: 'ecd-grow' }),
      h('button', { className: 'ecd-btn', disabled: busy, onClick: () => { load(true); setCalTick((n) => n + 1) } }, busy ? 'Refreshing…' : 'Refresh')),

    h(Brief, { key: `${data.viewer.role}:${data.owner || 'all'}`, ctx, data }),
    h(Schedule, { ctx, api, tick: calTick }),
    h(Numbers, { g: data.glance, lanes: data.lanes, amounts: data.viewer.amounts }),

    h('div', { className: 'ecd-bar', role: 'tablist' },
      h('button', { className: 'ecd-tab', role: 'tab', 'aria-selected': tab === 'customers', onClick: () => pickTab('customers') }, 'Customers'),
      h('button', { className: 'ecd-tab', role: 'tab', 'aria-selected': tab === 'leads', onClick: () => pickTab('leads') }, 'New leads'),
      tab === 'customers' && data.owners.length > 0 && h('select', { value: owner, 'aria-label': 'Whose customers', onChange: (e) => pickOwner(e.target.value) },
        h('option', { value: '' }, 'Everyone'), data.owners.map((o) => h('option', { key: o, value: o }, o))),
      data.viewer.role === 'executive' && h('span', { className: 'ecd-upd' },
        data.viewer.owner ? `Your customers, ${data.viewer.owner}` : 'Your name is not set in the plugin settings, so only people not yet in Zoho are shown'),
      h(Search, { api, onPick: pick })),

    h('div', { className: 'ecd-split' },
      h('div', { className: 'ecd-list', style: busy ? { opacity: 0.5 } : null, 'aria-busy': busy },
        ['now', 'week', 'watch'].map((id) => h(Lane, {
          key: `${tab}-${id}`, id, sel, onPick: pick, open: !!laneOpen[id], onToggle: () => toggleLane(id),
          rows: rows.filter((r) => r.lane === id) }))),
      h('div', { className: 'ecd-detail' }, h(Customer, { ctx, api, ckey: sel }))))
}

export default {
  id: ID,                      // must equal the folder name
  name: 'Founders view',
  register(ctx) {
    const style = document.createElement('style')
    style.textContent = CSS
    document.head.appendChild(style)
    ctx.onDispose(() => style.remove())

    ctx.registerMany([
      { id: 'page', area: ROUTES_AREA, data: { path: PATH }, render: () => h(FoundersView, { ctx }) },
    ])
    // Show the menu item only while the connected profile may use Founders view.
    let shown = null
    const setNav = (on) => {
      if (on === shown) return
      shown = on
      ctx.registerMany([
        { id: 'nav', area: SIDEBAR_NAV_AREA, enabled: on, data: { path: PATH, label: 'Founders view', codicon: 'organization' } },
        { id: 'open', area: PALETTE_AREA, enabled: on,
          data: { id: 'foundersView.open', label: 'Open Founders view', keywords: ['customer', 'crm', 'deals', 'attention'],
                  run: () => host.navigate(PATH) } },
      ])
    }
    const probe = () => ctx.rest('/health').then(() => setNav(true), () => setNav(false))
    setNav(false)
    probe()
    ctx.setInterval(probe, 15000)
  },
}
