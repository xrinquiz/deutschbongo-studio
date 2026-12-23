function splitGermanChunks(text, maxLen = 175) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const chunks = [];
  const sentences = clean.split(/(?<=[.!?])\s+/);
  let current = '';

  for (const s of sentences) {
    if ((current ? current + ' ' : '') + s <= maxLen && (current.length + s.length + 1) <= maxLen) {
      current = current ? `${current} ${s}` : s;
    } else {
      if (current) {
        chunks.push(current);
        current = '';
      }
      if (s.length <= maxLen) {
        current = s;
      } else {
        // Split long sentence by words
        const words = s.split(' ');
        for (const w of words) {
          if (current.length + w.length + 1 <= maxLen) {
            current = current ? `${current} ${w}` : w;
          } else {
            if (current) chunks.push(current);
            current = w.slice(0, maxLen);
          }
        }
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export async function fetchGermanTtsBuffer(text) {
  const chunks = splitGermanChunks(text, 175);
  if (!chunks.length) return Buffer.alloc(0);

  const buffers = [];
  for (const chunk of chunks) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=de&client=tw-ob&q=${encodeURIComponent(chunk)}`;
    const upstream = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Referer: 'https://translate.google.com/',
      },
    });
    if (!upstream.ok) {
      throw new Error(`TTS upstream error: ${upstream.status}`);
    }
    const arr = await upstream.arrayBuffer();
    buffers.push(Buffer.from(arr));
  }
  return Buffer.concat(buffers);
}

export default async function handler(req, res) {
  try {
    const text = typeof req.query?.text === 'string' ? req.query.text : '';
    const trimmed = text.trim().slice(0, 600);
    if (!trimmed) {
      res.status(400).json({ error: 'Missing text parameter' });
      return;
    }

    const audioBuf = await fetchGermanTtsBuffer(trimmed);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
    res.status(200).send(audioBuf);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'TTS failed' });
  }
}
