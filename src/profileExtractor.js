import { chromium } from 'playwright';

export class LinkedInProfileExtractor {
  constructor(options = {}) {
    this.userAgent = options.userAgent || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';
    this.timeout = options.timeout || 30000;
    this.sessionFile = options.sessionFile || 'linkedin-session.json';
    this.headless = options.headless !== false; // Default to true, but allow override
  }

  async extractProfile(linkedinUrl) {
    let browser;
    try {
      browser = await chromium.launch({ 
        headless: this.headless,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      });
      
      // Try to load existing session if it exists
      let contextOptions = {
        userAgent: this.userAgent,
        viewport: { width: 1920, height: 1080 }
      };
      
      try {
        const fs = await import('fs');
        if (fs.existsSync(this.sessionFile)) {
          const sessionData = JSON.parse(fs.readFileSync(this.sessionFile, 'utf-8'));
          contextOptions.storageState = sessionData;
          console.log('🔐 Using saved LinkedIn session');
        }
      } catch (error) {
        console.log('ℹ️ No saved session found, will need to login');
      }
      
      const context = await browser.newContext(contextOptions);
      
      const page = await context.newPage();
      
      // Set timeout
      page.setDefaultTimeout(this.timeout);
      
      // First navigate to LinkedIn homepage to check auth status
      await page.goto('https://www.linkedin.com', { waitUntil: 'domcontentloaded' });
      
      // Then navigate to the specific profile
      await page.goto(linkedinUrl, { waitUntil: 'domcontentloaded' });
      
      // Check if we need to login
      const needsLogin = await this.checkIfLoginNeeded(page);
      if (needsLogin) {
        if (this.headless) {
          throw new Error('LinkedIn login required. Run with --no-headless flag to login interactively.');
        }
        console.log('🔑 LinkedIn login required. Please login in the browser window...');
        await this.waitForLogin(page);
        
        // Save session for future use
        await this.saveSession(context);
        
        // After login, navigate to the actual profile page
        console.log('🔄 Navigating to profile page...');
        await page.goto(linkedinUrl, { waitUntil: 'domcontentloaded' });
      }
      
      // Wait for profile to load - try multiple selectors
      await this.waitForProfileToLoad(page);
      
      // Extract profile data
      const profileData = await this.scrapeProfileData(page);
      
      return {
        success: true,
        data: profileData
      };
      
    } catch (error) {
      console.error('Profile extraction failed:', error.message);
      return {
        success: false,
        error: error.message,
        data: null
      };
    } finally {
      if (browser) {
        await browser.close();
      }
    }
  }

  async scrapeProfileData(page) {
    // Expand "see more" sections if they exist
    await this.expandSections(page);
    
    const profileData = await page.evaluate(() => {
      const getTextContent = (selector) => {
        const element = document.querySelector(selector);
        return element ? element.textContent.trim() : '';
      };

      const getAllTextContent = (selector) => {
        const elements = document.querySelectorAll(selector);
        return Array.from(elements).map(el => el.textContent.trim()).filter(text => text);
      };

      // Extract basic info
      const fullName = getTextContent('h1.text-heading-xlarge') || 
                      getTextContent('.pv-text-details__left-panel h1') ||
                      getTextContent('[data-generated-suggestion-target] h1');
      
      const headline = getTextContent('.text-body-medium.break-words') ||
                      getTextContent('.pv-text-details__left-panel .text-body-medium') ||
                      getTextContent('[data-generated-suggestion-target] .text-body-medium');
      
      const location = getTextContent('.text-body-small.inline.t-black--light.break-words') ||
                      getTextContent('.pv-text-details__left-panel .text-body-small');

      // Extract about section
      const aboutSection = document.querySelector('#about ~ .pv-shared-text-with-see-more') ||
                          document.querySelector('.pv-about-section .pv-about__summary-text') ||
                          document.querySelector('.summary-section .pv-oc-display-section__content');
      
      const about = aboutSection ? aboutSection.textContent.trim() : '';

      // Extract experience
      const experienceItems = [];
      const expElements = document.querySelectorAll('#experience ~ .pvs-list__item, .pv-profile-section__section-info .pv-entity__summary-info');
      
      expElements.forEach(item => {
        const title = item.querySelector('.mr1.t-bold span')?.textContent?.trim() ||
                     item.querySelector('.pv-entity__summary-info h3')?.textContent?.trim() || '';
        
        const company = item.querySelector('.t-14.t-normal span')?.textContent?.trim() ||
                       item.querySelector('.pv-entity__secondary-title')?.textContent?.trim() || '';
        
        const dates = item.querySelector('.t-14.t-normal.t-black--light span')?.textContent?.trim() ||
                     item.querySelector('.pv-entity__date-range')?.textContent?.trim() || '';
        
        const description = item.querySelector('.pv-shared-text-with-see-more span')?.textContent?.trim() ||
                          item.querySelector('.pv-entity__description')?.textContent?.trim() || '';

        if (title || company) {
          experienceItems.push({
            title,
            company,
            dates,
            description
          });
        }
      });

      // Extract education
      const educationItems = [];
      const eduElements = document.querySelectorAll('#education ~ .pvs-list__item, .pv-profile-section.education .pv-entity__summary-info');
      
      eduElements.forEach(item => {
        const institution = item.querySelector('.mr1.t-bold span')?.textContent?.trim() ||
                          item.querySelector('h3')?.textContent?.trim() || '';
        
        const degree = item.querySelector('.t-14.t-normal span')?.textContent?.trim() ||
                      item.querySelector('.pv-entity__secondary-title')?.textContent?.trim() || '';
        
        const dates = item.querySelector('.t-14.t-normal.t-black--light span')?.textContent?.trim() ||
                     item.querySelector('.pv-entity__date-range')?.textContent?.trim() || '';

        if (institution || degree) {
          educationItems.push({
            institution,
            degree,
            dates
          });
        }
      });

      // Extract skills
      const skills = getAllTextContent('#skills ~ .pvs-list__item .mr1.t-bold span') ||
                    getAllTextContent('.pv-skill-category-entity__name-text') ||
                    [];

      return {
        fullName,
        headline,
        location,
        about,
        experience: experienceItems,
        education: educationItems,
        skills
      };
    });

    return profileData;
  }

  async expandSections(page) {
    try {
      // Look for "see more" buttons and click them
      const seeMoreButtons = await page.$$('button:has-text("see more"), button:has-text("Show more"), .pv-shared-text-with-see-more__see-more-less-toggle');
      
      for (const button of seeMoreButtons) {
        try {
          await button.click();
          await page.waitForTimeout(1000); // Wait for content to load
        } catch (e) {
          // Continue if button click fails
          console.warn('Could not click see more button:', e.message);
        }
      }
    } catch (error) {
      console.warn('Error expanding sections:', error.message);
    }
  }

  validateUrl(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname.includes('linkedin.com') && urlObj.pathname.includes('/in/');
    } catch {
      return false;
    }
  }

  async checkIfLoginNeeded(page) {
    try {
      // Check for login page indicators
      const loginIndicators = [
        'input[name="session_key"]',
        'input[id="username"]',
        '.sign-in-form',
        '[data-litms-control-urn="login-submit"]'
      ];
      
      for (const selector of loginIndicators) {
        const element = await page.$(selector);
        if (element) {
          return true;
        }
      }
      
      // Check if we're redirected to auth wall
      const currentUrl = page.url();
      return currentUrl.includes('/authwall') || currentUrl.includes('/login');
      
    } catch (error) {
      console.warn('Error checking login status:', error.message);
      return true; // Assume login needed if we can't check
    }
  }

  async waitForLogin(page) {
    console.log('⏳ Waiting for you to complete login...');
    console.log('💡 Please log in - the script will automatically navigate to the profile after');
    
    // Wait for successful login (feed page indicates successful login)
    await page.waitForSelector('.feed-identity-module, .global-nav__me, [data-control-name="identity_welcome_message"]', { timeout: 300000 });
    
    console.log('✅ Login detected! Navigating to profile...');
  }

  async saveSession(context) {
    try {
      const sessionData = await context.storageState();
      const fs = await import('fs');
      fs.writeFileSync(this.sessionFile, JSON.stringify(sessionData, null, 2));
      console.log('💾 Session saved for future use');
    } catch (error) {
      console.warn('Could not save session:', error.message);
    }
  }

  async waitForProfileToLoad(page) {
    const selectors = [
      'h1', // Most common
      '.pv-text-details__left-panel h1',
      '[data-generated-suggestion-target] h1',
      '.top-card-layout__title',
      'main h1',
      '.pv-top-card__name'
    ];
    
    let found = false;
    for (const selector of selectors) {
      try {
        await page.waitForSelector(selector, { timeout: 5000 });
        found = true;
        console.log(`✅ Profile loaded (found: ${selector})`);
        break;
      } catch (e) {
        continue;
      }
    }
    
    if (!found) {
      throw new Error('Could not find profile name element. Profile may be private or LinkedIn structure has changed.');
    }
  }
}