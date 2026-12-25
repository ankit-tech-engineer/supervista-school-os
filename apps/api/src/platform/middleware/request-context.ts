import type { RequestHandler } from 'express';
import { REQUEST_ID_HEADER } from '../../config/constants.js';
import { resolveRequestId } from '../http/request-id.js';

export const requestContextMiddleware: RequestHandler = (req, res, next) => {
  const requestId = resolveRequestId(req.headers[REQUEST_ID_HEADER]);
  res.locals['requestId'] = requestId;
  res.locals['requestStartNs'] = process.hrtime.bigint();
  res.setHeader(REQUEST_ID_HEADER, requestId);
  next();
};
