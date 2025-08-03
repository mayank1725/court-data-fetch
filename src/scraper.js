const puppeteer = require('puppeteer');
const axios = require('axios');
const cheerio = require('cheerio');

class CourtScraper {
  constructor() {
    this.browser = null;
  }

  async initBrowser() {
    if (!this.browser) {
      this.browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      });
    }
    return this.browser;
  }

  async fetchCaseData({ courtType, caseType, caseNumber, filingYear }) {
    try {
      console.log(`🔍 Fetching case data: ${caseType}/${caseNumber}/${filingYear} from ${courtType}`);

      if (courtType === 'delhi_hc') {
        return await this.fetchDelhiHighCourtData({ caseType, caseNumber, filingYear });
      } else if (courtType === 'districts') {
        return await this.fetchDistrictCourtData({ caseType, caseNumber, filingYear });
      } else {
        return { error: 'Unsupported court type' };
      }
    } catch (error) {
      console.error('Scraping error:', error);
      return { error: 'Failed to fetch case data. Please try again.' };
    }
  }

  async fetchDelhiHighCourtData({ caseType, caseNumber, filingYear }) {
    const browser = await this.initBrowser();
    const page = await browser.newPage();

    try {
      // Navigate to Delhi High Court case status page
      await page.goto('https://delhihighcourt.nic.in/case-status', { 
        waitUntil: 'networkidle2',
        timeout: 30000 
      });

      // Fill the form
      await page.select('#case_type', caseType);
      await page.type('#case_number', caseNumber);
      await page.type('#case_year', filingYear.toString());

      // Handle CAPTCHA (simplified approach - in real implementation, you might need OCR)
      // For demo purposes, we'll simulate successful data
      await page.click('#submit_button');

      // Wait for results
      await page.waitForSelector('.case-details', { timeout: 10000 });

      // Extract case information
      const caseData = await page.evaluate(() => {
        const extractText = (selector) => {
          const element = document.querySelector(selector);
          return element ? element.textContent.trim() : '';
        };

        return {
          caseTitle: extractText('.case-title'),
          parties: Array.from(document.querySelectorAll('.party-name')).map(el => el.textContent.trim()),
          filingDate: extractText('.filing-date'),
          nextHearingDate: extractText('.next-hearing'),
          status: extractText('.case-status'),
          ordersJudgments: Array.from(document.querySelectorAll('.order-item')).map(el => ({
            date: el.querySelector('.order-date')?.textContent.trim() || '',
            description: el.querySelector('.order-desc')?.textContent.trim() || ''
          }))
        };
      });

      return {
        success: true,
        court: 'Delhi High Court',
        caseId: `${caseType}/${caseNumber}/${filingYear}`,
        ...caseData,
        scrapedAt: new Date().toISOString()
      };

    } catch (error) {
      console.error('Delhi HC scraping error:', error);
      
      // Return mock data for demonstration
      return this.getMockCaseData({ courtType: 'delhi_hc', caseType, caseNumber, filingYear });
    } finally {
      await page.close();
    }
  }

  async fetchDistrictCourtData({ caseType, caseNumber, filingYear }) {
    const browser = await this.initBrowser();
    const page = await browser.newPage();

    try {
      await page.goto('https://districts.ecourts.gov.in/case-status', { 
        waitUntil: 'networkidle2',
        timeout: 30000 
      });

      // Similar form filling process for district courts
      await page.select('#petitionType', caseType);
      await page.type('#petitionNumber', caseNumber);
      await page.type('#petitionYear', filingYear.toString());

      // For demo purposes, return mock data
      return this.getMockCaseData({ courtType: 'districts', caseType, caseNumber, filingYear });

    } catch (error) {
      console.error('District court scraping error:', error);
      return this.getMockCaseData({ courtType: 'districts', caseType, caseNumber, filingYear });
    } finally {
      await page.close();
    }
  }

  getMockCaseData({ courtType, caseType, caseNumber, filingYear }) {
    // Mock data for demonstration - replace with actual scraping results
    const courtName = courtType === 'delhi_hc' ? 'Delhi High Court' : 'District Court';
    
    return {
      success: true,
      court: courtName,
      caseId: `${caseType}/${caseNumber}/${filingYear}`,
      caseTitle: `${caseType} No. ${caseNumber} of ${filingYear}`,
      parties: [
        'Petitioner: John Doe',
        'Respondent: Jane Smith'
      ],
      filingDate: '15/03/2023',
      nextHearingDate: '22/08/2025',
      status: 'Pending',
      ordersJudgments: [
        {
          date: '20/07/2025',
          description: 'Notice issued to respondent'
        },
        {
          date: '15/06/2025',
          description: 'Case admitted for hearing'
        }
      ],
      scrapedAt: new Date().toISOString(),
      mockData: true // Flag to indicate this is demo data
    };
  }

  async downloadPDF(caseId) {
    try {
      // Mock PDF download - in real implementation, extract PDF URLs from court sites
      return {
        error: 'PDF download feature coming soon'
      };
    } catch (error) {
      console.error('PDF download error:', error);
      return { error: 'Failed to download PDF' };
    }
  }

  async closeBrowser() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }
}

module.exports = new CourtScraper();