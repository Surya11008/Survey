// Cloudflare Pages Function — Dynamic Open Graph Embeds + Instant Redirect to s.sni.org.in
// 1. Link preview bots (WhatsApp, Telegram, Facebook, iMessage, etc.) receive dynamic og:title, og:description & og:image.
// 2. Real human visitors tapping the shared link on sni-survey-pro.pages.dev are instantly redirected to https://s.sni.org.in/...

const FIRESTORE_DOC_URL =
  'https://firestore.googleapis.com/v1/projects/sni-org-in/databases/(default)/documents/survey_attendance_data/aurasurvey_pro_state';

const BOT_UA_REGEX =
  /whatsapp|telegram|facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|discordbot|applebot|imessage|embedly|skypeuripreview|pinterest|vkshare|googlebot|bingbot|duckduckbot|preview/i;

function extractString(field) {
  return field && typeof field.stringValue === 'string' ? field.stringValue : '';
}

function findItemMeta(docJson, params) {
  const fields = docJson?.fields;
  if (!fields) return null;

  const surveyId = params.get('survey') || params.get('result');
  const pollId = params.get('poll') || params.get('poll_result');

  if (surveyId) {
    const arr = fields.surveys?.arrayValue?.values || [];
    for (const entry of arr) {
      const f = entry?.mapValue?.fields;
      if (f && extractString(f.id) === surveyId) {
        const title = extractString(f.title).trim() || 'SNI Survey Pro';
        const desc = extractString(f.description).trim() ||
          (params.get('result') ? 'Tap to view shared survey results on SNI Survey Pro.' : 'Tap to complete this survey on SNI Survey Pro.');
        return {
          title: `${title} — SNI Survey Pro`,
          description: desc
        };
      }
    }
  }

  if (pollId) {
    const arr = fields.polls?.arrayValue?.values || [];
    for (const entry of arr) {
      const f = entry?.mapValue?.fields;
      if (f && extractString(f.id) === pollId) {
        const question = extractString(f.question).trim() || 'Live Poll';
        return {
          title: `${question} — SNI Survey Pro`,
          description: params.get('poll_result')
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
  const hasShareParam =
    url.searchParams.has('survey') ||
    url.searchParams.has('poll') ||
    url.searchParams.has('result') ||
    url.searchParams.has('poll_result');

  const ua = context.request.headers.get('user-agent') || '';
  const isBot = BOT_UA_REGEX.test(ua);

  // Real human user opening a shared link on pages.dev -> instant redirect to main s.sni.org.in domain
  if (hasShareParam && !isBot && url.hostname.endsWith('.pages.dev')) {
    return Response.redirect(`https://s.sni.org.in/${url.search}`, 302);
  }

  const response = await context.next();
  if (!hasShareParam) return response;

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) return response;

  try {
    const fsRes = await fetch(FIRESTORE_DOC_URL, { cf: { cacheTtl: 15, cacheEverything: true } });
    if (!fsRes.ok) return response;
    const docJson = await fsRes.json();
    const meta = findItemMeta(docJson, url.searchParams);
    if (!meta) return response;

    return new HTMLRewriter()
      .on('title', {
        element(el) {
          el.setInnerContent(meta.title);
        }
      })
      .on('meta[property="og:title"]', {
        element(el) {
          el.setAttribute('content', meta.title);
        }
      })
      .on('meta[property="og:description"]', {
        element(el) {
          el.setAttribute('content', meta.description);
        }
      })
      .on('meta[property="og:url"]', {
        element(el) {
          el.setAttribute('content', url.toString());
        }
      })
      .on('meta[name="twitter:title"]', {
        element(el) {
          el.setAttribute('content', meta.title);
        }
      })
      .on('meta[name="twitter:description"]', {
        element(el) {
          el.setAttribute('content', meta.description);
        }
      })
      .transform(response);
  } catch {
    return response;
  }
}
