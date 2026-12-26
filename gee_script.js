// Assignment 4 (Theory) - NDVI of Khanpur Dam, Haripur, KP
// Syed Muhammad Jarar Haider - FA23-BRG-061

// 1. Study area
var aoi = ee.Geometry.Rectangle([72.85, 33.73, 73.05, 33.90]);
Map.centerObject(aoi, 12);

// 2. Sentinel-2 images (after the monsoon)
var s2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filterBounds(aoi)
  .filterDate('2026-09-01', '2026-11-01')
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20));
print('Number of images:', s2.size());

// 3. Remove clouds and shadows, then take the median
function maskClouds(img) {
  var scl = img.select('SCL');
  var clear = scl.neq(3).and(scl.neq(8)).and(scl.neq(9)).and(scl.neq(10)).and(scl.neq(11));
  return img.updateMask(clear).divide(10000);
}
var image = s2.map(maskClouds).median().clip(aoi);

// 4. NDVI for vegetation, NDWI for the lake
var ndvi = image.normalizedDifference(['B8', 'B4']).rename('NDVI');
var water = image.normalizedDifference(['B3', 'B8']).gt(0);

// 5. Show on the map
var palette = ['#2166ac', '#d73027', '#fdae61', '#c5e07a', '#1a7a37'];
var classes = ee.Image(1).where(ndvi.gte(0.2), 2).where(ndvi.gte(0.4), 3)
  .where(ndvi.gte(0.6), 4).where(water, 0).updateMask(ndvi.mask()).clip(aoi).rename('class');
Map.addLayer(image, {bands: ['B4', 'B3', 'B2'], min: 0, max: 0.3}, 'True Colour');
Map.addLayer(ndvi, {min: -0.2, max: 0.8,
  palette: ['#2166ac', '#a50026', '#f46d43', '#fee08b', '#a6d96a', '#1a7a37']}, 'NDVI');
Map.addLayer(classes, {min: 0, max: 4, palette: palette}, 'NDVI Classes', false);
Map.addLayer(ee.Image().paint(aoi, 0, 2), {palette: 'red'}, 'Study Area');

// 6. NDVI values of the land (lake removed)
var stats = ndvi.updateMask(water.not()).reduceRegion({
  reducer: ee.Reducer.mean().combine(ee.Reducer.percentile([5, 50, 95]), '', true),
  geometry: aoi, scale: 10, maxPixels: 1e10, tileScale: 4
});
print('NDVI of land:', stats);

// 7. Area of each class in sq km
var names = ['Water', 'Bare / built-up (below 0.2)', 'Sparse (0.2 - 0.4)',
  'Moderate (0.4 - 0.6)', 'Dense (above 0.6)'];
var area = ee.Image.pixelArea().divide(1e6).addBands(classes).reduceRegion({
  reducer: ee.Reducer.sum().group(1, 'class'),
  geometry: aoi, scale: 10, maxPixels: 1e10, tileScale: 4
});
print('Area of each class (sq km):', area.get('groups'));
print(ui.Chart.image.histogram(ndvi, aoi, 30)
  .setOptions({title: 'NDVI Histogram of Khanpur Dam', legend: {position: 'none'}}));

// 8. Legend
var legend = ui.Panel({style: {position: 'bottom-left', padding: '8px'}});
legend.add(ui.Label('Khanpur Dam (Sep - Oct 2026)', {fontWeight: 'bold'}));
names.forEach(function(n, i) {
  legend.add(ui.Panel([
    ui.Label('', {backgroundColor: palette[i], padding: '8px', margin: '0 6px 4px 0'}),
    ui.Label(n, {margin: '0 0 4px 0'})
  ], ui.Panel.Layout.flow('horizontal')));
});
Map.add(legend);

// 9. NDVI within 500 m of each place
var points = (
  [[73.02085, 33.88747], [72.91259, 33.80268], [72.87996, 33.77418], [72.92157,
  33.81209], [72.86823, 33.856], [72.91105, 33.87125], [72.92999, 33.86535], [73.04169,
  33.86068], [72.94002, 33.87562], [72.8747, 33.76497], [72.86882, 33.78666], [72.86335,
  33.78741], [72.90927, 33.79917], [72.8659, 33.76569], [72.85004, 33.8507], [72.87097,
  33.89398], [72.90372, 33.79002], [72.8522, 33.78898], [72.86036, 33.76807], [72.96256,
  33.81208], [72.98192, 33.81477], [72.98881, 33.7996], [72.96916, 33.82344], [72.92014,
  33.89448], [72.92454, 33.87555], [72.94574, 33.86895], [73.03227, 33.75559],
  [73.04599, 33.76988]]
);
var places = ee.FeatureCollection(points.map(function(p, i) {
  return ee.Feature(ee.Geometry.Point(p).buffer(500), {id: i});
}));
var land = ndvi.updateMask(water.not());
var near = land.rename('mean').addBands(land.gte(0.4).rename('green'))
  .reduceRegions({collection: places, reducer: ee.Reducer.mean(), scale: 10});
print('NDVI near places:', near);

// 10. Map images for the website
var size = {region: aoi, dimensions: 1400, crs: 'EPSG:3857', format: 'png'};
var pics = {
  ndvi: ndvi.visualize({min: -0.2, max: 0.8,
    palette: ['#2166ac', '#a50026', '#f46d43', '#fee08b', '#a6d96a', '#1a7a37']}),
  classes: classes.visualize({min: 0, max: 4, palette: palette}),
  true_colour: image.visualize({bands: ['B4', 'B3', 'B2'], min: 0, max: 0.3})
};
Object.keys(pics).forEach(function(k) {
  pics[k].getThumbURL(size, function(url) { print(k, url); });
});
