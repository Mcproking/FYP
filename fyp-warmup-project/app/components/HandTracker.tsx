"use client"; // Critical: MediaPipe needs browser APIs

import { useEffect, useRef, useState } from "react";
import { HandLandmarker, FilesetResolver, DrawingUtils } from "@mediapipe/tasks-vision";

const DETECTION_ENDPOINTS = [
  { label: "Finger Spread", path: "/api/finger-spread" },
  { label: "Grip Squeeze", path: "/api/grip-squeeze" },
  { label: "Reverse Prayer", path: "/api/reverse-prayer" },
  { label: "Wrist Extensor", path: "/api/wrist-extensor" },
  { label: "Wrist Flexor", path: "/api/wrist-flexor" },
];

const DEFAULT_USER_ID = "anonymous";

export default function HandTracker() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeEndpointRef = useRef<string | null>(null);
  const isSendingRef = useRef(false);
  const lastSendTimeRef = useRef(0);
  const [activeEndpoint, setActiveEndpoint] = useState<string | null>(null);

  useEffect(() => {
    let handLandmarker: HandLandmarker;
    let animationFrameId: number;

    const setupMediaPipe = async () => {
      // 1. Initialize the WASM runtime
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm" 
        // 💡 Try a specific version like 0.10.0 instead of @latest
      );

      // 2. Create the Hand Landmarker
      handLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: `/models/hand_landmarker.task`,
          delegate: "GPU",
        },
        runningMode: "VIDEO",
        numHands: 2,
      });

      startCamera();
    };

    const startCamera = async () => {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.addEventListener("loadeddata", predictWebcam);
        }
      }
    };

    const predictWebcam = async () => {
      const canvasElement = canvasRef.current;
      const videoElement = videoRef.current;
      

      if (canvasElement && videoElement && handLandmarker) {
        const canvasCtx = canvasElement.getContext("2d");
        const drawingUtils = new DrawingUtils(canvasCtx!);

        // Ensure canvas matches video size
        canvasElement.width = videoElement.videoWidth;
        canvasElement.height = videoElement.videoHeight;

        const startTimeMs = performance.now();
        const results = handLandmarker.detectForVideo(videoElement, startTimeMs);

        canvasCtx!.save();
        canvasCtx!.clearRect(0, 0, canvasElement.width, canvasElement.height);

        if (results.landmarks && results.landmarks.length > 0) {

          for (const landmarks of results.landmarks) {
            // Draw the dots (Landmarks)
            drawingUtils.drawLandmarks(landmarks, {
              color: "#FF0000",
              lineWidth: 1,
            });
            
            // Draw the lines (Connections)
            drawingUtils.drawConnectors(landmarks, HandLandmarker.HAND_CONNECTIONS, {
              color: "#00FF00",
              lineWidth: 5,
            });
          }

          const selectedEndpoint = activeEndpointRef.current;
          const now = performance.now();
          const sendIntervalMs = 1000 / 6;

          if (
            selectedEndpoint &&
            !isSendingRef.current &&
            now - lastSendTimeRef.current >= sendIntervalMs
          ) {
            // send the full landmarks array (results.landmarks is an array of hands)
            lastSendTimeRef.current = now;
            isSendingRef.current = true;
            void sendLandmarksToBackend(selectedEndpoint, results.landmarks).finally(() => {
              isSendingRef.current = false;
            });
          }
        }
        canvasCtx!.restore();
      }
      animationFrameId = requestAnimationFrame(predictWebcam);
    };

    setupMediaPipe();

    return () => {
      // Cleanup to prevent memory leaks
      cancelAnimationFrame(animationFrameId);
      handLandmarker?.close();
    };
  }, []);

  const sendLandmarksToBackend = async (endpoint: string, landmarks: any) => {
    if (!landmarks) {
      console.warn(`No hand landmarks available for ${endpoint}.`);
      return;
    }

    const isReverse = endpoint.includes("reverse-prayer");

    let payload: any;

    if (isReverse) {
      // Expect two hands for reverse prayer
      if (!Array.isArray(landmarks) || landmarks.length < 2) {
        console.warn(`Reverse prayer requires two hands; skipping send to ${endpoint}.`);
        return;
      }

      payload = {
        user_id: DEFAULT_USER_ID,
        timestamp: Date.now() / 1000,
        hand1: landmarks[0].map((p: any) => ({ x: p.x, y: p.y, z: p.z })),
        hand2: landmarks[1].map((p: any) => ({ x: p.x, y: p.y, z: p.z })),
      };
    } else {
      // Single-hand endpoints: use first detected hand if an array of hands was passed
      const handPoints = Array.isArray(landmarks) && Array.isArray(landmarks[0]) ? landmarks[0] : landmarks;

      if (!handPoints || handPoints.length === 0) {
        console.warn(`No hand landmarks available for ${endpoint}.`);
        return;
      }

      payload = {
        user_id: DEFAULT_USER_ID,
        timestamp: Date.now() / 1000,
        landmarks: handPoints.map((point: any) => ({ x: point.x, y: point.y, z: point.z })),
      };
    }

    try {
      const response = await fetch(`http://localhost:8000${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const contentType = response.headers.get("content-type") ?? "";
      const responseBody = contentType.includes("application/json")
        ? await response.json()
        : await response.text();

      console.log(`Response from ${endpoint}:`, responseBody);
    } catch (error) {
      console.error(`Error sending data to ${endpoint}:`, error);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        {DETECTION_ENDPOINTS.map(({ label, path }) => (
          <button
            key={path}
            type="button"
            onClick={() => {
              activeEndpointRef.current = path;
              setActiveEndpoint(path);
            }}
            className={`rounded-lg border px-4 py-2 text-sm font-medium transition ${
              activeEndpoint === path
                ? "border-black bg-black text-white"
                : "border-black bg-white text-black hover:bg-black hover:text-white"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="relative">
        <video ref={videoRef} autoPlay playsInline className="rounded-lg" />
        <canvas ref={canvasRef} className="absolute top-0 left-0 w-full h-full" />
      </div>
    </div>
  );
}