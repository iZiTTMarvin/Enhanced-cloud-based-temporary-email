import { Context } from 'hono';

import i18n from '../i18n';
import { handleListQuery, updateAddressUpdatedAt } from '../common';
import { ApiKeyPayload } from './auth';

/**
 * GET /external_api/address/:address/mails
 *
 * List mails for a specific address. Only addresses created by this API key
 * (verified via source_meta) can be queried.
 */
export const listMails = async (c: Context<HonoCustomType>) => {
    const msgs = i18n.getMessagesbyContext(c);
    const apiKeyPayload = c.get("apiKeyPayload") as ApiKeyPayload;
    const address = c.req.param("address");

    if (!address) {
        return c.text(msgs.InvalidAddressMsg, 400);
    }

    // Verify address belongs to this API key via source_meta
    const sourceMeta = `api_key:${apiKeyPayload.id}`;
    const row = await c.env.DB.prepare(
        `SELECT id, source_meta FROM address WHERE name = ?`
    ).bind(address).first<{ id: number; source_meta: string | null }>();

    if (!row) {
        return c.text(msgs.AddressNotFoundMsg, 404);
    }

    if (row.source_meta !== sourceMeta) {
        return c.text(msgs.InvalidAddressMsg, 403);
    }

    const { limit, offset } = c.req.query();
    const safeLimit = limit ?? '20';
    const safeOffset = offset ?? '0';
    if (Number.parseInt(safeOffset) <= 0) updateAddressUpdatedAt(c, address);
    return await handleListQuery(c,
        `SELECT id, source, address, raw, created_at FROM raw_mails WHERE address = ?`,
        `SELECT count(*) as count FROM raw_mails WHERE address = ?`,
        [address], safeLimit, safeOffset
    );
}

/**
 * GET /external_api/address/:address/mail/:mail_id
 *
 * Get a single mail detail. Only addresses created by this API key
 * (verified via source_meta) can be queried.
 */
export const getMailDetail = async (c: Context<HonoCustomType>) => {
    const msgs = i18n.getMessagesbyContext(c);
    const apiKeyPayload = c.get("apiKeyPayload") as ApiKeyPayload;
    const address = c.req.param("address");
    const mailId = c.req.param("mail_id");

    if (!address || !mailId) {
        return c.text(msgs.InvalidInputMsg, 400);
    }

    // Verify address belongs to this API key via source_meta
    const sourceMeta = `api_key:${apiKeyPayload.id}`;
    const addrRow = await c.env.DB.prepare(
        `SELECT id, source_meta FROM address WHERE name = ?`
    ).bind(address).first<{ id: number; source_meta: string | null }>();

    if (!addrRow) {
        return c.text(msgs.AddressNotFoundMsg, 404);
    }

    if (addrRow.source_meta !== sourceMeta) {
        return c.text(msgs.InvalidAddressMsg, 403);
    }

    const result = await c.env.DB.prepare(
        `SELECT * FROM raw_mails WHERE id = ? AND address = ?`
    ).bind(mailId, address).first();

    if (!result) {
        return c.json(null, 404);
    }

    return c.json(result);
}
