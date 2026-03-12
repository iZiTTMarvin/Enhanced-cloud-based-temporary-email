import { Context, Next } from 'hono';

import i18n from '../i18n';
import { hashPassword } from '../utils';

export type ApiKeyPayload = {
    id: number;
    name: string;
    max_batch_size: number | null;
    daily_limit: number;
    daily_used: number;
    daily_reset_at: string;
}

/**
 * API Key authentication middleware for /external_api/* routes.
 * Reads x-api-key header, validates against DB, checks enabled + daily limit.
 */
export const apiKeyAuth = async (
    c: Context<HonoCustomType>,
    next: Next
): Promise<Response | void> => {
    const msgs = i18n.getMessagesbyContext(c);

    const key = c.req.raw.headers.get("x-api-key");
    if (!key) {
        return c.text(msgs.InvalidApiKeyMsg, 401);
    }

    const keyHash = await hashPassword(key);

    // Query api_keys table
    const row = await c.env.DB.prepare(
        `SELECT id, name, max_batch_size, daily_limit, daily_used, daily_reset_at, enabled FROM api_keys WHERE key_hash = ?`
    ).bind(keyHash).first<{
        id: number;
        name: string;
        max_batch_size: number | null;
        daily_limit: number;
        daily_used: number;
        daily_reset_at: string;
        enabled: number;
    }>();

    if (!row) {
        return c.text(msgs.InvalidApiKeyMsg, 401);
    }

    if (!row.enabled) {
        return c.text(msgs.ApiKeyDisabledMsg, 403);
    }

    const payload: ApiKeyPayload = {
        id: row.id,
        name: row.name,
        max_batch_size: row.max_batch_size,
        daily_limit: row.daily_limit,
        daily_used: row.daily_used,
        daily_reset_at: row.daily_reset_at,
    };

    c.set("apiKeyPayload", payload);
    await next();
}
