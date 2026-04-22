// pages/BookStorePage.js
// ─────────────────────────────────────────────────────────────────────────────
// Page Object Model for the DemoQA Book Store page.
//
// KNOWN DEMOQA BOOK STORE QUIRKS HANDLED HERE:
//
//   1. SEARCH BOX
//      The search input has id="searchBox".  It's straightforward, but the
//      results table updates dynamically (React re-render), so we must wait
//      for the filtered row to appear rather than asserting immediately.
//
//   2. TABLE STRUCTURE (updated 2026)
//      The book list is now rendered as a standard HTML table:
//        <table>
//          <thead> ... (headers: Image, Title, Author, Publisher) </thead>
//          <tbody>
//            <tr>
//              <td> (image) </td>
//              <td> <a>title</a> </td>
//              <td> author </td>
//              <td> publisher </td>
//            </tr>
//          </tbody>
//        </table>
//      Columns (0-indexed): 0=image, 1=title, 2=author, 3=publisher
//
//   3. BOOK STORE BUTTON
//      The left nav has a collapsible group.  "Book Store" is a child item
//      under "Book Store Application".  We navigate directly to /books to
//      avoid dealing with the accordion animation.
//
//   4. AD OVERLAYS (again)
//      The search box and table rows are sometimes covered by ads.
//      We dismiss any visible ad footer before interacting.
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('fs');
const path = require('path');
const { BOOK_OUTPUT_FILE } = require('../config');

class BookStorePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;

    // ── Locators ─────────────────────────────────────────────────────────────
    this.searchBox       = page.locator('#searchBox');
    // Use both old (rt-*) and new (standard table) selectors for compatibility
    this.tableBody       = page.locator('.rt-tbody, table tbody');
    // Each book row — support both old div-based and new table-based layouts
    this.bookRows        = page.locator('.rt-tbody .rt-tr-group, table tbody tr');
    // The "Book Store" link in the left sidebar
    this.bookStoreNavBtn = page.getByText('Book Store', { exact: true });
  }

  /** Navigate directly to the Book Store page */
  async goto() {
    await this.page.goto('/books', { waitUntil: 'domcontentloaded' });
    // Wait for React to hydrate (site shows "Loading..." until JS bundles load)
    await this.page.waitForFunction(
      () => !document.body.textContent.includes('Loading...'),
      { timeout: 30000 }
    );
    // Wait until the search box is visible (page fully loaded)
    await this.searchBox.waitFor({ state: 'visible', timeout: 20000 });
  }

  /**
   * Click the "Book Store" item in the left sidebar navigation.
   * Uses JS click as fallback for ad-overlay interference.
   */
  async clickBookStoreNav() {
    try {
      await this.bookStoreNavBtn.click({ timeout: 5000 });
    } catch {
      await this.bookStoreNavBtn.evaluate(el => el.click());
    }
    await this.searchBox.waitFor({ state: 'visible', timeout: 20000 });
  }

  /**
   * Type a search term into the search box and wait for results to filter.
   * @param {string} searchTerm
   */
  async searchBook(searchTerm) {
    await this.searchBox.clear();
    await this.searchBox.fill(searchTerm);

    // Wait for the table to re-render with filtered results.
    // Look for any anchor tag in the table body — this indicates a real book row.
    // Support both old (.rt-tbody) and new (table tbody) selectors.
    await this.page.locator('.rt-tbody a, table tbody a').first().waitFor({
      state: 'visible',
      timeout: 15000,
    });
  }

  /**
   * Check whether a book title appears in the search results.
   * @param {string} bookTitle
   * @returns {Promise<boolean>}
   */
  async isBookVisible(bookTitle) {
    // Use role-based locator for maximum reliability
    const titleLink = this.page.getByRole('link', { name: bookTitle });
    return await titleLink.isVisible({ timeout: 8000 }).catch(() => false);
  }

  /**
   * Extract { title, author, publisher } from the first matching row.
   *
   * Column layout (0-indexed cells per row):
   *   0 → book cover image
   *   1 → title (contains <a> link)
   *   2 → author
   *   3 → publisher
   *
   * @param {string} bookTitle  Used to find the correct row
   * @returns {Promise<{title: string, author: string, publisher: string}>}
   */
  async getBookDetails(bookTitle) {
    // Find the row that contains the target book title.
    // Support both old (.rt-tr-group with .rt-td) and new (tr with td) layouts.
    const matchingRow = this.bookRows.filter({
      has: this.page.locator(`text="${bookTitle}"`),
    }).first();

    await matchingRow.waitFor({ state: 'visible', timeout: 10000 });

    // Use both old (.rt-td) and new (td) cell selectors
    const cells = matchingRow.locator('.rt-td, td');

    // Wait for the publisher cell (index 3) to be present
    await cells.nth(3).waitFor({ state: 'visible' });

    const title     = (await cells.nth(1).textContent()).trim();
    const author    = (await cells.nth(2).textContent()).trim();
    const publisher = (await cells.nth(3).textContent()).trim();

    return { title, author, publisher };
  }

  /**
   * Write book details to the output text file.
   *
   * FORMAT:
   *   ============================================================
   *   BOOK DETAILS — extracted by automated test
   *   ============================================================
   *   Title     : Learning JavaScript Design Patterns
   *   Author    : Addy Osmani
   *   Publisher : O'Reilly Media
   *   ============================================================
   *   Captured at: 2024-06-01T10:23:45.123Z
   *
   * @param {{title: string, author: string, publisher: string}} details
   */
  async writeBookDetailsToFile(details) {
    const separator = '='.repeat(60);
    const content = [
      separator,
      'BOOK DETAILS — extracted by automated test',
      separator,
      `Title     : ${details.title}`,
      `Author    : ${details.author}`,
      `Publisher : ${details.publisher}`,
      separator,
      `Captured at: ${new Date().toISOString()}`,
      '',
    ].join('\n');

    // Ensure the output/ directory exists
    const outputPath = path.resolve(__dirname, '..', BOOK_OUTPUT_FILE);
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, content, 'utf8');

    console.log(`\n📄 Book details written to: ${outputPath}`);
    console.log(content);
  }
}

module.exports = BookStorePage;
