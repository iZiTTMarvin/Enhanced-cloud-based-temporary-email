import { Context } from 'hono';

import i18n from '../i18n';
import { newAddress, generateRandomName } from '../common';
import { getIntValue, getDomains } from '../utils';
import { CONSTANTS } from '../constants';
import { ApiKeyPayload } from './auth';

const reserveDailyQuota = async (
    c: Context<HonoCustomType>,
    apiKeyId: number,
    count: number,
    quotaDay: string,
): Promise<boolean> => {
    const reservation = await c.env.DB.prepare(
        `UPDATE api_keys
         SET daily_used = CASE WHEN daily_reset_at != ? THEN ? ELSE daily_used + ? END,
             daily_reset_at = ?,
             updated_at = datetime('now')
         WHERE id = ?
           AND enabled = 1
           AND (CASE WHEN daily_reset_at != ? THEN ? ELSE daily_used + ? END) <= daily_limit`
    ).bind(quotaDay, count, count, quotaDay, apiKeyId, quotaDay, count, count).run();

    return !!reservation.success && ((reservation.meta?.changes ?? 0) > 0);
}

const refundDailyQuota = async (
    c: Context<HonoCustomType>,
    apiKeyId: number,
    count: number,
    quotaDay: string,
): Promise<void> => {
    if (count <= 0) {
        return;
    }
    await c.env.DB.prepare(
        `UPDATE api_keys
         SET daily_used = CASE WHEN daily_used >= ? THEN daily_used - ? ELSE 0 END,
             updated_at = datetime('now')
         WHERE id = ? AND daily_reset_at = ?`
    ).bind(count, count, apiKeyId, quotaDay).run();
}

/**
 * POST /external_api/batch_address
 *
 * Create multiple temporary email addresses in a single request.
 *
 * Request body:
 *   { "count": number, "domain"?: string, "prefix"?: string }
 *
 * Response:
 *   {
 *     "success": true,
 *     "count": 3,
 *     "results": [{ "address": "...", "jwt": "...", "password": "...", "domain": "..." }],
 *     "errors": []
 *   }
 */
export const batchCreateAddress = async (c: Context<HonoCustomType>) => {
    const msgs = i18n.getMessagesbyContext(c);
    const apiKeyPayload = c.get("apiKeyPayload") as ApiKeyPayload;

    const body = await c.req.json();
    const count = body.count;
    const domain = body.domain || null;
    const prefix = body.prefix || null;

    // Validate count
    if (!count || typeof count !== "number" || count < 1 || !Number.isInteger(count)) {
        return c.text(msgs.InvalidInputMsg, 400);
    }

    // Determine batch limit: per-key override > env var > default
    const globalLimit = getIntValue(
        c.env.EXTERNAL_API_BATCH_LIMIT,
        CONSTANTS.DEFAULT_EXTERNAL_API_BATCH_LIMIT
    );
    const batchLimit = apiKeyPayload.max_batch_size ?? globalLimit;
    const quotaDay = new Date().toISOString().split('T')[0];

    if (count > batchLimit) {
        return c.text(`${msgs.BatchLimitExceededMsg} (max ${batchLimit})`, 400);
    }

    const reserved = await reserveDailyQuota(c, apiKeyPayload.id, count, quotaDay);
    if (!reserved) {
        return c.text(msgs.ApiKeyDailyLimitReachedMsg, 429);
    }

    // Validate domain if specified
    if (domain) {
        const allowedDomains = getDomains(c);
        if (!allowedDomains.includes(domain)) {
            await refundDailyQuota(c, apiKeyPayload.id, count, quotaDay);
            return c.text(msgs.InvalidDomainMsg, 400);
        }
    }

    const results: Array<{
        address: string;
        jwt: string;
        password: string | null | undefined;
        domain: string;
    }> = [];
    const errors: Array<{ index: number; error: string }> = [];

    const sourceMeta = `api_key:${apiKeyPayload.id}`;

    for (let i = 0; i < count; i++) {
        try {
            const name = prefix
                ? prefix + generateRandomName(c)
                : generateRandomName(c);

            const res = await newAddress(c, {
                name,
                domain,
                enablePrefix: false,
                checkLengthByConfig: false,
                addressPrefix: null,
                checkAllowDomains: false,
                enableCheckNameRegex: false,
                sourceMeta,
            });

            const addrDomain = res.address.split("@")[1];
            results.push({
                address: res.address,
                jwt: res.jwt,
                password: res.password,
                domain: addrDomain,
            });
        } catch (e) {
            errors.push({ index: i, error: (e as Error).message });
        }
    }

    const failedCount = count - results.length;
    if (failedCount > 0) {
        await refundDailyQuota(c, apiKeyPayload.id, failedCount, quotaDay);
    }

    return c.json({
        success: true,
        count: results.length,
        results,
        errors,
    });
}
