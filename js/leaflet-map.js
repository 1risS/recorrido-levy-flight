// ===========================================
// LEAFLET MAP AND STREET NETWORK FUNCTIONS
// ===========================================

/**
 * Fetches street network data from OpenStreetMap via Overpass API
 */
async function fetchStreetNetwork () {
  const bbox = getBoundingBox(
    homeCoordinates.lat,
    homeCoordinates.lng,
    walkableRadius
  )

  const overpassQuery = `
    [out:json][timeout:25];
    (
      way["highway"~"^(residential|tertiary|secondary|primary|unclassified|service|footway|path|cycleway)$"]
        (${bbox.south},${bbox.west},${bbox.north},${bbox.east});
    );
    (._;>;);
    out geom;
  `

  try {
    const response = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      body: overpassQuery,
      headers: { 'Content-Type': 'text/plain' }
    })

    const data = await response.json()
    processStreetData(data)
    console.log('Street network loaded:', streetWays.length, 'ways')
  } catch (error) {
    console.error('Failed to fetch street data:', error)
    // Fallback to grid-based navigation
    generateFallbackGrid()
  }
}

/**
 * Calculates bounding box for a given center point and radius
 * @param {number} lat - Center latitude
 * @param {number} lng - Center longitude
 * @param {number} radiusMeters - Radius in meters
 * @returns {Object} Bounding box coordinates
 */
function getBoundingBox (lat, lng, radiusMeters) {
  const latDelta = radiusMeters / 111000 // rough conversion
  const lngDelta = radiusMeters / (111000 * Math.cos((lat * Math.PI) / 180))

  return {
    north: lat + latDelta,
    south: lat - latDelta,
    east: lng + lngDelta,
    west: lng - lngDelta
  }
}

/**
 * Processes OpenStreetMap data and builds street network
 * @param {Object} osmData - Raw OSM data from Overpass API
 */
function processStreetData (osmData) {
  streetNodes.clear()
  streetWays = []

  // Process nodes
  osmData.elements.forEach(element => {
    if (element.type === 'node') {
      streetNodes.set(element.id, {
        id: element.id,
        lat: element.lat,
        lng: element.lon,
        connections: []
      })
    }
  })

  // Process ways (streets)
  osmData.elements.forEach(element => {
    if (element.type === 'way') {
      const way = {
        id: element.id,
        nodes: element.nodes,
        geometry: element.geometry || [],
        highway: element.tags?.highway
      }
      streetWays.push(way)

      // Build node connections for pathfinding
      for (let i = 0; i < way.nodes.length - 1; i++) {
        const nodeA = streetNodes.get(way.nodes[i])
        const nodeB = streetNodes.get(way.nodes[i + 1])
        if (nodeA && nodeB) {
          nodeA.connections.push(nodeB.id)
          nodeB.connections.push(nodeA.id)
        }
      }
    }
  })
}

/**
 * Generates fallback grid if OSM data fails to load
 */
function generateFallbackGrid () {
  // Create a simple grid if OSM data fails
  const gridSize = 50 // meters between points
  const steps = Math.floor((walkableRadius * 2) / gridSize)

  for (let x = -steps / 2; x <= steps / 2; x++) {
    for (let y = -steps / 2; y <= steps / 2; y++) {
      const lat = homeCoordinates.lat + (y * gridSize) / 111000
      const lng =
        homeCoordinates.lng +
        (x * gridSize) /
          (111000 * Math.cos((homeCoordinates.lat * Math.PI) / 180))

      const nodeId = `grid_${x}_${y}`
      streetNodes.set(nodeId, {
        id: nodeId,
        lat: lat,
        lng: lng,
        connections: []
      })
    }
  }

  // Connect adjacent grid points
  streetNodes.forEach((node, id) => {
    const [_, x, y] = id.split('_').map(Number)
    if (!isNaN(x) && !isNaN(y)) {
      ;[
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1]
      ].forEach(([nx, ny]) => {
        const neighborId = `grid_${nx}_${ny}`
        if (streetNodes.has(neighborId)) {
          node.connections.push(neighborId)
        }
      })
    }
  })
}

/**
 * Initializes Leaflet map with dark theme and home marker
 */
function initializeLeafletMap () {
  // Check if map is already initialized
  if (leafletMap) {
    console.log('Leaflet map already initialized')
    return
  }

  // Initialize map centered on home coordinates
  leafletMap = L.map('leafletMap').setView(
    [homeCoordinates.lat, homeCoordinates.lng],
    16
  )

  // Use dark tile layer for night walking aesthetic
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 20
  }).addTo(leafletMap)

  // Add home marker
  homeMarker = L.marker([homeCoordinates.lat, homeCoordinates.lng], {
    icon: L.icon({
      iconUrl:
        'data:image/svg+xml;base64,' +
        btoa(`
            <svg width="25" height="25" xmlns="http://www.w3.org/2000/svg">
              <rect x="7.5" y="7.5" width="10" height="10" fill="#ff4444" stroke="#ffffff" stroke-width="2"/>
            </svg>
          `),
      iconSize: [25, 25],
      iconAnchor: [12.5, 12.5]
    })
  }).addTo(leafletMap)

  homeMarker.bindPopup(`
        <b>Home Base</b><br>
        Lat: ${homeCoordinates.lat.toFixed(6)}<br>
        Lng: ${homeCoordinates.lng.toFixed(6)}<br>
        <em>Starting point for chaotic exploration</em>
      `)

  // Initialize empty path polyline
  pathPolyline = L.polyline([], {
    color: '#00ff88',
    weight: 3,
    opacity: 0.8,
    smoothFactor: 1
  }).addTo(leafletMap)

  // Add neighborhood boundary circle
  L.circle([homeCoordinates.lat, homeCoordinates.lng], {
    radius: walkableRadius,
    color: 'rgba(0, 255, 136, 0.3)',
    fillColor: 'rgba(0, 255, 136, 0.1)',
    fillOpacity: 0.2,
    weight: 1
  }).addTo(leafletMap)
}

/**
 * Updates target marker on the Leaflet map
 */
function updateTargetMarker () {
  if (!leafletMap || !targetLocation) return

  // Remove existing target marker
  if (targetMarker) {
    leafletMap.removeLayer(targetMarker)
  }

  // Add new target marker
  targetMarker = L.marker([targetLocation.lat, targetLocation.lng], {
    icon: L.icon({
      iconUrl:
        'data:image/svg+xml;base64,' +
        btoa(`
            <svg width="25" height="25" xmlns="http://www.w3.org/2000/svg">
              <circle cx="12.5" cy="12.5" r="10" fill="#ffaa00" stroke="#ffffff" stroke-width="2"/>
              <circle cx="12.5" cy="12.5" r="4" fill="#ffffff"/>
            </svg>
          `),
      iconSize: [25, 25],
      iconAnchor: [12.5, 12.5]
    })
  }).addTo(leafletMap)

  targetMarker.bindPopup(`
        <b>Target Destination</b><br>
        Lat: ${targetLocation.lat.toFixed(6)}<br>
        Lng: ${targetLocation.lng.toFixed(6)}<br>
        Distance: ${Math.round(
          getDistance(
            currentLocation.lat,
            currentLocation.lng,
            targetLocation.lat,
            targetLocation.lng
          )
        )}m<br>
        <em>Generated by chaotic audio analysis</em>
      `)
}

/**
 * Fits map view to show both current position and target
 */
function fitMapToCurrentAndTarget () {
  if (!leafletMap || !currentLocation || !targetLocation) return

  // Create bounds that include both current position and target
  const bounds = L.latLngBounds([
    [currentLocation.lat, currentLocation.lng],
    [targetLocation.lat, targetLocation.lng]
  ])

  // Fit the map to these bounds with some padding
  leafletMap.fitBounds(bounds, {
    padding: [20, 20], // 20px padding on all sides
    maxZoom: 18 // Don't zoom in too close
  })
}

/**
 * Updates Leaflet map with current GPS location and walking path
 */
function updateLeafletMap () {
  if (!leafletMap || !pathPolyline) return

  // Update user's actual walking path
  if (userPath.length > 0) {
    const latLngs = userPath.map(point => [point.lat, point.lng])
    pathPolyline.setLatLngs(latLngs)
  }

  // Update current GPS position marker
  if (currentLocation) {
    if (currentPositionMarker) {
      leafletMap.removeLayer(currentPositionMarker)
    }

    currentPositionMarker = L.marker(
      [currentLocation.lat, currentLocation.lng],
      {
        icon: L.icon({
          iconUrl:
            'data:image/svg+xml;base64,' +
            btoa(`
              <svg width="20" height="20" xmlns="http://www.w3.org/2000/svg">
                <circle cx="10" cy="10" r="8" fill="#00ffff" stroke="#ffffff" stroke-width="2"/>
                <circle cx="10" cy="10" r="3" fill="#ffffff"/>
              </svg>
            `),
          iconSize: [20, 20],
          iconAnchor: [10, 10]
        })
      }
    ).addTo(leafletMap)

    currentPositionMarker.bindPopup(`
          <b>Your Current Location</b><br>
          Lat: ${currentLocation.lat.toFixed(6)}<br>
          Lng: ${currentLocation.lng.toFixed(6)}<br>
          Accuracy: ±${currentLocation.accuracy || 'unknown'}m<br>
          <em>Live GPS tracking</em>
        `)
  }

  // Update map stats
  document.getElementById('mapWaypoints').textContent = userPath.length
  if (userPath.length > 1) {
    const totalTime =
      (userPath[userPath.length - 1].timestamp - userPath[0].timestamp) / 60000 // minutes
    document.getElementById('walkTime').textContent = Math.round(totalTime)

    const totalDistance = userPath.reduce((sum, point, i) => {
      if (i === 0) return 0
      return (
        sum +
        getDistance(
          userPath[i - 1].lat,
          userPath[i - 1].lng,
          point.lat,
          point.lng
        )
      )
    }, 0)

    const avgSpeed = totalTime > 0 ? totalDistance / 1000 / (totalTime / 60) : 0 // km/h
    document.getElementById('avgSpeed').textContent = avgSpeed.toFixed(1)
  }
}
