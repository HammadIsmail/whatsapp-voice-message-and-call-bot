import { createServer } from "node:http";
import next from "next";
import { Server } from "socket.io";
import { io as connectToUplift } from "socket.io-client";
import { v2 as cloudinary } from "cloudinary";

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "localhost";
const port = Number.parseInt(process.env.PORT || "3000", 10);
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

await app.prepare();

const httpServer = createServer((request, response) => handle(request, response));
const browserServer = new Server(httpServer, {
  path: "/voice-agent/socket.io",
  maxHttpBufferSize: 1e6,
});

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

function uploadRecording(chunks) {
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    return Promise.resolve(null);
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { resource_type: "video", folder: "urdu-voice-agent/conversations", format: "mp3" },
      (error, result) => error || !result ? reject(error || new Error("Cloudinary upload failed")) : resolve(result),
    );
    stream.end(Buffer.concat(chunks));
  });
}

browserServer.on("connection", (browser) => {
  let activeRequestId = null;
  const recordings = new Map();

  if (!process.env.UPLIFT_API_KEY) {
    browser.emit("agent_error", { message: "UPLIFT_API_KEY is not configured on the server." });
    return;
  }

  const uplift = connectToUplift("wss://api.upliftai.org/text-to-speech/multi-stream", {
    auth: { token: process.env.UPLIFT_API_KEY },
    transports: ["websocket"],
    reconnection: true,
    reconnectionAttempts: 6,
    reconnectionDelay: 500,
    reconnectionDelayMax: 8000,
  });

  uplift.on("connect", () => browser.emit("agent_status", { state: "connected" }));
  uplift.on("disconnect", () => browser.emit("agent_status", { state: "reconnecting" }));
  uplift.on("connect_error", (error) => browser.emit("agent_error", { message: error.message }));

  uplift.on("message", async (message) => {
    const requestId = message.requestId;
    if (message.type === "ready") {
      browser.emit("agent_status", { state: "ready", sessionId: message.sessionId });
      return;
    }
    if (!requestId) return;

    if (message.type === "audio_start") {
      recordings.set(requestId, []);
      browser.emit("audio_start", { requestId });
    } else if (message.type === "audio") {
      const chunk = Buffer.from(message.audio, "base64");
      recordings.get(requestId)?.push(chunk);
      browser.emit("audio_chunk", { requestId, audio: message.audio });
    } else if (message.type === "audio_end") {
      const chunks = recordings.get(requestId) || [];
      browser.emit("audio_end", { requestId });
      recordings.delete(requestId);
      if (activeRequestId === requestId) activeRequestId = null;

      try {
        const stored = await uploadRecording(chunks);
        browser.emit("recording_stored", {
          requestId,
          audioUrl: stored?.secure_url || null,
          publicId: stored?.public_id || null,
        });
      } catch (error) {
        browser.emit("storage_error", { requestId, message: error instanceof Error ? error.message : "Upload failed" });
      }
    } else if (message.type === "error") {
      recordings.delete(requestId);
      if (activeRequestId === requestId) activeRequestId = null;
      browser.emit("agent_error", { requestId, message: message.message || "Uplift synthesis failed." });
    }
  });

  browser.on("synthesize", ({ requestId, text, voiceId }) => {
    const cleanText = typeof text === "string" ? text.trim() : "";
    const cleanVoiceId = typeof voiceId === "string" ? voiceId.trim() : "";
    if (!requestId || !cleanText || cleanText.length > 500 || !/^(?:[a-z0-9-]{2,50}|v_[a-z0-9]{8})$/.test(cleanVoiceId)) {
      browser.emit("agent_error", { requestId, message: "Invalid synthesis request." });
      return;
    }

    if (activeRequestId) {
      uplift.emit("cancel", { type: "cancel", requestId: activeRequestId });
      recordings.delete(activeRequestId);
      browser.emit("audio_cancelled", { requestId: activeRequestId });
    }
    activeRequestId = requestId;
    uplift.emit("synthesize", {
      type: "synthesize",
      requestId,
      text: cleanText,
      voiceId: cleanVoiceId,
      outputFormat: "MP3_22050_32",
    });
  });

  browser.on("cancel", ({ requestId }) => {
    if (!requestId) return;
    uplift.emit("cancel", { type: "cancel", requestId });
    recordings.delete(requestId);
    if (activeRequestId === requestId) activeRequestId = null;
  });

  browser.on("disconnect", () => {
    if (activeRequestId) uplift.emit("cancel", { type: "cancel", requestId: activeRequestId });
    uplift.disconnect();
    recordings.clear();
  });
});

httpServer.listen(port, hostname, () => {
  console.log(`> Awaaz conversational agent ready at http://${hostname}:${port}`);
});
