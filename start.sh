#!/bin/bash

# ECRYPT Startup Script
# Author: 0xEixa

echo "=========================================="
echo "🔐 Starting ECRYPT - Encrypted Blogging Platform"
echo "=========================================="

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Check Node.js
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js is not installed${NC}"
    exit 1
fi

# Check Python
if ! command -v python3 &> /dev/null; then
    echo -e "${RED}❌ Python 3 is not installed${NC}"
    exit 1
fi

# Kill existing processes
echo -e "${YELLOW}🔄 Cleaning up existing processes...${NC}"
pkill -f "node.*3000" 2>/dev/null || true
pkill -f "python.*5000" 2>/dev/null || true
sleep 2

# Install dependencies
echo -e "${YELLOW}📦 Installing dependencies...${NC}"
cd backend
npm install
cd ..

# Setup database and admin user
echo -e "${YELLOW}🗄️  Setting up database...${NC}"
cd backend
node setup.js
cd ..

# Start Python API
echo -e "${GREEN}🚀 Starting Python API on port 5000...${NC}"
cd api
python3 -m venv venv 2>/dev/null || true
source venv/bin/activate
pip install -r requirements.txt > /dev/null 2>&1
python app.py &
API_PID=$!
cd ..

sleep 3

# Start Node.js server
echo -e "${GREEN}🚀 Starting Node.js server on port 3000...${NC}"
cd backend
npm start &
NODE_PID=$!
cd ..

sleep 3

# Check servers
echo -e "${YELLOW}🔍 Checking server status...${NC}"
if curl -s http://localhost:5000 > /dev/null; then
    echo -e "${GREEN}✅ Python API is running${NC}"
else
    echo -e "${RED}❌ Python API failed to start${NC}"
    exit 1
fi

if curl -s http://localhost:3000 > /dev/null; then
    echo -e "${GREEN}✅ Node.js server is running${NC}"
else
    echo -e "${RED}❌ Node.js server failed to start${NC}"
    exit 1
fi

# Success message
echo -e "${GREEN}==========================================${NC}"
echo -e "${GREEN}🎉 ECRYPT started successfully!${NC}"
echo -e "${GREEN}==========================================${NC}"
echo ""
echo -e "${BLUE}🌐 Frontend:${NC} http://localhost:3000"
echo -e "${BLUE}🔧 API:${NC}      http://localhost:5000"
echo -e "${BLUE}🔐 Admin:${NC}    http://localhost:3000 (use setup credentials)"
echo ""
echo -e "${YELLOW}👤 Developer: 0xEixa${NC}"
echo -e "${YELLOW}🐦 X: https://x.com/eixaid${NC}"
echo -e "${YELLOW}📱 Telegram: https://t.me/WeAreZorg${NC}"
echo -e "${YELLOW}📺 YouTube: cryptoxmart${NC}"
echo ""
echo -e "${YELLOW}Press Ctrl+C to stop all servers${NC}"
echo -e "${YELLOW}==========================================${NC}"

# Cleanup function
cleanup() {
    echo -e "\n${YELLOW}🛑 Shutting down servers...${NC}"
    kill $API_PID $NODE_PID 2>/dev/null
    echo -e "${GREEN}✅ Servers stopped. Goodbye!${NC}"
    exit 0
}

# Trap signals
trap cleanup SIGINT SIGTERM

# Keep running
wait
