const uuidPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const identifierPattern = /^[a-z0-9][a-z0-9._-]{2,159}$/;

function normalizeId(value) {
  if (typeof value !== 'string' || !uuidPattern.test(value)) {
    throw new Error('BOOTIK_PROVISION_INVALID');
  }
  return value.toLowerCase();
}

function normalizeText(value, min, max) {
  if (typeof value !== 'string') throw new Error('BOOTIK_PROVISION_INVALID');
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) throw new Error('BOOTIK_PROVISION_INVALID');
  return trimmed;
}

/**
 * Server-to-server adapter. Its caller must authenticate the administrator, authorize
 * this application, reserve and store a stable event, and verify the customer identity.
 */
export function createBootikOrganizationProvisioner({ origin, token, fetcher = fetch }) {
  let base;
  try {
    base = new URL(origin);
  } catch {
    throw new Error('BOOTIK_PROVISION_NOT_CONFIGURED');
  }
  const edge = base.origin === 'https://idupfjbkwjcavyisxteo.supabase.co' && base.pathname.replace(/\/$/, '') === '/functions/v1/bootik-gateway';
  if (base.protocol !== 'https:' || base.username || base.password || (!edge && base.pathname !== '/')
      || base.search || base.hash || typeof token !== 'string' || !/^[\x21-\x7e]{32,}$/.test(token)) {
    throw new Error('BOOTIK_PROVISION_NOT_CONFIGURED');
  }
  const endpoint = new URL(edge ? '/functions/v1/bootik-gateway/family-provision' : '/family-provision', base);

  return async function provisionOrganization(input) {
    const identifier = normalizeText(input.identifier, 3, 160).toLowerCase();
    if (!identifierPattern.test(identifier) || !['retailer', 'distributor'].includes(input.universe)) {
      throw new Error('BOOTIK_PROVISION_INVALID');
    }
    const body = {
      app_id: 'BOOTIK',
      kind: 'organization',
      event_id: normalizeId(input.event_id),
      central_actor_id: normalizeId(input.central_actor_id),
      central_user_id: normalizeId(input.central_user_id),
      organization_id: normalizeId(input.organization_id),
      site_id: normalizeId(input.site_id),
      activity_id: normalizeId(input.activity_id),
      universe: input.universe,
      profile: normalizeText(input.profile, 1, 60),
      organization_name: normalizeText(input.organization_name, 2, 160),
      site_name: normalizeText(input.site_name, 2, 160),
      activity_name: normalizeText(input.activity_name, 2, 160),
      display_name: normalizeText(input.display_name, 2, 160),
      identifier,
    };

    let response;
    try {
      response = await fetcher(endpoint, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(body),
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw new Error('BOOTIK_PROVISION_UNCONFIRMED');
    }
    if (response.status !== 200) throw new Error('BOOTIK_PROVISION_UNCONFIRMED');
    const result = await response.json().catch(() => null);
    if (result?.app_id !== 'BOOTIK' || result.state !== 'provisioned' || typeof result.fresh !== 'boolean'
        || result.organization_id !== body.organization_id || result.site_id !== body.site_id
        || result.member_id !== body.central_user_id || result.identifier !== identifier) {
      throw new Error('BOOTIK_PROVISION_UNCONFIRMED');
    }
    if (result.fresh
      ? typeof result.temporary_password !== 'string' || !/^[\w-]{24}$/.test(result.temporary_password)
      : result.temporary_password !== undefined) {
      throw new Error('BOOTIK_PROVISION_UNCONFIRMED');
    }
    return {
      event_id: body.event_id,
      fresh: result.fresh,
      organization_id: body.organization_id,
      site_id: body.site_id,
      member_id: body.central_user_id,
      identifier,
      ...(result.fresh ? { require_password_change: true, temporary_password: result.temporary_password } : {}),
    };
  };
}
