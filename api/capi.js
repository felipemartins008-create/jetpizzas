// Vercel Serverless Function — Meta Conversions API (CAPI)
// Configure na Vercel -> Settings -> Environment Variables:
//   META_PIXEL_ID = 1171751062454139
//   META_CAPI_TOKEN = <seu token de acesso da API>

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const pixelId = process.env.META_PIXEL_ID || '1171751062454139';
  const accessToken = process.env.META_CAPI_TOKEN;

  if (!accessToken) {
    return res.status(200).json({ ok: true, skipped: 'META_CAPI_TOKEN not configured' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const {
      event_name,
      event_id,
      event_source_url,
      fbp,
      fbc,
      custom_data = {},
    } = body;

    if (!event_name || !event_id) {
      return res.status(400).json({ error: 'Missing event_name or event_id' });
    }

    const forwarded = req.headers['x-forwarded-for'];
    const clientIp = typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : (req.socket?.remoteAddress || undefined);
    const clientUserAgent = req.headers['user-agent'] || undefined;

    const userData = {};
    if (clientIp) userData.client_ip_address = clientIp;
    if (clientUserAgent) userData.client_user_agent = clientUserAgent;
    if (fbp) userData.fbp = fbp;
    if (fbc) userData.fbc = fbc;

    const payload = {
      data: [
        {
          event_name,
          event_time: Math.floor(Date.now() / 1000),
          event_id,
          event_source_url: event_source_url || 'https://jetpizzas.vercel.app/',
          action_source: 'website',
          user_data: userData,
          custom_data,
        },
      ],
    };

    const metaUrl = `https://graph.facebook.com/v21.0/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`;
    const metaRes = await fetch(metaUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const metaJson = await metaRes.json().catch(() => ({}));
    if (!metaRes.ok) {
      return res.status(502).json({ ok: false, meta_error: metaJson });
    }

    return res.status(200).json({ ok: true, meta: metaJson });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Internal error' });
  }
}
