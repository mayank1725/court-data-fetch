const database = require('./src/database');
const fs = require('fs');
const path = require('path');

async function setupProject() {
  console.log('🚀 Setting up Court Data Fetcher...\n');

  try {
    // Create necessary directories
    const dirs = ['data', 'logs', 'src', 'public'];
    dirs.forEach(dir => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
        console.log(`✅ Created directory: ${dir}`);
      }
    });

    // Initialize database
    console.log('\n📁 Initializing database...');
    await database.init();
    console.log('✅ Database initialized successfully');

    // Create .env file if it doesn't exist
    const envPath = path.join(__dirname, '.env');
    if (!fs.existsSync(envPath)) {
      const envContent = `
# Server Configuration
PORT=3000
NODE_ENV=development

# Database Configuration
DB_PATH=./data/court_data.db

# Court URLs (for reference)
DELHI_HC_URL=https://delhihighcourt.nic.in/
DISTRICTS_URL=https://districts.ecourts.gov.in/

# Security (change in production)
SESSION_SECRET=your_session_secret_here

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
`.trim();

      fs.writeFileSync(envPath, envContent);
      console.log('✅ Created .env configuration file');
    }

    // Create gitignore if it doesn't exist
    const gitignorePath = path.join(__dirname, '.gitignore');
    if (!fs.existsSync(gitignorePath)) {
      const gitignoreContent = `
node_modules/
data/
logs/
.env
*.log
.DS_Store
*.tmp
.nyc_output/
coverage/
`.trim();

      fs.writeFileSync(gitignorePath, gitignoreContent);
      console.log('✅ Created .gitignore file');
    }

    console.log('\n🎉 Setup completed successfully!');
    console.log('\nNext steps:');
    console.log('1. Run: npm install');
    console.log('2. Run: npm start');
    console.log('3. Open: http://localhost:3000');
    console.log('\nFor development with auto-restart:');
    console.log('Run: npm run dev');

  } catch (error) {
    console.error('❌ Setup failed:', error);
    process.exit(1);
  }
}

setupProject();