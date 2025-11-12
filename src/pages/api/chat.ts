import type { APIRoute } from "astro";
import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = import.meta.env.GOOGLE_GEMINI_API_KEY;
const MODEL_ID = "gemini-1.5-flash";   // 👈 AQUÍ EL CAMBIO

const genAI = new GoogleGenerativeAI(apiKey);
const model = genAI.getGenerativeModel({ model: MODEL_ID });

export const POST: APIRoute = async ({ request }) => {
  try {
    const { message } = await request.json();

    if (!message || typeof message !== "string") {
      return new Response(
        JSON.stringify({ reply: "Mensaje inválido." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const result = await model.generateContent(message);
    const response = await result.response;
    const text = response.text();

    return new Response(
      JSON.stringify({
        reply: text || "No recibí respuesta del modelo.",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("Error (Gemini):", err?.response?.data || err);

    return new Response(
      JSON.stringify({
        reply:
          "Hubo un problema al contactar con el asistente. Intenta más tarde.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
