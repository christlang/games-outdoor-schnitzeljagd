import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { FogLayer } from './fog.js'
import { GpsTracker, distanceMeters } from './geolocation.js'
import { loadSession, importSessionFromFile } from './session.js'

const map = L.map('map', { zoomControl: true })

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  maxZoom: 19,
}).addTo(map)

const fog = new FogLayer(map)

let session = null
let playerMarker = null
const triggeredObjects = new Set()
const objectMarkers = []

const objectIcon = L.divIcon({
  className: '',
  html: '<div style="width:14px;height:14px;background:#f0a500;border:2px solid #fff;border-radius:50%;box-shadow:0 0 6px rgba(0,0,0,0.6)"></div>',
  iconSize: [14, 14],
  iconAnchor: [7, 7],
})

function applySession(s) {
  console.log('applySession ', s)
  session = s
  document.getElementById('game-title').textContent = s.name
  map.setView(s.map.center, s.map.zoom)
  fog.clear()

  objectMarkers.forEach((m) => map.removeLayer(m))
  objectMarkers.length = 0

  for (const obj of s.objects ?? []) {
    const m = L.marker([obj.lat, obj.lng], { icon: objectIcon, interactive: false })
      .addTo(map)
    objectMarkers.push(m)
  }
}

async function init() {
  const gameParam = new URLSearchParams(window.location.search).get('game')
  if (gameParam) {
    try {
      const res = await fetch(`./games/${gameParam}.json`)
      if (res.ok) {
        applySession(await res.json())
        return
      }
    } catch { /* Datei nicht vorhanden */ }
  }

  const stored = loadSession()
  if (stored) {
    applySession(stored)
  } else {
    map.setView([48.7758, 9.1829], 15)
  }
}

init()

// ── GPS ──────────────────────────────────────────────

const statusDot = document.getElementById('status-gps')

const gps = new GpsTracker({
  onPosition(lat, lng, accuracy) {
    statusDot.className = 'status-dot active'

    if (!playerMarker) {
      playerMarker = L.circleMarker([lat, lng], {
        radius: 8,
        color: '#fff',
        fillColor: '#3a6fd8',
        fillOpacity: 1,
        weight: 2,
      }).addTo(map)
    } else {
      playerMarker.setLatLng([lat, lng])
    }

    if (session) {
      fog.reveal(lat, lng, session.fogRevealRadius)
      checkObjectTriggers(lat, lng)
    }
  },
  onError(msg) {
    statusDot.className = 'status-dot error'
    console.warn('GPS-Fehler:', msg)
  },
})

gps.start()
statusDot.className = 'status-dot waiting'

// ── Objekte prüfen ───────────────────────────────────

function checkObjectTriggers(lat, lng) {
  if (!session?.objects) return
  for (const obj of session.objects) {
    if (triggeredObjects.has(obj.id)) continue
    const dist = distanceMeters(lat, lng, obj.lat, obj.lng)
    if (dist <= obj.triggerRadius) {
      triggeredObjects.add(obj.id)
      showPopup(obj)
    }
  }
}

function showPopup(obj) {
  document.getElementById('popup-title').textContent = obj.name
  document.getElementById('popup-text').textContent = obj.text
  document.getElementById('object-popup').classList.remove('hidden')
}

document.getElementById('popup-close').addEventListener('click', () => {
  document.getElementById('object-popup').classList.add('hidden')
})

// ── Toolbar ──────────────────────────────────────────

document.getElementById('btn-center').addEventListener('click', () => {
  if (playerMarker) map.setView(playerMarker.getLatLng(), map.getZoom())
})

const fileInput = document.createElement('input')
fileInput.type = 'file'
fileInput.accept = '.json'
fileInput.style.display = 'none'
document.body.appendChild(fileInput)

document.getElementById('btn-import').addEventListener('click', () => fileInput.click())

fileInput.addEventListener('change', async () => {
  const file = fileInput.files[0]
  if (!file) return
  try {
    const imported = await importSessionFromFile(file)
    applySession(imported)
    triggeredObjects.clear()
  } catch (e) {
    alert(e.message)
  }
  fileInput.value = ''
})
