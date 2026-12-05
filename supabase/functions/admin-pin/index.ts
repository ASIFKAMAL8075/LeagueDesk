import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json',
    },
  });
}

function readSessionId(token: string): string | null {
  const encodedPayload = token.split('.')[1];
  if (!encodedPayload) return null;

  try {
    const payload = JSON.parse(
      atob(encodedPayload.replace(/-/g, '+').replace(/_/g, '/'))
    ) as { session_id?: unknown };
    return typeof payload.session_id === 'string' ? payload.session_id : null;
  } catch {
    return null;
  }
}

function matchesPin(candidate: unknown, expected: string): boolean {
  const submitted = typeof candidate === 'string' ? candidate : '';
  let difference = submitted.length ^ 4;

  for (let index = 0; index < 4; index += 1) {
    difference |= (submitted.charCodeAt(index) || 0) ^ expected.charCodeAt(index);
  }

  return difference === 0;
}

async function hashClientIp(request: Request, secret: string): Promise<string> {
  const forwardedIp = request.headers
    .get('x-forwarded-for')
    ?.split(',')
    .map((ip) => ip.trim())
    .filter(Boolean)
    .pop();
  const ip =
    request.headers.get('cf-connecting-ip') ??
    request.headers.get('x-real-ip') ??
    forwardedIp ??
    'unknown';
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(ip));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join(
    ''
  );
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const body = await readJsonBody(request);
  if (!body) return jsonResponse({ error: 'Invalid request.' }, 400);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'Admin authentication is not configured.' }, 503);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  if (body.action === 'status') {
    const authorization = request.headers.get('Authorization') ?? '';
    const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);
    if (!tokenMatch) return jsonResponse({ error: 'Authentication required.' }, 401);

    const {
      data: { user },
      error: authError,
    } = await serviceClient.auth.getUser(tokenMatch[1]);
    if (authError || !user) return jsonResponse({ error: 'Authentication required.' }, 401);

    const sessionId = readSessionId(tokenMatch[1]);
    if (!sessionId) return jsonResponse({ error: 'Invalid authentication session.' }, 401);

    const { data: adminProfile, error: adminError } = await serviceClient
      .from('admin_users')
      .select('id')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .maybeSingle();
    if (adminError) return jsonResponse({ error: 'Unable to verify administrator access.' }, 500);
    if (!adminProfile) return jsonResponse({ error: 'Administrator access required.' }, 403);

    const { data, error } = await serviceClient
      .from('admin_pin_verifications')
      .select('session_id, expires_at')
      .eq('session_id', sessionId)
      .eq('user_id', user.id)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();
    if (error) return jsonResponse({ error: 'Unable to check PIN verification.' }, 500);

    return jsonResponse({
      verified: Boolean(data),
      expires_at: data?.expires_at ?? null,
    });
  }

  if (body.action !== 'verify') return jsonResponse({ error: 'Invalid request.' }, 400);

  const expectedPin = Deno.env.get('ADMIN_PIN');
  const adminEmail = Deno.env.get('ADMIN_EMAIL')?.trim();
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (
    !expectedPin ||
    !/^[0-9]{4}$/.test(expectedPin) ||
    !adminEmail ||
    !anonKey
  ) {
    return jsonResponse({ error: 'PIN authentication is not configured.' }, 503);
  }

  const { data: attempt, error: attemptError } = await serviceClient.rpc(
    'record_admin_pin_attempt',
    {
      p_ip_hash: await hashClientIp(request, serviceRoleKey),
      p_is_valid: matchesPin(body.pin, expectedPin),
    }
  );
  if (attemptError) return jsonResponse({ error: 'Unable to verify the admin PIN.' }, 500);

  const attemptResult = attempt as
    | { accepted?: boolean; invalid_pin?: boolean; rate_limited?: boolean }
    | null;
  if (attemptResult?.rate_limited === true) {
    return jsonResponse({ rate_limited: true });
  }
  if (attemptResult?.invalid_pin === true) {
    return jsonResponse({ invalid_pin: true });
  }
  if (attemptResult?.accepted !== true) {
    return jsonResponse({ error: 'Unable to verify the admin PIN.' }, 500);
  }

  const { data: adminProfile, error: profileError } = await serviceClient
    .from('admin_users')
    .select('user_id, email')
    .eq('email', adminEmail)
    .eq('is_active', true)
    .maybeSingle();
  if (profileError) return jsonResponse({ error: 'Unable to verify administrator access.' }, 500);
  if (!adminProfile?.user_id) {
    return jsonResponse({ error: 'The configured administrator account is unavailable.' }, 403);
  }

  const { data: adminAuthResult, error: adminAuthError } =
    await serviceClient.auth.admin.getUserById(adminProfile.user_id);
  if (
    adminAuthError ||
    !adminAuthResult.user ||
    adminAuthResult.user.email?.toLowerCase() !== adminEmail.toLowerCase()
  ) {
    return jsonResponse({ error: 'The configured administrator account is unavailable.' }, 403);
  }

  const { data: magicLink, error: linkError } = await serviceClient.auth.admin.generateLink({
    type: 'magiclink',
    email: adminEmail,
  });
  const tokenHash = magicLink?.properties?.hashed_token;
  if (linkError || !tokenHash) {
    return jsonResponse({ error: 'Unable to establish administrator authentication.' }, 500);
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: authData, error: authError } = await authClient.auth.verifyOtp({
    token_hash: tokenHash,
    type: 'magiclink',
  });
  if (
    authError ||
    !authData.session ||
    !authData.user ||
    authData.user.id !== adminProfile.user_id
  ) {
    return jsonResponse({ error: 'Unable to establish administrator authentication.' }, 500);
  }

  const sessionId = readSessionId(authData.session.access_token);
  if (!sessionId) return jsonResponse({ error: 'Unable to establish administrator session.' }, 500);

  const { data: expiresAt, error: verificationError } = await serviceClient.rpc(
    'record_admin_pin_verification',
    {
      p_user_id: authData.user.id,
      p_session_id: sessionId,
    }
  );
  if (verificationError) {
    return jsonResponse({ error: 'Unable to establish administrator PIN verification.' }, 500);
  }

  return jsonResponse({
    authenticated: true,
    expires_at: expiresAt,
    session: {
      access_token: authData.session.access_token,
      refresh_token: authData.session.refresh_token,
    },
  });
});
