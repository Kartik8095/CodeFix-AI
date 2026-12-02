import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';

export const LANGUAGE_DISPLAY_NAMES = {
  python: 'Python',
  java: 'Java',
  c: 'C',
  cpp: 'C++',
  javascript: 'JavaScript',
};

export function formatNumberedCode(code) {
  return code
    .split('\n')
    .map((line, index) => `${index + 1}: ${line}`)
    .join('\n');
}

function mapGeminiError(err) {
  const status = Number(err?.status) || 502;
  const wrapped = new Error(
    status === 429
      ? 'Gemini API rate limit reached. Please wait a moment and try again.'
      : status === 401 || status === 403
        ? 'Gemini API authentication failed. Please verify the backend API key configuration.'
        : status === 503
          ? 'Gemini model is temporarily overloaded. Please retry shortly.'
          : 'Failed to analyze code with Gemini API.'
  );
  wrapped.status = status >= 400 && status < 600 ? status : 502;
  return wrapped;
}

export async function generateStructuredGeminiJson({
  systemInstruction,
  prompt,
  responseSchema,
  temperature = 0.2,
}) {
  if (!env.geminiConfigured) {
    const err = new Error(
      'Gemini API key is not configured on the server. Set GEMINI_API_KEY in backend/.env.'
    );
    err.status = 503;
    throw err;
  }

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });

  let response;
  try {
    response = await ai.models.generateContent({
      model: env.geminiModel,
      contents: prompt,
      config: {
        systemInstruction,
        temperature,
        responseMimeType: 'application/json',
        responseSchema,
      },
    });
  } catch (err) {
    throw mapGeminiError(err);
  }

  const text = response?.text?.trim();
  if (!text) {
    const err = new Error('Gemini returned an empty response.');
    err.status = 502;
    throw err;
  }

  try {
    return {
      data: JSON.parse(text),
      model: env.geminiModel,
    };
  } catch {
    const err = new Error('Gemini returned malformed JSON output.');
    err.status = 502;
    throw err;
  }
}
