// ===========================================
// UTILITY FUNCTIONS
// ===========================================

/**
 * Converts Lévy flight coordinates to real-world GPS coordinates
 * @param {number} levyX - X coordinate from Lévy flight
 * @param {number} levyY - Y coordinate from Lévy flight
 * @returns {Object} GPS coordinates
 */
function levyToRealWorld (levyX, levyY) {
  // Scale Lévy coordinates to lat/lng offset
  const maxOffset = walkableRadius / 111000 // Convert meters to degrees
  const scaledX = (levyX / 10) * maxOffset // Scale factor for reasonable distances
  const scaledY = (levyY / 10) * maxOffset

  const targetLat = homeCoordinates.lat + scaledY
  const targetLng =
    homeCoordinates.lng +
    scaledX / Math.cos((homeCoordinates.lat * Math.PI) / 180)

  return { lat: targetLat, lng: targetLng }
}

/**
 * Legacy function - converts Lorenz coordinates to real-world target
 * @param {number} lorenzX - X coordinate from Lorenz system
 * @param {number} lorenzY - Y coordinate from Lorenz system
 * @returns {Object} GPS coordinates
 */
function lorenzToRealWorld (lorenzX, lorenzY) {
  return levyToRealWorld(lorenzX, lorenzY)
}

/**
 * Finds nearest walkable point to target coordinates
 * @param {number} targetLat - Target latitude
 * @param {number} targetLng - Target longitude
 * @returns {Object|null} Nearest walkable node
 */
function findNearestWalkablePoint (targetLat, targetLng) {
  let nearest = null
  let minDistance = Infinity

  streetNodes.forEach(node => {
    const distance = getDistance(targetLat, targetLng, node.lat, node.lng)
    if (distance < minDistance) {
      minDistance = distance
      nearest = node
    }
  })

  return nearest
}

/**
 * Simple pathfinding to create walkable route between nodes
 * @param {Object} fromNode - Starting node
 * @param {Object} toNode - Destination node
 * @param {number} maxDistance - Maximum path distance in meters
 * @returns {Array} Array of nodes representing the path
 */
function findWalkablePath (fromNode, toNode, maxDistance = walkableRadius) {
  if (!fromNode || !toNode) return []

  const visited = new Set()
  const queue = [{ node: fromNode, path: [fromNode] }]

  while (queue.length > 0) {
    const { node, path } = queue.shift()

    if (node.id === toNode.id) {
      return path
    }

    if (visited.has(node.id) || path.length > 20) continue
    visited.add(node.id)

    node.connections.forEach(connId => {
      const connNode = streetNodes.get(connId)
      if (connNode && !visited.has(connId)) {
        const totalDistance = path.reduce((sum, n, i) => {
          if (i === 0) return 0
          return (
            sum + getDistance(path[i - 1].lat, path[i - 1].lng, n.lat, n.lng)
          )
        }, 0)

        if (totalDistance < maxDistance) {
          queue.push({ node: connNode, path: [...path, connNode] })
        }
      }
    })
  }

  return [] // No path found
}

/**
 * Updates progress bars in both desktop and mobile UI
 * @param {number} progress - Progress percentage (0-100)
 */
function updateProgressBars (progress) {
  document.getElementById('progressBar').style.width = progress + '%'
  const mobileProgress = document.getElementById('progressBarMobile')
  if (mobileProgress) {
    mobileProgress.style.width = progress + '%'
  }
}

/**
 * Updates mobile UI elements
 * @param {string} message - Message to display
 */
function updateMobileUI (message) {
  const mobileStatus = document.getElementById('recordingStatusMobile')
  if (mobileStatus) {
    mobileStatus.textContent = message
  }
}
