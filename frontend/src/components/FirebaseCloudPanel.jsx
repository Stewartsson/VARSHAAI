import { useEffect, useState } from 'react'
import {
  Cloud,
  CheckCircle2,
  Database,
  ExternalLink,
  RefreshCw,
  Settings,
  ShieldCheck,
  AlertTriangle,
  KeyRound,
  Trash2,
} from 'lucide-react'
import {
  FIRESTORE_COLLECTIONS,
  clearCustomFirebaseConfig,
  ensureFirebaseReady,
  getFirebaseStatus,
  onFirebaseStatusChange,
  saveCustomFirebaseConfig,
  saveTelemetrySnapshot,
  subscribeCloudCollection,
} from '../firebase'

const METROS = [
  { id: 'chennai', name: 'Chennai', lat: 13.0827, lon: 80.2707 },
  { id: 'mumbai', name: 'Mumbai', lat: 19.076, lon: 72.8777 },
  { id: 'delhi', name: 'Delhi (NCR)', lat: 28.6139, lon: 77.209 },
  { id: 'hyderabad', name: 'Hyderabad', lat: 17.385, lon: 78.4867 },
  { id: 'kolkata', name: 'Kolkata', lat: 22.5726, lon: 88.3639 },
]

const COLLECTION_TABS = [
  { key: FIRESTORE_COLLECTIONS.TELEMETRY, label: 'Telemetry Snapshots' },
  { key: FIRESTORE_COLLECTIONS.ALERTS, label: 'CAP Alert Dispatches' },
  { key: FIRESTORE_COLLECTIONS.TRIAGE, label: 'CV Triage Reports' },
  { key: FIRESTORE_COLLECTIONS.SIMULATIONS, label: 'Drainage Sim Logs' },
]

function formatDocTimestamp(ts) {
  if (!ts) return 'Syncing server time...'
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts)
    return date.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  } catch {
    return 'Recorded'
  }
}

function summarizeDoc(collectionName, doc) {
  if (collectionName === FIRESTORE_COLLECTIONS.TELEMETRY) {
    return {
      title: `${doc.city_name || doc.city_id} • ${doc.alert_level || 'GREEN'}`,
      subtitle: `${Number(doc.precipitation_mm ?? 0).toFixed(1)} mm/hr | ${Number(doc.temperature_c ?? 0).toFixed(1)} °C | ${doc.humidity_percent ?? '--'}% RH | ${doc.data_source || 'Open-Meteo'}`,
      badge: doc.mode === 'simulation' ? 'SIM' : 'LIVE',
    }
  }
  if (collectionName === FIRESTORE_COLLECTIONS.ALERTS) {
    return {
      title: `${doc.dispatch_id || 'ALERT'} • ${doc.city_name || doc.city_id} (${doc.channel || 'CAP'})`,
      subtitle: `${doc.alert_level} -> ${doc.shelter_name} | Handset: ${doc.phone_masked || 'MASKED'} | ${doc.delivery_status}`,
      badge: doc.channel || 'ALERT',
    }
  }
  if (collectionName === FIRESTORE_COLLECTIONS.TRIAGE) {
    return {
      title: `${doc.report_id || 'CV-REPORT'} • ${doc.location_name}`,
      subtitle: `CV Depth: ${Number(doc.cv_estimated_depth_m ?? 0).toFixed(2)}m | Live Radar: ${Number(doc.radar_rainfall_mm ?? 0).toFixed(1)} mm/hr | Confidence: ${doc.confidence_score ?? '--'}%`,
      badge: doc.verification_status || 'VERIFIED',
    }
  }
  return {
    title: `${doc.city || 'Chennai'} • ${(doc.scenario_type || 'drainage_stress').replace('_', ' ').toUpperCase()}`,
    subtitle: `Rain: ${doc.rainfall_mm_hr ?? 0} mm/hr | Clogging: ${doc.drain_clogging_percent ?? 0}% | Tide: ${doc.tide_surge_m ?? 0}m | Depth: ${doc.street_ponding_depth_m ?? 0}m`,
    badge: doc.risk_level || 'GREEN',
  }
}

function FirebaseCloudPanel() {
  const [fbStatus, setFbStatus] = useState(getFirebaseStatus)
  const [activeCollection, setActiveCollection] = useState(FIRESTORE_COLLECTIONS.TELEMETRY)
  const [docs, setDocs] = useState([])
  const [subError, setSubError] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [syncMessage, setSyncMessage] = useState('')
  const [showConfigDrawer, setShowConfigDrawer] = useState(false)
  const [configInput, setConfigInput] = useState('')
  const [configError, setConfigError] = useState('')

  useEffect(() => {
    ensureFirebaseReady()
    const unsubStatus = onFirebaseStatusChange((next) => setFbStatus(next))
    return unsubStatus
  }, [])

  useEffect(() => {
    if (!fbStatus.configured) {
      return undefined
    }
    const unsubscribe = subscribeCloudCollection(
      activeCollection,
      8,
      (rows) => {
        setDocs(rows)
        setSubError('')
      },
      (errMsg) => {
        setSubError(errMsg)
      }
    )
    return unsubscribe
  }, [activeCollection, fbStatus.configured, fbStatus.projectId])

  async function handleSyncLiveSnapshots() {
    setSyncing(true)
    setSyncMessage('')
    setSubError('')
    try {
      const results = await Promise.all(
        METROS.map(async (m) => {
          const res = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${m.lat}&longitude=${m.lon}&current=temperature_2m,relative_humidity_2m,precipitation,rain,showers,wind_speed_10m,surface_pressure&forecast_days=1&timezone=Asia%2FKolkata`
          )
          if (!res.ok) return null
          const d = await res.json()
          const cur = d.current || {}
          const rainMm = Number(
            Math.max(Number(cur.precipitation || 0), Number(cur.rain || 0) + Number(cur.showers || 0)).toFixed(1)
          )
          const level = rainMm >= 35 ? 'RED' : rainMm >= 15 ? 'ORANGE' : rainMm >= 2.5 ? 'YELLOW' : 'GREEN'
          return saveTelemetrySnapshot(
            {
              cityId: m.id,
              cityName: m.name,
              precipitationMm: rainMm,
              temperatureC: cur.temperature_2m ?? 26,
              humidityPercent: cur.relative_humidity_2m ?? 70,
              windSpeedKmh: cur.wind_speed_10m ?? 8,
              pressureHpa: cur.surface_pressure ?? 1013,
              alertLevel: level,
              dataSource: 'Open-Meteo WMO Live Sync',
              mode: 'live',
            },
            { force: true }
          )
        })
      )

      const okDocs = results.filter((r) => r && r.ok)
      const firstErr = results.find((r) => r && !r.ok && r.error)
      if (okDocs.length > 0) {
        setSyncMessage(
          `Synced ${okDocs.length}/5 live metro snapshots to Cloud Firestore (Latest Doc ID: ${okDocs[0].id})`
        )
        setActiveCollection(FIRESTORE_COLLECTIONS.TELEMETRY)
      } else if (firstErr) {
        setSubError(firstErr.error)
      } else {
        setSyncMessage('Configure Firebase Project keys first to write snapshots to Cloud Firestore.')
      }
    } catch (err) {
      setSubError(err?.message || 'Unable to fetch live weather for Firebase sync.')
    } finally {
      setSyncing(false)
    }
  }

  function parseFlexibleFirebaseConfig(rawInput) {
    const raw = String(rawInput || '').trim()
    try {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') return parsed
    } catch {
      // Fall through to JS object / env-snippet parser
    }

    const keys = [
      'apiKey',
      'authDomain',
      'projectId',
      'storageBucket',
      'messagingSenderId',
      'appId',
      'measurementId',
      'databaseId',
    ]
    const extracted = {}
    for (const key of keys) {
      const re = new RegExp(`(?:["']?${key}["']?\\s*:\\s*)(["'\`])([^"'\`]+)\\1`)
      const match = raw.match(re)
      if (match) extracted[key] = match[2].trim()
    }

    const envMap = {
      VITE_FIREBASE_API_KEY: 'apiKey',
      VITE_FIREBASE_AUTH_DOMAIN: 'authDomain',
      VITE_FIREBASE_PROJECT_ID: 'projectId',
      VITE_FIREBASE_STORAGE_BUCKET: 'storageBucket',
      VITE_FIREBASE_MESSAGING_SENDER_ID: 'messagingSenderId',
      VITE_FIREBASE_APP_ID: 'appId',
      VITE_FIREBASE_DATABASE_ID: 'databaseId',
    }
    for (const [envKey, cfgKey] of Object.entries(envMap)) {
      if (!extracted[cfgKey]) {
        const reEnv = new RegExp(`${envKey}\\s*=\\s*["']?([^"'\\r\\n]+)["']?`)
        const mEnv = raw.match(reEnv)
        if (mEnv) extracted[cfgKey] = mEnv[1].trim()
      }
    }

    return extracted
  }

  async function handleConnectJson(e) {
    e.preventDefault()
    setConfigError('')
    setSyncMessage('')
    try {
      const parsedConfig = parseFlexibleFirebaseConfig(configInput)
      const res = await saveCustomFirebaseConfig(parsedConfig)
      if (res?.db) {
        setSyncMessage(`Connected live to Cloud Firestore project: ${getFirebaseStatus().projectId}`)
        setShowConfigDrawer(false)
      } else {
        setConfigError('Could not initialize Firebase App from provided config.')
      }
    } catch (err) {
      setConfigError(err?.message || 'Paste your firebaseConfig object (with apiKey, projectId, and appId).')
    }
  }

  async function handleClearOverride() {
    setDocs([])
    await clearCustomFirebaseConfig()
    setSyncMessage('Cleared runtime Firebase config override.')
  }

  const consoleUrl = fbStatus.projectId
    ? `https://console.firebase.google.com/project/${fbStatus.projectId}/firestore/databases/-default-/data`
    : 'https://console.firebase.google.com/'

  return (
    <section className="firebase-cloud-panel">
      <div className="firebase-panel-header">
        <div className="firebase-title-group">
          <div className="firebase-icon-badge">
            <Cloud size={22} />
          </div>
          <div>
            <span className="section-label">CLOUD PERSISTENCE • GOOGLE FIREBASE FIRESTORE</span>
            <h2>Firebase Real-Time Telemetry Vault</h2>
            <p>
              Persists live 5-metro meteorological readings, OASIS CAP alerts, crowdsourced CV verifications, and urban stress runs in Cloud Firestore with live <code>onSnapshot</code> sync.
            </p>
          </div>
        </div>

        <div className="firebase-actions-row">
          <span className={`firebase-status-pill ${fbStatus.configured ? 'connected' : 'pending'}`}>
            {fbStatus.configured ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
            <span>
              {fbStatus.configured
                ? `FIRESTORE ACTIVE • ${fbStatus.projectId}`
                : 'AWAITING PROJECT KEYS'}
            </span>
          </span>

          <button
            type="button"
            className="firebase-btn primary"
            disabled={syncing}
            onClick={handleSyncLiveSnapshots}
          >
            <RefreshCw size={15} className={syncing ? 'spin' : ''} />
            <span>{syncing ? 'Syncing 5 Metros...' : 'Sync Live Snapshots Now'}</span>
          </button>

          <a
            href={consoleUrl}
            target="_blank"
            rel="noreferrer"
            className="firebase-btn secondary"
          >
            <ExternalLink size={15} />
            <span>Open Firebase Console</span>
          </a>

          <button
            type="button"
            className="firebase-btn secondary"
            onClick={() => setShowConfigDrawer((v) => !v)}
          >
            <Settings size={15} />
            <span>{showConfigDrawer ? 'Hide Setup' : 'Configure Keys'}</span>
          </button>
        </div>
      </div>

      {/* STATUS TELEMETRY BAR */}
      <div className="firebase-runtime-strip">
        <div>
          <span>CONFIG SOURCE:</span>
          <strong>
            {fbStatus.configSource === 'env'
              ? 'Render Env Vars (VITE_FIREBASE_*)'
              : fbStatus.configSource === 'runtime_storage'
                ? 'Live Console Override'
                : 'Not Connected Yet'}
          </strong>
        </div>
        <div>
          <span>AUTH SESSION:</span>
          <strong>
            {fbStatus.authReady
              ? `Anonymous UID (${String(fbStatus.authUid || '').slice(0, 10)}...)`
              : fbStatus.authError || 'Idle'}
          </strong>
        </div>
        <div>
          <span>LAST CLOUD WRITE:</span>
          <strong>
            {fbStatus.lastWriteDocId
              ? `${fbStatus.lastWriteCollection} / ${fbStatus.lastWriteDocId}`
              : 'Waiting for first cloud write'}
          </strong>
        </div>
      </div>

      {syncMessage && (
        <div className="firebase-feedback success">
          <ShieldCheck size={16} />
          <span>{syncMessage}</span>
        </div>
      )}

      {(subError || fbStatus.lastError) && (
        <div className="firebase-feedback error">
          <AlertTriangle size={16} />
          <div>
            <strong>Cloud Firestore Notice:</strong>{' '}
            <span>{subError || fbStatus.lastError}</span>
            {(subError || fbStatus.lastError || '').includes('permission-denied') && (
              <div style={{ marginTop: '4px', fontSize: '12px', opacity: 0.9 }}>
                Deploy the generated <code>firestore.rules</code> and enable <strong>Authentication -&gt; Sign-in method -&gt; Anonymous</strong> in Firebase Console.
              </div>
            )}
          </div>
        </div>
      )}

      {/* CONFIGURATION DRAWER (RENDER ENV VARS OR INSTANT JSON PASTE) */}
      {(showConfigDrawer || !fbStatus.configured) && (
        <div className="firebase-setup-drawer">
          <div className="setup-column">
            <div className="setup-col-head">
              <KeyRound size={16} />
              <strong>Option A: Render Frontend Env Vars (Permanent Live Sync)</strong>
            </div>
            <p>
              Create a project at <strong>console.firebase.google.com</strong>, add a Web App, enable <strong>Cloud Firestore</strong> + <strong>Anonymous Sign-In</strong>, and add these keys under Render -&gt; <code>Environment</code>:
            </p>
            <pre className="firebase-env-snippet">{`VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abcdef`}</pre>
          </div>

          <form className="setup-column" onSubmit={handleConnectJson}>
            <div className="setup-col-head">
              <Database size={16} />
              <strong>Option B: Instant Browser Connect (Zero Rebuild for Demo)</strong>
            </div>
            <textarea
              rows={6}
              value={configInput}
              onChange={(e) => setConfigInput(e.target.value)}
              placeholder='Paste Firebase Console const firebaseConfig = { ... } snippet OR JSON OR VITE_FIREBASE_* lines'
              className="firebase-config-textarea"
            />
            {configError && <div className="firebase-inline-err">{configError}</div>}
            <div className="setup-form-actions">
              <button type="submit" className="firebase-btn primary">
                Connect Firebase Project Live
              </button>
              {fbStatus.configSource === 'runtime_storage' && (
                <button
                  type="button"
                  className="firebase-btn secondary"
                  onClick={handleClearOverride}
                >
                  <Trash2 size={14} />
                  <span>Reset Override</span>
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* REAL-TIME FIRESTORE COLLECTIONS EXPLORER */}
      <div className="firebase-tabs-bar">
        {COLLECTION_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`firebase-tab-btn ${activeCollection === tab.key ? 'active' : ''}`}
            onClick={() => setActiveCollection(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="firebase-docs-list">
        {!fbStatus.configured ? (
          <div className="firebase-empty-state">
            Connect a Firebase project above (via Render <code>VITE_FIREBASE_*</code> env vars or instant Web config) to stream live Cloud Firestore documents here.
          </div>
        ) : docs.length === 0 ? (
          <div className="firebase-empty-state">
            Listening to Cloud Firestore collection <code>{activeCollection}</code>. Click <strong>Sync Live Snapshots Now</strong> or trigger an alert / photo verification to watch documents arrive in real time.
          </div>
        ) : (
          docs.map((doc) => {
            const summary = summarizeDoc(activeCollection, doc)
            return (
              <div key={doc.id} className="firebase-doc-row">
                <div className="doc-main">
                  <div className="doc-top-line">
                    <span className="doc-id-chip">DOC: {doc.id}</span>
                    <span className="doc-badge">{summary.badge}</span>
                  </div>
                  <strong>{summary.title}</strong>
                  <small>{summary.subtitle}</small>
                </div>
                <div className="doc-time">{formatDocTimestamp(doc.created_at)}</div>
              </div>
            )
          })
        )}
      </div>
    </section>
  )
}

export default FirebaseCloudPanel
