#!/bin/bash

# ECRYPT Installation Script

echo "=========================================="
echo "🔧 Installing ECRYPT - Encrypted Blogging Platform"
echo "=========================================="

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Check requirements
echo -e "${YELLOW}🔍 Checking requirements...${NC}"

# Node.js
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js is not installed${NC}"
    echo "Download from: https://nodejs.org/"
    exit 1
fi
echo -e "${GREEN}✅ Node.js $(node --version)${NC}"

# npm
if ! command -v npm &> /dev/null; then
    echo -e "${RED}❌ npm is not installed${NC}"
    exit 1
fi
echo -e "${GREEN}✅ npm $(npm --version)${NC}"

# Python 3
if ! command -v python3 &> /dev/null; then
    echo -e "${RED}❌ Python 3 is not installed${NC}"
    echo "Download from: https://python.org/"
    exit 1
fi
echo -e "${GREEN}✅ Python $(python3 --version)${NC}"

# pip
if ! command -v pip3 &> /dev/null; then
    echo -e "${YELLOW}📦 Installing pip...${NC}"
    sudo apt-get install python3-pip -y || brew install python3
fi
echo -e "${GREEN}✅ pip installed${NC}"

# Install Node.js dependencies
echo -e "${YELLOW}📦 Installing Node.js dependencies...${NC}"
cd backend
npm install
if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Node.js dependencies installed${NC}"
else
    echo -e "${RED}❌ Failed to install Node.js dependencies${NC}"
    exit 1
fi
cd ..

# Setup Python virtual environment
echo -e "${YELLOW}🐍 Setting up Python environment...${NC}"
cd api
python3 -m venv venv
source venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Python dependencies installed${NC}"
else
    echo -e "${RED}❌ Failed to install Python dependencies${NC}"
    exit 1
fi
deactivate
cd ..

# Create necessary directories
echo -e "${YELLOW}📁 Creating directories...${NC}"
mkdir -p uploads encrypted_posts database

# Make scripts executable
chmod +x start.sh install.sh
echo -e "${GREEN}✅ Scripts made executable${NC}"

# Generate encryption keys if not exist
if [ ! -f ".env" ]; then
    echo -e "${YELLOW}🔐 Generating encryption keys...${NC}"
    
    # Generate random keys
    ENCRYPTION_KEY=$(openssl rand -hex 32 2>/dev/null || echo "default-encryption-key-32-bytes-long-here")
    ENCRYPTION_IV=$(openssl rand -hex 16 2>/dev/null || echo "default-iv-16-bytes")
    JWT_SECRET=$(openssl rand -hex 32 2>/dev/null || echo "jwt-secret-key-change-in-production")
    SESSION_SECRET=$(openssl rand -hex 32 2>/dev/null || echo "session-secret-key-change-in-production")
    
    cat > .env << ENVFILE
# Server Configuration
PORT=3000
API_PORT=5000
NODE_ENV=development
SESSION_SECRET=${SESSION_SECRET}
JWT_SECRET=${JWT_SECRET}

# Database
DB_PATH=./database/ecrypt.db

# OAuth Configuration (Get these from developer portals)
GOOGLE_CLIENT_ID=your-google-client-id-here
GOOGLE_CLIENT_SECRET=your-google-client-secret-here
TWITTER_CONSUMER_KEY=your-twitter-consumer-key
TWITTER_CONSUMER_SECRET=your-twitter-consumer-secret

# Encryption
ENCRYPTION_KEY=${ENCRYPTION_KEY}
ENCRYPTION_IV=${ENCRYPTION_IV}

# File Uploads
UPLOAD_DIR=./uploads
ENCRYPTED_DIR=./encrypted_posts
MAX_FILE_SIZE=10485760

# Security
CORS_ORIGIN=http://localhost:3000
RATE_LIMIT_WINDOW=15
RATE_LIMIT_MAX=100

# Admin
ADMIN_EMAIL=admin@ecrypt.com
ADMIN_USERNAME=eixa
ADMIN_PASSWORD=Admin@123
ENVFILE
    
    echo -e "${GREEN}✅ .env file created${NC}"
    echo -e "${YELLOW}⚠️  Remember to update OAuth credentials in .env file${NC}"
fi

echo -e "${GREEN}==========================================${NC}"
echo -e "${GREEN}🎉 Installation completed successfully!${NC}"
echo -e "${GREEN}==========================================${NC}"
echo ""
echo -e "${BLUE}Next steps:${NC}"
echo "1. ${YELLOW}Update OAuth credentials${NC} in .env file"
echo "2. Run ${YELLOW}./start.sh${NC} to start the application"
echo "3. Access at ${GREEN}http://localhost:3000${NC}"
echo "4. Admin login: ${YELLOW}eixa${NC} / ${YELLOW}Admin@123${NC}"
echo ""
echo -e "${YELLOW}For OAuth setup:${NC}"
echo "- Google: https://console.developers.google.com"
echo "- Twitter/X: https://developer.twitter.com"
echo -e "${GREEN}==========================================${NC}"
