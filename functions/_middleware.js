// Cloudflare Pages Function — Hardened Dynamic Open Graph Embeds + Instant Redirect to s.sni.org.in
// 1. Link preview bots receive sanitized dynamic og:title, og:description & og:image.
// 2. Real human visitors tapping shared links on *.pages.dev are safely redirected to https://s.sni.org.in/...

const FIRESTORE_DOC_URL =
  'https://firestore.googleapis.com/v1/projects/sni-org-in/databases/(default)/documents/survey_attendance_data/aurasurvey_pro_state';

const ALLOWED_ORIGIN = 'https://s.sni.org.in';
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,80}$/;

const BOT_UA_REGEX =
  /whatsapp|telegram|facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|discordbot|applebot|imessage|embedly|skypeuripreview|pinterest|vkshare|googlebot|bingbot|duckduckbot|preview/i;

const SECURITY_HEADERS = {
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'X-XSS-Protection': '0'
};

function applySecurityHeaders(response) {
  const newHeaders = new Headers(response.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    if (!newHeaders.has(k)) newHeaders.set(k, v);
  }
  // Never emit wildcard CORS on HTML / app responses
  if (newHeaders.get('access-control-allow-origin') === '*') {
    newHeaders.delete('access-control-allow-origin');
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: newHeaders
  });
}

function cleanText(str, maxLen = 180) {
  return String(str || '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function extractString(field) {
  return field && typeof field.stringValue === 'string' ? cleanText(field.stringValue) : '';
}

function findItemMeta(docJson, surveyId, pollId, isResult) {
  const fields = docJson?.fields;
  if (!fields) return null;

  if (surveyId) {
    const arr = fields.surveys?.arrayValue?.values || [];
    for (const entry of arr) {
      const f = entry?.mapValue?.fields;
      if (f && extractString(f.id) === surveyId) {
        const title = extractString(f.title) || 'SNI Survey Pro';
        const desc = extractString(f.description) ||
          (isResult
            ? 'Tap to view shared survey results on SNI Survey Pro.'
            : 'Tap to complete this survey on SNI Survey Pro.');
        return { title: `${title} — SNI Survey Pro`.slice(0, 120), description: desc.slice(0, 200) };
      }
    }
  }

  if (pollId) {
    const arr = fields.polls?.arrayValue?.values || [];
    for (const entry of arr) {
      const f = entry?.mapValue?.fields;
      if (f && extractString(f.id) === pollId) {
        const question = extractString(f.question) || 'Live Poll';
        return {
          title: `${question} — SNI Survey Pro`.slice(0, 120),
          description: isResult
            ? 'Tap to view live poll results on SNI Survey Pro.'
            : 'Tap to cast your live vote on SNI Survey Pro.'
        };
      }
    }
  }

  return null;
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const rawSurvey = url.searchParams.get('survey') || url.searchParams.get('result') || '';
  const rawPoll = url.searchParams.get('poll') || url.searchParams.get('poll_result') || '';
  const isResult = url.searchParams.has('result') || url.searchParams.has('poll_result');

  // Strict ID validation (blocks injection, CRLF, and malformed query flooding)
  const surveyId = SAFE_ID_REGEX.test(rawSurvey) ? rawSurvey : '';
  const pollId = SAFE_ID_REGEX.test(rawPoll) ? rawPoll : '';
  const hasShareParam = Boolean(surveyId || pollId);

  const ua = context.request.headers.get('user-agent') || '';
  const isBot = BOT_UA_REGEX.test(ua);

  // Real human user opening a shared link on *.pages.dev -> safe redirect to canonical origin only
  if (hasShareParam && !isBot && url.hostname.endsWith('.pages.dev')) {
    const safeParams = new URLSearchParams();
    for (const key of ['survey', 'result', 'poll', 'poll_result', 'u']) {
      const val = url.searchParams.get(key);
      if (!val) continue;
      if (key === 'u') safeParams.set('u', cleanText(val, 120));
      else if (SAFE_ID_REGEX.test(val)) safeParams.set(key, val);
    }
    return new Response(null, {
      status: 302,
      headers: {
        Location: `${ALLOWED_ORIGIN}/?${safeParams.toString()}`,
        ...SECURITY_HEADERS
      }
    });
  }

  const response = await context.next();
  if (!hasShareParam) return applySecurityHeaders(response);

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) return applySecurityHeaders(response);

  try {
    const fsRes = await fetch(FIRESTORE_DOC_URL, { cf: { cacheTtl: 30, cacheEverything: true } });
    if (!fsRes.ok) return applySecurityHeaders(response);
    const docJson = await fsRes.json();
    const meta = findItemMeta(docJson, surveyId, pollId, isResult);
    if (!meta) return applySecurityHeaders(response);

    const canonicalUrl = `${ALLOWED_ORIGIN}/${surveyId ? `?${isResult ? 'result' : 'survey'}=${encodeURIComponent(surveyId)}` : `?${isResult ? 'poll_result' : 'poll'}=${encodeURIComponent(pollId)}`}`;

    const transformed = new HTMLRewriter()
      .on('title', { element(el) { el.setInnerContent(meta.title, { html: false }); } })
      .on('meta[property="og:title"]', { element(el) { el.setAttribute('content', meta.title); } })
      .on('meta[property="og:description"]', { element(el) { el.setAttribute('content', meta.description); } })
      .on('meta[property="og:url"]', { element(el) { el.setAttribute('content', canonicalUrl); } })
      .on('meta[name="twitter:title"]', { element(el) { el.setAttribute('content', meta.title); } })
      .on('meta[name="twitter:description"]', { element(el) { el.setAttribute('content', meta.description); } })
      .transform(response);

    return applySecurityHeaders(transformed);
  } catch {
    return applySecurityHeaders(response);
  }
}
