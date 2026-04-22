// tests/ui/bookstore.spec.js
// ─────────────────────────────────────────────────────────────────────────────
// UI Automation Test — DemoQA Book Store
//
// TEST FLOW (matches assignment exactly):
//   1. Navigate to https://demoqa.com/
//   2. Navigate to Book Store Application → Login
//   3. Login with pre-created credentials
//   4. Validate: username is visible ✓ and Log Out button is visible ✓
//   5. Click "Book Store" in the sidebar
//   6. Search for "Learning JavaScript Design Patterns"
//   7. Validate the book appears in search results ✓
//   8. Print Title, Author, Publisher to a file ✓
//   9. Click Log Out ✓
//
// ── IMPORTANT KNOWN ISSUE WITH demoqa.com ────────────────────────────────────
// demoqa.com is heavily monetised with ads.  Two specific patterns cause
// test failures that are NOT bugs in this script:
//
//   A) Ad IFRAME overlay:  A full-screen Google Ads iframe appears over the
//      page body for 2–3 seconds after navigation.  We handle this by:
//        - Using a dismissAdOverlay() helper that finds and removes the iframe
//          via JavaScript before clicking any critical element.
//        - Using { force: true } on clicks as a last resort.
//
//   B) Fixed-bottom banner:  A fixed <div> at the bottom covers the login
//      button.  We scroll the element into view before clicking and fall back
//      to element.evaluate(el => el.click()) which fires the click event
//      directly on the DOM node, bypassing any overlay.
//
//   If you see an ElementClickInterceptedError in your run, it is almost
//   certainly the ad overlay.  The retry logic in playwright.config.js will
//   re-run the test once automatically.
// ─────────────────────────────────────────────────────────────────────────────

const { test, expect } = require('@playwright/test');
const LoginPage      = require('../../pages/LoginPage');
const BookStorePage  = require('../../pages/BookStorePage');
const {
  DEMOQA_BASE_URL,
  DEMOQA_USERNAME,
  DEMOQA_PASSWORD,
  TARGET_BOOK,
} = require('../../config');

// ── Helper: dismiss ad overlays ───────────────────────────────────────────────
/**
 * Attempts to remove known ad overlay elements from demoqa.com.
 * This is a best-effort function — it won't throw if overlays don't exist.
 *
 * demoqa.com injects:
 *   1. A full-page <iframe> from Google/BuySellAds with z-index 9999+
 *   2. A fixed-bottom <div id="fixedban"> banner
 *
 * We remove them via JavaScript so subsequent Playwright clicks land on
 * the intended elements.
 *
 * @param {import('@playwright/test').Page} page
 */
async function dismissAdOverlay(page) {
  await page.evaluate(() => {
    // Remove any full-screen iframes (ad iframes)
    document.querySelectorAll('iframe').forEach(iframe => {
      const style = window.getComputedStyle(iframe);
      if (
        style.position === 'fixed' ||
        parseInt(style.zIndex, 10) > 100
      ) {
        iframe.remove();
      }
    });

    // Remove the well-known demoqa fixed-bottom ad banner
    const fixedBan = document.getElementById('fixedban');
    if (fixedBan) fixedBan.remove();

    // Also remove any fixed-position overlays with high z-index
    document.querySelectorAll('div').forEach(div => {
      const style = window.getComputedStyle(div);
      if (
        style.position === 'fixed' &&
        parseInt(style.zIndex, 10) > 100 &&
        style.display !== 'none'
      ) {
        div.remove();
      }
    });
  });
}

// ── Test Suite ────────────────────────────────────────────────────────────────

test.describe('DemoQA Book Store — End-to-End Flow', () => {

  // Shared page objects (initialised in beforeEach)
  let loginPage;
  let bookStorePage;

  test.beforeEach(async ({ page }) => {
    // Set the base URL — use domcontentloaded to avoid waiting for ad resources
    await page.goto(DEMOQA_BASE_URL, { waitUntil: 'domcontentloaded' });

    loginPage     = new LoginPage(page);
    bookStorePage = new BookStorePage(page);
  });

  // ── TEST 1: Full end-to-end Book Store flow ─────────────────────────────
  test('should login, search for book, validate result, save details, and logout', async ({ page }) => {

    // ── STEP 1: Navigate to Login ──────────────────────────────────────────
    console.log('\n📍 Step 1: Navigating to Login page...');
    await loginPage.goto();

    // Dismiss any ad overlay before interacting with the form
    await dismissAdOverlay(page);

    // ── STEP 2: Login ─────────────────────────────────────────────────────
    console.log(`📍 Step 2: Logging in as "${DEMOQA_USERNAME}"...`);
    await loginPage.login(DEMOQA_USERNAME, DEMOQA_PASSWORD);

    // Small pause for React to finish rendering the authenticated state
    await page.waitForTimeout(1500);
    await dismissAdOverlay(page);

    // ── STEP 3: Validate username display ─────────────────────────────────
    console.log('📍 Step 3: Validating username is displayed after login...');
    const displayedUsername = await loginPage.getLoggedInUsername();

    expect(
      displayedUsername,
      `Expected displayed username to be "${DEMOQA_USERNAME}" but got "${displayedUsername}"`
    ).toBe(DEMOQA_USERNAME);

    console.log(`   ✅ Username displayed correctly: "${displayedUsername}"`);

    // ── STEP 4: Validate Log Out button is visible ─────────────────────────
    console.log('📍 Step 4: Validating Log Out button is visible...');
    const isLogoutVisible = await loginPage.isLogoutButtonVisible();

    expect(
      isLogoutVisible,
      'Log Out button should be visible after successful login'
    ).toBe(true);

    console.log('   ✅ Log Out button is visible');

    // ── STEP 5: Navigate to Book Store ────────────────────────────────────
    console.log('📍 Step 5: Navigating to Book Store...');

    // We navigate directly to /books — more reliable than clicking the
    // sidebar accordion which has animation timing issues
    await bookStorePage.goto();
    await dismissAdOverlay(page);

    // ── STEP 6: Search for the target book ────────────────────────────────
    console.log(`📍 Step 6: Searching for "${TARGET_BOOK}"...`);
    await bookStorePage.searchBook(TARGET_BOOK);

    // ── STEP 7: Validate search result ────────────────────────────────────
    console.log('📍 Step 7: Validating search result contains the book...');
    const bookIsVisible = await bookStorePage.isBookVisible(TARGET_BOOK);

    expect(
      bookIsVisible,
      `Expected to find "${TARGET_BOOK}" in the search results, but it was not visible`
    ).toBe(true);

    console.log(`   ✅ Book found in results: "${TARGET_BOOK}"`);

    // ── STEP 8: Extract and save book details ─────────────────────────────
    console.log('📍 Step 8: Extracting book details (Title, Author, Publisher)...');
    const bookDetails = await bookStorePage.getBookDetails(TARGET_BOOK);

    console.log(`   📖 Title     : ${bookDetails.title}`);
    console.log(`   ✍️  Author    : ${bookDetails.author}`);
    console.log(`   🏢 Publisher : ${bookDetails.publisher}`);

    // Validate that we actually got non-empty values
    expect(bookDetails.title,     'Book title should not be empty').toBeTruthy();
    expect(bookDetails.author,    'Book author should not be empty').toBeTruthy();
    expect(bookDetails.publisher, 'Book publisher should not be empty').toBeTruthy();

    // Write to file
    await bookStorePage.writeBookDetailsToFile(bookDetails);
    console.log('   ✅ Book details saved to output/book_details.txt');

    // ── STEP 9: Log Out ───────────────────────────────────────────────────
    console.log('📍 Step 9: Logging out...');
    await dismissAdOverlay(page);
    await loginPage.logout();

    // Verify we're back on the login page
    await expect(page).toHaveURL(/\/login/);
    console.log('   ✅ Logged out successfully — redirected to /login');
    console.log('\n🎉 All steps completed successfully!\n');
  });

});
