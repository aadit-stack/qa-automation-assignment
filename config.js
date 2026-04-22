// config.js
// ─────────────────────────────────────────────────────────────────────────────
// Single source of truth for all credentials, URLs, and test constants.
// If anything changes (password reset, new user, different book) you only
// need to update this one file — no hunting through test files.
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  // ─── DemoQA Book Store (UI) ───────────────────────────────────────────────
  DEMOQA_BASE_URL:   'https://demoqa.com',
  DEMOQA_LOGIN_URL:  'https://demoqa.com/login',
  DEMOQA_BOOKS_URL:  'https://demoqa.com/books',

  DEMOQA_USERNAME:   'aaditm',
  DEMOQA_PASSWORD:   '123Aadit123@@@',

  TARGET_BOOK:       'Learning JavaScript Design Patterns',

  // Path where the book details will be written (relative to project root)
  BOOK_OUTPUT_FILE:  'output/book_details.txt',

  // ─── ReqRes API ───────────────────────────────────────────────────────────
  // NOTE: reqres.in now requires an API key for all requests (migrated ~2025).
  // The assignment was written when it was fully open/free.
  // We set REQRES_API_KEY to empty string by default so the code still works
  // if you obtain a free key from https://app.reqres.in  and paste it here.
  // The tests will attempt requests without a key first; if they get 401/403
  // the error message in the console will clearly explain this situation.
  REQRES_BASE_URL:   'https://reqres.in/api',
  REQRES_API_KEY: 'reqres_3138fb292845472aa89e404bf5e18bbc',

  // Data used when creating a user via the API
  REQRES_CREATE_NAME:  'Aadit Mishra',
  REQRES_CREATE_JOB:   'QA Automation Engineer',

  // Data used when updating the user's name
  REQRES_UPDATED_NAME: 'Aadit Mishra (Updated)',
  REQRES_UPDATED_JOB:  'Senior QA Automation Engineer',
};
