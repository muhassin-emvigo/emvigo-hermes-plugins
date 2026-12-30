
import * as React from 'react'
import { ROUTES_AREA, SIDEBAR_NAV_AREA, host } from '@hermes/plugin-sdk'

// CA Practice · Employee Workbench (read-only).
// Data: GET /api/plugins/my-dashboard/workbench
//   -> plugin_api.py /workbench -> Gmail Memory API /dashboard/workbench.
// Priority, service and date status are normalised by the API (Asia/Kolkata).
// Fields the database does not hold are shown as "Not Available".
// payload.mode: 'demo' (default; all Gmail plus the latest 10 WhatsApp
// messages, limited by the API; no employee scoping) or 'gateway' (Org
// Memory sign-in; Gmail and WhatsApp the employee is allowed to see;
// employee details come from the server, never from this page).
// payload.enquiries: one queue entry per enquiry; payload.items: messages.

const REFRESH_MS = 30000
// Agent profile opened by "Review client" and the Email Agent link.
// The same name everywhere: local Hermes profile and Org Memory profile code
// (profile codes allow only a-z, 0-9 and _).
const AGENT_PROFILE = 'ca_practice'
const agentChatPath = profile => '/chat?profile=' + profile
const NA = 'Not Available'
const NO_CLIENT = 'Client Not Identified'
const PRIORITY_ORDER = ['Urgent', 'High', 'Medium', 'Normal', 'Low', NA]
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const EMPTY_FILTERS = {
  q: '', client: '', service: '', priority: '', status: '',
  due: '', from: '', to: '', employee: '', docs: false, channel: '', work: ''
}
const CHANNEL_LABEL = { email: 'Gmail', whatsapp: 'WhatsApp' }
// Display names for the categories already stored on each message.
// Unknown categories fall back to the stored text; nothing is re-classified.
const WORK_TYPE_LABEL = {
  gst_notice: 'GST notice', gst: 'GST', tax_filing: 'Tax filing',
  documents: 'Document request', 'document request': 'Document request',
  general_question: 'General query', 'general query': 'General query',
  new_lead: 'New client enquiry', complaint: 'Client complaint',
  payment: 'Payment', invoice: 'Invoice', other: 'Other'
}
const FIRM_REPLY = 'Firm reply'
const AUTH_STATUS = [401, 403, 503]

const CSS = `
.ca-wb{min-height:100%;padding:24px 28px 32px;background:#f5f7fa;color:#1b2a41;
  font-family:Inter,"Segoe UI",system-ui,sans-serif;font-size:14px;line-height:1.45}
.ca-wb *{box-sizing:border-box}
.ca-wb .wrap{max-width:1320px;margin:0 auto}
.ca-wb h1{font-size:24px;font-weight:700;margin:4px 0 2px;color:#14233c}
.ca-wb h2{font-size:16px;font-weight:700;margin:0;color:#14233c}
.ca-wb p{margin:0}
.ca-wb .muted{color:#5b6b82}
.ca-wb .small{font-size:12px}
.ca-wb .eyebrow{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#0f766e}
.ca-wb button{font:inherit;cursor:pointer}
.ca-wb .btn{padding:8px 14px;border:1px solid #1f3a64;border-radius:6px;background:#1f3a64;color:#fff;font-weight:600}
.ca-wb .btn:hover{background:#162b4b}
.ca-wb .btn.ghost{background:#fff;color:#1f3a64;border-color:#c9d3e0}
.ca-wb .btn.ghost:hover{background:#eef3f8}
.ca-wb .btn.small{padding:5px 10px;font-size:12px}
.ca-wb .head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:14px}
.ca-wb .head>:first-child{flex:1 1 auto;min-width:0}
.ca-wb .head-right{text-align:right;flex:0 0 auto;margin-left:auto}
.ca-wb .notice{border:1px solid #f1d29a;background:#fffaf0;color:#7a4b00;border-radius:8px;padding:10px 14px;margin-bottom:14px;font-size:13px}
.ca-wb .notice.err{border-color:#f3b8b3;background:#fff4f3;color:#9b1c13}
.ca-wb .kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-bottom:14px;align-items:stretch}
.ca-wb .kpi{display:flex;flex-direction:column;justify-content:flex-start;align-items:flex-start;height:100%;background:#fff;border:1px solid #dde4ee;border-radius:8px;padding:14px;text-align:left;color:inherit;border-top:3px solid #1f3a64}
.ca-wb .kpi:hover{border-color:#9fb1c9}
.ca-wb .kpi.active{outline:2px solid #0f766e;outline-offset:1px}
.ca-wb .kpi.red{border-top-color:#c0362c}.ca-wb .kpi.amber{border-top-color:#c27c0e}.ca-wb .kpi.teal{border-top-color:#0f766e}
.ca-wb .kpi-label{font-size:12px;font-weight:600;color:#43536b;line-height:1.35;min-height:2.7em}
.ca-wb .kpi-value{font-size:26px;font-weight:700;margin:4px 0 2px;color:#14233c}
.ca-wb .kpi-note{font-size:11px;color:#5b6b82}
.ca-wb .filters{background:#fff;border:1px solid #dde4ee;border-radius:8px;padding:12px 14px;margin-bottom:14px}
.ca-wb .frow{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px 12px;align-items:end}
.ca-wb .field{display:flex;flex-direction:column;gap:3px;min-width:0}
.ca-wb .field.search{grid-column:span 2}
.ca-wb .field label{font-size:11px;font-weight:600;color:#43536b;text-transform:uppercase;letter-spacing:.04em}
.ca-wb select,.ca-wb input[type=search],.ca-wb input[type=date]{font:inherit;font-size:13px;padding:7px 9px;border:1px solid #c9d3e0;border-radius:6px;background:#fff;color:#1b2a41;width:100%}
.ca-wb .check{display:flex;align-items:center;gap:6px;font-size:13px;padding:7px 0;min-width:0}
.ca-wb .fmeta{display:flex;justify-content:space-between;gap:10px;margin-top:10px;font-size:12px;color:#5b6b82;flex-wrap:wrap}
.ca-wb .grid{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:14px;align-items:start}
.ca-wb .panel{background:#fff;border:1px solid #dde4ee;border-radius:8px;padding:16px;margin-bottom:14px}
.ca-wb .panel-head{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:4px}
.ca-wb .panel-note{font-size:12px;color:#5b6b82;margin-bottom:10px}
.ca-wb .item{border:1px solid #e3e9f1;border-left:4px solid #9fb1c9;border-radius:8px;padding:14px 16px;margin-top:10px}
.ca-wb .item.urgent{border-left-color:#c0362c}
.ca-wb .item.overdue{border-left-color:#c0362c;background:#fffafa}
.ca-wb .item.upcoming{border-left-color:#0f766e}
.ca-wb .item.unmatched{border-left-color:#c27c0e}
.ca-wb .item-top{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap}
.ca-wb .client{font-size:16px;font-weight:700;color:#14233c}
.ca-wb .client.none{color:#8a5300}
.ca-wb .subject{font-weight:600;color:#2a3a52;margin-top:2px;overflow-wrap:anywhere}
.ca-wb .meta{font-size:12px;color:#5b6b82;margin-top:4px;overflow-wrap:anywhere}
.ca-wb .badges{display:flex;gap:6px;flex-wrap:wrap}
.ca-wb .b{display:inline-block;padding:3px 8px;border-radius:4px;font-size:11px;font-weight:700;background:#eef2f7;color:#43536b;white-space:nowrap}
.ca-wb .b.urgent{background:#fbe3e1;color:#9b1c13}
.ca-wb .b.high{background:#fdebd7;color:#8a3d00}
.ca-wb .b.medium{background:#fff3d1;color:#7a5600}
.ca-wb .b.normal{background:#e8eef7;color:#1f3a64}
.ca-wb .b.low{background:#e3f3ee;color:#155e4b}
.ca-wb .b.overdue{background:#c0362c;color:#fff}
.ca-wb .b.today{background:#c27c0e;color:#fff}
.ca-wb .b.upcoming{background:#0f766e;color:#fff}
.ca-wb .b.noyear{background:#eef2f7;color:#43536b}
.ca-wb .b.warn{background:#fff3d1;color:#7a4b00}
.ca-wb .labels{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.ca-wb .lab{font-size:12px;border:1px solid #d6dfeb;border-radius:4px;padding:2px 8px;color:#2a3a52;background:#fafcfe}
.ca-wb .lab b{font-weight:600;color:#5b6b82}
.ca-wb .details{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px 16px;margin-top:10px;font-size:12px}
.ca-wb .details dt{color:#5b6b82;font-weight:600}
.ca-wb .details dd{margin:0 0 4px;color:#1b2a41}
.ca-wb .na{color:#8a97a8;font-style:italic}
.ca-wb .actions{margin-top:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.ca-wb .cal-group{margin-top:10px}
.ca-wb .cal-title{font-size:12px;font-weight:700;color:#43536b;display:flex;justify-content:space-between;align-items:center}
.ca-wb .cal-row{display:grid;grid-template-columns:88px 1fr;gap:8px;padding:6px 0;border-top:1px solid #eef2f7;font-size:12px;text-align:left;width:100%;background:none;border-left:0;border-right:0;border-bottom:0;color:inherit}
.ca-wb .cal-row:hover{background:#f6f9fc}
.ca-wb .cal-date{font-weight:700;color:#1f3a64}
.ca-wb .cal-date.overdue{color:#c0362c}
.ca-wb .bar{display:grid;grid-template-columns:110px 1fr 28px;gap:8px;align-items:center;font-size:12px;margin-top:6px}
.ca-wb .bar-track{height:8px;background:#eef2f7;border-radius:4px;overflow:hidden}
.ca-wb .bar-fill{height:100%;background:#1f3a64}
.ca-wb .bar-fill.urgent{background:#c0362c}.ca-wb .bar-fill.high{background:#d9822b}.ca-wb .bar-fill.teal{background:#0f766e}
.ca-wb table{width:100%;border-collapse:collapse;font-size:13px}
.ca-wb th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#5b6b82;padding:8px;border-bottom:1px solid #dde4ee}
.ca-wb td{padding:8px;border-bottom:1px solid #eef2f7;vertical-align:top}
.ca-wb tr.clickable{cursor:pointer}
.ca-wb tr.clickable:hover td{background:#f6f9fc}
.ca-wb .empty{padding:22px 8px;text-align:center;color:#5b6b82}
.ca-wb .footer{font-size:11px;color:#8a97a8;text-align:center;margin-top:6px}
.ca-wb .b.ch-email{background:#e8eef7;color:#1f3a64}
.ca-wb .b.ch-whatsapp{background:#dcf3e6;color:#13623a}
.ca-wb .b.ch-both{background:#efe6fb;color:#4b2a82}
.ca-wb .assign{margin-top:10px;padding:12px;border:1px solid #d6dee9;border-radius:8px;background:#fafcff;font-size:13px}
.ca-wb .assign .row{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-top:8px}
.ca-wb .assign select,.ca-wb .assign textarea{font:inherit;padding:6px 8px;border:1px solid #c5d0de;border-radius:6px;background:#fff;color:inherit}
.ca-wb .assign textarea{width:100%;min-height:56px;resize:vertical}
.ca-wb .assign .confirm{margin-top:10px;padding:10px;border-radius:6px;background:#fff3d1;color:#5a3a00}
.ca-wb .assign ul{margin:6px 0 0;padding-left:18px;font-size:12px;color:#2a3a52}
.ca-wb .msgs{margin-top:10px;padding-left:12px;border-left:2px solid #e3e9f1}
.ca-wb .msgs .item{margin-top:8px}
.ca-wb .msgtext{margin-top:8px;padding:8px 10px;background:#f6f9fc;border-radius:6px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}
.ca-wb .latest{font-size:13px;color:#2a3a52;margin-top:4px;overflow-wrap:anywhere}
.ca-wb .preview{font-weight:400;font-style:italic}
.ca-wb .emp{font-size:12px;color:#2a3a52}
.ca-wb .skel{height:14px;border-radius:4px;background:#e8edf3;margin:8px 0}
@media(max-width:1180px){.ca-wb .grid{grid-template-columns:1fr}}
@media(max-width:900px){.ca-wb .kpis{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:700px){.ca-wb{padding:14px}.ca-wb .kpis{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ca-wb .details{grid-template-columns:1fr}.ca-wb .head-right{text-align:left}.ca-wb .table-wrap{overflow-x:auto}}
`

// ------------------------------ helpers ------------------------------------

const txt = v => (v == null ? '' : String(v).trim())

function fmtDate(iso) {
  // iso: YYYY-MM-DD (already an Asia/Kolkata calendar date from the API)
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(txt(iso))
  return m ? Number(m[3]) + ' ' + MONTHS[Number(m[2]) - 1] + ' ' + m[1] : ''
}

function fmtDateTime(iso) {
  // iso: 2026-12-20T20:16+05:30 (the API sends Asia/Kolkata time)
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(txt(iso))
  return m ? fmtDate(m[1]) + ', ' + m[2] + ' IST' : ''
}

function clientName(item) {
  return item.client && txt(item.client.name) ? txt(item.client.name) : NO_CLIENT
}

function humanCategory(raw) {
  const v = txt(raw).replace(/_/g, ' ')
  return v ? v.charAt(0).toUpperCase() + v.slice(1) : ''
}

function workType(raw) {
  const v = txt(raw)
  return v ? (WORK_TYPE_LABEL[v.toLowerCase()] || humanCategory(v)) : ''
}

function isNotice(item) {
  return /notice/i.test(txt(item.category_raw))
}

function isFirmReply(item) {
  return item.direction === 'outbound' || item.direction === 'outgoing'
}

function channelOf(item) {
  return item.channel || 'email'
}

function subjectLine(item) {
  if (txt(item.subject)) return txt(item.subject)
  if (channelOf(item) === 'whatsapp') return txt(item.preview) ? '"' + txt(item.preview) + '"' : '(No message text)'
  return '(No subject)'
}

function senderLine(item) {
  const name = txt(item.sender_name)
  const email = txt(item.sender_email)
  if (name && email) return name + ' <' + email + '>'
  return name || email || NA
}

const DATE_STATUS_LABEL = { overdue: 'Overdue', today: 'Due today', upcoming: 'Upcoming', no_year: 'Year not stated', unrecognised: 'Date format not recognised' }

function keyStatus(item) {
  return item.key_date ? item.key_date.status : ''
}

function inWeek(d, today, weekEnd) {
  return !!d && d >= today && d <= weekEnd
}

function hasDateIn(item, from, to) {
  return (item.dates || []).some(d => d.date && (!from || d.date >= from) && (!to || d.date <= to))
}

function distinct(values, order) {
  const set = Array.from(new Set(values.filter(v => v !== '' && v != null)))
  if (order) return set.sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99) || String(a).localeCompare(String(b)))
  return set.sort((a, b) => String(a).localeCompare(String(b)))
}

// ------------------------------ filtering -----------------------------------

function matches(item, f, ctx) {
  if (f.channel && channelOf(item) !== f.channel) return false
  if (f.client) {
    if (f.client === '__none') { if (item.client) return false }
    else if (clientName(item) !== f.client) return false
  }
  if (f.service && item.service !== f.service) return false
  if (f.work) {
    if (f.work === '__notice') { if (!isNotice(item)) return false }
    else if (workType(item.category_raw) !== f.work) return false
  }
  if (f.priority) {
    if (f.priority === '__urgent') { if (!item.is_urgent) return false }
    else if (item.priority !== f.priority) return false
  }
  if (f.status && item.status !== f.status) return false
  if (f.employee) {
    const emp = txt(item.assigned_employee) || NA
    if (emp !== f.employee) return false
  }
  if (f.docs && !item.is_document_request) return false
  if (f.due) {
    const ks = keyStatus(item)
    const kd = item.key_date ? item.key_date.date : ''
    if (f.due === 'today' && ks !== 'today') return false
    if (f.due === 'next7' && !inWeek(kd, ctx.today, ctx.weekEnd)) return false
    if (f.due === 'overdue' && ks !== 'overdue') return false
    if (f.due === 'noyear' && !(item.dates || []).some(d => d.status === 'no_year')) return false
    if (f.due === 'nodate' && (item.dates || []).length) return false
    if (f.due === 'range' && (f.from || f.to) && !hasDateIn(item, f.from, f.to)) return false
  }
  const q = txt(f.q).toLowerCase()
  if (q) {
    const hay = [clientName(item), item.subject, item.sender_name, item.sender_email,
      item.category_raw, workType(item.category_raw), item.service, item.preview, item.text].map(txt).join(' ').toLowerCase()
    if (!hay.includes(q)) return false
  }
  return true
}

function rank(item) {
  const ks = keyStatus(item)
  if (item.is_urgent && (ks === 'overdue' || ks === 'today')) return 0
  if (item.is_urgent) return 1
  if (ks === 'overdue' || ks === 'today') return 2
  if (ks === 'upcoming') return 3
  if (!item.client) return 4
  return 5
}

function sortQueue(items) {
  return items.slice().sort((a, b) => {
    const r = rank(a) - rank(b)
    if (r) return r
    const ad = a.key_date ? a.key_date.date : '9999'
    const bd = b.key_date ? b.key_date.date : '9999'
    if (ad !== bd) return ad < bd ? -1 : 1
    return txt(b.received_at).localeCompare(txt(a.received_at))
  })
}

function rankEnquiry(e) {
  const ks = e.key_date ? e.key_date.status : ''
  if (e.is_urgent && (ks === 'overdue' || ks === 'today')) return 0
  if (e.is_urgent) return 1
  if (ks === 'overdue' || ks === 'today') return 2
  if (ks === 'upcoming') return 3
  if (!e.client) return 4
  return 5
}

function sortEnquiries(list) {
  return list.slice().sort((a, b) => {
    const r = rankEnquiry(a) - rankEnquiry(b)
    if (r) return r
    const ad = a.key_date && a.key_date.date ? a.key_date.date : '9999'
    const bd = b.key_date && b.key_date.date ? b.key_date.date : '9999'
    if (ad !== bd) return ad < bd ? -1 : 1
    return txt(b.last_activity_at).localeCompare(txt(a.last_activity_at))
  })
}

const MATCH_FLAG_LABEL = {
  sender_matches_other_client: "sender's contact belongs to another client",
  message_client_differs_from_enquiry: 'a message is linked to a different client than the enquiry',
  messages_link_different_clients: 'messages are linked to different clients',
  uncertain_client_match: 'the client could not be identified with certainty',
  received_at_other_owner_mailbox: "sent to another owner's mailbox"
}

// CA-005: why an item needs a person. Shown only; nothing is sent to the client.
const ROUTE_LABEL = {
  Advice: 'advice request',
  Complaint: 'complaint',
  Dispute: 'dispute',
  Person: 'asks to speak to a person'
}
const routeList = x => (x.routing_categories || (x.routing_category ? [x.routing_category] : [])).map(r => ROUTE_LABEL[r] || r)

function computeKpis(items, ctx) {
  return {
    urgent: items.filter(i => i.is_urgent).length,
    next7: items.filter(i => i.key_date && inWeek(i.key_date.date, ctx.today, ctx.weekEnd)).length,
    overdue: items.filter(i => keyStatus(i) === 'overdue').length,
    docs: items.filter(i => i.is_document_request).length,
    notices: items.filter(isNotice).length,
    clients: new Set(items.filter(i => i.client).map(i => i.client.id)).size,
    unmatched: items.filter(i => !i.client).length
  }
}

// ------------------------------ Email Agent ---------------------------------

function reviewText(item) {
  return [
    'Please help me identify the client for this ' + (CHANNEL_LABEL[channelOf(item)] || 'Gmail') + ' message.',
    'Gmail Memory record: ' + item.id,
    'Subject: ' + (txt(item.subject) || NA),
    'Sender: ' + senderLine(item),
    'Received: ' + (fmtDateTime(item.received_at) || NA),
    'It is not linked to any client in the Gmail memory. Search the Gmail memory for related messages and suggest which client it may belong to, with your reasons. Do not change any records.'
  ].join('\n')
}

function atomGet(a) {
  try { return a && typeof a.get === 'function' ? a.get() : undefined } catch (e) { return undefined }
}

function openEmailAgentDraft(text, onFallback, profile = AGENT_PROFILE) {
  const canDraft = host && typeof host.newChat === 'function' && host.composer && typeof host.composer.setDraft === 'function'
  if (!canDraft) {
    try { if (host && typeof host.navigate === 'function') host.navigate(agentChatPath(profile)) } catch (e) {}
    onFallback()
    return
  }
  try { host.newChat(profile) } catch (e) { onFallback(); return }
  let tries = 0
  const attempt = () => {
    tries += 1
    const routed = atomGet(host.state && host.state.focusedSessionProfile) || atomGet(host.state && host.state.profile)
    if (routed && routed !== profile) {
      if (tries < 40) setTimeout(attempt, 150)
      else onFallback()
      return
    }
    Promise.resolve(host.composer.setDraft(null, text)).catch(() => false).then(ok => {
      if (ok === false && tries < 40) setTimeout(attempt, 150)
    })
  }
  setTimeout(attempt, 150)
}

// ------------------------------ rendering -----------------------------------

const HOLDING_LABEL = {
  advice: 'the client asks for advice.',
  complaint: 'this is a complaint.',
  dispute: 'this is a dispute.',
  low_confidence: 'the draft was not certain enough.',
  unregistered_sender: 'the sender is not a registered contact of this client.'
}
const REPLY_STATUS_LABEL = { generating: 'Draft being prepared', ready: 'Draft to review', approved: 'Draft approved, not sent yet', sent: 'Reply recorded as sent' }
const DRAFT_EVENT_LABEL = { requested: 'Requested', prepared: 'Prepared', failed: 'Not prepared', edited: 'Edited', approved: 'Approved', sent_recorded: 'Recorded as sent', discarded: 'Discarded' }

function renderWorkbench(React, s) {
  const h = React.createElement
  const { payload, error, loading, filters, setFilters, onRefresh, onReview, notice, lastLoaded } = s
  const ra = s.reassign || {}
  const raAct = s.reassignActions || null
  const rd = s.reply || {}
  const rdAct = s.replyActions || null
  const restore = s.restore || {}
  const expanded = s.expanded || {}
  const onToggle = s.onToggle || (() => {})
  const wrap = children => h('div', { className: 'ca-wb' }, h('div', { className: 'wrap' }, children))
  const gw = !!(payload && payload.mode === 'gateway')
  const viewOnly = !!(payload && payload.view_only)
  const restoreAct = gw && !viewOnly ? s.restoreActions || null : null
  // CA-008: assignment fields and Reassign appear only when the API (gateway mode) provides them.
  const assignOn = gw && !!(payload && payload.assignment_available) && !!raAct
  // CA-008 suggested replies: only when the API has them switched on.
  const replyOn = gw && !!(payload && payload.reply_drafts_available) && !!rdAct
  // multi: the API returns both channels and enquiries (demo or gateway).
  // Without it (older API) the page renders exactly as before.
  const multi = gw || !!(payload && payload.channels)
  const emp = gw && payload.employee ? payload.employee : null

  // Employee details come only from the server (Org Memory session).
  const employeeLine = () => {
    if (!emp) return null
    const parts = [txt(emp.display_name) || NA, txt(emp.email)].filter(Boolean).join(' · ')
    const org = [(emp.departments || []).join(', '), (emp.roles || []).join(', ')].filter(Boolean).join(' · ')
    const expires = fmtDateTime(emp.session_expires_at)
    return h('div', { className: 'emp' },
      h('div', null, h('strong', null, parts)),
      org ? h('div', { className: 'small muted' }, org) : null,
      h('div', { className: 'small muted' }, 'Signed in through Org Memory' + (expires ? ' · session ends ' + expires : '')))
  }

  const header = (todayIso, extra) => h('header', { className: 'head', key: 'head' },
    h('div', null,
      h('div', { className: 'eyebrow' }, 'CA Practice · Employee Workbench'),
      h('h1', null, 'My Dashboard'),
      h('p', { className: 'muted' }, multi
        ? 'Client communications from Gmail and WhatsApp: urgent matters, notices, due dates and document requests.'
        : 'Client work from Gmail: priorities, dates mentioned in emails and items to review.')),
    h('div', { className: 'head-right' },
      h('div', null, h('strong', null, todayIso ? fmtDate(todayIso) : ''), todayIso ? ' · Asia/Kolkata' : ''),
      employeeLine(),
      h('div', { style: { marginTop: 8, display: 'flex', gap: 8, justifyContent: 'flex-end', alignItems: 'center', flexWrap: 'wrap' } },
        extra || null,
        h('button', { className: 'btn', onClick: onRefresh, disabled: loading }, loading ? 'Refreshing…' : 'Refresh'))))

  // Loading (first load)
  if (!payload && !error) {
    return wrap([
      header('', null),
      h('div', { className: 'panel', key: 'load', 'aria-busy': 'true' },
        h('p', { className: 'muted' }, 'Loading client work…'),
        h('div', { className: 'skel', style: { width: '60%' } }),
        h('div', { className: 'skel', style: { width: '85%' } }),
        h('div', { className: 'skel', style: { width: '40%' } }))
    ])
  }

  // Error with no data to show
  if (!payload || payload.ok === false) {
    const msg = (payload && payload.error) || error || 'Unable to load workbench data.'
    const authProblem = !!(payload && AUTH_STATUS.includes(payload.status))
    return wrap([
      header('', null),
      h('div', { className: 'notice err', key: 'err', role: 'alert' },
        h('strong', null, authProblem ? 'No data is shown. ' : 'The workbench could not load. '), txt(msg),
        h('div', { className: 'small', style: { marginTop: 6 } }, authProblem
          ? (payload.status === 503
              ? 'Access is checked by the Org Memory gateway. Data stays hidden until it is reachable; press Refresh to try again.'
              : s.demo ? 'Only made-up data may be shown without signing in.' : 'Your Org Memory session is missing, expired or not permitted for CA Practice. Sign in through Org Memory and launch CA Practice again.')
          : 'Check that the Gmail Memory API is running on this machine, then press Refresh.'),
        s.onDemo ? h('div', { className: 'actions' }, h('button', { className: 'btn ghost small', onClick: () => s.onDemo(!s.demo) }, s.demo ? 'Back to my messages' : 'Show demo data instead')) : null)
    ])
  }

  const all = Array.isArray(payload.items) ? payload.items : []
  const ctx = { today: txt(payload.today), weekEnd: txt(payload.week_end) }
  const f = filters
  const set = patch => setFilters(Object.assign({}, f, patch))
  const visible = sortQueue(all.filter(i => matches(i, f, ctx)))
  const kpiBase = f.channel ? all.filter(i => channelOf(i) === f.channel) : all
  const k = computeKpis(kpiBase, ctx)
  const keepChannel = patch => Object.assign({}, EMPTY_FILTERS, { channel: f.channel }, patch)
  const active = JSON.stringify(f) !== JSON.stringify(EMPTY_FILTERS)

  // ---- KPIs (counts over all records; click applies a filter) ----
  const kpi = (key, label, value, note, tone, patch, isActive) =>
    h('button', {
      key, className: 'kpi ' + tone + (isActive ? ' active' : ''), type: 'button',
      title: patch ? 'Show these items in the work queue' : 'Go to Client Overview',
      onClick: patch
        ? () => setFilters(keepChannel(patch))
        : () => { const el = document.getElementById('wb-clients'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
    },
      h('div', { className: 'kpi-label' }, label),
      h('div', { className: 'kpi-value' }, String(value)),
      h('div', { className: 'kpi-note' }, note))
  const kpis = h('section', { className: 'kpis', key: 'kpis', 'aria-label': 'Key figures' },
    kpi('u', 'Urgent Matters', k.urgent, 'Marked urgent or high priority', 'red', { priority: '__urgent' }, f.priority === '__urgent'),
    kpi('n', 'Due in Next 7 Days', k.next7, 'Dates mentioned by clients, from today', 'teal', { due: 'next7' }, f.due === 'next7'),
    kpi('o', 'Overdue Dates', k.overdue, 'Date mentioned has passed: follow up', 'red', { due: 'overdue' }, f.due === 'overdue'),
    kpi('t', 'Notices Received', k.notices, 'GST and tax notices reported by clients', 'red', { work: '__notice' }, f.work === '__notice'),
    kpi('d', 'Document Requests', k.docs, 'Pending documents not confirmed', 'amber', { docs: true }, f.docs))

  // ---- Filters (options come from the returned records) ----
  const opt = (value, label) => h('option', { key: value || '_all', value }, label)
  const select = (label, key, options) => h('div', { className: 'field', key },
    h('label', { htmlFor: 'wb-' + key }, label),
    h('select', { id: 'wb-' + key, value: f[key], onChange: e => set({ [key]: e.target.value }) }, options))
  const clients = distinct(all.filter(i => i.client).map(clientName))
  const services = distinct(all.map(i => i.service))
  const workTypes = distinct(all.map(i => workType(i.category_raw)))
  const priorities = distinct(all.map(i => i.priority), PRIORITY_ORDER)
  const statuses = distinct(all.map(i => i.status))
  const employees = distinct(all.map(i => txt(i.assigned_employee) || NA))
  const counts = payload.counts || {}
  const byChannel = counts.by_channel || {}
  const byId = {}
  all.forEach(i => { byId[i.id] = i })
  const visibleIds = new Set(visible.map(i => i.id))
  const allEnquiries = multi && Array.isArray(payload.enquiries) ? payload.enquiries : []
  const queueEnquiries = sortEnquiries(allEnquiries.filter(e => (e.message_ids || []).some(id => visibleIds.has(id))))
  const enquiryCount = multi ? queueEnquiries.length : new Set(visible.filter(i => i.enquiry_id).map(i => i.enquiry_id)).size
  const summary = multi
    ? 'Showing ' + queueEnquiries.length + ' of ' + allEnquiries.length + ' enquiries · ' + visible.length + ' of ' + all.length + ' messages (Gmail ' + (byChannel.email || 0) +
      ' · WhatsApp ' + (byChannel.whatsapp || 0) + ') · ' +
      (gw ? 'Only communications Org Memory allows for you' : (counts.spam_excluded ? counts.spam_excluded + ' spam emails excluded' : 'no spam excluded') + ' · Assigned to = client owner')
    : 'Showing ' + visible.length + ' of ' + all.length + ' email items · Source: Gmail · ' +
      (counts.spam_excluded ? counts.spam_excluded + ' spam emails excluded' : 'no spam excluded') +
      ' · Assigned employee is the client owner'
  const filterBar = h('section', { className: 'filters', key: 'filters', 'aria-label': 'Filters' },
    h('div', { className: 'frow' },
      h('div', { className: 'field search' },
        h('label', { htmlFor: 'wb-q' }, 'Search'),
        h('input', { id: 'wb-q', type: 'search', placeholder: multi ? 'Client, subject, message text, sender or work type' : 'Client, email subject, sender or work type', value: f.q, onChange: e => set({ q: e.target.value }) })),
      multi ? select('Channel', 'channel', [opt('', 'All channels'), opt('email', 'Gmail'), opt('whatsapp', 'WhatsApp')]) : null,
      select('Client', 'client', [opt('', 'All clients')].concat(clients.map(c => opt(c, c)), all.some(i => !i.client) ? [opt('__none', NO_CLIENT)] : [])),
      select('Practice area', 'service', [opt('', 'All practice areas')].concat(services.map(v => opt(v, v)))),
      select('Work type', 'work', [opt('', 'All work types'), opt('__notice', 'Notices (GST / tax)')].concat(workTypes.map(v => opt(v, v)))),
      select('Priority', 'priority', [opt('', 'All priorities'), opt('__urgent', 'Urgent or High')].concat(priorities.map(v => opt(v, v)))),
      select('Status', 'status', [opt('', 'All statuses')].concat(statuses.map(v => opt(v, v)))),
      select('Due date', 'due', [opt('', 'Any date'), opt('today', 'Today'), opt('next7', 'Next 7 days'), opt('overdue', 'Overdue'),
        opt('noyear', 'Year not stated'), opt('nodate', 'No date mentioned'), opt('range', 'Custom range')]),
      f.due === 'range' ? h('div', { className: 'field', key: 'from' }, h('label', { htmlFor: 'wb-from' }, 'From'),
        h('input', { id: 'wb-from', type: 'date', value: f.from, onChange: e => set({ from: e.target.value }) })) : null,
      f.due === 'range' ? h('div', { className: 'field', key: 'to' }, h('label', { htmlFor: 'wb-to' }, 'To'),
        h('input', { id: 'wb-to', type: 'date', value: f.to, onChange: e => set({ to: e.target.value }) })) : null,
      select('Assigned to', 'employee', [opt('', 'All staff')].concat(employees.map(v => opt(v, v)))),
      h('label', { className: 'check' },
        h('input', { type: 'checkbox', checked: f.docs, onChange: e => set({ docs: e.target.checked }) }), 'Document requests only')),
    h('div', { className: 'fmeta' },
      h('span', null, summary),
      active ? h('button', { className: 'btn ghost small', onClick: () => setFilters(EMPTY_FILTERS) }, 'Clear filters') : null))

  // ---- Work item ----
  const priorityBadge = p => h('span', { className: 'b ' + (p === NA ? '' : p.toLowerCase()) }, p === NA ? 'Priority: ' + NA : p)
  // 'Urgent work' is only needed when the stored priority is High; an Urgent badge already says it.
  const urgentBadge = x => x.is_urgent && x.priority !== 'Urgent' ? h('span', { className: 'b urgent' }, 'Urgent work') : null
  // CA-005: routed for human review (advice, complaint, dispute, person request, uncertain client).
  const reviewBadge = x => {
    if (!x.needs_human_review) return null
    const why = routeList(x)
    return h('span', { className: 'b urgent', title: 'Needs review by a person. No automatic reply is sent.' }, 'Needs a person' + (why.length ? ': ' + why.join(', ') : ''))
  }
  const waWithText = item => multi && channelOf(item) === 'whatsapp' && txt(item.text)
  const detail = (label, value) => h('div', { key: label }, h('dt', null, label), h('dd', null, value || h('span', { className: 'na' }, NA)))
  const recipientLine = (label, list) => ((list || []).length ? ' · ' + label + ': ' + list.map(a => (txt(a.name) ? txt(a.name) + ' <' + txt(a.address) + '>' : txt(a.address))).join(', ') : '')
  const workItem = item => {
    const ks = keyStatus(item)
    const cls = ['item', item.is_urgent ? 'urgent' : '', ks === 'overdue' ? 'overdue' : '', ks === 'upcoming' || ks === 'today' ? 'upcoming' : '', !item.client ? 'unmatched' : ''].join(' ')
    const dateList = (item.dates || []).length
      ? (item.dates || []).map(d => (d.date ? fmtDate(d.date) : '"' + d.text + '"') + ' · ' + (DATE_STATUS_LABEL[d.status] || d.status) +
          (d.date && d.text !== d.date ? ' (written as "' + d.text + '")' : '')).join('; ')
      : ''
    return h('article', { className: cls, key: item.id },
      h('div', { className: 'item-top' },
        h('div', { style: { minWidth: 0, flex: '1 1 320px' } },
          h('div', { className: 'client' + (item.client ? '' : ' none') }, clientName(item)),
          waWithText(item) && !txt(item.subject) ? null : h('div', { className: 'subject' + (!txt(item.subject) && channelOf(item) === 'whatsapp' ? ' preview' : '') }, subjectLine(item)),
          h('div', { className: 'meta' }, 'From: ' + senderLine(item) + recipientLine('To', item.to) + recipientLine('Cc', item.cc) + ' · Received ' + (fmtDateTime(item.received_at) || NA) + ' · Source: ' + (item.source || 'Gmail') +
            (multi && item.direction ? ' · ' + (item.direction === 'outbound' ? 'Reply sent by the firm' : 'Received from client') : ''))),
        h('div', { className: 'badges' },
          multi ? h('span', { className: 'b ch-' + channelOf(item) }, CHANNEL_LABEL[channelOf(item)] || channelOf(item)) : null,
          reviewBadge(item),
          urgentBadge(item),
          isFirmReply(item) && item.priority === NA ? h('span', { className: 'b' }, FIRM_REPLY) : priorityBadge(item.priority),
          ks ? h('span', { className: 'b ' + (ks === 'no_year' ? 'noyear' : ks) }, (DATE_STATUS_LABEL[ks] || ks) + (item.key_date.date ? ' · ' + fmtDate(item.key_date.date) : '')) : null)),
      h('div', { className: 'labels' },
        h('span', { className: 'lab' }, h('b', null, 'Practice area: '), item.service || NA),
        txt(item.enquiry_type) ? h('span', { className: 'lab' }, h('b', null, 'Enquiry type: '), humanCategory(item.enquiry_type)) : null,
        h('span', { className: 'lab' }, h('b', null, 'Work type: '), workType(item.category_raw) || (isFirmReply(item) ? FIRM_REPLY : NA)),
        h('span', { className: 'lab' }, h('b', null, 'Status: '), item.status || NA),
        item.priority_raw && txt(item.priority_raw).toLowerCase() !== txt(item.priority).toLowerCase() ? h('span', { className: 'lab' }, h('b', null, 'Stored priority: '), item.priority_raw) : null,
        item.is_document_request ? h('span', { className: 'b warn' }, 'Document request') : null,
        multi && channelOf(item) === 'whatsapp' && item.thread_key ? h('span', { className: 'lab' }, h('b', null, 'Conversation: '), item.thread_key) : null,
        multi && (item.match_flags || []).length ? h('span', { className: 'b warn' }, 'Match uncertain: ' + item.match_flags.map(x => MATCH_FLAG_LABEL[x] || x).join('; ')) : null,
        gw && item.ownership ? h('span', { className: 'lab' }, h('b', null, 'Access: '), item.ownership.owned_by_you ? 'Your client' : item.ownership.assigned_to_you ? 'Assigned to you' : 'Shared by policy') : null),
      waWithText(item) ? h('div', { className: 'msgtext' }, txt(item.text)) : null,
      isFirmReply(item) ? null : h('dl', { className: 'details' },
        txt(item.summary) ? detail('Summary', txt(item.summary)) : null,
        detail('Assigned to', item.client ? txt(item.assigned_employee) : ''),
        detail('Key due date', item.key_date ? fmtDate(item.key_date.date) + ' (' + (DATE_STATUS_LABEL[ks] || ks) + ')' : ''),
        detail('Dates mentioned', dateList),
        detail('FY / AY', ''),
        detail('Return / compliance period', ''),
        detail('Documents pending from client', item.is_document_request ? 'Classified as a document request. Which documents are pending is not recorded.' : ''),
        detail('Suggested next action', '')),
      !item.client && !viewOnly
        ? h('div', { className: 'actions' },
            h('button', { className: 'btn small', onClick: () => onReview(item, AGENT_PROFILE) }, 'Review client'),
            h('span', { className: 'small muted' }, 'Opens the Email Agent to identify the client. No client is assigned automatically.'))
        : null)
  }

  // ---- CA-008 reassignment (checked and recorded by Org Memory; preview, then confirm) ----
  const reassignPanel = e => {
    const d = ra.data
    const who = p => (p ? (txt(p.name) ? txt(p.name) + ' (' + txt(p.label) + ')' : txt(p.label)) : 'Not assigned')
    const body = []
    if (ra.loading) body.push(h('p', { key: 'l', className: 'muted' }, 'Checking who this enquiry can be assigned to…'))
    if (d) {
      body.push(h('div', { key: 'c' }, h('b', null, 'Currently assigned to: '), who(d.current),
        d.current && d.current.assigned_at ? h('span', { className: 'muted' }, ' · since ' + fmtDateTime(d.current.assigned_at)) : null,
        d.deadline_at ? h('span', { className: d.overdue ? '' : 'muted', style: d.overdue ? { color: '#b42318', fontWeight: 600 } : null }, ' · reply ' + (d.overdue ? 'was due ' : 'due ') + fmtDateTime(d.deadline_at)) : null))
      const eligible = d.eligible_employees || []
      if (!d.enquiry || !d.enquiry.assignable) {
        body.push(h('p', { key: 'na', className: 'muted' }, 'This enquiry cannot be reassigned: it is closed or its client is not identified.'))
      } else if (!eligible.length) {
        body.push(h('p', { key: 'ne', className: 'muted' }, 'No other employee is currently permitted to receive this enquiry. Employee mappings and permissions are managed in Org Memory.'))
      } else if (!ra.preview) {
        body.push(h('div', { key: 'f', className: 'row' },
          h('div', { className: 'field' },
            h('label', { htmlFor: 'ra-emp' }, 'New employee'),
            h('select', { id: 'ra-emp', value: ra.choice || '', onChange: ev => raAct.set({ choice: ev.target.value }) },
              [h('option', { key: '_', value: '' }, 'Choose an employee')].concat(eligible.map(x =>
                h('option', { key: x.employee_id, value: x.employee_id }, [x.name, x.email, x.label].map(txt).filter(Boolean).join(' · ') + ' · ' + x.open_assignments + ' open'))))),
          h('div', { className: 'field', style: { flex: '1 1 260px' } },
            h('label', { htmlFor: 'ra-reason' }, 'Reason'),
            h('textarea', { id: 'ra-reason', maxLength: 500, value: ra.reason || '', onChange: ev => raAct.set({ reason: ev.target.value }) }))),
          h('div', { key: 'b', className: 'actions' },
            h('button', { className: 'btn small', disabled: ra.busy || !ra.choice || txt(ra.reason).length < 3, onClick: raAct.preview }, ra.busy ? 'Checking…' : 'Review change'),
            h('button', { className: 'btn ghost small', onClick: raAct.close }, 'Cancel')))
      } else {
        const pv = ra.preview
        body.push(h('div', { key: 'p', className: 'confirm', role: 'alert' },
          h('div', null, h('b', null, 'Confirm: '), 'reassign this enquiry from ' + who(pv.current) + ' to ' + who(pv.new) + '.'),
          h('div', { className: 'small' }, 'Reason: ' + txt(pv.reason)),
          pv.new && txt(pv.new.email) ? h('div', { className: 'small' }, 'Employee email: ' + txt(pv.new.email)) : null,
          h('div', { className: 'small' }, 'Only this enquiry moves. It leaves the current queue; the client owner and the messages stay as they are.'),
          h('div', { className: 'small' }, 'The change is checked and recorded by Org Memory.'),
          h('div', { className: 'actions' },
            h('button', { className: 'btn small', disabled: ra.busy, onClick: raAct.confirm }, ra.busy ? 'Saving…' : 'Confirm reassignment'),
            h('button', { className: 'btn ghost small', disabled: ra.busy, onClick: () => raAct.set({ preview: null }) }, 'Back'))))
      }
      if (d.eligible_truncated) body.push(h('p', { key: 'tr', className: 'small muted' }, 'Only the first employees were checked. If the person you need is missing, ask an Org Memory administrator.'))
      const hist = (d.history || []).slice(0, 5)
      if (hist.length) {
        body.push(h('div', { key: 'h', style: { marginTop: 10 } }, h('b', { className: 'small' }, 'Assignment history'),
          h('ul', null, hist.map((x, n) => h('li', { key: n },
            (fmtDateTime(x.assigned_at) || NA) + ' · ' + (x.previous_employee ? who(x.previous_employee) + ' → ' : '') + who(x.employee) +
            ' · by ' + who(x.initiated_by) + ' (' + (x.source === 'auto' ? 'automatic' : x.source) + ') · ' + txt(x.reason))))))
      }
    }
    if (ra.error) body.push(h('div', { key: 'e', className: 'small', role: 'alert', style: { color: '#b42318', marginTop: 8 } }, txt(ra.error)))
    if (!d && !ra.loading) body.push(h('div', { key: 'x', className: 'actions' }, h('button', { className: 'btn ghost small', onClick: raAct.close }, 'Close')))
    return h('div', { className: 'assign', 'aria-label': 'Reassign enquiry ' + e.enquiry_id }, body)
  }

  // ---- CA-008 suggested reply (staff edit, approve, send themselves, then record it) ----
  const replyPanel = e => {
    const d = rd.data && rd.data.draft
    const who = p => (p ? txt(p.label) : NA)
    const place = d && d.channel === 'whatsapp' ? 'WhatsApp' : 'Gmail'
    const body = [h('p', { key: 'i', className: 'small muted' }, 'Nothing is sent from this page.')]
    const btn = (label, onClick, disabled, ghost) => h('button', { key: label, className: ghost ? 'btn ghost small' : 'btn small', disabled: !!(rd.busy || disabled), onClick }, label)
    const st = d ? d.status : ''
    const active = ['generating', 'ready', 'approved'].includes(st)
    if (rd.loading) body.push(h('p', { key: 'l', className: 'muted' }, 'Loading…'))
    if (st === 'generating') body.push(h('p', { key: 'g', role: 'status' }, 'Preparing a draft…'), h('div', { key: 'ga', className: 'actions' }, btn('Discard draft', rdAct.discard, false, true)))
    if (st === 'failed') body.push(h('p', { key: 'f' }, 'The last draft could not be prepared. Try again, or write the reply yourself.'))
    if (st === 'sent') body.push(h('p', { key: 's' }, 'Recorded as sent by ' + who(d.sent_by) + ', ' + fmtDateTime(d.sent_at) + '. Approved by ' + who(d.approved_by) + '.'))
    if (st === 'ready' || st === 'approved') {
      const text = rd.text === undefined ? (d.text || '') : rd.text
      const changed = text !== (d.text || '')
      const gaps = /staff[\s_-]*to[\s_-]*add/i.test(text)
      if (d.kind === 'holding') body.push(h('p', { key: 'h', className: 'small' }, h('b', null, 'Holding text only: '), HOLDING_LABEL[d.holding_reason] || 'this needs a person.'))
      if (d.newer_client_message) body.push(h('p', { key: 'n', className: 'small', role: 'alert' }, 'The client has written again since this draft was prepared. ' + (st === 'approved' ? 'Check that it still fits before you send it.' : 'Discard it and prepare a new one.')))
      body.push(h('div', { key: 't', className: 'field' },
        h('label', { htmlFor: 'rd-text' }, 'Reply for ' + place),
        h('textarea', { id: 'rd-text', rows: 9, style: { width: '100%' }, maxLength: 8000, value: text, disabled: !!rd.busy, onChange: ev => rdAct.set({ text: ev.target.value, confirmSent: false }) })))
      if (gaps) body.push(h('p', { key: 'm', className: 'small', role: 'alert', style: { color: '#b42318' } }, 'Fill in every [STAFF TO ADD] before approving.'))
      if (st === 'approved') body.push(h('p', { key: 'a', className: 'small' }, changed ? 'Saving this change removes the approval.' : 'Approved by ' + who(d.approved_by) + ', ' + fmtDateTime(d.approved_at) + '. Copy it and reply in ' + place + ', in the same conversation.'))
      if (st === 'approved' && !changed && rd.confirmSent) {
        body.push(h('div', { key: 'c', className: 'confirm', role: 'alert' },
          h('div', null, 'Record that you sent this approved reply to the client in ' + place + '? Your name and the time are saved.'),
          h('div', { className: 'actions' }, btn('Yes, I sent it', rdAct.sent), btn('Not yet', () => rdAct.set({ confirmSent: false }), false, true))))
      } else {
        body.push(h('div', { key: 'b', className: 'actions' },
          changed ? btn('Save changes', rdAct.save, !text.trim()) : null,
          changed ? btn('Undo changes', () => rdAct.set({ text: undefined }), false, true) : null,
          st === 'ready' && !changed ? btn('Approve', rdAct.approve, gaps || d.newer_client_message) : null,
          st === 'approved' && !changed ? btn('Copy text', rdAct.copy) : null,
          st === 'approved' && !changed ? btn('I sent this', () => rdAct.set({ confirmSent: true })) : null,
          btn('Discard draft', rdAct.discard, false, true)))
      }
    }
    if (rd.data && !active) {
      body.push(h('div', { key: 'p', className: 'actions' }, rd.data.can_prepare
        ? btn(d ? 'Prepare a new draft' : 'Prepare draft', rdAct.prepare)
        : h('span', { className: 'small muted' }, 'A draft cannot be prepared: the enquiry is closed, has no identified client or has no client message.')))
    }
    const hist = (rd.data && rd.data.history) || []
    if (hist.length) {
      body.push(h('div', { key: 'hi', style: { marginTop: 10 } }, h('b', { className: 'small' }, 'Draft history'),
        h('ul', null, hist.map((x, n) => h('li', { key: n }, fmtDateTime(x.at) + ' · ' + (DRAFT_EVENT_LABEL[x.event] || x.event) + (x.employee ? ' · ' + who(x.employee) : ''))))))
    }
    if (rd.error) body.push(h('div', { key: 'e', className: 'small', role: 'alert', style: { color: '#b42318', marginTop: 8 } }, txt(rd.error)))
    if (rd.note) body.push(h('div', { key: 'nt', className: 'small', role: 'status' }, txt(rd.note)))
    body.push(h('div', { key: 'x', className: 'actions' }, rd.error ? btn('Reload', () => rdAct.open(e.enquiry_id), false, true) : null, btn('Close', rdAct.close, false, true)))
    return h('div', { className: 'assign', 'aria-label': 'Suggested reply for enquiry ' + e.enquiry_id }, body)
  }

  // ---- Enquiry (one queue entry per enquiry; messages listed under it) ----
  const enquiryCard = e => {
    const msgs = (e.message_ids || []).map(id => byId[id]).filter(Boolean)
    const ks = e.key_date ? e.key_date.status : ''
    const open = !!expanded[e.key]
    const label = e.channel_label || 'Gmail'
    const cls = ['item', e.is_urgent ? 'urgent' : '', ks === 'overdue' ? 'overdue' : '', ks === 'upcoming' || ks === 'today' ? 'upcoming' : '', !e.client ? 'unmatched' : ''].join(' ')
    return h('article', { className: cls, key: e.key },
      h('div', { className: 'item-top' },
        h('div', { style: { minWidth: 0, flex: '1 1 320px' } },
          h('div', { className: 'client' + (e.client ? '' : ' none') }, e.client ? txt(e.client.name) : NO_CLIENT),
          h('div', { className: 'subject' }, txt(e.subject) || '(No subject recorded)'),
          h('div', { className: 'latest' }, h('b', null, 'Latest (' + (CHANNEL_LABEL[e.latest_channel] || e.latest_channel) + '): '),
            e.latest_channel === 'whatsapp' && txt(e.latest_preview) ? h('span', { className: 'preview' }, '"' + txt(e.latest_preview) + '"') : (txt(e.latest_preview) || NA)),
          h('div', { className: 'meta' }, 'Last activity ' + (fmtDateTime(e.last_activity_at) || NA) + ' · ' + e.message_count + (e.message_count === 1 ? ' message' : ' messages') +
            (e.enquiry_id ? '' : ' · No enquiry linked')),
          (e.client_contacts || []).length || e.unverified_contacts
            ? h('div', { className: 'meta' }, 'Client contact: ' + [...(e.client_contacts || []).map(txt), e.unverified_contacts ? e.unverified_contacts + ' not verified yet' : ''].filter(Boolean).join(' · ')) : null),
        h('div', { className: 'badges' },
          h('span', { className: 'b ch-' + (label === 'Both' ? 'both' : label === 'WhatsApp' ? 'whatsapp' : 'email') }, label === 'Both' ? 'Gmail + WhatsApp' : label),
          reviewBadge(e),
          assignOn && e.overdue ? h('span', { className: 'b urgent', title: 'No reply from the firm by the response deadline' }, 'Overdue' + (e.deadline_at ? ' · reply was due ' + fmtDateTime(e.deadline_at) : '')) : null,
          assignOn && e.escalated_to ? h('span', { className: 'b warn' }, 'Escalated to ' + txt(e.escalated_to.label)) : null,
          urgentBadge(e),
          priorityBadge(e.priority || NA),
          ks ? h('span', { className: 'b ' + (ks === 'no_year' ? 'noyear' : ks) }, (DATE_STATUS_LABEL[ks] || ks) + (e.key_date.date ? ' · ' + fmtDate(e.key_date.date) : '')) : null)),
      h('div', { className: 'labels' },
        h('span', { className: 'lab' }, h('b', null, 'Practice area: '), e.service || NA),
        txt(e.enquiry_type) ? h('span', { className: 'lab' }, h('b', null, 'Enquiry type: '), humanCategory(e.enquiry_type)) : null,
        h('span', { className: 'lab' }, h('b', null, 'Work type: '), workType(e.category_raw) || NA),
        h('span', { className: 'lab' }, h('b', null, 'Status: '), e.status || NA),
        assignOn
          ? h('span', { className: 'lab' }, h('b', null, 'Assigned to: '), e.assignment ? (e.assignment.assigned_to_you && emp && txt(emp.display_name) ? txt(emp.display_name) : txt(e.assignment.label)) + (e.assignment.assigned_to_you ? ' (you)' : '') : txt(e.assigned_employee) || 'Not assigned')
          : h('span', { className: 'lab' }, h('b', null, 'Assigned to: '), txt(e.assigned_employee) || NA),
        assignOn ? h('span', { className: 'lab' }, h('b', null, 'Client owner: '), txt(e.assigned_employee) || NA) : null,
        assignOn && e.deadline_at && !e.overdue ? h('span', { className: 'lab' }, h('b', null, 'Reply due: '), fmtDateTime(e.deadline_at)) : null,
        txt(e.summary) ? h('span', { className: 'lab' }, h('b', null, 'Summary: '), txt(e.summary)) : null,
        e.is_document_request ? h('span', { className: 'b warn' }, 'Document request') : null,
        (e.match_flags || []).length ? h('span', { className: 'b warn' }, 'Match uncertain: ' + e.match_flags.map(x => MATCH_FLAG_LABEL[x] || x).join('; ')) : null),
      h('div', { className: 'actions' },
        h('button', { className: 'btn ghost small', 'aria-expanded': open ? 'true' : 'false', onClick: () => onToggle(e.key) },
          open ? 'Hide messages' : 'Show ' + msgs.length + (msgs.length === 1 ? ' message' : ' messages')),
        !e.client && msgs.length && !viewOnly
          ? h('button', { className: 'btn small', onClick: () => onReview(msgs[0], AGENT_PROFILE) }, 'Review client')
          : null,
        !e.client && msgs.length && !viewOnly ? h('span', { className: 'small muted' }, 'Opens the Email Agent to identify the client. No client is assigned automatically.') : null,
        assignOn && e.enquiry_id && e.client && ra.id !== e.enquiry_id
          ? h('button', { className: 'btn ghost small', onClick: () => raAct.open(e.enquiry_id) }, 'Reassign')
          : gw && ra.id !== e.enquiry_id
            ? h('button', { className: 'btn ghost small', disabled: true, title: !assignOn ? 'Reassigning is not switched on in Org Memory yet.' : 'The client must be identified first.' }, 'Reassign')
            : null,
        replyOn && REPLY_STATUS_LABEL[e.reply_status] && rd.id !== e.enquiry_id ? h('span', { className: 'lab' }, REPLY_STATUS_LABEL[e.reply_status]) : null,
        replyOn && e.enquiry_id && e.client && rd.id !== e.enquiry_id
          ? h('button', { className: 'btn ghost small', onClick: () => rdAct.open(e.enquiry_id) }, 'Suggested reply')
          : null),
      assignOn && ra.id === e.enquiry_id ? reassignPanel(e) : null,
      replyOn && rd.id === e.enquiry_id ? replyPanel(e) : null,
      open ? h('div', { className: 'msgs' }, msgs.map(workItem)) : null)
  }

  const emptyText = gw
    ? 'No communications are assigned to you yet. Unmatched and unassigned communications stay hidden until Org Memory policy allows them.'
    : multi ? 'No client messages yet. New Gmail and WhatsApp messages appear here after they are synced.'
      : 'No client email items yet. New Gmail messages appear here after they are synced.'
  const queue = h('section', { className: 'panel', key: 'queue', id: 'wb-queue' },
    h('div', { className: 'panel-head' }, h('h2', null, 'My Work Queue'), h('span', { className: 'small muted' }, multi ? queueEnquiries.length + ' enquiries · ' + visible.length + ' messages' : visible.length + ' items')),
    h('p', { className: 'panel-note' }, multi
      ? 'One entry per client enquiry. Urgent matters and nearest due dates come first. Open an entry to read its Gmail and WhatsApp messages. Details not recorded are shown as Not Available.'
      : 'Urgent and dated items first. Missing information is shown as Not Available, never inferred.'),
    all.length === 0
      ? h('div', { className: 'empty' }, emptyText)
      : visible.length === 0
        ? h('div', { className: 'empty' }, 'No items match these filters. ', h('button', { className: 'btn ghost small', onClick: () => setFilters(EMPTY_FILTERS) }, 'Clear filters'))
        : multi ? queueEnquiries.map(enquiryCard) : visible.map(workItem))

  // ---- Excluded mail (CA-003): what the spam filter kept out in the last 7 days ----
  const excludedMail = Array.isArray(payload.excluded) ? payload.excluded : []
  const excluded = excludedMail.length ? h('details', { className: 'panel', key: 'excluded' },
    h('summary', null, 'Excluded mail: ' + excludedMail.length + ' in the last 7 days'),
    h('p', { className: 'panel-note' }, 'Marked as spam and kept out of the queue. ' + (restoreAct ? 'If one is genuine, move it to the queue.' : 'If one is genuine, open it in Gmail and handle it there.')),
    h('ul', null, excludedMail.map(x => h('li', { key: x.id },
      x.check_first ? h('span', { className: 'b warn' }, 'Registered client: check') : null, x.check_first ? ' ' : null,
      (txt(x.subject) || '(No subject)') + ' · ' + ([txt(x.sender_name), txt(x.sender_email)].filter(Boolean).join(', ') || NA) + ' · ' + (fmtDateTime(x.received_at) || NA) + (txt(x.client) ? ' · ' + txt(x.client) : ''),
      !restoreAct ? null : restore.id !== x.id
        ? h('button', { className: 'btn ghost small', disabled: !!restore.busy, onClick: () => restoreAct.ask(x.id) }, 'Not spam')
        : h('div', { className: 'actions' },
          restore.error ? h('p', { role: 'alert' }, restore.error) : 'Move this email to the queue? A person will check it.',
          h('button', { className: 'btn small', disabled: !!restore.busy, onClick: restoreAct.confirm }, 'Yes, move it'),
          h('button', { className: 'btn ghost small', disabled: !!restore.busy, onClick: restoreAct.close }, 'Cancel')))))) : null

  // ---- Compliance calendar (dates mentioned in the filtered items) ----
  const entries = []
  visible.forEach(item => (item.dates || []).forEach((d, n) => entries.push({ item, d, key: item.id + '-' + n })))
  const groups = [
    ['overdue', 'Overdue', e => e.d.status === 'overdue', 'overdue'],
    ['today', 'Today', e => e.d.status === 'today', 'today'],
    ['next7', 'Next 7 days', e => e.d.status === 'upcoming' && e.d.date <= ctx.weekEnd, 'next7'],
    ['later', 'Later', e => e.d.status === 'upcoming' && e.d.date > ctx.weekEnd, ''],
    ['noyear', 'Year not stated', e => e.d.status === 'no_year', 'noyear'],
    ['other', 'Format not recognised', e => e.d.status === 'unrecognised', '']
  ]
  const calendar = h('section', { className: 'panel', key: 'cal' },
    h('div', { className: 'panel-head' }, h('h2', null, 'Compliance Calendar')),
    h('p', { className: 'panel-note' }, 'Dates mentioned in client ' + (multi ? 'messages' : 'emails') + ' (IST). Check them against the statutory due-date calendar before relying on them.'),
    entries.length === 0
      ? h('div', { className: 'empty' }, 'No dates in the items shown.')
      : groups.map(([id, label, test, due]) => {
          const rows = entries.filter(test).sort((a, b) => txt(a.d.date).localeCompare(txt(b.d.date)))
          if (!rows.length) return null
          return h('div', { className: 'cal-group', key: id },
            h('div', { className: 'cal-title' }, h('span', null, label + ' (' + rows.length + ')'),
              due ? h('button', { className: 'btn ghost small', onClick: () => set({ due }) }, 'Filter') : null),
            rows.map(e => h('button', {
              className: 'cal-row', key: e.key, type: 'button', title: 'Show this item',
              onClick: () => setFilters(Object.assign({}, EMPTY_FILTERS, { q: txt(e.item.subject) || txt(e.item.preview) }))
            },
              h('span', { className: 'cal-date' + (e.d.status === 'overdue' ? ' overdue' : '') }, e.d.date ? fmtDate(e.d.date) : '"' + e.d.text + '"'),
              h('span', null, h('strong', null, clientName(e.item)), h('br'), h('span', { className: 'muted' }, subjectLine(e.item))))))
        }))

  // ---- Document requests ----
  const docItems = visible.filter(i => i.is_document_request)
  const docs = h('section', { className: 'panel', key: 'docs' },
    h('div', { className: 'panel-head' }, h('h2', null, 'Document Requests'), h('span', { className: 'small muted' }, String(docItems.length))),
    h('p', { className: 'panel-note' }, 'Client communications about documents (for example Form 16 or GST records). Which documents are still pending is not recorded.'),
    docItems.length
      ? docItems.map(i => h('button', {
          className: 'cal-row', key: i.id, type: 'button',
          onClick: () => setFilters(Object.assign({}, EMPTY_FILTERS, { docs: true, client: i.client ? clientName(i) : '__none' }))
        },
          h('span', { className: 'cal-date' }, i.received_at ? fmtDate(i.received_at.slice(0, 10)) : NA),
          h('span', null, h('strong', null, clientName(i)), h('br'), h('span', { className: 'muted' }, subjectLine(i)))))
      : h('div', { className: 'empty' }, 'No document requests in the items shown.'))

  // ---- Task progress (status and priority of the filtered items) ----
  const countBy = (list, fn) => list.reduce((acc, i) => { const v = fn(i); acc[v] = (acc[v] || 0) + 1; return acc }, {})
  const bars = (counts, order, toneOf) => {
    const keys = distinct(Object.keys(counts), order)
    const max = Math.max(1, ...keys.map(x => counts[x]))
    return keys.map(x => h('div', { className: 'bar', key: x },
      h('span', null, x),
      h('div', { className: 'bar-track' }, h('div', { className: 'bar-fill ' + (toneOf ? toneOf(x) : ''), style: { width: Math.round(counts[x] / max * 100) + '%' } })),
      h('strong', null, String(counts[x]))))
  }
  const progress = h('section', { className: 'panel', key: 'prog' },
    h('div', { className: 'panel-head' }, h('h2', null, 'Work Status')),
    h('p', { className: 'panel-note' }, 'Status comes from the linked enquiry. Stages such as In Progress, Under Review or Filed are not recorded yet.'),
    visible.length
      ? h(React.Fragment, null,
          h('div', { className: 'small muted', style: { fontWeight: 600 } }, 'By status'),
          bars(countBy(visible, i => i.status || NA), null, () => 'teal'),
          h('div', { className: 'small muted', style: { fontWeight: 600, marginTop: 10 } }, 'By priority'),
          bars(countBy(visible, i => isFirmReply(i) && (i.priority || NA) === NA ? FIRM_REPLY : (i.priority || NA)), PRIORITY_ORDER.concat(FIRM_REPLY), x => (x === 'Urgent' ? 'urgent' : x === 'High' ? 'high' : '')),
          h('div', { className: 'small muted', style: { fontWeight: 600, marginTop: 10 } }, 'By work type'),
          bars(countBy(visible, i => workType(i.category_raw) || (isFirmReply(i) ? FIRM_REPLY : NA)), null, x => (/notice/i.test(x) ? 'urgent' : '')))
      : h('div', { className: 'empty' }, 'No items to summarise.'))

  // ---- Client overview (all records; row click filters by client) ----
  const byClient = {}
  kpiBase.forEach(i => {
    const name = clientName(i)
    const c = byClient[name] || (byClient[name] = { name, matched: !!i.client, owner: txt(i.assigned_employee), items: 0, urgent: 0, notices: 0, docs: 0, next: '', last: '' })
    c.items += 1
    if (i.is_urgent) c.urgent += 1
    if (isNotice(i)) c.notices += 1
    if (i.is_document_request) c.docs += 1
    ;(i.dates || []).forEach(d => { if (d.date && (d.status === 'today' || d.status === 'upcoming') && (!c.next || d.date < c.next)) c.next = d.date })
    if (txt(i.received_at) > c.last) c.last = txt(i.received_at)
  })
  const clientRows = Object.values(byClient).sort((a, b) => (a.matched === b.matched ? a.name.localeCompare(b.name) : a.matched ? -1 : 1))
  const overview = h('section', { className: 'panel', key: 'clients', id: 'wb-clients' },
    h('div', { className: 'panel-head' }, h('h2', null, 'Client Overview'), h('span', { className: 'small muted' }, 'Click a row to filter the work queue')),
    h('p', { className: 'panel-note' }, multi ? (gw ? 'Clients with communications you are allowed to see.' : 'Clients with Gmail or WhatsApp messages shown here.') + ' Assigned to is the client owner recorded in the database.' : gw ? 'Clients with communications you are allowed to see. Assigned to is the client owner recorded in the database.' : 'Clients that have email items. Assigned to is the client owner recorded in the database.'),
    clientRows.length
      ? h('div', { className: 'table-wrap' }, h('table', null,
          h('thead', null, h('tr', null, ['Client', 'Assigned to', multi ? 'Messages' : 'Emails', 'Urgent', 'Notices', 'Document requests', 'Next due date', 'Last contact'].map(x => h('th', { key: x }, x)))),
          h('tbody', null, clientRows.map(c => h('tr', {
            key: c.name, className: 'clickable', tabIndex: 0,
            onClick: () => setFilters(keepChannel({ client: c.matched ? c.name : '__none' })),
            onKeyDown: e => { if (e.key === 'Enter') setFilters(keepChannel({ client: c.matched ? c.name : '__none' })) }
          },
            h('td', null, h('strong', { style: c.matched ? null : { color: '#8a5300' } }, c.name)),
            h('td', null, c.matched && c.owner ? c.owner : h('span', { className: 'na' }, NA)),
            h('td', null, String(c.items)),
            h('td', null, c.urgent ? h('span', { className: 'b urgent' }, String(c.urgent)) : '0'),
            h('td', null, c.notices ? h('span', { className: 'b urgent' }, String(c.notices)) : '0'),
            h('td', null, String(c.docs)),
            h('td', null, c.next ? fmtDate(c.next) : h('span', { className: 'na' }, NA)),
            h('td', null, fmtDateTime(c.last) || NA))))))
      : h('div', { className: 'empty' }, 'No clients with email items.'))

  const updated = payload.generated_at ? fmtDateTime(payload.generated_at) : ''
  return wrap([
    header(ctx.today, h('span', { className: 'small muted' }, updated ? 'Updated ' + updated.replace(/^.*, /, '') + ' · every 30 s' : '')),
    gw
      ? h('div', { className: 'notice', key: 'access', role: 'note' },
          h('strong', null, emp && txt(emp.display_name) ? 'Signed in as ' + txt(emp.display_name) + '. ' : 'Signed in. '),
          'Real company data. ' + (payload.access && payload.access.employee_scoping === true ? 'Each message is checked against your Org Memory permissions. ' : ''),
          txt(payload.access && payload.access.note) || 'Only communications Org Memory policy allows for your employee session are shown.')
      : null,
    // Demo mode has no sign-in: always say so, and say when the data is made up.
    payload.mode === 'demo'
      ? h('div', { className: 'notice', key: 'demo', role: 'note' },
          h('strong', null, payload.demo && payload.demo.made_up ? 'Demo data. ' : 'Demo mode. '),
          (payload.demo && payload.demo.made_up
            ? 'Every client and message on this page is made up. '
            : 'This is not your own client list: messages are not limited to one employee. ' + (txt(payload.demo && payload.demo.note) + ' ').trimStart()) +
          'Nobody is signed in, and enquiries cannot be reassigned here. ',
          s.onDemo ? h('button', { className: 'btn ghost small', onClick: () => s.onDemo(false) }, 'Back to my messages') : null)
      : null,
    ...['email', 'whatsapp'].map(ch => payload.channels && payload.channels[ch] && payload.channels[ch].ok === false
      ? h('div', { className: 'notice err', key: 'ch-' + ch, role: 'alert' }, h('strong', null, (CHANNEL_LABEL[ch] || ch) + ' is unavailable. '),
          txt(payload.channels[ch].error) + '. ' + (ch === 'email' ? 'WhatsApp' : 'Gmail') + ' is still shown.')
      : null),
    error ? h('div', { className: 'notice err', key: 'stale', role: 'alert' },
      'The last refresh failed (' + txt(error) + '). Showing data from ' + (updated || 'the previous load') + '.') : null,
    notice ? h('div', { className: 'notice', key: 'n2', role: 'status' }, notice) : null,
    payload.counts && payload.counts.truncated ? h('div', { className: 'notice', key: 'trunc' }, gw ? 'Only the most recent communications are checked for access.' : 'Only the most recent ' + all.length + ' emails are shown.') : null,
    kpis,
    filterBar,
    h('div', { className: 'grid', key: 'grid' },
      h('main', null, queue, excluded),
      h('aside', null, calendar, docs, progress)),
    overview,
    h('div', { className: 'footer', key: 'foot' }, 'CA Practice · Employee Workbench · ' + (assignOn ? 'reassignment is checked and recorded by Org Memory' : 'read-only view') + ' · last loaded ' + (lastLoaded || '-'))
  ])
}

// ------------------------------ data source --------------------------------
// Client messages are shown only for an employee the Org Memory gateway has verified. On "This device" the page
// asks the gateway through the Desktop's own signed-in Org Memory connection: Desktop attaches the sign-in, the
// gateway identifies the employee and filters each message, and this page never sees a token or names an employee.
// The local API has no sign-in, so its demo data is read only when the user asks for it.

const refused = (status, error) => ({ ok: false, status, error })

const onThisDevice = () => {
  const active = host && typeof host.activeConnectionId === 'function' ? host.activeConnectionId() : null
  return !active || active === 'local'
}

async function orgMemorySource() {
  if (!onThisDevice()) return { direct: true }
  if (!host || typeof host.connections !== 'function') return { error: 'This version of Hermes Desktop cannot use an Org Memory connection from this device.' }
  const remotes = (await host.connections()).filter(c => c.kind !== 'local' && c.authMode === 'oauth')
  const named = remotes.filter(c => txt(c.label).toLowerCase() === 'org memory')
  const pick = remotes.length === 1 ? remotes[0] : named.length === 1 ? named[0] : null
  if (pick) return { id: pick.id }
  return { error: remotes.length ? 'More than one signed-in connection exists. Name the right one "Org Memory" in Settings → Gateway.' : 'No Org Memory connection is set up on this device. Add it in Settings → Gateway.' }
}

function failure(err) {
  const msg = String((err && err.message) || err)
  const code = Number((/(?:^|Error: )(\d{3}):/.exec(msg) || [])[1])
  if (code === 401 || /not signed in/i.test(msg)) return refused(401, 'You are not signed in to Org Memory, or your session has ended. Sign in under Settings → Gateway.')
  if (code === 403 && msg.includes('not_available_remotely')) return refused(403, 'You are signed in, but My Dashboard is not switched on for CA Practice in Org Memory yet. Ask your Org Memory administrator to switch it on.')
  if (code === 403) return refused(403, 'Org Memory did not allow this account to use CA Practice. Check that you signed in with the right account, or ask your Org Memory administrator for the CA Practice profile.')
  return refused(503, 'Org Memory could not be reached.')
}

// Always resolves. Anything but a verified employee's data comes back as a refusal, which clears the screen.
async function readVerified(ctx) {
  try {
    const source = await orgMemorySource()
    if (source.error) return refused(401, source.error)
    const r = source.direct
      ? await ctx.rest('/workbench')
      : await window.hermesDesktop.api({ connectionId: source.id, profile: AGENT_PROFILE, method: 'GET', path: '/api/plugins/my-dashboard/workbench', timeoutMs: 35000 })
    if (!r || r.ok === false) return refused(r && AUTH_STATUS.includes(r.status) ? r.status : 503, txt(r && r.error) || 'Org Memory sent no data.')
    if (r.mode !== 'gateway' || !r.employee || !txt(r.employee.employee_id)) return refused(403, 'Org Memory did not confirm who is signed in.')
    // From this device the only change is reassigning an enquiry, which Org Memory checks and records. Chat drafts and
    // everything else belong to the Org Memory connection itself.
    return source.direct ? r : Object.assign({}, r, { view_only: true, reply_drafts_available: false })
  } catch (err) {
    return failure(err)
  }
}

// One enquiry: who has it, or (with a body) giving it to someone else. Same sign-in and route as the messages. Always resolves.
async function enquiryCall(ctx, path, body) {
  try {
    const source = await orgMemorySource()
    if (source.error) return refused(401, source.error)
    const options = body ? { method: 'POST', body } : undefined
    const r = source.direct
      ? await ctx.rest(path, options)
      : await window.hermesDesktop.api(Object.assign({ connectionId: source.id, profile: AGENT_PROFILE, method: 'GET', path: '/api/plugins/my-dashboard' + path, timeoutMs: 35000 }, options))
    return r || refused(503, 'Org Memory sent no answer.')
  } catch (err) {
    const problem = failure(err)
    if (String((err && err.message) || err).includes('not_available_remotely')) return refused(403, 'Reassigning is not switched on in Org Memory yet. Nothing was changed.')
    if (problem.status === 503 && body && body.confirmed) return refused(503, 'Org Memory did not answer. Press Refresh to see who has the enquiry before trying again.')
    return problem
  }
}

// The local API is unfiltered, so only data it declares made up is ever shown from it.
async function readDemo(ctx) {
  const r = await ctx.rest('/workbench')
  if (r && r.ok !== false && !(r.mode === 'demo' && r.demo && r.demo.made_up === true)) return refused(403, 'The local API did not confirm that its data is made up. Start the current demo (deploy/gmail-memory-api/demo/ca_demo.py).')
  return r
}

// ------------------------------ page ----------------------------------------

function makePage(ctx) {
  return function Page() {
    const [payload, setPayload] = React.useState(null)
    const [error, setError] = React.useState('')
    const [loading, setLoading] = React.useState(false)
    const [filters, setFilters] = React.useState(EMPTY_FILTERS)
    const [expanded, setExpanded] = React.useState({})
    const onToggle = React.useCallback(key => setExpanded(prev => Object.assign({}, prev, { [key]: !prev[key] })), [])
    const [notice, setNotice] = React.useState('')
    const [lastLoaded, setLastLoaded] = React.useState('')
    const [reassign, setReassign] = React.useState({})
    const [reply, setReply] = React.useState({})
    const [restore, setRestore] = React.useState({})

    const [demo, setDemo] = React.useState(false)
    const demoRef = React.useRef(false)
    const turn = React.useRef(0)

    const load = React.useCallback(async () => {
      const mine = ++turn.current
      setLoading(true)
      try {
        const result = demoRef.current ? await readDemo(ctx) : await readVerified(ctx)
        if (mine !== turn.current) return
        if (result && result.ok !== false) {
          setPayload(result)
          setError('')
          setLastLoaded(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) + ' IST')
        } else if (result && AUTH_STATUS.includes(result.status)) {
          // Session ended, access denied or gateway unavailable: never keep
          // showing data the employee may no longer be allowed to see.
          setPayload(result)
          setError(String(result.error || 'Access denied'))
        } else {
          // Keep the last good data on screen if there is any.
          setPayload(prev => (prev && prev.ok !== false ? prev : result || { ok: false, error: 'Empty response' }))
          setError(String((result && result.error) || 'Empty response'))
        }
      } catch (err) {
        if (mine !== turn.current) return
        const msg = String((err && err.message) || err)
        setPayload(prev => (prev && prev.ok !== false ? prev : { ok: false, error: msg }))
        setError(msg)
      } finally {
        if (mine === turn.current) setLoading(false)
      }
    }, [])

    // Demo data is a separate, explicit view: nothing carries over between it and an employee's messages.
    const onDemo = React.useCallback(on => {
      demoRef.current = on
      setDemo(on); setPayload(null); setError(''); setNotice(''); setFilters(EMPTY_FILTERS); setExpanded({}); setReassign({}); setReply({}); setRestore({})
      load()
    }, [load])

    React.useEffect(() => {
      load()
      const timer = setInterval(load, REFRESH_MS)
      return () => clearInterval(timer)
    }, [load])

    // CA-008: the API checks the employee, permissions and the new owner; this only shows the result.
    const reassignRef = React.useRef(reassign)
    reassignRef.current = reassign
    const raSet = patch => setReassign(prev => Object.assign({}, prev, patch))
    const raCall = async (path, body) => {
      try {
        const r = await ctx.rest(path, body ? { method: 'POST', body } : undefined)
        return r || { ok: false, error: 'Empty response' }
      } catch (err) {
        return { ok: false, error: String((err && err.message) || err) }
      }
    }
    const reassignActions = React.useMemo(() => ({
      set: raSet,
      close: () => setReassign({}),
      open: async id => {
        setReassign({ id, loading: true })
        const r = await enquiryCall(ctx, '/enquiries/' + encodeURIComponent(id) + '/assignment')
        setReassign(prev => (prev.id !== id ? prev : r.ok === false
          ? { id, error: r.error || 'Assignment details could not be loaded.' }
          : { id, data: r }))
      },
      preview: async () => {
        const cur = reassignRef.current
        raSet({ busy: true, error: '' })
        const r = await enquiryCall(ctx, '/enquiries/' + encodeURIComponent(cur.id) + '/reassign',
          { new_employee_id: cur.choice, reason: txt(cur.reason), confirmed: false })
        raSet(r.ok === false ? { busy: false, error: r.error || 'The change could not be checked.' } : { busy: false, preview: r.preview })
      },
      confirm: async () => {
        const cur = reassignRef.current
        if (!cur.preview) return
        raSet({ busy: true, error: '' })
        const r = await enquiryCall(ctx, '/enquiries/' + encodeURIComponent(cur.id) + '/reassign', {
          new_employee_id: cur.choice, reason: txt(cur.reason), confirmed: true,
          expected_current_employee_id: cur.preview.expected_current_employee_id
        })
        if (r.ok === false) {
          raSet({ busy: false, preview: null, error: r.error || 'Nothing was changed.' })
          return
        }
        setReassign({})
        setNotice('Enquiry reassigned to ' + (cur.preview.new ? txt(cur.preview.new.name) || txt(cur.preview.new.label) : '') + '. It is no longer in your queue.')
        load()
      }
    }), [load])

    // CA-003: the API checks the permission and links the email to an enquiry.
    const restoreRef = React.useRef(restore)
    restoreRef.current = restore
    const restoreActions = React.useMemo(() => ({
      ask: id => setRestore({ id }),
      close: () => setRestore({}),
      confirm: async () => {
        const id = restoreRef.current.id
        if (!id || restoreRef.current.busy) return
        setRestore({ id, busy: true })
        const r = await raCall('/excluded/' + encodeURIComponent(id) + '/restore', { confirmed: true })
        if (r.ok === false) { setRestore({ id, error: r.error || 'Nothing was changed.' }); return }
        setRestore({})
        setNotice('The email was moved to the queue.')
        load()
      }
    }), [load])

    // CA-008 suggested replies: every step is checked by the API with the draft version on screen.
    const replyRef = React.useRef(reply)
    replyRef.current = reply
    const rdSet = patch => setReply(prev => Object.assign({}, prev, patch))
    const rdLoad = async (id, extra) => {
      const r = await raCall('/enquiries/' + encodeURIComponent(id) + '/reply-draft')
      setReply(prev => (prev.id !== id ? prev : r.ok === false
        ? Object.assign({}, prev, { loading: false, busy: false, error: r.error || 'The draft could not be loaded.' })
        : Object.assign({ id, data: r }, extra)))
    }
    const rdStep = async (step, body, note) => {
      const cur = replyRef.current
      const d = cur.data && cur.data.draft
      if (!d || cur.busy) return
      rdSet({ busy: true, error: '', note: '' })
      const r = await raCall('/reply-drafts/' + encodeURIComponent(d.id) + '/' + step, Object.assign({ version: d.version }, body))
      // On a refusal the employee's own text stays on screen.
      if (r.ok === false) rdSet({ busy: false, confirmSent: false, error: r.error || 'Nothing was changed.' })
      else await rdLoad(cur.id, { note })
    }
    const replyActions = React.useMemo(() => ({
      set: rdSet,
      close: () => setReply({}),
      open: id => { setReply({ id, loading: true }); return rdLoad(id) },
      prepare: async () => {
        const id = replyRef.current.id
        if (replyRef.current.busy) return
        rdSet({ busy: true, error: '', note: '' })
        const r = await raCall('/enquiries/' + encodeURIComponent(id) + '/reply-draft', {})
        if (r.ok === false) rdSet({ busy: false, error: r.error || 'No draft was prepared.' })
        else await rdLoad(id)
      },
      save: () => rdStep('edit', { text: replyRef.current.text }, 'Saved.'),
      approve: () => rdStep('approve', {}, 'Approved.'),
      sent: () => rdStep('sent', { confirmed: true }, 'Recorded.'),
      discard: () => rdStep('discard', {}, 'Discarded.'),
      copy: async () => {
        try {
          await navigator.clipboard.writeText(replyRef.current.data.draft.text)
          rdSet({ note: 'Copied. Paste it into your reply to the client.' })
        } catch (e) {
          rdSet({ note: 'Could not copy. Select the text and copy it yourself.' })
        }
      }
    }), [])
    const replyStatus = reply.data && reply.data.draft ? reply.data.draft.status : ''
    React.useEffect(() => {
      if (replyStatus !== 'generating' || reply.error) return
      const timer = setInterval(() => rdLoad(replyRef.current.id), 4000)
      return () => clearInterval(timer)
    }, [replyStatus, reply.id, reply.error])

    const onReview = React.useCallback((item, profile) => {
      const text = reviewText(item)
      setNotice('')
      openEmailAgentDraft(text, () => {
        try { navigator.clipboard && navigator.clipboard.writeText(text) } catch (e) {}
        setNotice('The Email Agent could not be pre-filled. The review request was copied to the clipboard: paste it into the Email Agent chat.')
      }, profile)
    }, [])

    return React.createElement(
      'div',
      { style: { height: '100%', overflow: 'auto' } },
      React.createElement('style', null, CSS),
      renderWorkbench(React, { payload, error, loading, filters, setFilters, onRefresh: load, onReview, notice, lastLoaded, expanded, onToggle, reassign, reassignActions, reply, replyActions, restore, restoreActions, demo, onDemo: onThisDevice() ? onDemo : null })
    )
  }
}

export default {
  id: 'my-dashboard',
  name: 'My Dashboard',

  register(ctx) {
    const Page = makePage(ctx)
    ctx.registerMany([
      {
        id: 'my-dashboard-page',
        area: ROUTES_AREA,
        data: { path: '/my-dashboard' },
        render: () => React.createElement(Page)
      }
    ])
    // Show the menu items only while the connected profile may use My Dashboard, and the
    // Email Agent link only once its data is connected (503 = not connected).
    let shown = ''
    const setNav = (page, agent) => {
      if (shown === page + '/' + agent) return
      shown = page + '/' + agent
      ctx.registerMany([
        {
          id: 'my-dashboard-nav',
          area: SIDEBAR_NAV_AREA,
          enabled: page,
          data: {
            path: '/my-dashboard',
            label: 'My Dashboard',
            codicon: 'mail'
          }
        },
        {
          id: 'email-agent-nav',
          area: SIDEBAR_NAV_AREA,
          enabled: agent,
          data: {
            path: agentChatPath(AGENT_PROFILE),
            label: 'Email Agent',
            codicon: 'mail'
          }
        }
      ])
    }
    const probe = () => ctx.rest('/me').then(r => setNav(true, !(r && r.status === 503)), () => setNav(false, false))
    setNav(false, false)
    probe()
    ctx.setInterval(probe, 15000)
  }
}
