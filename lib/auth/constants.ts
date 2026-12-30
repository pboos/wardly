// --- Session cookie ---
export const SESSION_COOKIE_NAME = "wardly_session";

// --- JWT claim keys (namespaced under "wardly/") ---
export const CLAIM_NAMESPACE = "wardly";
export const CLAIM_USER_ID = `${CLAIM_NAMESPACE}/user_id`;
export const CLAIM_EMAIL = `${CLAIM_NAMESPACE}/email`;
export const CLAIM_NAME = `${CLAIM_NAMESPACE}/name`;
export const CLAIM_WARD_ID = `${CLAIM_NAMESPACE}/ward_id`;
export const CLAIM_SESSION_VERSION = `${CLAIM_NAMESPACE}/session_version`;
export const CLAIM_AUTH_TIME = `${CLAIM_NAMESPACE}/auth_time`;

// --- Login row (magic link / code) lifetime ---
export const LOGIN_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const MAX_LOGIN_ATTEMPTS = 3;
export const LOCAL_LOGIN_CODE = "123456";
// Per-email cap on code requests; each code allows MAX_LOGIN_ATTEMPTS guesses.
export const LOGIN_REQUEST_LIMIT = 10;
export const LOGIN_REQUEST_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

// --- JWT session lifetime + refresh window ---
export const JWT_LIFETIME = "24h"; // jose setExpirationTime string
export const JWT_REFRESH_THRESHOLD_MS = 12 * 60 * 60 * 1000; // refresh if <12h left
export const SESSION_COOKIE_MAX_AGE_S = 24 * 60 * 60; // 24h, matches JWT_LIFETIME
// Sliding refresh never extends a session beyond this time after login.
export const SESSION_MAX_LIFETIME_S = 30 * 24 * 60 * 60; // 30 days

// --- UI language cookie (readable by the client; not a secret) ---
export const LOCALE_COOKIE_NAME = "wardly_locale";
export const LOCALE_COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60; // 1 year
