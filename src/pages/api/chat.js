// src/pages/api/chat.js

export async function POST({ request }) {
  try {
    const { message } = await request.json();

    const apiKey = import.meta.env.GEMINI_API_KEY;

    if (!apiKey) {
      return new Response(
        JSON.stringify({
          reply:
            "No hay API key de Gemini configurada. Pide al administrador que configure GEMINI_API_KEY en el servidor.",
        }),
        {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // 🧠 Llamada a la API de Gemini
    const url =
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=" +
      apiKey;

    // Instrucción de sistema + mensaje del usuario en un solo texto
    const prompt =
      "Eres un asistente virtual de la Prefectura de Chimborazo. " +
      "Respondes SIEMPRE en español, de forma clara, breve y respetuosa. " +
      "Si no conoces un dato, dilo con honestidad.\n\n" +
      "Pregunta del usuario: " +
      message;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Error Gemini:", errorText);

      return new Response(
        JSON.stringify({
          reply:
            "Hubo un problema al conectar con el asistente (Gemini). Intenta más tarde.",
        }),
        {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    const data = await response.json();

    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "No tengo una respuesta en este momento.";

    return new Response(JSON.stringify({ reply }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Error en /api/chat (Gemini):", err);
    return new Response(
      JSON.stringify({
        reply:
          "Ocurrió un error en el servidor al procesar tu mensaje. Intenta de nuevo.",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}
