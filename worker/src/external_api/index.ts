import { Hono } from 'hono';

import { apiKeyAuth } from './auth';
import { batchCreateAddress } from './batch_address';
import { listMails, getMailDetail } from './query_mails';

export const api = new Hono<HonoCustomType>()

// All /external_api/* routes require API key authentication
api.use('/external_api/*', apiKeyAuth);

// Batch create temporary email addresses
api.post('/external_api/batch_address', batchCreateAddress);

// Query mails for a specific address
api.get('/external_api/address/:address/mails', listMails);

// Get single mail detail
api.get('/external_api/address/:address/mail/:mail_id', getMailDetail);
