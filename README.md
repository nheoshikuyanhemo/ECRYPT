# 🔐 ECRYPT - Encrypted Blogging Platform

**ECRYPT** is a secure, privacy-focused blogging platform where you have complete ownership of your content. Every post is encrypted end-to-end with AES-256 encryption.

![ECRYPT Logo](https://raw.githubusercontent.com/nheoshikuyanhemo/template/refs/heads/main/profil.png)

## ✨ Features

- **🔒 End-to-End Encryption** - Your content is encrypted before leaving your browser
- **👤 Decentralized Identity** - Sign in with Google, X, or email
- **📝 Secure Blogging** - Military-grade encryption for all posts
- **🔐 Zero-Knowledge Architecture** - We cannot read your content
- **🌐 Social Integration** - Connect with privacy-conscious writers
- **💾 Full Ownership** - You control your encryption keys
- **📱 Responsive Design** - Works on all devices
- **⚡ Real-time Updates** - Dynamic content loading

## 🏗️ Architecture

ecrypt/
├── backend/          # Node.js Express server (Port 3000)
├── frontend/         # React-like SPA with encryption
├── api/             # Python Flask API (Port 5000)
├── uploads/         # File uploads directory
├── encrypted_posts/ # Encrypted content storage
├── database/        # SQLite database
└── README.md

## 🚀 Quick Start

### 1. Installation

# Clone or extract the project
```
cd ~/website/ecrypt
```
# Run installation script
```
chmod +x install.sh
./install.sh
```
## 2. Configuration

Update the .env file with your OAuth credentials:
```
nano .env
```
```
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
TWITTER_CONSUMER_KEY=your-twitter-consumer-key
TWITTER_CONSUMER_SECRET=your-twitter-consumer-secret
```
## 3. Start the Application
```
./start.sh
```
## 4. Access the Platform

• Frontend: http://localhost:3000  
• API: http://localhost:5000  
• Admin: Use credentials from installation

## 🔧 Technology Stack

### Backend
• Node.js + Express - Main server  
• SQLite - Database  
• Passport.js - OAuth  
• Bcrypt - Password hashing  
• JWT - Authentication  
• Crypto - Native encryption

### Frontend
• HTML5 + CSS3  
• JavaScript ES6+  
• Marked.js  
• Font Awesome  
• Google Fonts

### Security
• AES-256-CBC  
• HTTPS/SSL  
• CORS Protection  
• Helmet.js  
• Rate Limiting  
• SQL Injection Prevention

## 🔐 Encryption Workflow

1. Key Generation  
2. Local Encryption  
3. Secure Storage  
4. Author-Only Decryption

## 📊 Database Schema

-- Users table
CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    username TEXT UNIQUE,
    email TEXT UNIQUE,
    password TEXT,
    display_name TEXT,
    avatar_url TEXT,
    provider TEXT,
    provider_id TEXT,
    is_admin BOOLEAN DEFAULT 0,
    created_at DATETIME
);

-- Posts table (encrypted)
CREATE TABLE posts (
    id INTEGER PRIMARY KEY,
    user_id INTEGER,
    title TEXT,
    content_key TEXT,
    excerpt TEXT,
    tags TEXT,
    is_encrypted BOOLEAN DEFAULT 1,
    encryption_key_hash TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

## 🔌 API Endpoints

### Authentication
• GET /auth/status  
• GET /auth/google  
• GET /auth/twitter  
• POST /auth/logout

### Users
• POST /api/users/register  
• POST /api/users/login  
• GET /api/users/:username  
• POST /api/users/:id/follow

### Posts
• GET /api/posts  
• GET /api/posts/:id  
• POST /api/posts  
• POST /api/posts/:id/like

## 🎨 Frontend Features

### User Interface
• Dark Red Theme  
• Responsive Design  
• Real-time Search  
• Markdown Editor  
• Drag & Drop Upload

### User Experience
• Progressive Web App  
• Push Notifications  
• Keyboard Shortcuts  
• Theme Toggle  
• Reading Stats

## 🚀 Deployment

### SSL Setup

# Using Let's Encrypt
```
sudo certbot certonly --standalone -d yourdomain.com
```
### Environment

NODE_ENV=production
PORT=443
SSL_CERT=/path/to/cert.pem
SSL_KEY=/path/to/key.pem

### PM2
```
npm install -g pm2
pm2 start backend/server.js --name ecrypt
pm2 save
pm2 startup
```
## 📱 Mobile App

ECRYPT is a PWA:
1. iOS: Add to Home Screen  
2. Android: Install App

## 🤝 Contributing

1. Fork  
2. Feature branch  
3. Commit  
4. Pull Request

## 📄 License

MIT License

## 🙏 Acknowledgments

• 0xEixa  
• X/Twitter  
• Google  
• Cryptography community

## 📞 Contact & Support

• Developer: 0xEixa  
• X: https://x.com/eixaid  
• Telegram: https://t.me/WeAreZorg  
• YouTube: cryptoxmart  
• Email: eixa@ecrypt.com

## 🔮 Roadmap

### Phase 1
• Basic encryption  
• OAuth  
• Posts  
• Profiles

### Phase 2
• Blockchain  
• NFT  
• IPFS  
• Smart contracts

### Phase 3
• Mobile apps  
• AI  
• Monetization  
• Enterprise

Made with 🔐 by 0xEixa
