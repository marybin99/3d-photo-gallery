import { createClient } from 'npm:@supabase/supabase-js@2.57.0';
import { createGuestbookHandler } from '../guestbook-submit/handler.ts';

const serviceKey = Deno.env.get('GUESTBOOK_SECRET_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const url = Deno.env.get('SUPABASE_URL') || '';
const handler = createGuestbookHandler(
  {
    submission: 'wish',
    origins: (Deno.env.get('GUESTBOOK_ALLOWED_ORIGINS') || '').split(/[,\r\n]+/),
    rateSecret: Deno.env.get('GUESTBOOK_RATE_SECRET') || serviceKey,
    turnstileSecret: Deno.env.get('TURNSTILE_SECRET_KEY'),
  },
  async (input) => {
    if (!url || !serviceKey) throw new Error('Wish configuration missing');
    const client = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data, error } = await client.rpc('submit_gallery_wish', {
      p_nickname: input.nickname,
      p_message: input.message,
      p_rate_key: input.rateKey,
      p_request_id: input.requestId,
    });
    if (error) throw new Error(error.message);
    return data?.[0] ?? null;
  },
);

Deno.serve(handler);
