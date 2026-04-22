// pages/LoginPage.js
// Page Object Model for the DemoQA Login / Profile page.
//
// KEY INSIGHT (confirmed from screenshot):
//   After login, demoqa lands on /profile which shows:
//     - "User Name : aaditm"  → element id="userName-value"
//     - "Logout" button       → element id="submit"
//
//   The isLogoutButtonVisible() method must NOT navigate away —
//   the session already has us on the right page. A second goto('/profile')
//   can drop the session or trigger a redirect, causing #submit to resolve
//   to the Login button on /login instead.
//
// NOTE ON demoqa.com LOADING:
//   demoqa.com loads its React app lazily — it shows "Loading..." for
//   several seconds while JavaScript bundles are fetched. We must wait for
//   the actual React content (e.g. the login form) to appear, not just
//   the page load event.

class LoginPage {
  constructor(page) {
    this.page = page;

    this.usernameInput   = page.locator('#userName');
    this.passwordInput   = page.locator('#password');
    this.loginButton     = page.locator('#login');
    this.userNameDisplay = page.locator('#userName-value');
    this.logoutButton    = page.locator('#submit');
  }

  async goto() {
    await this.page.goto('/login', { waitUntil: 'domcontentloaded' });
    // Wait for React to hydrate and render the login form
    await this.usernameInput.waitFor({ state: 'visible', timeout: 30000 });
  }

  async login(username, password) {
    await this.usernameInput.fill(username);
    await this.passwordInput.fill(password);

    // Dismiss any ad overlays that may cover the login button
    await this.page.evaluate(() => {
      const fixedBan = document.getElementById('fixedban');
      if (fixedBan) fixedBan.remove();
      document.querySelectorAll('iframe').forEach(iframe => {
        const style = window.getComputedStyle(iframe);
        if (style.position === 'fixed' || parseInt(style.zIndex, 10) > 100) {
          iframe.remove();
        }
      });
    });

    // Wait for the login button to be enabled (React may not have bound handlers yet)
    await this.loginButton.waitFor({ state: 'visible', timeout: 10000 });
    await this.loginButton.scrollIntoViewIfNeeded();

    // Try clicking with retry — sometimes the first click doesn't register
    // because React hasn't fully hydrated the form handlers
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await this.loginButton.click({ timeout: 5000 });
      } catch {
        await this.loginButton.evaluate(btn => btn.click());
      }

      try {
        // Wait up to 10s for the URL to change on each attempt
        await this.page.waitForURL(/\/(profile|books)/, {
          timeout: 10000,
          waitUntil: 'domcontentloaded',
        });
        break; // URL changed — login succeeded
      } catch {
        if (attempt < 2) {
          console.log(`   [debug] Login click attempt ${attempt + 1} did not navigate. Retrying...`);
          // Check if there's an error message (wrong credentials)
          const errorMsg = await this.page.locator('#name').textContent().catch(() => '');
          if (errorMsg && errorMsg.includes('Invalid')) {
            throw new Error(`Login failed: ${errorMsg}`);
          }
          await this.page.waitForTimeout(2000);
        } else {
          throw new Error('Login failed: URL did not change to /profile or /books after 3 attempts');
        }
      }
    }

    // Wait for the React app to fully render on the new page
    // (it shows "Loading..." until the JS bundle hydrates)
    await this.page.waitForFunction(
      () => !document.body.textContent.includes('Loading...'),
      { timeout: 20000 }
    );
  }

  async getLoggedInUsername() {
    await this.userNameDisplay.waitFor({ state: 'visible', timeout: 15000 });
    return (await this.userNameDisplay.textContent()).trim();
  }

  /**
   * Check if the Logout button is visible.
   *
   * IMPORTANT: Do NOT call page.goto() here.
   * After login() we are already on /profile with a valid session.
   * Navigating again risks losing the session or landing on /login,
   * where #submit is the Login button (wrong element, wrong context).
   *
   * The Logout button on /profile is: <button id="submit">Logout</button>
   * But we cannot rely on #submit alone because it also exists on /login.
   * So we check: is the current URL /profile AND is #submit visible?
   */
  async isLogoutButtonVisible() {
    const currentUrl = this.page.url();
    console.log(`   [debug] Current URL when checking logout: ${currentUrl}`);

    // If we somehow ended up back on /login, the test should know
    if (currentUrl.includes('/login')) {
      console.log('   [debug] WARNING: on /login page — session may have been lost');
      return false;
    }

    // We are on /profile or /books — look for the Logout button.
    // demoqa.com uses both "Logout" (no space) and "Log out" (with space)
    // depending on the page. Use regex to match both variations.
    const logoutByText = this.page.getByText(/log\s?out/i);
    const textVisible = await logoutByText.first().isVisible({ timeout: 5000 }).catch(() => false);
    console.log(`   [debug] Logout text visible: ${textVisible}`);
    if (textVisible) return true;

    // Fallback: try #submit (profile page logout button id)
    const submitBtn = this.page.locator('#submit');
    const submitVisible = await submitBtn.isVisible({ timeout: 3000 }).catch(() => false);
    console.log(`   [debug] #submit visible: ${submitVisible}`);
    return submitVisible;
  }

  async logout() {
    // Only navigate to /profile if we're not already there
    if (!this.page.url().includes('/profile')) {
      await this.page.goto('/profile', { waitUntil: 'domcontentloaded' });
      // Wait for React to render
      await this.page.waitForFunction(
        () => !document.body.textContent.includes('Loading...'),
        { timeout: 15000 }
      );
    }

    // Try clicking the logout button using text matching first
    // Handle both "Logout" and "Log out" variations
    const logoutBtn = this.page.getByText(/log\s?out/i).first();
    try {
      await logoutBtn.click({ timeout: 5000 });
    } catch {
      // Fallback to #submit
      try {
        await this.logoutButton.click({ timeout: 5000 });
      } catch {
        await this.logoutButton.evaluate(b => b.click());
      }
    }

    await this.page.waitForURL(/\/login/, { timeout: 15000 });
  }
}

module.exports = LoginPage;