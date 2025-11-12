/* public/js/mapa.js
   Mapa Leaflet para Chimborazo/Riobamba:
   - Muestra mapa
   - Busca por dirección o coordenadas
   - Soporta esquinas (dos calles) en la búsqueda
   - Restringe a Riobamba, Chimborazo, Ecuador
   - Permite añadir puntos haciendo clic en el mapa
*/

const MAP_CENTER = [-1.6743, -78.6471]; // Centro aprox. Riobamba
const MAP_ZOOM = 13;

const RIOBAMBA_BOUNDS = {
  west: -78.72,
  south: -1.72,
  east: -78.6,
  north: -1.63,
};

let map;
let puntos = [];
let markersById = new Map();
let addingMode = false;

// ---------- Utils ----------
function tryParseCoords(text) {
  const t = text.trim().replace(/;/g, ",").replace(/\s+/g, " ");
  const m = t.match(
    /^(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)$/
  );
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

function loadPuntos() {
  try {
    const raw = localStorage.getItem("mapa:puntos");
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function savePuntos() {
  try {
    localStorage.setItem("mapa:puntos", JSON.stringify(puntos));
  } catch {
    // nada
  }
}

function renderListaPuntos() {
  const listEl = document.getElementById("listaPuntos");
  if (!listEl) return;

  if (!puntos.length) {
    listEl.innerHTML =
      '<p class="puntos-empty">Aún no hay puntos registrados.</p>';
    return;
  }

  listEl.innerHTML = "";
  for (const p of puntos) {
    const item = document.createElement("div");
    item.className = "puntos-item";
    item.innerHTML =
      '<div class="puntos-item-main">' +
      "<strong>" +
      p.nombre +
      "</strong>" +
      '<div class="puntos-item-desc">' +
      (p.descripcion || "Sin descripción") +
      "</div>" +
      '<div class="puntos-item-meta">Lat: ' +
      p.lat.toFixed(5) +
      " | Lng: " +
      p.lng.toFixed(5) +
      "</div>" +
      "</div>" +
      '<div class="puntos-item-actions">' +
      '<button class="btn btn-sm btn-outline-info me-1" data-id="' +
      p.id +
      '" data-action="centrar">Ver</button>' +
      '<button class="btn btn-sm btn-outline-danger" data-id="' +
      p.id +
      '" data-action="eliminar">Eliminar</button>' +
      "</div>";
    listEl.appendChild(item);
  }
}

// ---------- Geocodificación: calle, esquina o coordenadas ----------
async function geocodeAddress(query) {
  const q = query.trim();
  if (!q) throw new Error("Escribe una dirección o coordenadas.");

  // 1) Si son coordenadas, las usamos directo
  const coords = tryParseCoords(q);
  if (coords) return coords;

  // 2) Texto libre para Nominatim (puede ser una calle o dos calles)
  let textoLibre = q.replace(/\s*,\s*/g, " ").trim();

  // Le agregamos ciudad/provincia/país para acotar
  const qNominatim =
    textoLibre + ", Riobamba, Chimborazo, Ecuador";

  const params = new URLSearchParams({
    format: "json",
    addressdetails: "1",
    "accept-language": "es",
    limit: "1",
    countrycodes: "ec",
    q: qNominatim, // búsqueda libre: soporta esquinas "10 de agosto y Tarqui"
    viewbox:
      RIOBAMBA_BOUNDS.west +
      "," +
      RIOBAMBA_BOUNDS.north +
      "," +
      RIOBAMBA_BOUNDS.east +
      "," +
      RIOBAMBA_BOUNDS.south,
    bounded: "1",
  });

  const url =
    "https://nominatim.openstreetmap.org/search?" + params.toString();

  const res = await fetch(url, {
    headers: {
      "User-Agent": "sis-hgadpch/1.0 (demo educativa local)",
    },
  });

  if (!res.ok) throw new Error("Error al consultar el servicio de mapas.");

  const data = await res.json();
  if (!Array.isArray(data) || !data.length) {
    throw new Error(
      "No se encontró esa dirección / esquina dentro de Riobamba, Chimborazo."
    );
  }

  const lat = Number(data[0].lat);
  const lng = Number(data[0].lon);

  // Validar que realmente está dentro de Riobamba
  if (
    lat < RIOBAMBA_BOUNDS.south ||
    lat > RIOBAMBA_BOUNDS.north ||
    lng < RIOBAMBA_BOUNDS.west ||
    lng > RIOBAMBA_BOUNDS.east
  ) {
    throw new Error(
      "La ubicación encontrada está fuera de Riobamba, Chimborazo."
    );
  }

  return { lat, lng };
}

// ---------- Leaflet ----------
function addMarkerForPoint(p) {
  const marker = L.marker([p.lat, p.lng]).addTo(map);
  marker.bindPopup(
    "<strong>" +
      p.nombre +
      "</strong><br/><small>" +
      (p.descripcion || "") +
      "</small>"
  );
  markersById.set(p.id, marker);
}

function toggleAddingMode() {
  addingMode = !addingMode;
  const btn = document.getElementById("btnAddPoint");
  if (!btn) return;

  if (addingMode) {
    btn.classList.remove("btn-warning");
    btn.classList.add("btn-danger");
    btn.innerHTML =
      '<i class="bi bi-mouse3-fill"></i> Haz click en el mapa';
  } else {
    btn.classList.remove("btn-danger");
    btn.classList.add("btn-warning");
    btn.innerHTML =
      '<i class="bi bi-geo-alt-fill"></i> Añadir punto';
  }
}

async function handleSearch() {
  const input = document.getElementById("searchInput");
  if (!input) return;

  const q = input.value.trim();
  if (!q) {
    alert("Escribe una dirección o coordenadas.");
    return;
  }

  try {
    const coords = await geocodeAddress(q);
    map.setView([coords.lat, coords.lng], 17);

    const tmp = L.marker([coords.lat, coords.lng]).addTo(map);
    tmp.bindPopup("Resultado de la búsqueda").openPopup();
    setTimeout(() => {
      map.removeLayer(tmp);
    }, 4000);
  } catch (err) {
    console.error(err);
    alert(err.message || "No se pudo localizar la dirección.");
  }
}

function initMap() {
  const el = document.getElementById("mapaChimborazo");
  if (!el) return;

  map = L.map(el).setView(MAP_CENTER, MAP_ZOOM);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);

  // Rectángulo visual de límites de Riobamba
  const sw = L.latLng(RIOBAMBA_BOUNDS.south, RIOBAMBA_BOUNDS.west);
  const ne = L.latLng(RIOBAMBA_BOUNDS.north, RIOBAMBA_BOUNDS.east);
  const bounds = L.latLngBounds(sw, ne);
  L.rectangle(bounds, { color: "#38bdf8", weight: 1, fillOpacity: 0.02 }).addTo(
    map
  );

  // Click en mapa para crear puntos (cuando está activo "Añadir punto")
  map.on("click", (ev) => {
    if (!addingMode) return;

    const nombre = prompt("Nombre del punto:");
    if (!nombre) return;

    const descripcion =
      (prompt("Descripción (opcional):") || "").trim();

    const punto = {
      id: Date.now(),
      nombre: nombre.trim(),
      descripcion,
      lat: ev.latlng.lat,
      lng: ev.latlng.lng,
    };

    puntos.push(punto);
    savePuntos();
    addMarkerForPoint(punto);
    renderListaPuntos();

    toggleAddingMode();
  });
}

// ---------- Inicio ----------
document.addEventListener("DOMContentLoaded", () => {
  if (typeof L === "undefined") {
    console.error("Leaflet no está disponible.");
    return;
  }

  initMap();

  puntos = loadPuntos();
  puntos.forEach(addMarkerForPoint);
  renderListaPuntos();

  const btnAdd = document.getElementById("btnAddPoint");
  const btnSearch = document.getElementById("btnSearch");
  const searchInput = document.getElementById("searchInput");
  const listaPuntos = document.getElementById("listaPuntos");

  if (btnAdd) btnAdd.addEventListener("click", toggleAddingMode);
  if (btnSearch) btnSearch.addEventListener("click", handleSearch);
  if (searchInput) {
    searchInput.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        handleSearch();
      }
    });
  }

  if (listaPuntos) {
    listaPuntos.addEventListener("click", (ev) => {
      const btn = ev.target.closest("button[data-action]");
      if (!btn) return;

      const id = Number(btn.getAttribute("data-id"));
      const action = btn.getAttribute("data-action");
      const index = puntos.findIndex((p) => p.id === id);
      if (index === -1) return;
      const p = puntos[index];

      if (action === "centrar") {
        const m = markersById.get(id);
        if (m) {
          map.setView(m.getLatLng(), 17);
          m.openPopup();
        }
      } else if (action === "eliminar") {
        if (!confirm('¿Eliminar el punto "' + p.nombre + '"?')) return;
        puntos.splice(index, 1);
        savePuntos();
        renderListaPuntos();
        const m = markersById.get(id);
        if (m) {
          map.removeLayer(m);
          markersById.delete(id);
        }
      }
    });
  }
});
