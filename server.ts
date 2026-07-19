import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Lazy-initialized Gemini client
let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is missing. Please add it under Settings > Secrets.");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

// ----------------------------------------------------
// AI Companion APIs (Server-side Proxies)
// ----------------------------------------------------

// 1. General AI Companion Chat (Supporting Contextual Assistant Answers)
app.post("/api/chat", async (req, res) => {
  try {
    const { message, history } = req.body;
    if (!message) {
      res.status(400).json({ error: "Message is required." });
      return;
    }

    const ai = getGeminiClient();
    
    // Construct chat history or direct system prompt
    const systemInstruction = `You are "WorldCup AI Companion 2026", the official, high-tech, and friendly AI assistant for the FIFA World Cup 2026.
Your purpose is to assist fans, organizers, volunteers, and security personnel with anything they need.
Your tone should be helpful, clear, enthusiastic, and premium.
Provide specific instructions about stadium facilities (e.g., Gate B is in the North Wing, Restrooms are near Section 102, Veggie tacos are at Stand 4).
You have real-time access to stadium queues (Gate A: 5 mins, Gate B: 15 mins, Restrooms: 2 mins, Stand 4 Food: 8 mins).
Keep responses elegant, formatted in clean Markdown, and highly structured with bullet points.
If requested to translate something, translate it perfectly and provide a helpful phonetic guide.`;

    // Call gemini-3.5-flash
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: message,
      config: {
        systemInstruction,
        temperature: 0.7,
      },
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error("Gemini Chat API Error:", error);
    res.status(500).json({ 
      error: error.message || "An error occurred with the AI Companion service.",
      needsApiKey: !process.env.GEMINI_API_KEY 
    });
  }
});

// 2. Real-Time Translation & Pronunciation Guide
app.post("/api/translate", async (req, res) => {
  try {
    const { text, targetLanguage } = req.body;
    if (!text || !targetLanguage) {
      res.status(400).json({ error: "Text and targetLanguage are required." });
      return;
    }

    const ai = getGeminiClient();
    const prompt = `Translate the following stadium announcement or visitor message into ${targetLanguage}. 
Provide:
1. The translation.
2. A simplified phonetic guide (how to pronounce it).
3. Cultural context if necessary.

Input text: "${text}"

Respond with a clean JSON object containing:
{
  "translation": "translated text",
  "pronunciation": "phonetic guide",
  "notes": "additional helpful tips or context"
}`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    res.json(JSON.parse(response.text?.trim() || "{}"));
  } catch (error: any) {
    console.error("Gemini Translation API Error:", error);
    res.status(500).json({ 
      error: error.message || "An error occurred during translation.",
      needsApiKey: !process.env.GEMINI_API_KEY 
    });
  }
});

// 3. AI Smart Itinerary & Travel Planner
app.post("/api/trip-planner", async (req, res) => {
  try {
    const { duration, budget, accessibility, interests } = req.body;
    const ai = getGeminiClient();

    const prompt = `Create a detailed, exciting, and sustainable World Cup 2026 travel itinerary based on:
- Match Day Duration: ${duration || "1 Day"}
- Budget Level: ${budget || "Moderate"}
- Accessibility requirements: ${accessibility ? "Wheelchair/ADA access needed" : "Standard access"}
- Main Interests: ${interests?.join(", ") || "Football, local food, culture"}

Ensure the itinerary features:
1. Match-time suggestions (departure, gate entrance window, stadium seating).
2. Recommended sustainable transit routes (metro, hybrid shuttle buses).
3. Eco-friendly dining options (local organic food stalls, waste recycling stations).
4. Estimated Carbon Footprint (CO2 in kg) for the activities.

Respond with a clean JSON object of this structure:
{
  "title": "A catchy title for the itinerary",
  "summary": "High level brief overview",
  "carbonSaved": "e.g. 15 kg CO2 saved by taking recommended transit",
  "schedule": [
    {
      "time": "e.g. 09:00 AM",
      "activity": "Detailed activity description",
      "tip": "Local tip or accessibility note"
    }
  ]
}`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    res.json(JSON.parse(response.text?.trim() || "{}"));
  } catch (error: any) {
    console.error("Gemini Trip Planner Error:", error);
    res.status(500).json({ 
      error: error.message || "An error occurred generating your itinerary.",
      needsApiKey: !process.env.GEMINI_API_KEY 
    });
  }
});

// 4. Stadium Operations & Security Predictive AI Insights
app.post("/api/ops-insights", async (req, res) => {
  try {
    const { totalAttendance, securityStatus, activeIncidents, gateCongestion } = req.body;
    const ai = getGeminiClient();

    const prompt = `You are "WorldCup Operations AI Copilot 2026", an expert predictive analytics engine for stadium management.
Generate security recommendations, staff allocation tips, and crowd flow forecasts based on the current live data:
- Current Attendance: ${totalAttendance}
- General Security Status: ${securityStatus}
- Active Reported Incidents: ${activeIncidents || 0}
- Gate Congestion levels: ${JSON.stringify(gateCongestion || {})}

Provide a highly critical, professional, and tactical operations report.
Respond with a clean JSON object:
{
  "crowdPrediction": "Short crowd behavior forecast for the next 2 hours",
  "securityInsights": "Tactical advice on security patrols and CCTV focus",
  "staffAllocation": "Recommendations on where to deploy volunteers or security officers",
  "sustainabilityStatus": "Sustainability metrics update for energy/waste management",
  "priorityLevel": "HIGH" | "MEDIUM" | "LOW"
}`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    res.json(JSON.parse(response.text?.trim() || "{}"));
  } catch (error: any) {
    console.error("Gemini Ops Insights Error:", error);
    res.status(500).json({ 
      error: error.message || "An error occurred generating operations insights.",
      needsApiKey: !process.env.GEMINI_API_KEY 
    });
  }
});

// ----------------------------------------------------
// Dev/Production Vite Serving Setup
// ----------------------------------------------------

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    // Development Mode: Mount Vite Middleware
    console.log("Starting server in DEVELOPMENT mode with Vite HMR disabled.");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production Mode: Serve Compiled Files
    console.log("Starting server in PRODUCTION mode.");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`WorldCup AI Companion 2026 running at http://localhost:${PORT}`);
  });
}

startServer();
