/**
 * Map functionality using Leaflet.js
 * Handles map initialization, council boundary display, and map interactions
 */

class MapManager {
	constructor() {
		this.map = null;
		this.councilLayer = null;
		this.markersLayer = null;
		this.currentCouncilBounds = null;
	}

	/**
	 * Initialize the Leaflet map
	 */
	initialize() {
		// Center on Scotland
		const scotlandCenter = [56.4907, -4.2026];
		const scotlandZoom = 7;

		this.map = L.map('map', {
			center: scotlandCenter,
			zoom: scotlandZoom,
			zoomControl: true,
		});

		// Add OpenStreetMap tile layer
		L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
			attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
			maxZoom: 19,
		}).addTo(this.map);

		// Initialize layer groups
		this.councilLayer = L.layerGroup().addTo(this.map);
		this.markersLayer = L.layerGroup().addTo(this.map);

		// Add scale control
		L.control.scale({ imperial: false }).addTo(this.map);

		console.log('Map initialized');
	}

	/**
	 * Display council boundary on the map
	 * @param {Object} council - Council data with geometry
	 */
	displayCouncilBoundary(council) {
		// Clear existing council layer
		this.councilLayer.clearLayers();

		if (!council.geometry || council.geometry.length === 0) {
			console.warn('No geometry data for council:', council.name);
			return;
		}

		// Convert geometry to Leaflet format
		const geoJsonData = this.convertToGeoJSON(council);

		// Add to map
		const councilGeoJson = L.geoJSON(geoJsonData, {
			style: {
				color: '#0d6efd',
				weight: 2,
				opacity: 0.8,
				fillColor: '#0d6efd',
				fillOpacity: 0.2,
			},
			onEachFeature: (feature, layer) => {
				// Add popup with council info
				const popupContent = `
					<div>
						<h6>${council.name}</h6>
						<p class="mb-1"><strong>Type:</strong> ${council.tags.designation || 'Council'}</p>
						${council.tags['name:gd'] ? `<p class="mb-1"><strong>Gaelic:</strong> ${council.tags['name:gd']}</p>` : ''}
						<p class="mb-0"><strong>Admin Level:</strong> ${council.tags.admin_level}</p>
					</div>
				`;
				layer.bindPopup(popupContent);

				// Highlight on hover
				layer.on('mouseover', (e) => {
					e.target.setStyle({
						weight: 3,
						fillOpacity: 0.3,
					});
				});

				layer.on('mouseout', (e) => {
					e.target.setStyle({
						weight: 2,
						fillOpacity: 0.2,
					});
				});
			},
		}).addTo(this.councilLayer);

		// Fit map to council bounds
		const bounds = councilGeoJson.getBounds();
		this.map.fitBounds(bounds, { padding: [50, 50] });
		this.currentCouncilBounds = bounds;

		console.log('Council boundary displayed:', council.name);
	}

	/**
	 * Convert council data to GeoJSON format
	 * @param {Object} council - Council data
	 * @returns {Object} GeoJSON object
	 */
	convertToGeoJSON(council) {
		const outerWays = [];
		const innerWays = [];

		// Separate ways by role
		for (const member of council.geometry) {
			if (member.geometry && member.geometry.length > 0) {
				if (member.role === 'outer' || member.role === '') {
					outerWays.push(member.geometry);
				} else if (member.role === 'inner') {
					innerWays.push(member.geometry);
				}
			}
		}

		// Assemble ways into rings
		const outerRings = this.assembleRings(outerWays);
		const innerRings = this.assembleRings(innerWays);

		// Build geometry
		let geometry;
		
		if (outerRings.length === 1) {
			// Single polygon with possible holes
			geometry = {
				type: 'Polygon',
				coordinates: [outerRings[0], ...innerRings],
			};
		} else if (outerRings.length > 1) {
			// MultiPolygon
			geometry = {
				type: 'MultiPolygon',
				coordinates: outerRings.map(outer => [outer]),
			};
		} else {
			console.warn('No valid outer rings found for', council.name);
			return null;
		}

		return {
			type: 'Feature',
			properties: {
				name: council.name,
				id: council.id,
				...council.tags,
			},
			geometry: geometry,
		};
	}

	/**
	 * Assemble way segments into complete rings
	 * @param {Array} ways - Array of way geometries
	 * @returns {Array} Array of complete rings
	 */
	assembleRings(ways) {
		if (ways.length === 0) return [];

		const rings = [];
		const remainingWays = [...ways];

		while (remainingWays.length > 0) {
			const ring = [];
			let currentWay = remainingWays.shift();
			
			// Convert first way to coordinates
			currentWay.forEach(point => {
				ring.push([point.lon, point.lat]);
			});

			// Try to connect remaining ways
			let foundConnection = true;
			while (foundConnection && remainingWays.length > 0) {
				foundConnection = false;
				const ringStart = ring[0];
				const ringEnd = ring[ring.length - 1];

				for (let i = 0; i < remainingWays.length; i++) {
					const way = remainingWays[i];
					const wayStart = [way[0].lon, way[0].lat];
					const wayEnd = [way[way.length - 1].lon, way[way.length - 1].lat];

					// Check if way connects to end of ring
					if (this.pointsEqual(ringEnd, wayStart)) {
						// Add way points (skip first as it's duplicate)
						for (let j = 1; j < way.length; j++) {
							ring.push([way[j].lon, way[j].lat]);
						}
						remainingWays.splice(i, 1);
						foundConnection = true;
						break;
					}
					// Check if way connects reversed to end of ring
					else if (this.pointsEqual(ringEnd, wayEnd)) {
						// Add way points in reverse (skip last as it's duplicate)
						for (let j = way.length - 2; j >= 0; j--) {
							ring.push([way[j].lon, way[j].lat]);
						}
						remainingWays.splice(i, 1);
						foundConnection = true;
						break;
					}
					// Check if way connects to start of ring
					else if (this.pointsEqual(ringStart, wayEnd)) {
						// Prepend way points (skip last as it's duplicate)
						const newPoints = [];
						for (let j = 0; j < way.length - 1; j++) {
							newPoints.push([way[j].lon, way[j].lat]);
						}
						ring.unshift(...newPoints);
						remainingWays.splice(i, 1);
						foundConnection = true;
						break;
					}
					// Check if way connects reversed to start of ring
					else if (this.pointsEqual(ringStart, wayStart)) {
						// Prepend way points in reverse (skip first as it's duplicate)
						const newPoints = [];
						for (let j = way.length - 1; j > 0; j--) {
							newPoints.push([way[j].lon, way[j].lat]);
						}
						ring.unshift(...newPoints);
						remainingWays.splice(i, 1);
						foundConnection = true;
						break;
					}
				}
			}

			// Ensure ring is closed
			if (ring.length > 0) {
				const first = ring[0];
				const last = ring[ring.length - 1];
				if (!this.pointsEqual(first, last)) {
					ring.push([first[0], first[1]]);
				}
			}

			if (ring.length >= 3) {
				rings.push(ring);
			}
		}

		return rings;
	}

	/**
	 * Check if two coordinate points are equal (with tolerance)
	 * @param {Array} p1 - First point [lon, lat]
	 * @param {Array} p2 - Second point [lon, lat]
	 * @returns {boolean}
	 */
	pointsEqual(p1, p2) {
		const tolerance = 0.0000001;
		return Math.abs(p1[0] - p2[0]) < tolerance && 
		       Math.abs(p1[1] - p2[1]) < tolerance;
	}

	/**
	 * Display query results on the map
	 * @param {Object} results - Overpass API query results
	 */
	displayQueryResults(results) {
		// Clear existing markers
		this.markersLayer.clearLayers();

		if (!results.elements || results.elements.length === 0) {
			console.log('No results to display');
			return;
		}

		let displayedCount = 0;

		// Add markers for each result
		results.elements.forEach((element) => {
			if (element.lat && element.lon) {
				const marker = L.marker([element.lat, element.lon]);

				// Create popup content
				const popupContent = this.createPopupContent(element);
				marker.bindPopup(popupContent);

				marker.addTo(this.markersLayer);
				displayedCount++;
			} else if (element.center) {
				// Use center for ways/relations
				const marker = L.marker([element.center.lat, element.center.lon]);
				const popupContent = this.createPopupContent(element);
				marker.bindPopup(popupContent);
				marker.addTo(this.markersLayer);
				displayedCount++;
			}
		});

		console.log(`Displayed ${displayedCount} results on map`);
	}

	/**
	 * Create popup content for a map element
	 * @param {Object} element - OSM element
	 * @returns {string} HTML popup content
	 */
	createPopupContent(element) {
		let content = '<div>';
		
		if (element.tags) {
			const name = element.tags.name || element.tags['name:en'] || 'Unnamed';
			content += `<h6>${name}</h6>`;
			
			content += `<p class="mb-1"><strong>Type:</strong> ${element.type}</p>`;
			
			if (element.tags.amenity) {
				content += `<p class="mb-1"><strong>Amenity:</strong> ${element.tags.amenity}</p>`;
			}
			
			if (element.tags.shop) {
				content += `<p class="mb-1"><strong>Shop:</strong> ${element.tags.shop}</p>`;
			}
			
			if (element.tags.tourism) {
				content += `<p class="mb-1"><strong>Tourism:</strong> ${element.tags.tourism}</p>`;
			}
			
			if (element.tags.addr_street) {
				content += `<p class="mb-0"><strong>Address:</strong> ${element.tags.addr_street}</p>`;
			}
		} else {
			content += `<p><strong>Type:</strong> ${element.type} #${element.id}</p>`;
		}
		
		content += '</div>';
		return content;
	}

	/**
	 * Clear all layers from the map
	 */
	clearLayers() {
		if (this.councilLayer) {
			this.councilLayer.clearLayers();
		}
		if (this.markersLayer) {
			this.markersLayer.clearLayers();
		}
		this.currentCouncilBounds = null;
	}

	/**
	 * Reset map to Scotland view
	 */
	resetView() {
		const scotlandCenter = [56.4907, -4.2026];
		const scotlandZoom = 7;
		this.map.setView(scotlandCenter, scotlandZoom);
	}
}

// Export for use in app.js
window.MapManager = MapManager;
