// ===========================================
// GLOBAL VARIABLES AND CONSTANTS
// ===========================================

// Audio recording and analysis variables
let mediaRecorder
let audioChunks = []
let isRecording = false
let audioContext
let analyser
let recordingTimer
let manualMode = false

// Real-world mapping variables
let homeCoordinates = { lat: 40.7128, lng: -74.006 } // Default to NYC, will be updated
let streetNetwork = []
let walkableRadius = 500 // meters
let currentPath = []
let streetNodes = new Map()
let streetWays = []

// Lévy flight parameters and state
let alpha = 1.5 // stability parameter (1-2) from spectral centroid
let beta = 50 // flight scale from dynamic range
let theta = 0 // directional bias from harmonic content
let mu = 0.8 // momentum factor from noise floor
let maxStepSize = 50 // maximum step size in meters
let x = 0,
  y = 0 // current position
let vx = 0,
  vy = 0 // velocity components
let levyPoints = []
let mapPoints = []
let animating = true

// Canvas contexts
const levyCanvas = document.getElementById('levyCanvas')
const levyCtx = levyCanvas.getContext('2d')
const mapCanvas = document.getElementById('mapCanvas')
const mapCtx = mapCanvas.getContext('2d')

// Leaflet map variables
let leafletMap
let homeMarker
let currentPositionMarker
let targetMarker
let pathPolyline
let pathCoordinates = []

// GPS tracking and user flow state
let currentLocation = null
let targetLocation = null
let userPath = [] // Actual GPS path the user walked
let isWalking = false
let gpsWatchId = null
let lastAudioRecording = null
let proximityThreshold = 20 // meters - how close to target before prompting new recording
let appState = 'ready' // 'ready', 'recording', 'processing', 'walking', 'nearTarget'
let lastRecordedPointTime = 0 // Track when we last recorded a point
let pointRecordingInterval = 2000 // Record a point every 2 seconds

// Simulation mode variables
let simulationMode = false
let simulationInterval = null
let simulationSpeed = 20 // meters per second
let simulationStepTime = 1000 // milliseconds between updates

// Home coordinates (center of neighborhood)
const homeX = mapCanvas.width / 2
const homeY = mapCanvas.height / 2

// Scale factors for mapping
const flightScale = 2
const neighborhoodRadius = 150 // pixels = ~500m radius
