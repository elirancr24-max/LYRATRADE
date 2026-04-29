import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  MarkerType,
  type Node,
  type Edge,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { api, type TopologyResponse, type EventLogEntry } from '../api'
import { useSSE } from '../hooks/useSSE'
import { PageLoading, EmptyState } from '../components/StateViews'

// ==================== Layout ====================

const COL_X = {
  producers: 40,
  inputs: 310,
  listeners: 610,
  outputs: 930,
}
const ROW_HEIGHT = 72
const PULSE_MS = 900
const MAX_LIVE_FEED = 18

// ==================== Color helpers ====================

function eventColor(type: string): string {
  if (type.endsWith('.error')) return '#f85149'
  if (type.endsWith('.done')) return '#3fb950'
  if (type.endsWith('.skip')) return '#6e7681'
  if (type === 'cron.fire') return '#a371f7'
  if (type.startsWith('message.')) return '#58a6ff'
  if (type.startsWith('task.')) return '#79c0ff'
  if (type.startsWith('snapshot.')) return '#ffa657'
  return '#8b949e'
}

function eventDotClass(type: string): string {
  if (type.endsWith('.error')) return 'bg-red'
  if (type.endsWith('.done')) return 'bg-green'
  if (type.endsWith('.skip')) return 'bg-[#6e7681]'
  if (type === 'cron.fire') return 'bg-[#a371f7]'
  if (type.startsWith('message.')) return 'bg-accent'
  if (type.startsWith('task.')) return 'bg-[#79c0ff]'
  if (type.startsWith('snapshot.')) return 'bg-[#ffa657]'
  return 'bg-[#8b949e]'
}

function ago(ts: number): string {
  const d = Date.now() - ts
  if (d < 4000) return 'עכשיו'
  if (d < 60_000) return `${Math.floor(d / 1000)}ש`
  if (d < 3_600_000) return `${Math.floor(d / 60_000)}ד`
  return `${Math.floor(d / 3_600_000)}ש'`
}

function payloadPreview(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return ''
  const entries = Object.entries(payload as Record<string, unknown>)
  if (!entries.length) return ''
  const [k, v] = entries[0]
  const val = typeof v === 'string' ? (v.length > 20 ? v.slice(0, 20) + '…' : v) : String(v)
  return `${k}: ${val}`
}

// ==================== Graph builder ====================

function buildGraph(
  topology: TopologyResponse,
  eventCounts: Record<string, number>,
): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = []
  const edges: Edge[] = []

  const typeNames = topology.eventTypes.map((e) => e.name)
  const externalSet = new Set(
    topology.eventTypes.filter((e) => e.external).map((e) => e.name),
  )
  const descriptionByType = new Map(
    topology.eventTypes.map((e) => [e.name, e.description ?? '']),
  )

  function eventLabel(type: string) {
    const desc = descriptionByType.get(type)
    const count = eventCounts[type]
    const color = eventColor(type)
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
        <span
          title={desc || type}
          style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 11 }}
        >
          {type}
        </span>
        {count != null && count > 0 && (
          <span style={{
            background: `${color}22`,
            color,
            fontSize: 9,
            padding: '1px 5px',
            borderRadius: 8,
            fontVariantNumeric: 'tabular-nums',
            fontFamily: 'monospace',
            fontWeight: 600,
            flexShrink: 0,
          }}>
            {count > 999 ? '999+' : count}
          </span>
        )}
      </div>
    )
  }

  function eventNodeClass(type: string): string {
    const base = 'flow-event-node'
    return externalSet.has(type) ? `${base} flow-event-external` : base
  }

  const producers = topology.producers ?? []
  const liveLeft = new Set<string>()
  const liveRight = new Set<string>()

  for (const l of topology.listeners) {
    if (!l.subscribesWildcard) for (const s of l.subscribes) liveLeft.add(s)
    if (!l.emitsWildcard) for (const e of l.emits) liveRight.add(e)
  }
  for (const p of producers) {
    if (!p.emitsWildcard) for (const e of p.emits) liveLeft.add(e)
  }

  const bothSided = typeNames.filter((t) => liveLeft.has(t) && liveRight.has(t))
  const leftOnly = typeNames.filter((t) => liveLeft.has(t) && !liveRight.has(t))
  const rightOnly = typeNames.filter((t) => !liveLeft.has(t) && liveRight.has(t))

  const leftIdx = new Map<string, number>()
  const rightIdx = new Map<string, number>()
  bothSided.forEach((t, i) => { leftIdx.set(t, i); rightIdx.set(t, i) })
  leftOnly.forEach((t, i) => leftIdx.set(t, bothSided.length + i))
  rightOnly.forEach((t, i) => rightIdx.set(t, bothSided.length + i))

  const leftHeight = bothSided.length + leftOnly.length
  const rightHeight = bothSided.length + rightOnly.length
  const maxHeight = Math.max(leftHeight, rightHeight, producers.length, topology.listeners.length)

  function centerOffset(count: number): number {
    return Math.max(0, ((maxHeight - count) * ROW_HEIGHT) / 2)
  }

  // Column 0 — producers
  const producerYOffset = centerOffset(producers.length)
  producers.forEach((p, i) => {
    const classes = ['flow-producer-node']
    if (p.emitsWildcard) classes.push('flow-producer-emit-wildcard')
    nodes.push({
      id: `producer:${p.name}`,
      type: 'default',
      data: { label: p.name },
      position: { x: COL_X.producers, y: 20 + producerYOffset + i * ROW_HEIGHT },
      className: classes.join(' '),
      sourcePosition: 'right' as never,
      targetPosition: 'left' as never,
    })
  })

  // Column 1 — left-side event nodes
  const leftEventYOffset = centerOffset(leftHeight)
  for (const type of typeNames) {
    if (!liveLeft.has(type)) continue
    const idx = leftIdx.get(type)!
    nodes.push({
      id: `event-in:${type}`,
      type: 'default',
      data: { label: eventLabel(type) },
      position: { x: COL_X.inputs, y: 20 + leftEventYOffset + idx * ROW_HEIGHT },
      className: eventNodeClass(type),
      sourcePosition: 'right' as never,
      targetPosition: 'left' as never,
    })
  }

  // Column 3 — right-side event nodes
  const rightEventYOffset = centerOffset(rightHeight)
  for (const type of typeNames) {
    if (!liveRight.has(type)) continue
    const idx = rightIdx.get(type)!
    nodes.push({
      id: `event-out:${type}`,
      type: 'default',
      data: { label: eventLabel(type) },
      position: { x: COL_X.outputs, y: 20 + rightEventYOffset + idx * ROW_HEIGHT },
      className: eventNodeClass(type),
      sourcePosition: 'right' as never,
      targetPosition: 'left' as never,
    })
  }

  // Column 2 — listeners
  const listenerYOffset = centerOffset(topology.listeners.length)
  topology.listeners.forEach((l, i) => {
    const classes = ['flow-listener-node']
    if (l.subscribesWildcard) classes.push('flow-listener-sub-wildcard')
    if (l.emitsWildcard) classes.push('flow-listener-emit-wildcard')
    nodes.push({
      id: `listener:${l.name}`,
      type: 'default',
      data: { label: l.name },
      position: { x: COL_X.listeners, y: 20 + listenerYOffset + i * ROW_HEIGHT },
      className: classes.join(' '),
      sourcePosition: 'right' as never,
      targetPosition: 'left' as never,
    })
  })

  // Producer → event-in edges
  for (const p of producers) {
    if (p.emitsWildcard) continue
    for (const e of p.emits) {
      edges.push({
        id: `inject:${p.name}->${e}`,
        source: `producer:${p.name}`,
        target: `event-in:${e}`,
        markerEnd: { type: MarkerType.ArrowClosed },
        style: { stroke: '#a371f7', strokeWidth: 1.5 },
      })
    }
  }

  // Subscribe edges: event-in → listener
  for (const l of topology.listeners) {
    if (l.subscribesWildcard) continue
    for (const s of l.subscribes) {
      edges.push({
        id: `sub:${s}->${l.name}`,
        source: `event-in:${s}`,
        target: `listener:${l.name}`,
        markerEnd: { type: MarkerType.ArrowClosed },
        style: { stroke: '#58a6ff', strokeWidth: 1.5 },
      })
    }
  }

  // Emit edges: listener → event-out
  for (const l of topology.listeners) {
    if (l.emitsWildcard) continue
    for (const e of l.emits) {
      edges.push({
        id: `emit:${l.name}->${e}`,
        source: `listener:${l.name}`,
        target: `event-out:${e}`,
        markerEnd: { type: MarkerType.ArrowClosed },
        style: { stroke: '#3fb950', strokeWidth: 1.5, strokeDasharray: '4 3' },
      })
    }
  }

  return { nodes, edges }
}

// ==================== Stats bar ====================

interface FlowStats {
  listeners: number
  totalEvents: number
  errors: number
  eventsPerMin: string
}

function StatPill({
  label,
  value,
  accent,
}: {
  label: string
  value: string | number
  accent?: string
}) {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-bg-secondary border border-border/60">
      <span className="text-[11px] text-text-muted">{label}</span>
      <span
        className="text-[14px] font-semibold tabular-nums"
        style={accent ? { color: accent } : undefined}
      >
        {value}
      </span>
    </div>
  )
}

// ==================== Legend ====================

function FlowLegend() {
  return (
    <div
      className="absolute bottom-8 left-3 z-10 rounded-lg border border-border/60 bg-bg/90 backdrop-blur-sm px-3 py-2 text-[11px] text-text-muted flex flex-col gap-1.5"
      style={{ pointerEvents: 'none' }}
    >
      <div className="flex items-center gap-2">
        <svg width="28" height="10" viewBox="0 0 28 10">
          <line x1="2" y1="5" x2="22" y2="5" stroke="#a371f7" strokeWidth="1.5" markerEnd="url(#arr)" />
          <defs>
            <marker id="arr" viewBox="0 0 6 6" refX="6" refY="3" markerWidth="4" markerHeight="4" orient="auto">
              <path d="M0,0 L6,3 L0,6 z" fill="#a371f7" />
            </marker>
          </defs>
        </svg>
        <span>הזרקה (producer)</span>
      </div>
      <div className="flex items-center gap-2">
        <svg width="28" height="10" viewBox="0 0 28 10">
          <line x1="2" y1="5" x2="22" y2="5" stroke="#58a6ff" strokeWidth="1.5" markerEnd="url(#arr2)" />
          <defs>
            <marker id="arr2" viewBox="0 0 6 6" refX="6" refY="3" markerWidth="4" markerHeight="4" orient="auto">
              <path d="M0,0 L6,3 L0,6 z" fill="#58a6ff" />
            </marker>
          </defs>
        </svg>
        <span>מנוי (subscribe)</span>
      </div>
      <div className="flex items-center gap-2">
        <svg width="28" height="10" viewBox="0 0 28 10">
          <line x1="2" y1="5" x2="22" y2="5" stroke="#3fb950" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#arr3)" />
          <defs>
            <marker id="arr3" viewBox="0 0 6 6" refX="6" refY="3" markerWidth="4" markerHeight="4" orient="auto">
              <path d="M0,0 L6,3 L0,6 z" fill="#3fb950" />
            </marker>
          </defs>
        </svg>
        <span>פליטה (emit)</span>
      </div>
    </div>
  )
}

// ==================== Live event feed ====================

interface LiveFeedProps {
  events: EventLogEntry[]
}

function LiveFeed({ events }: LiveFeedProps) {
  const [, setTick] = useState(0)

  // Re-render every 5 s to refresh relative timestamps
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 5000)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="w-[220px] shrink-0 flex flex-col border-r border-border bg-bg-secondary overflow-hidden" dir="rtl">
      <div className="px-3 py-2 border-b border-border/60 flex items-center justify-between">
        <span className="text-[11px] font-medium text-text">אירועים חיים</span>
        <span className="text-[10px] text-text-muted/60 tabular-nums">{events.length}</span>
      </div>
      <div className="flex-1 overflow-y-auto">
        {events.length === 0 ? (
          <p className="text-[11px] text-text-muted text-center mt-6">ממתין לאירועים…</p>
        ) : (
          events.map((e, i) => (
            <div
              key={`${e.seq}-${i}`}
              className="flex items-start gap-2 px-3 py-1.5 border-b border-border/30 hover:bg-bg-tertiary/30 transition-colors"
            >
              <span
                className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${eventDotClass(e.type)}`}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="text-[10px] font-medium truncate"
                    style={{ color: eventColor(e.type) }}
                  >
                    {e.type}
                  </span>
                  <span className="text-[9px] text-text-muted/50 shrink-0 tabular-nums">
                    {ago(e.ts)}
                  </span>
                </div>
                {payloadPreview(e.payload) && (
                  <p className="text-[9px] text-text-muted/60 truncate mt-0.5 font-mono">
                    {payloadPreview(e.payload)}
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

// ==================== Main component ====================

export function AutomationFlowSection() {
  const [topology, setTopology] = useState<TopologyResponse | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [pulsingTypes, setPulsingTypes] = useState<Set<string>>(new Set())
  const [liveEvents, setLiveEvents] = useState<EventLogEntry[]>([])
  const pulseTimers = useRef<Map<string, number>>(new Map())

  useEffect(() => {
    api.topology.get()
      .then(setTopology)
      .catch((err) => setLoadError(err instanceof Error ? err.message : String(err)))
  }, [])

  const handleSSE = useCallback((entry: EventLogEntry) => {
    // Pulse animation
    setPulsingTypes((prev) => {
      if (prev.has(entry.type)) return prev
      return new Set([...prev, entry.type])
    })
    const existing = pulseTimers.current.get(entry.type)
    if (existing) window.clearTimeout(existing)
    const t = window.setTimeout(() => {
      setPulsingTypes((prev) => {
        const next = new Set(prev)
        next.delete(entry.type)
        return next
      })
      pulseTimers.current.delete(entry.type)
    }, PULSE_MS)
    pulseTimers.current.set(entry.type, t as unknown as number)

    // Live feed
    setLiveEvents((prev) => [entry, ...prev].slice(0, MAX_LIVE_FEED))
  }, [])

  useSSE({ url: '/api/events/stream', onMessage: handleSSE })

  useEffect(() => {
    return () => {
      pulseTimers.current.forEach((t) => window.clearTimeout(t))
      pulseTimers.current.clear()
    }
  }, [])

  // Derive stats from topology eventCounts
  const stats = useMemo((): FlowStats | null => {
    if (!topology) return null
    const counts = topology.eventCounts ?? {}
    const totalEvents = Object.values(counts).reduce((a, b) => a + b, 0)
    const errors = Object.entries(counts)
      .filter(([k]) => k.endsWith('.error'))
      .reduce((a, [, v]) => a + v, 0)
    const rate = totalEvents / (24 * 60)
    const eventsPerMin = rate < 0.1 ? '<0.1' : rate.toFixed(1)
    return {
      listeners: topology.listeners.length,
      totalEvents,
      errors,
      eventsPerMin,
    }
  }, [topology])

  // Build graph + overlay pulse class
  const { nodes, edges } = useMemo(() => {
    if (!topology) return { nodes: [] as Node[], edges: [] as Edge[] }
    const eventCounts = topology.eventCounts ?? {}
    const g = buildGraph(topology, eventCounts)
    g.nodes = g.nodes.map((n) => {
      const match = /^event-(?:in|out):(.+)$/.exec(n.id)
      if (match && pulsingTypes.has(match[1])) {
        return { ...n, className: `${n.className ?? ''} flow-pulse` }
      }
      return n
    })
    return g
  }, [topology, pulsingTypes])

  if (loadError) {
    return <EmptyState title="טעינת הטופולוגיה נכשלה" description={loadError} />
  }
  if (!topology) return <PageLoading />

  return (
    <div className="flex flex-col gap-2 h-full" dir="ltr">
      {/* Stats bar */}
      {stats && (
        <div className="flex items-center gap-2 flex-wrap shrink-0" dir="rtl">
          <StatPill label="מאזינים פעילים" value={stats.listeners} />
          <StatPill label="אירועים (24ש)" value={stats.totalEvents.toLocaleString()} />
          <StatPill
            label="שגיאות"
            value={stats.errors}
            accent={stats.errors > 0 ? '#f85149' : undefined}
          />
          <StatPill label="קצב ממוצע" value={`${stats.eventsPerMin}/ד`} />
          <div className="flex-1" />
          <p className="text-[11px] text-text-muted/60 text-left" dir="rtl">
            סגול = הזרקה · כחול = מנוי · ירוק מקווקו = פליטה · הילה = wildcard
          </p>
        </div>
      )}

      {/* Flow canvas + live feed */}
      <div className="flex flex-1 min-h-0 rounded-lg border border-border overflow-hidden">
        {/* Live event feed */}
        <LiveFeed events={liveEvents} />

        {/* ReactFlow */}
        <div className="flex-1 min-w-0 relative bg-bg">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            fitView
            fitViewOptions={{ padding: 0.15 }}
            proOptions={{ hideAttribution: true }}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
          >
            <Background color="#30363d" gap={16} />
            <Controls showInteractive={false} />
            <MiniMap
              nodeColor={(n) => {
                if (n.className?.includes('flow-producer')) return '#a371f7'
                if (n.className?.includes('flow-listener')) return '#58a6ff'
                return '#3fb950'
              }}
              maskColor="rgba(13,17,23,0.7)"
              style={{ background: '#161b22' }}
            />
            <FlowLegend />
          </ReactFlow>
        </div>
      </div>
    </div>
  )
}
