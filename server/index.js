import 'dotenv/config';
import express from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  extractAllowedNumbersFromContext,
  validateAskResponse,
  validatePlanResponse,
} from './geminiValidator.js';
import {
  ASK_SYSTEM_INSTRUCTION,
  PLAN_RESPONSE_SCHEMA,
  PLAN_SYSTEM_INSTRUCTION,
} from './prompts.js';

const PORT = Number(process.env.PORT || 3001);
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';

const app = express();
app.use(express.json({ limit: '1mb' }));

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    model: GEMINI_MODEL,
    hasApiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

app.post('/api/plan', async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server.',
      fallbackAvailable: true,
    });
  }

  const context = req.body;
  const recommendations = Array.isArray(context?.recommendations) ? context.recommendations : [];
  const allowedActionIds = recommendations.map((r) => r.id).filter(Boolean);
  if (allowedActionIds.length === 0) {
    return res.status(400).json({ error: 'recommendations list is required.' });
  }

  const allowedNumbers = extractAllowedNumbersFromContext(context);
  let lastReason = 'No valid response received.';
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const retryNote =
      attempt > 1
        ? `\n\nPREVIOUS OUTPUT REJECTED (${lastReason}). Fix this strictly: only use engineActionIds from recommendations and do not output ungrounded numbers.`
        : '';

    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Household, forecast, and deterministic engine data:\n${JSON.stringify(context)}${retryNote}`,
        config: {
          systemInstruction: PLAN_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: PLAN_RESPONSE_SCHEMA,
        },
      });

      const rawText = response.text || '';
      const parsed = JSON.parse(rawText);
      const check = validatePlanResponse(parsed, allowedActionIds, allowedNumbers);

      if (check.valid) {
        return res.json({
          plan: parsed,
          model: GEMINI_MODEL,
          attempts: attempt,
        });
      }
      lastReason = check.reason || 'Validation failed';
    } catch (err) {
      lastReason = err instanceof Error ? err.message : 'Gemini call failed';
    }
  }

  return res.status(502).json({
    error: `Gemini output failed validation after ${maxAttempts} attempts: ${lastReason}`,
    fallbackAvailable: true,
  });
});

app.post('/api/ask', async (req, res) => {
  const ai = getAiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server.',
      fallbackAvailable: true,
    });
  }

  const { question, history = [], context } = req.body ?? {};
  if (typeof question !== 'string' || !question.trim()) {
    return res.status(400).json({ error: 'question is required.' });
  }

  const allowedNumbers = extractAllowedNumbersFromContext(context);
  let lastReason = 'No valid answer received.';
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const retryNote =
      attempt > 1
        ? `\n\nPREVIOUS ANSWER REJECTED (${lastReason}). Do NOT include any numbers outside the supplied JSON context.`
        : '';

    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Context JSON:\n${JSON.stringify(context)}\n\nRecent conversation:\n${JSON.stringify(
          history.slice(-4)
        )}\n\nUser question: ${question.trim()}${retryNote}`,
        config: {
          systemInstruction: ASK_SYSTEM_INSTRUCTION,
        },
      });

      const answer = (response.text || '').trim();
      const check = validateAskResponse(answer, allowedNumbers);
      if (check.valid) {
        return res.json({
          answer,
          model: GEMINI_MODEL,
          attempts: attempt,
        });
      }
      lastReason = check.reason || 'Validation failed';
    } catch (err) {
      lastReason = err instanceof Error ? err.message : 'Gemini call failed';
    }
  }

  return res.status(502).json({
    error: `Gemini response failed grounding validation: ${lastReason}`,
    fallbackAvailable: true,
  });
});

app.listen(PORT, () => {
  console.log(`Saans API proxy listening on http://localhost:${PORT} (model: ${GEMINI_MODEL})`);
});
