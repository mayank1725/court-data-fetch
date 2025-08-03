const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config();

const courtScraper = require('./src/scraper');
const database = require('./src/database');

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet());
app.use(cors());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use(limiter);

// Body parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Initialize database
database.init();

// API Routes
app.get('/api/courts', (req, res) => {
  const courts = [
    { id: 'delhi_hc', name: 'Delhi High Court', url: 'https://delhihighcourt.nic.in/' },
    { id: 'districts', name: 'District Courts', url: 'https://districts.ecourts.gov.in/' }
  ];
  res.json(courts);
});

// Fetch case data
app.post('/api/fetch-case', async (req, res) => {
  try {
    const { courtType, caseType, caseNumber, filingYear } = req.body;
    
    // Validate input
    if (!courtType || !caseType || !caseNumber || !filingYear) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Log the query
    await database.logQuery(req.body, req.ip);

    const caseData = await courtScraper.fetchCaseData({
      courtType,
      caseType,
      caseNumber,
      filingYear
    });

    if (caseData.error) {
      return res.status(404).json({ error: caseData.error });
    }

    res.json(caseData);
  } catch (error) {
    console.error('Error fetching case:', error);
    res.status(500).json({ error: 'Internal server error. Please try again later.' });
  }
});

// Get query history
app.get('/api/history', async (req, res) => {
  try {
    const history = await database.getQueryHistory();
    res.json(history);
  } catch (error) {
    console.error('Error fetching history:', error);
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

// Download PDF endpoint
app.get('/api/download-pdf/:caseId', async (req, res) => {
  try {
    const { caseId } = req.params;
    const pdfData = await courtScraper.downloadPDF(caseId);
    
    if (pdfData.error) {
      return res.status(404).json({ error: pdfData.error });
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${caseId}.pdf"`);
    res.send(pdfData.buffer);
  } catch (error) {
    console.error('Error downloading PDF:', error);
    res.status(500).json({ error: 'Failed to download PDF' });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// Serve main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🚀 Court Data Fetcher running on http://localhost:${PORT}`);
  console.log(`📊 Dashboard available at http://localhost:${PORT}`);
});