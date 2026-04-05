/**
 * Standardized API response helpers.
 *
 * All API responses follow this envelope:
 *   { success: boolean, message?: string, data?: any, pagination?: object }
 *
 * Use these helpers in controllers instead of calling res.json() directly,
 * so the response shape stays consistent across all endpoints.
 */

/**
 * 200 OK — success with optional data payload.
 * @param {object} res - Express response
 * @param {any}    data - Payload to return under `data`
 * @param {string} [message] - Optional human-readable message
 */
function ok(res, data, message) {
  const body = { success: true };
  if (message) body.message = message;
  if (data !== undefined) body.data = data;
  return res.status(200).json(body);
}

/**
 * 200 OK — paginated list response.
 * @param {object} res
 * @param {Array}  items   - The page of records
 * @param {object} pagination - { page, limit, total, totalPages }
 * @param {string} [message]
 */
function paginated(res, items, pagination, message) {
  const body = { success: true, data: items, pagination };
  if (message) body.message = message;
  return res.status(200).json(body);
}

/**
 * 201 Created — resource created successfully.
 * @param {object} res
 * @param {any}    data
 * @param {string} [message]
 */
function created(res, data, message) {
  const body = { success: true };
  if (message) body.message = message;
  if (data !== undefined) body.data = data;
  return res.status(201).json(body);
}

/**
 * 400 Bad Request — invalid input.
 * @param {object} res
 * @param {string} message
 * @param {any}    [errors] - Optional validation error details
 */
function badRequest(res, message, errors) {
  const body = { success: false, message };
  if (errors) body.errors = errors;
  return res.status(400).json(body);
}

/**
 * 401 Unauthorized — missing or invalid credentials.
 */
function unauthorized(res, message = 'Unauthorized.') {
  return res.status(401).json({ success: false, message });
}

/**
 * 403 Forbidden — authenticated but not allowed.
 */
function forbidden(res, message = 'Access denied.') {
  return res.status(403).json({ success: false, message });
}

/**
 * 404 Not Found.
 */
function notFound(res, message = 'Resource not found.') {
  return res.status(404).json({ success: false, message });
}

/**
 * 409 Conflict — duplicate or state conflict.
 */
function conflict(res, message) {
  return res.status(409).json({ success: false, message });
}

/**
 * 500 Internal Server Error — unexpected failure.
 */
function serverError(res, message = 'An unexpected error occurred.') {
  return res.status(500).json({ success: false, message });
}

module.exports = { ok, paginated, created, badRequest, unauthorized, forbidden, notFound, conflict, serverError };
