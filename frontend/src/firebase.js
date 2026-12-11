import { initializeApp, getApps, deleteApp } from 'firebase/app'
import { getAuth, signInAnonymously } from 'firebase/auth'
import {
  getFirestore,
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore'

const RUNTIME_CONFIG_KEY = 'varshaai_firebase_config'
const FIREBASE_APP_NAME = 'varshaai-cloud'

export const FIRESTORE_COLLECTIONS = {
  TELEMETRY: 'city_telemetry_snapshots',
  ALERTS: 'cap_alert_dispatches',
  TRIAGE: 'crowdsourced_reports',
  SIMULATIONS: 'drainage_simulations',
}

const ALLOWED_COLLECTIONS = new Set(Object.values(FIRESTORE_COLLECTIONS))
const TELEMETRY_THROTTLE_MS = 180000 // 3 minutes per city unless forced
const lastTelemetrySyncAt = new Map()
const statusListeners = new Set()

const runtimeState = {
  configured: false,
  configSource: 'none',
  projectId: null,
  databaseId: '(default)',
  authReady: false,
  authUid: null,
  authError: null,
  firestoreReady: false,
  lastWriteDocId: null,
  lastWriteCollection: null,
  lastWriteAt: null,
  lastError: null,
}

let cachedApp = null
let cachedDb = null
let cachedAuth = null
let initPromise = null

function notifyStatusListeners() {
  const snapshot = { ...runtimeState }
  statusListeners.forEach((cb) => {
    try {
      cb(snapshot)
    } catch {
      // ignore listener errors
    }
  })
}

export function onFirebaseStatusChange(listener) {
  statusListeners.add(listener)
  listener({ ...runtimeState })
  return () => statusListeners.delete(listener)
}

function readEnvConfig() {
  const env = import.meta.env || {}
  const apiKey = String(env.VITE_FIREBASE_API_KEY || '').trim()
  const authDomain = String(env.VITE_FIREBASE_AUTH_DOMAIN || '').trim()
  const projectId = String(env.VITE_FIREBASE_PROJECT_ID || '').trim()
  const storageBucket = String(env.VITE_FIREBASE_STORAGE_BUCKET || '').trim()
  const messagingSenderId = String(env.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim()
  const appId = String(env.VITE_FIREBASE_APP_ID || '').trim()
  const databaseId = String(env.VITE_FIREBASE_DATABASE_ID || '').trim()

  if (apiKey && projectId && appId) {
    return {
      source: 'env',
      databaseId: databaseId || '(default)',
      config: {
        apiKey,
        authDomain: authDomain || `${projectId}.firebaseapp.com`,
        projectId,
        storageBucket: storageBucket || `${projectId}.firebasestorage.app`,
        messagingSenderId,
        appId,
      },
    }
  }
  return null
}

function readLocalOverrideConfig() {
  if (typeof window === 'undefined' || !window.localStorage) return null
  try {
    const raw = window.localStorage.getItem(RUNTIME_CONFIG_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && parsed.apiKey && parsed.projectId && parsed.appId) {
      return {
        source: 'runtime_storage',
        databaseId: String(parsed.databaseId || '').trim() || '(default)',
        config: {
          apiKey: String(parsed.apiKey).trim(),
          authDomain: String(parsed.authDomain || `${parsed.projectId}.firebaseapp.com`).trim(),
          projectId: String(parsed.projectId).trim(),
          storageBucket: String(parsed.storageBucket || `${parsed.projectId}.firebasestorage.app`).trim(),
          messagingSenderId: String(parsed.messagingSenderId || '').trim(),
          appId: String(parsed.appId).trim(),
        },
      }
    }
  } catch {
    return null
  }
  return null
}

export function resolveFirebaseConfig() {
  // Local runtime config lets operators/judges switch Firebase projects live without a rebuild,
  // while Render VITE_FIREBASE_* env vars serve as zero-config cloud defaults.
  return readLocalOverrideConfig() || readEnvConfig()
}

export function isFirebaseConfigured() {
  return Boolean(resolveFirebaseConfig())
}

export function getFirebaseStatus() {
  const resolved = resolveFirebaseConfig()
  if (resolved && !runtimeState.configured) {
    runtimeState.configured = true
    runtimeState.configSource = resolved.source
    runtimeState.projectId = resolved.config.projectId
    runtimeState.databaseId = resolved.databaseId
  }
  return { ...runtimeState }
}

export async function resetFirebaseInstance() {
  initPromise = null
  cachedDb = null
  cachedAuth = null
  if (cachedApp) {
    try {
      await deleteApp(cachedApp)
    } catch {
      // ignore teardown issues
    }
    cachedApp = null
  } else {
    const existing = getApps().find((a) => a.name === FIREBASE_APP_NAME)
    if (existing) {
      try {
        await deleteApp(existing)
      } catch {
        // ignore
      }
    }
  }
  runtimeState.configured = false
  runtimeState.configSource = 'none'
  runtimeState.projectId = null
  runtimeState.authReady = false
  runtimeState.authUid = null
  runtimeState.authError = null
  runtimeState.firestoreReady = false
  runtimeState.lastError = null
  notifyStatusListeners()
}

export async function saveCustomFirebaseConfig(configInput) {
  let obj = configInput
  if (typeof configInput === 'string') {
    obj = JSON.parse(configInput.trim())
  }
  if (!obj || !obj.apiKey || !obj.projectId || !obj.appId) {
    throw new Error('Firebase config must include apiKey, projectId, and appId.')
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(RUNTIME_CONFIG_KEY, JSON.stringify(obj))
  }
  await resetFirebaseInstance()
  return ensureFirebaseReady()
}

export async function clearCustomFirebaseConfig() {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(RUNTIME_CONFIG_KEY)
  }
  await resetFirebaseInstance()
  return getFirebaseStatus()
}

export async function ensureFirebaseReady() {
  const resolved = resolveFirebaseConfig()
  if (!resolved) {
    runtimeState.configured = false
    runtimeState.configSource = 'none'
    runtimeState.projectId = null
    runtimeState.firestoreReady = false
    notifyStatusListeners()
    return null
  }

  if (cachedDb) {
    return { app: cachedApp, db: cachedDb, auth: cachedAuth, uid: runtimeState.authUid }
  }

  if (initPromise) return initPromise

  initPromise = (async () => {
    try {
      const existing = getApps().find((a) => a.name === FIREBASE_APP_NAME)
      cachedApp = existing || initializeApp(resolved.config, FIREBASE_APP_NAME)
      cachedDb =
        resolved.databaseId && resolved.databaseId !== '(default)'
          ? getFirestore(cachedApp, resolved.databaseId)
          : getFirestore(cachedApp)
      cachedAuth = getAuth(cachedApp)

      runtimeState.configured = true
      runtimeState.configSource = resolved.source
      runtimeState.projectId = resolved.config.projectId
      runtimeState.databaseId = resolved.databaseId
      runtimeState.firestoreReady = true
      runtimeState.lastError = null

      if (cachedAuth.currentUser?.uid) {
        runtimeState.authReady = true
        runtimeState.authUid = cachedAuth.currentUser.uid
        runtimeState.authError = null
      } else {
        try {
          const cred = await signInAnonymously(cachedAuth)
          runtimeState.authReady = Boolean(cred?.user?.uid)
          runtimeState.authUid = cred?.user?.uid || null
          runtimeState.authError = null
        } catch (authErr) {
          runtimeState.authReady = false
          runtimeState.authUid = null
          runtimeState.authError = authErr?.code || authErr?.message || 'Anonymous sign-in unavailable'
        }
      }

      notifyStatusListeners()
      return { app: cachedApp, db: cachedDb, auth: cachedAuth, uid: runtimeState.authUid }
    } catch (err) {
      runtimeState.firestoreReady = false
      runtimeState.lastError = err?.message || 'Failed to initialize Firebase SDK'
      notifyStatusListeners()
      initPromise = null
      return null
    }
  })()

  return initPromise
}

export function maskPhoneNumber(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '')
  if (!digits) return 'JUDGE-HANDSET'
  if (digits.length <= 4) return `****${digits}`
  return `+91-******${digits.slice(-4)}`
}

async function writeToCollection(collectionName, docPayload) {
  const ctx = await ensureFirebaseReady()
  if (!ctx?.db) {
    return {
      ok: false,
      skipped: true,
      collection: collectionName,
      error: 'Firebase Project not configured yet.',
    }
  }

  try {
    const cleanPayload = {
      ...docPayload,
      uid: ctx.uid || 'public-operator',
      created_at: serverTimestamp(),
    }
    const ref = await addDoc(collection(ctx.db, collectionName), cleanPayload)
    runtimeState.lastWriteDocId = ref.id
    runtimeState.lastWriteCollection = collectionName
    runtimeState.lastWriteAt = new Date().toISOString()
    runtimeState.lastError = null
    notifyStatusListeners()
    return { ok: true, id: ref.id, collection: collectionName }
  } catch (err) {
    const msg = err?.code ? `${err.code}: ${err.message}` : err?.message || 'Firestore write failed'
    runtimeState.lastError = msg
    notifyStatusListeners()
    return { ok: false, collection: collectionName, error: msg }
  }
}

export async function saveTelemetrySnapshot(snapshot, { force = false } = {}) {
  const cityId = String(snapshot?.cityId || 'chennai').toLowerCase().slice(0, 32)
  const now = Date.now()
  if (!force) {
    const lastTs = lastTelemetrySyncAt.get(cityId) || 0
    if (now - lastTs < TELEMETRY_THROTTLE_MS) {
      return { ok: false, throttled: true, collection: FIRESTORE_COLLECTIONS.TELEMETRY }
    }
  }

  if (!isFirebaseConfigured()) {
    return { ok: false, skipped: true, collection: FIRESTORE_COLLECTIONS.TELEMETRY }
  }

  lastTelemetrySyncAt.set(cityId, now)
  const allowedLevels = new Set(['GREEN', 'YELLOW', 'ORANGE', 'RED'])
  const rawLevel = String(snapshot?.alertLevel || 'GREEN').toUpperCase()

  return writeToCollection(FIRESTORE_COLLECTIONS.TELEMETRY, {
    city_id: cityId,
    city_name: String(snapshot?.cityName || cityId).slice(0, 80),
    precipitation_mm: Math.max(0, Number(snapshot?.precipitationMm ?? 0) || 0),
    temperature_c: Number(snapshot?.temperatureC ?? 28) || 0,
    humidity_percent: Math.min(100, Math.max(0, Math.round(Number(snapshot?.humidityPercent ?? 70) || 0))),
    wind_speed_kmh: Math.max(0, Number(snapshot?.windSpeedKmh ?? 0) || 0),
    pressure_hpa: Number(snapshot?.pressureHpa ?? 1013) || 1013,
    alert_level: allowedLevels.has(rawLevel) ? rawLevel : 'GREEN',
    data_source: String(snapshot?.dataSource || 'Open-Meteo WMO Live Telemetry').slice(0, 140),
    mode: snapshot?.mode === 'simulation' ? 'simulation' : 'live',
  })
}

export async function saveAlertDispatch(record) {
  const allowedLevels = new Set(['GREEN', 'YELLOW', 'ORANGE', 'RED'])
  const rawLevel = String(record?.alertLevel || 'GREEN').toUpperCase()
  const rawChannel = String(record?.channel || 'WHATSAPP').toUpperCase()

  return writeToCollection(FIRESTORE_COLLECTIONS.ALERTS, {
    dispatch_id: String(record?.dispatchId || `VARSHA-${Date.now()}`).slice(0, 64),
    city_id: String(record?.cityId || 'chennai').toLowerCase().slice(0, 32),
    city_name: String(record?.cityName || 'Chennai').slice(0, 80),
    alert_level: allowedLevels.has(rawLevel) ? rawLevel : 'GREEN',
    channel: ['WHATSAPP', 'SMS', 'CAP_XML'].includes(rawChannel) ? rawChannel : 'WHATSAPP',
    mode: record?.mode === 'simulation' ? 'simulation' : 'live',
    delivery_status: String(record?.deliveryStatus || 'READY_FOR_HANDSET_DISPATCH').slice(0, 64),
    phone_masked: maskPhoneNumber(record?.phoneRaw || record?.phoneMasked),
    shelter_name: String(record?.shelterName || 'Designated Relief Center').slice(0, 120),
  })
}

export async function saveCrowdsourceReport(report) {
  const allowedStatus = new Set(['VERIFIED', 'FLAGGED_SPOOF', 'SAFE_CLEAR'])
  const rawStatus = String(report?.verificationStatus || 'SAFE_CLEAR').toUpperCase()

  return writeToCollection(FIRESTORE_COLLECTIONS.TRIAGE, {
    report_id: String(report?.reportId || `LIVE-${Date.now()}`).slice(0, 40),
    location_name: String(report?.locationName || 'Chennai Urban Basin').slice(0, 120),
    lat: Number(report?.lat ?? 13.0827) || 13.0827,
    lon: Number(report?.lon ?? 80.2707) || 80.2707,
    cv_estimated_depth_m: Math.max(0, Number(report?.cvEstimatedDepthM ?? 0) || 0),
    water_pixel_ratio: Math.min(1, Math.max(0, Number(report?.waterPixelRatio ?? 0) || 0)),
    radar_rainfall_mm: Math.max(0, Number(report?.radarRainfallMm ?? 0) || 0),
    verification_status: allowedStatus.has(rawStatus) ? rawStatus : 'SAFE_CLEAR',
    confidence_score: Math.min(100, Math.max(0, Math.round(Number(report?.confidenceScore ?? 90) || 0))),
    recommended_action: String(report?.recommendedAction || '').slice(0, 320),
  })
}

export async function saveDrainageSimulation(sim) {
  const allowedLevels = new Set(['GREEN', 'YELLOW', 'ORANGE', 'RED'])
  const rawLevel = String(sim?.riskLevel || 'GREEN').toUpperCase()
  const rawAmc = String(sim?.soilAmc || 'AMC-II').toUpperCase()

  return writeToCollection(FIRESTORE_COLLECTIONS.SIMULATIONS, {
    city: String(sim?.city || 'Chennai').slice(0, 60),
    scenario_type: sim?.scenarioType === 'safe_routing' ? 'safe_routing' : 'drainage_stress',
    rainfall_mm_hr: Math.max(0, Number(sim?.rainfallMmHr ?? 0) || 0),
    drain_clogging_percent: Math.min(100, Math.max(0, Number(sim?.drainCloggingPercent ?? 0) || 0)),
    tide_surge_m: Math.max(0, Number(sim?.tideSurgeM ?? 0) || 0),
    soil_amc: ['AMC-I', 'AMC-II', 'AMC-III'].includes(rawAmc) ? rawAmc : 'AMC-II',
    street_ponding_depth_m: Math.max(0, Number(sim?.streetPondingDepthM ?? 0) || 0),
    risk_level: allowedLevels.has(rawLevel) ? rawLevel : 'GREEN',
  })
}

export function subscribeCloudCollection(collectionName, maxCount = 8, onData, onError) {
  if (!ALLOWED_COLLECTIONS.has(collectionName)) {
    onError?.('Unsupported Firestore collection requested.')
    return () => {}
  }

  let active = true
  let firestoreUnsub = null

  ensureFirebaseReady().then((ctx) => {
    if (!active || !ctx?.db) return
    try {
      const q = query(
        collection(ctx.db, collectionName),
        orderBy('created_at', 'desc'),
        limit(maxCount)
      )
      firestoreUnsub = onSnapshot(
        q,
        (snapshot) => {
          const docs = snapshot.docs.map((d) => ({
            id: d.id,
            ...d.data(),
          }))
          onData(docs)
        },
        (err) => {
          const msg = err?.code ? `${err.code}: ${err.message}` : err?.message || 'Firestore subscription error'
          runtimeState.lastError = msg
          notifyStatusListeners()
          onError?.(msg)
        }
      )
    } catch (err) {
      onError?.(err?.message || 'Unable to query Cloud Firestore.')
    }
  })

  return () => {
    active = false
    if (typeof firestoreUnsub === 'function') {
      firestoreUnsub()
    }
  }
}
