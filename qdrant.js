/**
 * VitaLog Qdrant Vector Storage Simulator
 * Simulates semantic embedding indexing and vector payload isolation for multi-user wellness logs.
 */

// Key for localStorage
const STORAGE_KEY = 'vitalog_qdrant_db';

// Retrieve all raw data from storage
function getRawDB() {
  const db = localStorage.getItem(STORAGE_KEY);
  return db ? JSON.parse(db) : { collections: {} };
}

// Save raw database back to localStorage
function saveDB(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

// Generate simple 2D coordinates for visual vector scattering
// Coordinates are mapped to [-1.0, 1.0] representing a normalized vector space
function generateMockEmbedding(logData) {
  // We use key metrics to anchor the points so they cluster semantically
  // Mood affects X-axis, Energy level affects Y-axis
  // If not present, we use a deterministic hash of the raw transcript to scatter nicely
  let x = 0;
  let y = 0;

  if (logData.mood !== null) {
    x = (logData.mood - 5.5) / 4.5; // Maps 1-10 to [-1, 1]
  } else {
    // Hash transcript for a random but stable X coordinate
    const text = logData.raw_transcript || "";
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      hash = text.charCodeAt(i) + ((hash << 5) - hash);
    }
    x = ((hash % 100) / 100);
  }

  if (logData.energy_level !== null) {
    y = (logData.energy_level - 5.5) / 4.5; // Maps 1-10 to [-1, 1]
  } else if (logData.sleep_hours !== null) {
    y = (logData.sleep_hours - 7.5) / 4.5; // Anchor around 7.5 hrs sleep
  } else {
    // Hash transcript for Y coordinate
    const text = logData.raw_transcript || "";
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      hash = (text.charCodeAt(i) * 31) + ((hash << 5) - hash);
    }
    y = ((hash % 100) / 100);
  }

  // Constrain coordinates to vector boundaries
  x = Math.max(-1.0, Math.min(1.0, x));
  y = Math.max(-1.0, Math.min(1.0, y));

  return [x, y];
}

// Create a natural language embedding summary
export function generateEmbeddingSource(log) {
  const parts = [];
  if (log.sleep_hours) parts.push(`Slept for ${log.sleep_hours} hours (quality: ${log.sleep_quality || 'unspecified'}).`);
  if (log.mood) parts.push(`Mood is ${log.mood}/10.`);
  if (log.energy_level) parts.push(`Energy level is ${log.energy_level}/10.`);
  if (log.stress_level) parts.push(`Stress level is ${log.stress_level}/10.`);
  if (log.meals && log.meals.length > 0) parts.push(`Ate: ${log.meals.join(', ')}.`);
  if (log.water_ml) parts.push(`Drank ${log.water_ml}ml of water.`);
  if (log.exercise_type) parts.push(`Exercised: ${log.exercise_type} for ${log.exercise_duration_min} minutes.`);
  if (log.symptoms && log.symptoms.length > 0) parts.push(`Symptoms experienced: ${log.symptoms.join(', ')}.`);
  if (log.medications && log.medications.length > 0) parts.push(`Medications taken: ${log.medications.join(', ')}.`);
  if (log.weight_kg) parts.push(`Weighed ${log.weight_kg}kg.`);
  if (log.notes) parts.push(`Additional notes: ${log.notes}`);

  return parts.join(' ') || log.raw_transcript || "Empty log.";
}

/**
 * Stores a health log in the Qdrant collection simulator.
 * Each entry receives coordinates representing its vector embedding.
 */
export function store_health_log(user_id, timestamp, logData) {
  if (!user_id) throw new Error("user_id is required for storage isolation");
  if (!timestamp) throw new Error("timestamp is required");

  const db = getRawDB();
  
  // Ensure collection exists for the user
  if (!db.collections[user_id]) {
    db.collections[user_id] = [];
  }

  // Generate vector coordinates and embedding text summary
  const embeddingVector = generateMockEmbedding(logData);
  const embeddingSource = generateEmbeddingSource(logData);

  const newPoint = {
    id: crypto.randomUUID(),
    vector: embeddingVector,
    payload: {
      user_id,
      timestamp, // UTC ISO 8601
      ...logData,
      embedding_source: embeddingSource
    }
  };

  // Add to collection and sort by timestamp descending
  db.collections[user_id].push(newPoint);
  db.collections[user_id].sort((a, b) => new Date(b.payload.timestamp) - new Date(a.payload.timestamp));

  saveDB(db);
  return newPoint;
}

/**
 * Retrieves logs for a user, executing mock semantic scoring.
 */
export function retrieve_logs(user_id, semanticQuery = "", limit = 10, filters = {}) {
  if (!user_id) throw new Error("user_id is required for retrieval isolation");

  const db = getRawDB();
  const collection = db.collections[user_id] || [];

  let results = [...collection];

  // Apply filters: startDate, endDate, exercise, symptoms, etc.
  if (filters.startDate) {
    const start = new Date(filters.startDate);
    results = results.filter(pt => new Date(pt.payload.timestamp) >= start);
  }
  if (filters.endDate) {
    const end = new Date(filters.endDate);
    results = results.filter(pt => new Date(pt.payload.timestamp) <= end);
  }
  if (filters.hasSymptoms) {
    results = results.filter(pt => pt.payload.symptoms && pt.payload.symptoms.length > 0);
  }
  if (filters.hasExercise) {
    results = results.filter(pt => pt.payload.exercise_type);
  }

  // Simulating Semantic Query Relevance Scoring
  // In a real Vector DB, we compare query embedding with point vectors.
  // Here we do a TF-IDF keyword overlap + vector proximity approximation.
  if (semanticQuery) {
    const queryWords = semanticQuery.toLowerCase().split(/\s+/).filter(w => w.length > 2);
    
    results = results.map(pt => {
      let score = 0.1; // Base score
      const textToSearch = (pt.payload.raw_transcript + " " + pt.payload.embedding_source).toLowerCase();
      
      // Keyword score
      queryWords.forEach(word => {
        if (textToSearch.includes(word)) {
          score += 0.3;
        }
      });

      // Semantic proximity score - if query asks about "sleep", check if point has sleep_hours close to optimal
      if (semanticQuery.includes("sleep") && pt.payload.sleep_hours !== null) {
        score += 0.2;
      }
      if (semanticQuery.includes("stress") && pt.payload.stress_level !== null) {
        score += 0.2;
      }
      if (semanticQuery.includes("mood") && pt.payload.mood !== null) {
        score += 0.2;
      }
      if (semanticQuery.includes("energy") && pt.payload.energy_level !== null) {
        score += 0.2;
      }

      return { ...pt, score: Math.min(1.0, score) };
    });

    // Sort by relevance score descending
    results.sort((a, b) => b.score - a.score);
  }

  return results.slice(0, limit);
}

/**
 * Returns all logged points (raw database collection) for vector plots
 */
export function get_user_vector_collection(user_id) {
  if (!user_id) return [];
  const db = getRawDB();
  return db.collections[user_id] || [];
}

/**
 * Deletes all stored logs for a specific user.
 */
export function delete_user_data(user_id) {
  if (!user_id) throw new Error("user_id is required");
  const db = getRawDB();
  if (db.collections[user_id]) {
    delete db.collections[user_id];
    saveDB(db);
    return true;
  }
  return false;
}
