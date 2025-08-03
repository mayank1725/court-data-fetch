const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'data', 'court_data.db');

class Database {
  constructor() {
    this.db = null;
  }

  init() {
    return new Promise((resolve, reject) => {
      // Ensure data directory exists
      const fs = require('fs');
      const dataDir = path.dirname(DB_PATH);
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }

      this.db = new sqlite3.Database(DB_PATH, (err) => {
        if (err) {
          console.error('Error opening database:', err);
          reject(err);
        } else {
          console.log('📁 Connected to SQLite database');
          this.createTables().then(resolve).catch(reject);
        }
      });
    });
  }

  createTables() {
    return new Promise((resolve, reject) => {
      const queries = [
        `CREATE TABLE IF NOT EXISTS queries (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          court_type TEXT NOT NULL,
          case_type TEXT NOT NULL,
          case_number TEXT NOT NULL,
          filing_year INTEGER NOT NULL,
          ip_address TEXT,
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
          success BOOLEAN DEFAULT 1
        )`,
        
        `CREATE TABLE IF NOT EXISTS case_data (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          query_id INTEGER,
          case_title TEXT,
          parties TEXT,
          filing_date TEXT,
          next_hearing_date TEXT,
          status TEXT,
          orders_judgments TEXT,
          raw_data TEXT,
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (query_id) REFERENCES queries (id)
        )`
      ];

      let completed = 0;
      queries.forEach((query, index) => {
        this.db.run(query, (err) => {
          if (err) {
            console.error(`Error creating table ${index + 1}:`, err);
            reject(err);
          } else {
            completed++;
            if (completed === queries.length) {
              console.log('✅ Database tables initialized');
              resolve();
            }
          }
        });
      });
    });
  }

  async logQuery(queryData, ipAddress) {
    return new Promise((resolve, reject) => {
      const { courtType, caseType, caseNumber, filingYear } = queryData;
      
      this.db.run(
        `INSERT INTO queries (court_type, case_type, case_number, filing_year, ip_address) 
         VALUES (?, ?, ?, ?, ?)`,
        [courtType, caseType, caseNumber, filingYear, ipAddress],
        function(err) {
          if (err) {
            console.error('Error logging query:', err);
            reject(err);
          } else {
            resolve(this.lastID);
          }
        }
      );
    });
  }

  async saveCaseData(queryId, caseData) {
    return new Promise((resolve, reject) => {
      const {
        caseTitle,
        parties,
        filingDate,
        nextHearingDate,
        status,
        ordersJudgments,
        rawData
      } = caseData;

      this.db.run(
        `INSERT INTO case_data 
         (query_id, case_title, parties, filing_date, next_hearing_date, status, orders_judgments, raw_data)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          queryId,
          caseTitle || '',
          JSON.stringify(parties || []),
          filingDate || '',
          nextHearingDate || '',
          status || '',
          JSON.stringify(ordersJudgments || []),
          JSON.stringify(rawData || {})
        ],
        function(err) {
          if (err) {
            console.error('Error saving case data:', err);
            reject(err);
          } else {
            resolve(this.lastID);
          }
        }
      );
    });
  }

  async getQueryHistory(limit = 50) {
    return new Promise((resolve, reject) => {
      this.db.all(
        `SELECT q.*, c.case_title, c.status 
         FROM queries q 
         LEFT JOIN case_data c ON q.id = c.query_id 
         ORDER BY q.timestamp DESC 
         LIMIT ?`,
        [limit],
        (err, rows) => {
          if (err) {
            console.error('Error fetching query history:', err);
            reject(err);
          } else {
            resolve(rows);
          }
        }
      );
    });
  }

  async getStats() {
    return new Promise((resolve, reject) => {
      const statsQuery = `
        SELECT 
          COUNT(*) as total_queries,
          COUNT(CASE WHEN success = 1 THEN 1 END) as successful_queries,
          COUNT(DISTINCT court_type) as courts_accessed,
          DATE(timestamp) as query_date,
          COUNT(*) as daily_count
        FROM queries 
        WHERE timestamp >= datetime('now', '-7 days')
        GROUP BY DATE(timestamp)
        ORDER BY query_date DESC
      `;

      this.db.all(statsQuery, (err, rows) => {
        if (err) {
          console.error('Error fetching stats:', err);
          reject(err);
        } else {
          resolve(rows);
        }
      });
    });
  }
}

module.exports = new Database();