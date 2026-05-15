import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

type Channel = 'email' | 'whatsapp';
type Template = 'preinscription_confirmation' | 'preinscription_accepted' | 'payment_receipt';

interface DispatchPayload {
  channel: Channel;
  template: Template;
  to: string;
  variables: Record<string, string | number | null | undefined>;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

async function dispatchEmail(payload: DispatchPayload) {
  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  if (!resendApiKey) {
    return { ok: true, queued: true, provider: 'resend-missing-key' };
  }

  const subject =
    payload.template === 'preinscription_confirmation'
      ? 'Confirmation de pre-inscription ASTA'
      : payload.template === 'preinscription_accepted'
        ? 'Votre pre-inscription ASTA a ete acceptee'
        : 'Recu de paiement ASTA';

  const html = `<p>Template: ${payload.template}</p><pre>${JSON.stringify(payload.variables, null, 2)}</pre>`;

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: Deno.env.get('NOTIFICATION_FROM_EMAIL') || 'ASTA <no-reply@asta.local>',
      to: [payload.to],
      subject,
      html,
    }),
  });

  if (!response.ok) {
    throw new Error(await response.text());
  }

  return { ok: true, queued: true, provider: 'resend' };
}

async function dispatchWhatsApp(payload: DispatchPayload) {
  const token = Deno.env.get('WHATSAPP_TOKEN');
  const phoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');
  if (!token || !phoneNumberId) {
    return { ok: true, queued: true, provider: 'whatsapp-missing-config' };
  }

  const message = `ASTA (${payload.template})\n${JSON.stringify(payload.variables)}`;

  const response = await fetch(`https://graph.facebook.com/v20.0/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: payload.to.replace(/\D/g, ''),
      type: 'text',
      text: { body: message },
    }),
  });

  if (!response.ok) {
    throw new Error(await response.text());
  }

  return { ok: true, queued: true, provider: 'meta-whatsapp' };
}

serve(async (request) => {
  if (request.method !== 'POST') {
    return json({ ok: false, error: 'Method not allowed' }, 405);
  }

  try {
    const payload = (await request.json()) as DispatchPayload;
    if (!payload?.channel || !payload?.template || !payload?.to) {
      return json({ ok: false, error: 'Invalid payload' }, 400);
    }

    const result = payload.channel === 'email' ? await dispatchEmail(payload) : await dispatchWhatsApp(payload);
    return json(result, 202);
  } catch (error) {
    return json({ ok: false, error: String(error) }, 500);
  }
});

