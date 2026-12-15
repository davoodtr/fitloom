// Per-request context, so every model call is logged against the store and the shopper's visit.
import { AsyncLocalStorage } from 'node:async_hooks';

export type RequestContext = { shop?: string; session?: string };
export const requestContext = new AsyncLocalStorage<RequestContext>();
export const currentContext = (): RequestContext => requestContext.getStore() || {};
