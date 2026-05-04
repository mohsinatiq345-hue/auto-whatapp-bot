import express from "express";
import { createServer as createViteServer } from "vite";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Helper to read knowledge base
  const getKnowledge = () => {
    const knowledgePath = path.join(__dirname, "data.txt");
    if (fs.existsSync(knowledgePath)) {
      return fs.readFileSync(knowledgePath, "utf-8");
    }
    return "No knowledge base found.";
  };

  // Helper to read/write config
  const getConfig = () => {
    const configPath = path.join(__dirname, "config.json");
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, "utf-8"));
    }
    return {};
  };

  const saveConfig = (config: any) => {
    const configPath = path.join(__dirname, "config.json");
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
  };

  // API Route: Get Knowledge Base
  app.get("/api/knowledge", (req, res) => {
    try {
      const content = getKnowledge();
      res.json({ content });
    } catch (error) {
      res.status(500).json({ error: "Failed to read knowledge base" });
    }
  });

  // API Route: Update Knowledge Base
  app.post("/api/knowledge", (req, res) => {
    try {
      const { content } = req.body;
      const knowledgePath = path.join(__dirname, "data.txt");
      fs.writeFileSync(knowledgePath, content);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to save knowledge base" });
    }
  });

  // API Route: Get/Set Config
  app.get("/api/config", (req, res) => res.json(getConfig()));
  app.post("/api/config", (req, res) => {
    try {
      saveConfig(req.body);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to save config" });
    }
  });

  // --- WHATSAPP WEBHOOK HANDLERS ---

  // 1. Verification (GET)
  app.get("/api/whatsapp/webhook", (req, res) => {
    const config = getConfig();
    const verifyToken = config.WHATSAPP_VERIFY_TOKEN || process.env.WHATSAPP_VERIFY_TOKEN;
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];

    if (mode === "subscribe" && token === verifyToken) {
      console.log("WhatsApp Webhook Verified");
      res.status(200).send(challenge);
    } else {
      res.sendStatus(403);
    }
  });

  // 2. Incoming Messages (POST)
  app.post("/api/whatsapp/webhook", async (req, res) => {
    try {
      const body = req.body;
      const config = getConfig();

      if (body.object === "whatsapp_business_account") {
        if (
          body.entry &&
          body.entry[0].changes &&
          body.entry[0].changes[0].value.messages &&
          body.entry[0].changes[0].value.messages[0]
        ) {
          const phoneId = body.entry[0].changes[0].value.metadata.phone_number_id;
          const from = body.entry[0].changes[0].value.messages[0].from;
          const msgBody = body.entry[0].changes[0].value.messages[0].text?.body;

          if (msgBody) {
            const knowledge = getKnowledge();
            const systemInstruction = `
              You are a helpful customer support AI. 
              Knowledge Base: ${knowledge}
              Reply concisely in Urdu or English as requested.
            `;

            const model = ai.getGenerativeModel({ 
              model: "gemini-3-flash-preview",
              systemInstruction
            });
            const result = await model.generateContent(msgBody);
            const responseText = result.response.text();

            const accessToken = config.WHATSAPP_ACCESS_TOKEN || process.env.WHATSAPP_ACCESS_TOKEN;
            if (accessToken) {
              await fetch(`https://graph.facebook.com/v17.0/${phoneId}/messages`, {
                method: "POST",
                headers: {
                  "Authorization": `Bearer ${accessToken}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  messaging_product: "whatsapp",
                  to: from,
                  text: { body: responseText },
                }),
              });
            }
          }
        }
        res.sendStatus(200);
      } else {
        res.sendStatus(404);
      }
    } catch (error) {
      console.error("WhatsApp Webhook Error:", error);
      res.sendStatus(500);
    }
  });

  // --- END WHATSAPP HANDLERS ---

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
