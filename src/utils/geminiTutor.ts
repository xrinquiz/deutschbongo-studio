import { VocabWord } from '../types/vocab';

export interface AiCoachResponse {
  dialogue: { speaker: string; de: string; bn: string }[];
  usageNuanceBn: string;
}

export async function generateLiveDialogue(apiKey: string, word: VocabWord): Promise<AiCoachResponse> {
  const prompt = `You are a friendly German-Bengali language teacher.
Word: "${word.word}" (${word.en} / ${word.bn}), Level: ${word.level}.
Create a natural, realistic 4-line German real-life mini-dialogue between Person A and Person B using "${word.word}" naturally, plus a concise Bengali tip explaining when & how to use it politely in Germany.
Respond ONLY in valid JSON with this exact shape:
{
  "dialogue": [
    {"speaker": "A", "de": "...", "bn": "..."},
    {"speaker": "B", "de": "...", "bn": "..."},
    {"speaker": "A", "de": "...", "bn": "..."},
    {"speaker": "B", "de": "...", "bn": "..."}
  ],
  "usageNuanceBn": "..."
}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.7 },
      }),
    }
  );
  if (!res.ok) {
    throw new Error(`API error (${res.status})`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Empty response from Gemini');
  return JSON.parse(text) as AiCoachResponse;
}

export async function checkStudentSentence(
  apiKey: string,
  word: VocabWord,
  studentSentence: string
): Promise<{ isCorrect: boolean; correctedDe: string; feedbackBn: string }> {
  const prompt = `You are a supportive German teacher for a Bengali student.
Target vocabulary word: "${word.word}" (${word.en} / ${word.bn}).
Student's German sentence: "${studentSentence}"
Evaluate grammar, word order, article/case, and naturalness. Respond ONLY in valid JSON:
{
  "isCorrect": true/false,
  "correctedDe": "corrected or improved natural German sentence",
  "feedbackBn": "clear, encouraging explanation in Bengali (what was good, and if wrong, why)"
}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.3 },
      }),
    }
  );
  if (!res.ok) throw new Error(`API error (${res.status})`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Empty response from Gemini');
  return JSON.parse(text);
}
