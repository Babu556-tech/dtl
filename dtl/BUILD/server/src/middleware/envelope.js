/**
 * Response Envelope Middleware
 * Standardizes all /api responses into:
 * - Success: { success: true, message?, data: <payload>, ...compatFields }
 * - Error:   { success: false, error: { code, message, details? } }
 *
 * Top-level compatibility fields on 2xx JSON objects ensure legacy routes
 * migrate cleanly without breaking existing consumers.
 */
function envelopeMiddleware(req, res, next) {
  const originalJson = res.json.bind(res);

  res.envelope = (data, message = null, statusCode = 200) => {
    const payload = {
      success: true,
      ...(message ? { message } : {}),
      data
    };
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      Object.assign(payload, data);
    }
    return originalJson.call(res.status(statusCode), payload);
  };

  res.json = (body) => {
    const status = res.statusCode || 200;

    if (status >= 400 || (body && typeof body === 'object' && body.error)) {
      const errObj = body?.error && typeof body.error === 'object' ? body.error : {};
      const envelope = {
        success: false,
        error: {
          code: errObj.code || (status === 404 ? 'NOT_FOUND' : 'SERVER_ERROR'),
          message: errObj.message || body?.message || 'Request failed',
          ...(errObj.details !== undefined ? { details: errObj.details } : {})
        }
      };
      return originalJson(envelope);
    }

    if (body && typeof body === 'object' && !Array.isArray(body)) {
      if ('data' in body && 'success' in body) {
        return originalJson(body);
      }
      const { success: _s, message, ...rest } = body;
      const envelope = {
        success: true,
        ...(typeof message === 'string' && message ? { message } : {}),
        data: Object.keys(rest).length > 0 ? rest : body
      };
      // Preserve top-level fields cleanly for backwards compatibility
      Object.assign(envelope, rest);
      return originalJson(envelope);
    }

    return originalJson({ success: true, data: body });
  };

  next();
}

module.exports = { envelopeMiddleware };

