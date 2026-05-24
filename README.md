# VitaLog — Private Voice-Powered Wellness Companion

VitaLog is a private daily health and wellness companion web application. It is designed to receive voice transcripts (conceptually delivered via Omi), parse them into structured health data, index the entries in Qdrant as timestamped vector embeddings, detect trends over time, and deliver personalized wellness insights using the Lyzr reasoning workflow.

This application is built as a highly responsive single-page application (SPA) featuring a stunning **glassmorphic dashboard**, interactive visual vector scatter plots, and custom SVG line charts.

---

## 🏛️ System Architecture

VitaLog is organized into three distinct layers:
1. **Omi Voice Log Parser (`parser.js`)**: An NLP parsing engine that scans conversational transcripts to extract and normalize metrics (`sleep_hours`, `mood`, `energy_level`, `stress_level`, `meals`, `water_ml`, `exercise_type`, `exercise_duration_min`, `symptoms`, `medications`, `weight_kg`, and generic `notes`).
2. **Qdrant Vector Storage (`qdrant.js`)**: A simulated high-performance vector database. It hashes search questions and maps entries to 2D vector coordinate clusters based on mood and energy, implementing strict multi-user data isolation.
3. **Lyzr Reasoning Workflow (`lyzr.js`)**: An analytics and correlation engine. It uses Pearson correlation coefficients to verify relations between exercise/sleep/stress/mood, detects hydration/rest anomalies, and answers natural language health queries.

---

## 🚀 Getting Started

### 1. Installation
Install the project server dependencies:
```bash
npm install
```

### 2. Running Locally
Launch the local Vite development server:
```bash
npm run dev
```
Open the output URL (usually `http://localhost:5173`) in your browser.

---

## 📋 Features Walkthrough

### 🎙️ 1. Omi Transcript Parsing
- **Recording Panel**: Type or paste transcripts inside the main textarea.
- **Templates**: Click the quick template buttons (e.g., *Good Sleep & Run*, *Restless & Stressed*) to instantly populate mock transcripts.
- **AI Preview**: Click **Parse Transcript** to view a live, editable form of the extracted metrics. You can correct values before committing them to memory.
- **Warming Confirmation**: Storing a log triggers a friendly 1-2 sentence confirmation summarizing your entry.

### 🧬 2. Qdrant Memory Visualization & Search
- **Scatter Plot**: Stored logs are drawn on an interactive 2D Canvas plot. Hover over individual vectors to inspect coordinates, timestamps, and log snippets.
- **Relevance Search**: Go to the sidebar chat bubble, type a query (e.g., *"how did I sleep when stressed?"*), and watch the Lyzr reasoning module retrieve logs and output correlation responses.
- **Payload Grid**: Scroll down the Qdrant panel to view a full tabular list of all stored payloads.

### 📊 3. Lyzr Trends & Correlation Dashboard
- **Averages Row**: View your aggregate sleep, mood, energy, and hydration averages.
- **Dual Axis SVG Chart**: An interactive chart showing Sleep Hours (teal bars) plotted against Mood levels (indigo line) for your last 10 entries.
- **Pattern Insights**: Lyzr identifies meaningful multi-log trends (e.g. *"On the 4 nights you exercised, your sleep averaged 8.0 hours vs 6.0 hours on rest days..."*).
- **Preliminary Warnings**: If a profile has fewer than 5 entries (such as the fresh *Guest User* profile), Lyzr flags correlations as *"preliminary — based on limited data"*.

### 🔒 4. Privacy & Isolation Settings
- **Active Profile Switcher**: Switch between **Isha Patel** (preloaded with 8 days of history) and **Guest User** (starts completely empty) in the sidebar. This demonstrates strict isolation.
- **Export payloads**: Click **Export Vector Payloads (JSON)** to download a full backup of your stored database points.
- **Data Deletion**: Click **Delete My Data** to completely wipe all logs for the active profile from `localStorage` (opens a safety confirmation `<dialog>`).

---

## ⚠️ Safety Boundary Heuristics

VitaLog is a wellness companion and does not diagnose conditions. If a user logs symptoms suggesting a severe medical concern (e.g., *chest pain*, *difficulty breathing*, *heart palpitations*), the system:
1. Displays a persistent modal alert: *"Safety Health Notice: Please speak with a physician or go to the nearest emergency service..."*
2. Flags chat inquiries matching these symptoms with warning indicators.