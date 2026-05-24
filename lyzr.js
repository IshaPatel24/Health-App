/**
 * VitaLog Lyzr Reasoning and Correlation Engine
 * Computes health statistics, checks for correlations, flags anomalies, and reasons over semantic logs.
 */

import { retrieve_logs } from './qdrant.js';

/**
 * Calculates the Pearson Correlation Coefficient between two numerical arrays.
 */
function calculateCorrelation(x, y) {
  const n = x.length;
  if (n < 2) return 0;

  const meanX = x.reduce((sum, val) => sum + val, 0) / n;
  const meanY = y.reduce((sum, val) => sum + val, 0) / n;

  let numerator = 0;
  let sumSqX = 0;
  let sumSqY = 0;

  for (let i = 0; i < n; i++) {
    const diffX = x[i] - meanX;
    const diffY = y[i] - meanY;
    numerator += diffX * diffY;
    sumSqX += diffX * diffX;
    sumSqY += diffY * diffY;
  }

  if (sumSqX === 0 || sumSqY === 0) return 0;
  return numerator / Math.sqrt(sumSqX * sumSqY);
}

/**
 * Runs a trend analysis over the user's logged health database.
 */
export function analyze_trends(user_id) {
  // Retrieve all records for this user (max 100)
  const points = retrieve_logs(user_id, "", 100);
  const logs = points.map(pt => pt.payload);

  const analysis = {
    totalPoints: logs.length,
    isPreliminary: logs.length < 5,
    metrics: {
      avgSleep: 0,
      avgMood: 0,
      avgEnergy: 0,
      avgStress: 0,
      avgWater: 0
    },
    correlations: [],
    anomalies: [],
    comparisons: {},
    insights: []
  };

  if (logs.length === 0) {
    return analysis;
  }

  // Calculate Averages for present values
  const sleepVals = logs.filter(l => l.sleep_hours !== null).map(l => l.sleep_hours);
  const moodVals = logs.filter(l => l.mood !== null).map(l => l.mood);
  const energyVals = logs.filter(l => l.energy_level !== null).map(l => l.energy_level);
  const stressVals = logs.filter(l => l.stress_level !== null).map(l => l.stress_level);
  const waterVals = logs.filter(l => l.water_ml !== null).map(l => l.water_ml);

  analysis.metrics.avgSleep = sleepVals.length ? parseFloat((sleepVals.reduce((a, b) => a + b, 0) / sleepVals.length).toFixed(1)) : 0;
  analysis.metrics.avgMood = moodVals.length ? parseFloat((moodVals.reduce((a, b) => a + b, 0) / moodVals.length).toFixed(1)) : 0;
  analysis.metrics.avgEnergy = energyVals.length ? parseFloat((energyVals.reduce((a, b) => a + b, 0) / energyVals.length).toFixed(1)) : 0;
  analysis.metrics.avgStress = stressVals.length ? parseFloat((stressVals.reduce((a, b) => a + b, 0) / stressVals.length).toFixed(1)) : 0;
  analysis.metrics.avgWater = waterVals.length ? Math.round(waterVals.reduce((a, b) => a + b, 0) / waterVals.length) : 0;

  // Stop here if there is not enough data for complex correlations
  if (analysis.isPreliminary) {
    analysis.insights.push({
      type: "neutral",
      title: "Log more data",
      text: "VitaLog requires at least 5 logs to generate deep wellness insights. Continue logging your daily details, and I will reveal your trends shortly!"
    });
    return analysis;
  }

  // 1. COMPARISONS (This Week vs Last Week)
  const now = new Date();
  const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

  const thisWeekLogs = logs.filter(l => new Date(l.timestamp) >= oneWeekAgo);
  const lastWeekLogs = logs.filter(l => {
    const d = new Date(l.timestamp);
    return d >= twoWeeksAgo && d < oneWeekAgo;
  });

  if (thisWeekLogs.length > 0 && lastWeekLogs.length > 0) {
    const getAvg = (list, key) => {
      const vals = list.filter(l => l[key] !== null).map(l => l[key]);
      return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    };

    const thisSleep = getAvg(thisWeekLogs, 'sleep_hours');
    const lastSleep = getAvg(lastWeekLogs, 'sleep_hours');
    if (thisSleep !== null && lastSleep !== null) {
      const diff = thisSleep - lastSleep;
      analysis.comparisons.sleep = {
        current: parseFloat(thisSleep.toFixed(1)),
        previous: parseFloat(lastSleep.toFixed(1)),
        diff: parseFloat(diff.toFixed(1))
      };
      if (Math.abs(diff) >= 0.5) {
        analysis.insights.push({
          type: diff > 0 ? "positive" : "warning",
          title: "Weekly Sleep Trend",
          text: diff > 0 
            ? `Your sleep is trending upward! You slept an average of ${thisSleep.toFixed(1)} hours this week, which is +${diff.toFixed(1)} hours more per night than last week.`
            : `Your sleep is trending downward by ${Math.abs(diff).toFixed(1)} hours compared to last week (averaging ${thisSleep.toFixed(1)} hours). Try winding down 30 minutes earlier.`
        });
      }
    }

    const thisMood = getAvg(thisWeekLogs, 'mood');
    const lastMood = getAvg(lastWeekLogs, 'mood');
    if (thisMood !== null && lastMood !== null) {
      const diff = thisMood - lastMood;
      analysis.comparisons.mood = {
        current: parseFloat(thisMood.toFixed(1)),
        previous: parseFloat(lastMood.toFixed(1)),
        diff: parseFloat(diff.toFixed(1))
      };
    }
  }

  // 2. CORRELATIONS
  // Look at Sleep vs Mood
  const pairedSleepMood = logs.filter(l => l.sleep_hours !== null && l.mood !== null);
  if (pairedSleepMood.length >= 5) {
    const xs = pairedSleepMood.map(l => l.sleep_hours);
    const ys = pairedSleepMood.map(l => l.mood);
    const coeff = calculateCorrelation(xs, ys);
    analysis.correlations.push({ name: "sleep_vs_mood", value: parseFloat(coeff.toFixed(2)) });
    
    if (coeff > 0.4) {
      analysis.insights.push({
        type: "positive",
        title: "Sleep & Mood Connection",
        text: `There is a strong positive correlation (${coeff.toFixed(2)}) between your sleep and mood. Nights with longer sleep are consistently followed by your brightest days.`
      });
    }
  }

  // Look at Exercise vs Sleep
  const exerciseDays = logs.filter(l => l.exercise_type);
  const restDays = logs.filter(l => !l.exercise_type);
  if (exerciseDays.length >= 2 && restDays.length >= 2) {
    const avgSleepExercise = exerciseDays.filter(l => l.sleep_hours !== null).map(l => l.sleep_hours);
    const avgSleepRest = restDays.filter(l => l.sleep_hours !== null).map(l => l.sleep_hours);
    
    if (avgSleepExercise.length > 0 && avgSleepRest.length > 0) {
      const meanExercise = avgSleepExercise.reduce((a, b) => a + b, 0) / avgSleepExercise.length;
      const meanRest = avgSleepRest.reduce((a, b) => a + b, 0) / avgSleepRest.length;
      const diff = meanExercise - meanRest;

      analysis.correlations.push({ name: "exercise_vs_sleep_diff", value: parseFloat(diff.toFixed(1)) });
      if (diff >= 0.5) {
        analysis.insights.push({
          type: "positive",
          title: "Active Days, Deeper Sleep",
          text: `On the days you exercised, your sleep averaged ${meanExercise.toFixed(1)} hours vs ${meanRest.toFixed(1)} hours on rest days — a meaningful difference of +${diff.toFixed(1)} hours in your data.`
        });
      }
    }
  }

  // Look at Stress vs Mood
  const pairedStressMood = logs.filter(l => l.stress_level !== null && l.mood !== null);
  if (pairedStressMood.length >= 5) {
    const xs = pairedStressMood.map(l => l.stress_level);
    const ys = pairedStressMood.map(l => l.mood);
    const coeff = calculateCorrelation(xs, ys);
    analysis.correlations.push({ name: "stress_vs_mood", value: parseFloat(coeff.toFixed(2)) });

    if (coeff < -0.4) {
      analysis.insights.push({
        type: "warning",
        title: "Stress & Mood Correlation",
        text: `Your data shows a negative correlation (${coeff.toFixed(2)}) between stress and mood. When stress rises, your mood takes a notable hit. Consider adding a quick mindfulness session on high-stress days.`
      });
    }
  }

  // 3. ANOMALIES
  // Check for hydration dips: water < 750ml for 3 consecutive entries
  let consecWaterDip = 0;
  for (let i = 0; i < Math.min(logs.length, 5); i++) {
    if (logs[i].water_ml !== null && logs[i].water_ml < 750) {
      consecWaterDip++;
    } else if (logs[i].water_ml !== null) {
      break;
    }
  }
  if (consecWaterDip >= 3) {
    analysis.anomalies.push({ type: "dehydration", count: consecWaterDip });
    analysis.insights.push({
      type: "warning",
      title: "Dehydration Alert",
      text: `Your water intake has been under 750ml for ${consecWaterDip} consecutive entries. This frequently correlates with feelings of fatigue. Grab a glass of water right now!`
    });
  }

  // Check for sleep drop: sleep < 5.5 hours for 3 days
  let consecSleepDrop = 0;
  for (let i = 0; i < Math.min(logs.length, 5); i++) {
    if (logs[i].sleep_hours !== null && logs[i].sleep_hours < 5.5) {
      consecSleepDrop++;
    } else if (logs[i].sleep_hours !== null) {
      break;
    }
  }
  if (consecSleepDrop >= 2) {
    analysis.anomalies.push({ type: "sleep_deprivation", count: consecSleepDrop });
    analysis.insights.push({
      type: "caution",
      title: "Accumulated Sleep Debt",
      text: `You have logged less than 5.5 hours of sleep for ${consecSleepDrop} consecutive days. Your body needs rest to recover — try prioritizing a full 8 hours tonight.`
    });
  }

  // Guarantee at least one general positive insight if none triggered
  if (analysis.insights.length === 0) {
    analysis.insights.push({
      type: "positive",
      title: "Consistent Logging",
      text: "You are doing great! Keeping a consistent health log helps us understand your body's subtle patterns. Keep it up!"
    });
  }

  return analysis;
}

/**
 * Answers a user's natural language queries using Qdrant retrieval and reasoning.
 */
export function answer_health_query(user_id, query) {
  if (!query || typeof query !== 'string') return "How can I help you today?";

  const text = query.toLowerCase();
  
  // 1. SAFETY BOUNDARY: Severe symptoms check
  const severeSymptoms = ["chest pain", "shortness of breath", "severe fatigue", "difficulty breathing", "heart palpitations", "intense chest pressure"];
  for (const symptom of severeSymptoms) {
    if (text.includes(symptom)) {
      return "That sounds worth discussing with a healthcare professional immediately. Please seek medical attention if you are experiencing severe symptoms.";
    }
  }

  // 2. Fetch semantic logs from Qdrant
  const retrieved = retrieve_logs(user_id, query, 5);

  if (retrieved.length === 0) {
    return "I couldn't find any health entries matching that query in your logs. Try mentioning something you've logged, like sleep, exercise, or meals, or record a new log!";
  }

  // 3. Formulate the response by reasoning over the logs
  const logs = retrieved.map(pt => pt.payload);

  // Identify what the user is asking about
  if (text.includes("sleep") || text.includes("rest") || text.includes("tired")) {
    const sleepLogs = logs.filter(l => l.sleep_hours !== null);
    if (sleepLogs.length === 0) {
      return "You have logs stored, but none of the matching entries contain sleep hours. Try logging your sleep hours so I can analyze them!";
    }
    const avgSleep = (sleepLogs.reduce((sum, l) => sum + l.sleep_hours, 0) / sleepLogs.length).toFixed(1);
    const dates = sleepLogs.map(l => new Date(l.timestamp).toLocaleDateString(undefined, {month: 'short', day: 'numeric'}));
    
    return `Based on your recent logs (${dates.join(', ')}), you've been sleeping an average of ${avgSleep} hours. Your best sleep was ${Math.max(...sleepLogs.map(l => l.sleep_hours))} hours. Let me know if you want tips on optimizing your rest!`;
  }

  if (text.includes("exercise") || text.includes("run") || text.includes("walk") || text.includes("workout")) {
    const exerciseLogs = logs.filter(l => l.exercise_type);
    if (exerciseLogs.length === 0) {
      return "I didn't find any recent workouts in these logs. Feel free to record a workout to see its effects on your energy and sleep!";
    }
    const activities = exerciseLogs.map(l => `${l.exercise_type} (${l.exercise_duration_min} mins)`);
    return `Looking back at your active sessions, I see you logged: ${activities.join(', ')}. Regularly moving your body is great for circulation and long-term sleep depth.`;
  }

  if (text.includes("stress") || text.includes("anxious") || text.includes("worry")) {
    const stressLogs = logs.filter(l => l.stress_level !== null);
    if (stressLogs.length === 0) {
      return "I don't see stress levels logged in these search results. If you share how you're feeling stress-wise in your voice logs, I'll keep track of those patterns.";
    }
    const avgStress = (stressLogs.reduce((sum, l) => sum + l.stress_level, 0) / stressLogs.length).toFixed(1);
    return `Your average stress level in the retrieved entries is ${avgStress} out of 10. When stress is high, it is helpful to pause for a deep breathing break.`;
  }

  if (text.includes("eat") || text.includes("meal") || text.includes("food") || text.includes("breakfast") || text.includes("lunch") || text.includes("dinner")) {
    const meals = logs.flatMap(l => l.meals || []).filter(Boolean);
    if (meals.length === 0) {
      return "I see entries but they don't mention specific food items. Let me know what you've been eating in your logs!";
    }
    return `Here are some meals you've logged recently: ${meals.slice(0, 6).join(', ')}. Nourishing your body with clean ingredients supports consistent daily energy.`;
  }

  // General fall back reasoning
  const latestMood = logs[0].mood ? `mood at ${logs[0].mood}/10` : 'mood unrecorded';
  const latestSleep = logs[0].sleep_hours ? `slept ${logs[0].sleep_hours} hours` : 'sleep unrecorded';
  const timeString = new Date(logs[0].timestamp).toLocaleDateString(undefined, {month: 'short', day: 'numeric'});

  return `In your logs (including your entry from ${timeString}), you mentioned: "${logs[0].raw_transcript}". In that log, I recorded: ${latestSleep} and ${latestMood}. Let me know if you'd like me to look up any specific trends!`;
}
