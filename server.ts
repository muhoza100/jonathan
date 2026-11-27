import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import express, { Request, Response } from 'express';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseWebConfig {
  apiKey?: string;
  projectId?: string;
}

function loadFirebaseConfig(): FirebaseWebConfig {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      return JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as FirebaseWebConfig;
    }
  } catch {
    // ignore missing/malformed config
  }
  return {};
}

const firebaseConfig = loadFirebaseConfig();

function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === 'ip6-localhost' ||
    host === 'metadata.google.internal' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }

  const ipVersion = net.isIP(host);
  if (ipVersion === 4) {
    const parts = host.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  } else if (ipVersion === 6) {
    if (host === '::1' || host === '::') return true;
    if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80:')) return true;
    if (host.startsWith('::ffff:')) {
      const mappedV4 = host.slice(7);
      return isPrivateOrLocalHostname(mappedV4);
    }
  }
  return false;
}

function validatePublicHttpUrl(raw: string): string | null {
  try {
    const u = new URL((raw || '').trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (u.username || u.password) return null;
    if (!u.hostname || isPrivateOrLocalHostname(u.hostname)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

async function verifyFirebaseBearerToken(authHeader: string | undefined): Promise<{
  ok: boolean;
  status: number;
  error?: string;
  uid?: string;
}> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Sign in required to use Street Smart AI.' };
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 8192) {
    return { ok: false, status: 401, error: 'Invalid authentication token.' };
  }
  if (!firebaseConfig.apiKey) {
    return { ok: false, status: 500, error: 'Firebase authentication config is missing on server.' };
  }

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) {
      return { ok: false, status: 401, error: 'Session expired. Please sign in again.' };
    }
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; emailVerified?: boolean; disabled?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || user.disabled) {
      return { ok: false, status: 401, error: 'Account unavailable. Please sign in again.' };
    }
    if (!user.emailVerified) {
      return { ok: false, status: 403, error: 'Verify your email before using Street Smart AI.' };
    }
    return { ok: true, status: 200, uid: user.localId };
  } catch {
    return { ok: false, status: 503, error: 'Could not verify authentication session.' };
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/ai/street-smart', async (req: Request, res: Response) => {
    const authCheck = await verifyFirebaseBearerToken(req.headers.authorization);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(500).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
      });
      return;
    }

    const mode = req.body?.mode === 'briefing' ? 'briefing' : 'chat';
    const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const location =
      typeof req.body?.location === 'string' ? req.body.location.trim().slice(0, 120) : '';
    const localDate =
      typeof req.body?.localDate === 'string' ? req.body.localDate.trim().slice(0, 60) : '';
    const timeZone =
      typeof req.body?.timeZone === 'string' ? req.body.timeZone.trim().slice(0, 60) : '';

    if (mode === 'chat' && (!rawPrompt || rawPrompt.length > 2000)) {
      res.status(400).json({
        error: 'Enter a question between 1 and 2000 characters.',
      });
      return;
    }

    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
    const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
    if (mode === 'chat') {
      for (const item of rawHistory.slice(-16)) {
        if (!item || typeof item !== 'object') continue;
        const role = item.role === 'assistant' || item.role === 'model' ? 'model' : 'user';
        const text = typeof item.text === 'string' ? item.text.trim().slice(0, 4000) : '';
        if (text) {
          contents.push({ role, parts: [{ text }] });
        }
      }
    }

    const rawUrls = Array.isArray(req.body?.urls) ? req.body.urls : [];
    const validUrls: string[] = [];
    for (const candidate of rawUrls.slice(0, 5)) {
      if (typeof candidate !== 'string') continue;
      const safe = validatePublicHttpUrl(candidate);
      if (safe && !validUrls.includes(safe)) {
        validUrls.push(safe);
      }
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const effectiveDateLabel = localDate || todayIso;

    let currentUserPrompt = rawPrompt;
    if (mode === 'briefing') {
      const areaNote = location
        ? `Location focus: ${location}.`
        : timeZone
          ? `Reader timezone: ${timeZone} (include major regional/global weather highlights since no specific city was given).`
          : 'No specific city was provided, so summarize notable global/national weather systems and advisories.';
      currentUserPrompt = `Generate today's Daily Morning Briefing for ${effectiveDateLabel} (UTC reference ${todayIso}). ${areaNote}
Search live sources for today's weather, major news & newspaper front-page headlines, and key events happening today.${
        validUrls.length ? `\n\nAlso inspect these focus URLs:\n${validUrls.join('\n')}` : ''
      }`;
    } else if (validUrls.length) {
      currentUserPrompt = `${rawPrompt}\n\nFocus sources to inspect:\n${validUrls.join('\n')}`;
    }

    contents.push({ role: 'user', parts: [{ text: currentUserPrompt }] });

    const systemInstruction =
      mode === 'briefing'
        ? `You are Street Smart AI inside AVO. Today's date is ${effectiveDateLabel} (UTC ${todayIso}).
Prepare a crisp, accurate, structured Daily Morning Briefing grounded in live web and newspaper search results.
Use this exact clean structure with section headers:
☀️ DAILY MORNING BRIEFING — ${effectiveDateLabel}

## Weather Snapshot
- Current conditions, high/low outlook, and any notable weather alerts${location ? ` for ${location}` : ' across major regions'}.

## Top News & Newspaper Headlines
- 4 to 6 key headlines from today's major newspapers and wire services (name the outlet and core facts).

## Today's Events & What's Happening
- Key scheduled events, cultural/sports highlights, markets/policy releases, or notable milestones for today's date.

## Street-Smart Takeaway
- 2 practical, sharp bullets on what matters most today.

Never invent facts or weather numbers you didn't verify via search; if a specific local forecast isn't available without a city, state what is known clearly and concisely.`
        : `You are Street Smart AI inside AVO. Today's current UTC date is ${todayIso}.
Your job is to give sharp, practical, verified answers backed by live web search and historical archives — including major newspapers, local papers, wire services, public records, and past editions/archives.
Rules:
1. Always ground both breaking/today's news and historical/past questions using the search tool so dates, names, numbers, and headlines are accurate.
2. Give direct, street-smart clarity: lead with the bottom-line answer, state exact publication dates or historical dates clearly, and separate confirmed facts from rumors or commentary.
3. If the user asks about a past date, newspaper archive, or historical event, search deeply across historical reporting and clearly attribute which newspapers or sources reported what and when.
4. Keep formatting clean and scannable with short paragraphs or bullet points when helpful.`;

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const tools =
        validUrls.length > 0 ? [{ googleSearch: {} }, { urlContext: {} }] : [{ googleSearch: {} }];

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          tools,
        },
      });

      const text = (response.text || '').trim();
      if (!text) {
        res.status(502).json({
          error: 'Street Smart AI returned an empty response. Please rephrase and try again.',
        });
        return;
      }

      const grounding = response.candidates?.[0]?.groundingMetadata;
      const seenUris = new Set<string>();
      const sources: Array<{ title: string; uri: string }> = [];

      for (const chunk of grounding?.groundingChunks || []) {
        const uriRaw = chunk?.web?.uri;
        if (!uriRaw) continue;
        const safeUri = validatePublicHttpUrl(uriRaw);
        if (!safeUri || seenUris.has(safeUri)) continue;
        seenUris.add(safeUri);
        const title = (chunk?.web?.title || safeUri).trim().slice(0, 200);
        sources.push({ title: title || safeUri, uri: safeUri });
        if (sources.length >= 12) break;
      }

      const queries = Array.isArray(grounding?.webSearchQueries)
        ? grounding.webSearchQueries
            .map((q) => (typeof q === 'string' ? q.trim().slice(0, 200) : ''))
            .filter(Boolean)
            .slice(0, 8)
        : [];

      res.json({ text, sources, queries });
    } catch (err) {
      const status =
        typeof (err as { status?: number })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      const msg =
        err instanceof Error ? err.message : 'Street Smart AI request failed.';
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`AVO server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
