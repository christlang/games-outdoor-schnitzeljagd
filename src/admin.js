import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import {
  createEmptySession,
  saveSession,
  loadSession,
  exportSessionAsFile,
  importSessionFromFile,
  generateId,
} from './session.js'
import { GpsTracker } from './geolocation.js'

// ── Karte ────────────────────────────────────────────

const map = L.map('map', { zoomControl: true })

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  maxZoom: 19,
}).addTo(map)

// ── Session ──────────────────────────────────────────

let session = loadSession() || createEmptySession()
const markers = {}

function initSession(s) {
  session = s
  document.getElementById('session-name').value = s.name
  document.getElementById('fog-radius').value = s.fogRevealRadius

  map.setView(s.map.center, s.map.zoom)

  // Bestehende Marker entfernen
  Object.values(markers).forEach((m) => map.removeLayer(m))
  Object.keys(markers).forEach((k) => delete markers[k])

  s.objects.forEach(addMarker)
  renderObjectList()
}

function syncMapState() {
  session.map.center = [map.getCenter().lat, map.getCenter().lng]
  session.map.zoom = map.getZoom()
}

map.on('moveend zoomend', syncMapState)

// ── Marker ───────────────────────────────────────────

function addMarker(obj) {
  const marker = L.marker([obj.lat, obj.lng], { draggable: true })
    .addTo(map)
    .bindTooltip(obj.name, { permanent: true, direction: 'top', offset: [0, -10] })

  marker.on('click', () => openEditor(obj.id))
  marker.on('dragend', (e) => {
    const { lat, lng } = e.target.getLatLng()
    const o = session.objects.find((x) => x.id === obj.id)
    if (o) { o.lat = lat; o.lng = lng }
    persist()
  })

  markers[obj.id] = marker
}

// ── Objekt-Editor ─────────────────────────────────────

let editingId = null

function openEditor(id) {
  const obj = id ? session.objects.find((o) => o.id === id) : null
  editingId = id || null

  document.getElementById('edit-id').value = id || ''
  document.getElementById('edit-name').value = obj?.name || ''
  document.getElementById('edit-text').value = obj?.text || ''
  document.getElementById('edit-radius').value = obj?.triggerRadius || 20

  document.getElementById('object-editor').classList.remove('hidden')
  document.getElementById('edit-delete').style.display = obj ? '' : 'none'
}

function closeEditor() {
  document.getElementById('object-editor').classList.add('hidden')
  editingId = null
}

document.getElementById('edit-save').addEventListener('click', () => {
  const name = document.getElementById('edit-name').value.trim() || 'Objekt'
  const text = document.getElementById('edit-text').value.trim()
  const radius = parseInt(document.getElementById('edit-radius').value, 10) || 20

  if (editingId) {
    const obj = session.objects.find((o) => o.id === editingId)
    obj.name = name; obj.text = text; obj.triggerRadius = radius
    markers[editingId]?.setTooltipContent(name)
  }
  persist()
  renderObjectList()
  closeEditor()
})

document.getElementById('edit-delete').addEventListener('click', () => {
  if (!editingId) return
  session.objects = session.objects.filter((o) => o.id !== editingId)
  map.removeLayer(markers[editingId])
  delete markers[editingId]
  persist()
  renderObjectList()
  closeEditor()
})

document.getElementById('edit-cancel').addEventListener('click', closeEditor)

// ── Karte: Klick = neues Objekt ───────────────────────

map.on('click', (e) => {
  const obj = {
    id: generateId(),
    name: `Objekt ${session.objects.length + 1}`,
    lat: e.latlng.lat,
    lng: e.latlng.lng,
    triggerRadius: 20,
    text: '',
  }
  session.objects.push(obj)
  addMarker(obj)
  persist()
  renderObjectList()
  openEditor(obj.id)
})

// ── Sidebar: Objekt-Liste ─────────────────────────────

function renderObjectList() {
  const ul = document.getElementById('object-list')
  ul.innerHTML = ''
  session.objects.forEach((obj) => {
    const li = document.createElement('li')
    li.textContent = obj.name
    li.addEventListener('click', () => {
      map.panTo([obj.lat, obj.lng])
      openEditor(obj.id)
    })
    ul.appendChild(li)
  })
}

// ── Sidebar: Eingaben ─────────────────────────────────

document.getElementById('session-name').addEventListener('input', (e) => {
  session.name = e.target.value || 'Neue Schnitzeljagd'
  persist()
})

document.getElementById('fog-radius').addEventListener('input', (e) => {
  session.fogRevealRadius = parseInt(e.target.value, 10) || 15
  persist()
})

// ── Export / Import ───────────────────────────────────

document.getElementById('btn-reset-fog').addEventListener('click', () => {
  if (confirm(`Aufgedeckten Nebel für "${session.name}" zurücksetzen?`)) {
    localStorage.removeItem(`fog_${session.name}`)
  }
})

document.getElementById('btn-export').addEventListener('click', () => {
  syncMapState()
  exportSessionAsFile(session)
})

document.getElementById('btn-import').addEventListener('click', () => {
  document.getElementById('file-input').click()
})

document.getElementById('file-input').addEventListener('change', async (e) => {
  const file = e.target.files[0]
  if (!file) return
  try {
    const imported = await importSessionFromFile(file)
    initSession(imported)
    persist()
  } catch (err) {
    alert(err.message)
  }
  e.target.value = ''
})

// ── Persistenz ────────────────────────────────────────

function persist() {
  saveSession(session)
}

// ── Eigener Standort ──────────────────────────────────

let myLocationMarker = null

const gps = new GpsTracker({
  onPosition(lat, lng) {
    if (!myLocationMarker) {
      myLocationMarker = L.circleMarker([lat, lng], {
        radius: 8,
        color: '#fff',
        fillColor: '#3a6fd8',
        fillOpacity: 1,
        weight: 2,
        zIndexOffset: 1000,
      }).addTo(map).bindTooltip('Mein Standort', { permanent: false, direction: 'top' })
    } else {
      myLocationMarker.setLatLng([lat, lng])
    }
  },
  onError() {},
})

gps.start()

document.getElementById('btn-locate').addEventListener('click', () => {
  if (myLocationMarker) {
    map.setView(myLocationMarker.getLatLng(), map.getZoom())
  }
})

// ── Init ──────────────────────────────────────────────

initSession(session)
