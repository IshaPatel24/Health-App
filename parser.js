/**
 * VitaLog Transcript Parser
 * Parses natural language voice logs (from Omi) into structured health metrics.
 */

export function parseTranscript(transcript) {
  if (!transcript || typeof transcript !== 'string') {
    return createEmptyLog();
  }

  const text = transcript.toLowerCase().trim();
  const log = createEmptyLog();
  log.raw_transcript = transcript;
  log.timestamp = new Date().toISOString(); // UTC ISO 8601

  // 1. SLEEP HOURS
  // Matches "slept 7.5 hours", "7 hours of sleep", "slept for about 8 hrs", etc.
  const sleepRegexes = [
    /(?:slept|sleep)\s*(?:for|about)?\s*(\d+(?:\.\d+)?)\s*(?:hour|hr|hrs|hours)/,
    /(\d+(?:\.\d+)?)\s*(?:hour|hr|hrs|hours)\s*(?:of)?\s*sleep/,
    /(?:slept|sleep)\s*(\d+(?:\.\d+)?)/
  ];
  for (const regex of sleepRegexes) {
    const match = text.match(regex);
    if (match) {
      log.sleep_hours = parseFloat(match[1]);
      break;
    }
  }

  // 2. SLEEP QUALITY
  // Matches "sleep quality (was/is) 8", "sleep quality was great", "slept well"
  const sleepQualityNumberMatch = text.match(/sleep quality(?:\s+(?:was|is))?\s*(\d+)/);
  if (sleepQualityNumberMatch) {
    log.sleep_quality = Math.min(10, Math.max(1, parseInt(sleepQualityNumberMatch[1], 10)));
  } else {
    // Quality descriptors
    if (text.includes("slept really well") || text.includes("great sleep") || text.includes("amazing sleep")) {
      log.sleep_quality = 9;
    } else if (text.includes("slept well") || text.includes("good sleep") || text.includes("rested well")) {
      log.sleep_quality = 8;
    } else if (text.includes("okay sleep") || text.includes("decent sleep")) {
      log.sleep_quality = 5;
    } else if (text.includes("restless sleep") || text.includes("poor sleep") || text.includes("slept badly") || text.includes("couldn't sleep")) {
      log.sleep_quality = 3;
    }
  }

  // 3. MOOD (1-10 or descriptor)
  // Matches "mood was 7", "feeling like a 6", "mood is 8/10"
  const moodNumberMatch = text.match(/mood(?:\s+(?:was|is))?\s*(\d+)/) || text.match(/feeling\s+like\s+a\s*(\d+)/);
  if (moodNumberMatch) {
    log.mood = Math.min(10, Math.max(1, parseInt(moodNumberMatch[1], 10)));
  } else {
    // Mood descriptors
    if (text.includes("happy") || text.includes("great") || text.includes("amazing") || text.includes("awesome") || text.includes("fantastic")) {
      log.mood = 8;
    } else if (text.includes("good") || text.includes("content") || text.includes("positive") || text.includes("joyful")) {
      log.mood = 7;
    } else if (text.includes("okay") || text.includes("fine") || text.includes("decent") || text.includes("average")) {
      log.mood = 5;
    } else if (text.includes("sad") || text.includes("down") || text.includes("unhappy") || text.includes("low mood") || text.includes("blue")) {
      log.mood = 3;
    } else if (text.includes("depressed") || text.includes("miserable") || text.includes("terrible") || text.includes("awful")) {
      log.mood = 2;
    }
  }

  // 4. ENERGY LEVEL (1-10)
  // Matches "energy level (was/is) 8", "energy is 5", "energy: 9"
  const energyNumberMatch = text.match(/energy\s*(?:level)?\s*(?:was|is)?\s*(\d+)/);
  if (energyNumberMatch) {
    log.energy_level = Math.min(10, Math.max(1, parseInt(energyNumberMatch[1], 10)));
  } else {
    if (text.includes("full of energy") || text.includes("highly energized") || text.includes("super energetic")) {
      log.energy_level = 9;
    } else if (text.includes("good energy") || text.includes("energized") || text.includes("feeling active")) {
      log.energy_level = 7;
    } else if (text.includes("tired") || text.includes("sluggish") || text.includes("low energy") || text.includes("bit slow")) {
      log.energy_level = 3;
    } else if (text.includes("exhausted") || text.includes("drained") || text.includes("fatigued") || text.includes("spent")) {
      log.energy_level = 1;
    }
  }

  // If "feeling a bit low" is mentioned without specific metrics, reduce both mood and energy
  if (text.includes("feeling a bit low") || text.includes("feel a bit low")) {
    if (log.mood === null) log.mood = 3;
    if (log.energy_level === null) log.energy_level = 3;
  }

  // 5. STRESS LEVEL (1-10)
  const stressNumberMatch = text.match(/stress\s*(?:level)?\s*(?:was|is)?\s*(\d+)/);
  if (stressNumberMatch) {
    log.stress_level = Math.min(10, Math.max(1, parseInt(stressNumberMatch[1], 10)));
  } else {
    if (text.includes("high stress") || text.includes("really stressed") || text.includes("very stressed") || text.includes("super stressed")) {
      log.stress_level = 8;
    } else if (text.includes("medium stress") || text.includes("moderate stress") || text.includes("some stress") || text.includes("fairly stressed")) {
      log.stress_level = 5;
    } else if (text.includes("low stress") || text.includes("slightly stressed") || text.includes("mild stress")) {
      log.stress_level = 3;
    } else if (text.includes("no stress") || text.includes("relaxed") || text.includes("calm") || text.includes("stress free")) {
      log.stress_level = 1;
    }
  }

  // 6. WATER ML
  // Matches "1500ml", "1500 ml", "2 liters", "2l", "1.5 liters", "8 glasses of water"
  const waterMlMatch = text.match(/(\d+)\s*(?:ml|milliliters|millilitres)/);
  const waterLiterMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:liter|liters|litre|litres|l)\b/);
  const waterGlassMatch = text.match(/(\d+)\s*(?:glass|glasses)(?:\s+of\s+water)?/);

  if (waterMlMatch) {
    log.water_ml = parseInt(waterMlMatch[1], 10);
    log.notes += ` (Water ml parsed directly)`;
  } else if (waterLiterMatch) {
    log.water_ml = Math.round(parseFloat(waterLiterMatch[1]) * 1000);
    log.notes += ` (Water volume converted from liters)`;
  } else if (waterGlassMatch) {
    // Assume 250ml per glass
    log.water_ml = parseInt(waterGlassMatch[1], 10) * 250;
    log.notes += ` (Water estimated: ${waterGlassMatch[1]} glasses * 250ml)`;
  } else if (text.includes("drank lots of water") || text.includes("plenty of water")) {
    log.water_ml = 2000;
    log.notes += ` (Water estimated at 2000ml for 'lots of water')`;
  } else if (text.includes("drank some water") || text.includes("stayed hydrated")) {
    log.water_ml = 1000;
    log.notes += ` (Water estimated at 1000ml for 'some water')`;
  }

  // 7. EXERCISE TYPE & DURATION
  const exerciseKeywords = [
    "run", "running", "jog", "jogging", "walk", "walking", "swim", "swimming", 
    "workout", "gym", "cycled", "cycling", "cycle", "yoga", "pilates", 
    "lifted weights", "lifting", "weights", "cardio", "stretch", "stretching",
    "strength training", "tennis", "soccer", "football", "basketball"
  ];
  
  // Find exercise type
  let detectedExercise = null;
  for (const ex of exerciseKeywords) {
    if (text.includes(ex)) {
      // Clean up verb forms
      if (ex === "running") detectedExercise = "run";
      else if (ex === "jogging") detectedExercise = "jog";
      else if (ex === "walking") detectedExercise = "walk";
      else if (ex === "swimming") detectedExercise = "swim";
      else if (ex === "cycling") detectedExercise = "cycle";
      else if (ex === "lifting" || ex === "weights" || ex === "lifted weights") detectedExercise = "strength training";
      else detectedExercise = ex;
      break;
    }
  }

  // Find exercise duration, e.g., "for 30 minutes", "30 mins", "walked 45 min"
  const durationMatch = text.match(/(\d+)\s*(?:min|mins|minute|minutes)/);
  if (durationMatch) {
    log.exercise_duration_min = parseInt(durationMatch[1], 10);
    if (detectedExercise) {
      log.exercise_type = detectedExercise;
    } else {
      log.exercise_type = "workout"; // Default to generic workout if duration is present but type isn't clear
    }
  } else if (detectedExercise) {
    log.exercise_type = detectedExercise;
    log.exercise_duration_min = 30; // Default estimate
    log.notes += ` (Exercise duration estimated at 30 mins)`;
  }

  // 8. WEIGHT
  // Matches "weight is 74.5 kg", "weigh 72 kilograms", "weight: 80kg", "weight 165 lbs"
  const weightKgMatch = text.match(/(?:weight|weigh)\s*(?:is|of)?\s*(\d+(?:\.\d+)?)\s*(?:kg|kilograms|kilos)/);
  const weightLbsMatch = text.match(/(?:weight|weigh)\s*(?:is|of)?\s*(\d+(?:\.\d+)?)\s*(?:lbs|pounds|lb)/);
  if (weightKgMatch) {
    log.weight_kg = parseFloat(weightKgMatch[1]);
  } else if (weightLbsMatch) {
    // Convert lbs to kg (1 lb = 0.453592 kg)
    log.weight_kg = Math.round(parseFloat(weightLbsMatch[1]) * 0.453592 * 10) / 10;
    log.notes += ` (Weight converted from lbs)`;
  }

  // 9. SYMPTOMS
  const symptomList = [
    "headache", "migraine", "fatigue", "tiredness", "chest pain", "back pain", 
    "sore throat", "cough", "fever", "nausea", "bloating", "stomach ache", 
    "dizziness", "insomnia", "heartburn", "congestion", "cramps", "muscle ache"
  ];
  for (const symptom of symptomList) {
    if (text.includes(symptom)) {
      log.symptoms.push(symptom);
    }
  }

  // 10. MEDICATIONS
  // Matches "took 500mg paracetamol", "took my multi-vitamin", "took 10mg of lexapro", "took my pills"
  // Look for "took [some description]" or "medication: [description]"
  const medicationKeywords = ["took", "taken", "medication", "medications", "meds", "vitamin", "vitamins", "supplement"];
  const dosageMatch = text.match(/(?:took|taken)\s*([^,.\n]*?(?:\d+\s*(?:mg|g|mcg|capsules|pills|milligrams))[^,.\n]*)/);
  if (dosageMatch) {
    log.medications.push(dosageMatch[1].trim());
  } else {
    // Simpler check for vitamins or standard meds
    const vitaminMatch = text.match(/(?:took|taken)\s*(?:my\s*)?([a-zA-Z0-9\s\-]+(?:vitamin|supplement|meds|medication|pill|aspirin|ibuprofen|paracetamol)[a-zA-Z0-9\s\-]*)/);
    if (vitaminMatch) {
      log.medications.push(vitaminMatch[1].trim());
    }
  }

  // 11. MEALS
  // Extracts food mentions after keywords like "had", "ate", "for breakfast", "for lunch", "for dinner", "snack"
  // E.g. "had oatmeal and fruit for breakfast", "ate a salad for lunch"
  const mealMatches = [
    /(?:had|ate|eating)\s+([^,.\n]*?(?:salad|chicken|soup|eggs|toast|oatmeal|fruit|rice|pizza|burger|pasta|fish|steak|sandwich|shake|smoothie|coffee|breakfast|lunch|dinner)[^,.\n]*)/g,
    /(?:breakfast|lunch|dinner|snack)(?:\s+(?:was|of))?\s+([^,.\n]+)/g
  ];

  const detectedMeals = [];
  for (const regex of mealMatches) {
    let match;
    // reset regex index
    regex.lastIndex = 0;
    while ((match = regex.exec(text)) !== null) {
      const mealContent = match[1].trim();
      // Filter out utility words, check if it's too long, or is a duplicate
      if (mealContent.length > 3 && mealContent.length < 100 && !detectedMeals.includes(mealContent)) {
        // Remove trailing descriptors like "for lunch" if it matches
        let cleaned = mealContent.replace(/\s+for\s+(breakfast|lunch|dinner|snack)/g, '').trim();
        // Remove starting elements like "a " or "some "
        cleaned = cleaned.replace(/^(?:a|some|an|the)\s+/, '');
        if (cleaned.length > 2 && !detectedMeals.includes(cleaned)) {
          detectedMeals.push(cleaned);
        }
      }
    }
  }
  if (detectedMeals.length > 0) {
    log.meals = detectedMeals;
  }

  // Trim up the notes
  log.notes = log.notes.trim();
  if (log.notes.startsWith("(")) {
    // If notes only contain parser remarks, move them to a separate parserInfo field
    // or keep them as note details but clean up punctuation
  }

  return log;
}

function createEmptyLog() {
  return {
    sleep_hours: null,
    sleep_quality: null,
    mood: null,
    energy_level: null,
    stress_level: null,
    meals: [],
    water_ml: null,
    exercise_type: null,
    exercise_duration_min: null,
    symptoms: [],
    medications: [],
    weight_kg: null,
    notes: "",
    raw_transcript: "",
    timestamp: ""
  };
}
