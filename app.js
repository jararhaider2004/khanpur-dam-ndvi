// The study area is the same box as in the Earth Engine script
const BOUNDS = [[33.73, 72.85], [33.90, 73.05]];
const COLORS = { Water: '#2166ac', Bare: '#d73027', Sparse: '#fdae61', Moderate: '#c5e07a', Dense: '#1a7a37' };
const CLASSES = [
  ['Water', 'Water', '-', 7.14, 2.0],
  ['Bare', 'Bare / built-up', 'Below 0.2', 10.42, 3.0],
  ['Sparse', 'Sparse vegetation', '0.2 to 0.4', 27.65, 7.9],
  ['Moderate', 'Moderate vegetation', '0.4 to 0.6', 97.53, 27.9],
  ['Dense', 'Dense vegetation', 'Above 0.6', 206.44, 59.1]
];
const $ = (selector) => document.querySelector(selector);
const key = (color) => `<span class="key" style="background:${color}"></span>`;

// ---------- Map ----------
const map = L.map('map', { zoomSnap: 0.25, scrollWheelZoom: false });
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 18, className: 'dark-tiles',
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | Copernicus Sentinel-2'
}).addTo(map);
map.fitBounds(BOUNDS);
L.control.scale({ imperial: false }).addTo(map);
L.rectangle(BOUNDS, { color: '#fff', weight: 1, fill: false, interactive: false }).addTo(map);

const images = {};
for (const name of ['ndvi', 'classes', 'true_colour']) images[name] = L.imageOverlay(`images/${name}.webp`, BOUNDS);

L.geoJSON(LAKE, {
  style: { color: '#9ecbff', weight: 1.5, fillOpacity: 0 },
  onEachFeature: ({ properties: p }, layer) => layer.bindPopup(
    `<b>${p.Name}</b><br>River: ${p.River}<br>District: ${p.District}<br>Mapped lake area: ${p.Area_sqkm} sq km`)
}).addTo(map);

const markers = {};
L.geoJSON(PLACES, {
  pointToLayer: ({ properties: p }, latlng) => L.circleMarker(latlng, {
    radius: 7, color: '#fff', weight: 2, fillColor: COLORS[p.Vegetation], fillOpacity: 1
  }),
  onEachFeature: ({ properties: p }, layer) => {
    markers[p.Name] = layer;
    layer.bindTooltip(p.Name);
    layer.bindPopup(`<b>${p.Name}</b><br>${p.Type}<br>Average NDVI: ${p.NDVI_500m.toFixed(2)}` +
      `<br>Green land: ${p.Green_pct}%<br>Vegetation: ${p.Vegetation}`);
  }
}).addTo(map);

// ---------- Layer controls ----------
const list = (names) => CLASSES.filter((c) => names.includes(c[0])).map((c) => `<div>${key(COLORS[c[0]])}${c[1]}</div>`).join('');
const LEGENDS = {
  ndvi: '<div class="ramp"></div><div class="ends"><span>-0.2 low</span><span>high 0.8</span></div>',
  classes: list(Object.keys(COLORS)),
  true_colour: 'Red, green and blue bands, as the eye sees it.',
  none: list(['Sparse', 'Moderate', 'Dense'])
};
const setFade = () => Object.values(images).forEach((i) => i.setOpacity($('#fade').value / 100));
function show(name) {
  Object.values(images).forEach((i) => i.remove());
  if (images[name]) images[name].addTo(map);
  $('#fade').disabled = !images[name];
  $('#legend').innerHTML = LEGENDS[name];
  setFade();
}
$('#fade').addEventListener('input', setFade);
document.querySelectorAll('[name=layer]').forEach((r) => r.addEventListener('change', () => show(r.value)));
show($('[name=layer]:checked').value);

// ---------- Results ----------
$('#stack').innerHTML = CLASSES.map(([id, , , , share]) => `<div style="flex:${share};background:${COLORS[id]}"></div>`).join('');
$('#rows').innerHTML = CLASSES.map(([id, name, range, area, share]) =>
  `<tr><td>${key(COLORS[id])}${name}</td><td>${range}</td><td>${area.toFixed(2)}</td><td>${share.toFixed(1)}</td></tr>`).join('');

// ---------- Compare ----------
$('#swipe input').addEventListener('input', (e) => $('#swipe').style.setProperty('--at', `${e.target.value}%`));

// ---------- Places ----------
PLACES.features.map((f) => f.properties).sort((a, b) => b.NDVI_500m - a.NDVI_500m).forEach((p) => {
  const item = document.createElement('li');
  item.innerHTML = `<button type="button"><span>${p.Name}</span><span class="track"><span class="fill" ` +
    `style="width:${p.NDVI_500m * 100}%;background:${COLORS[p.Vegetation]}"></span></span><span class="num">${p.NDVI_500m.toFixed(2)}</span></button>`;
  item.firstChild.addEventListener('click', () => {
    $('#map').scrollIntoView({ block: 'center' });
    map.setView(markers[p.Name].getLatLng(), 13);
    markers[p.Name].openPopup();
  });
  $('#ranking').append(item);
});
