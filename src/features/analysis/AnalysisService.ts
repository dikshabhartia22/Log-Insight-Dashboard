import { z } from 'zod';
import type { ErrorGroup, ErrorAnalysis, AISettings } from '@/types/log.types';

// ─── Zod Schema for LLM Response Validation ──────────────────────────────────

export const ErrorAnalysisSchema = z.object({
  description: z.string().min(10),
  impact: z.string().min(5),
  severity: z.enum(['critical', 'high', 'medium', 'low', 'info']),
  rootCause: z.string().min(5),
  solutions: z.array(z.string()).min(1).max(8),
  relatedDocs: z.array(z.string()).optional(),
});

// ─── Prompt Builder ───────────────────────────────────────────────────────────

function buildPrompt(group: ErrorGroup): string {
  const sampleEntries = group.entries.slice(0, 5);
  const sampleLogs = sampleEntries
    .map((e) => `[${e.format}] ${e.raw.slice(0, 200)}`)
    .join('\n');

  return `You are an expert software engineer and site reliability engineer analyzing production log errors.

Analyze the following error group from application logs and provide a structured analysis.

## Error Group Details
- Title: ${group.title}
- Severity: ${group.severity}
- Occurrence Count: ${group.count}
- Affected Files: ${group.sourceFiles.join(', ')}
- Error Pattern Template: ${group.template}

## Sample Log Entries (up to 5)
\`\`\`
${sampleLogs}
\`\`\`

Respond ONLY with a valid JSON object matching this exact schema (no markdown, no explanation outside the JSON):
{
  "description": "Clear, plain-English explanation of what this error means",
  "impact": "What system functionality or users are affected",
  "severity": "critical|high|medium|low|info",
  "rootCause": "Most likely technical root cause based on the log pattern",
  "solutions": ["Step 1: ...", "Step 2: ...", "Step 3: ..."],
  "relatedDocs": ["Optional relevant documentation links"]
}`;
}

// ─── Retry Helper ─────────────────────────────────────────────────────────────

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < maxRetries - 1) {
        await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt)); // exp backoff
      }
    }
  }
  throw lastError!;
}

// ─── Response Parser ──────────────────────────────────────────────────────────

function parseAnalysisResponse(text: string): ErrorAnalysis | null {
  // Strip markdown code fences if present
  const cleaned = text
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();

  // Find JSON object
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) return null;

  try {
    const raw = JSON.parse(cleaned.slice(start, end + 1));
    const result = ErrorAnalysisSchema.safeParse(raw);
    if (!result.success) return null;
    return {
      ...result.data,
      provider: 'gemini', // overridden by caller
      generatedAt: Date.now(),
    } as ErrorAnalysis;
  } catch {
    return null;
  }
}

// ─── Gemini Provider ──────────────────────────────────────────────────────────

async function analyzeWithGemini(
  group: ErrorGroup,
  apiKey: string,
  model: string
): Promise<ErrorAnalysis> {
  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const client = new GoogleGenerativeAI(apiKey);
  const genModel = client.getGenerativeModel({ model: model || 'gemini-1.5-flash' });

  const prompt = buildPrompt(group);
  const result = await genModel.generateContent(prompt);
  const text = result.response.text();

  const analysis = parseAnalysisResponse(text);
  if (!analysis) throw new Error('Failed to parse Gemini response as valid analysis JSON');

  return { ...analysis, provider: 'gemini', generatedAt: Date.now() };
}

// ─── OpenAI Provider ──────────────────────────────────────────────────────────

async function analyzeWithOpenAI(
  group: ErrorGroup,
  apiKey: string,
  model: string
): Promise<ErrorAnalysis> {
  const OpenAI = (await import('openai')).default;
  const client = new OpenAI({ apiKey, dangerouslyAllowBrowser: true });

  const prompt = buildPrompt(group);
  const response = await client.chat.completions.create({
    model: model || 'gpt-4o-mini',
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.3,
    max_tokens: 1000,
  });

  const text = response.choices[0]?.message?.content ?? '';
  const analysis = parseAnalysisResponse(text);
  if (!analysis) throw new Error('Failed to parse OpenAI response as valid analysis JSON');

  return { ...analysis, provider: 'openai', generatedAt: Date.now() };
}

// ─── Proxy Provider ───────────────────────────────────────────────────────────

async function analyzeViaProxy(group: ErrorGroup, settings: AISettings): Promise<ErrorAnalysis> {
  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: settings.provider,
      model: settings.model,
      prompt: buildPrompt(group),
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Proxy error ${response.status}: ${err}`);
  }

  const data = await response.json() as { text: string };
  const analysis = parseAnalysisResponse(data.text);
  if (!analysis) throw new Error('Failed to parse proxy response as valid analysis JSON');

  return { ...analysis, provider: settings.provider, generatedAt: Date.now() };
}

// ─── Main Analysis Service ────────────────────────────────────────────────────

export async function analyzeErrorGroup(
  group: ErrorGroup,
  settings: AISettings
): Promise<ErrorAnalysis> {
  return withRetry(async () => {
    if (settings.useProxy) {
      return analyzeViaProxy(group, settings);
    }

    if (settings.provider === 'gemini') {
      if (!settings.geminiApiKey) throw new Error('Gemini API key not configured');
      return analyzeWithGemini(group, settings.geminiApiKey, settings.model);
    } else {
      if (!settings.openaiApiKey) throw new Error('OpenAI API key not configured');
      return analyzeWithOpenAI(group, settings.openaiApiKey, settings.model);
    }
  });
}

export async function analyzeAllGroups(
  groups: ErrorGroup[],
  settings: AISettings,
  onProgress: (done: number, total: number, groupId: string) => void,
  signal?: AbortSignal
): Promise<Map<string, ErrorAnalysis>> {
  const results = new Map<string, ErrorAnalysis>();

  // Only analyze error/warning groups (skip the info group)
  const toAnalyze = groups.filter((g) => g.severity !== 'info' && g.severity !== 'low');

  for (let i = 0; i < toAnalyze.length; i++) {
    if (signal?.aborted) break;
    const group = toAnalyze[i];
    onProgress(i, toAnalyze.length, group.id);
    try {
      const analysis = await analyzeErrorGroup(group, settings);
      results.set(group.id, analysis);
    } catch (err) {
      console.error(`Analysis failed for group ${group.id}:`, err);
    }
    // Slight delay to avoid rate limiting
    await new Promise((r) => setTimeout(r, 300));
  }

  onProgress(toAnalyze.length, toAnalyze.length, '');
  return results;
}
