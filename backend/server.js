const express = require('express');
const path = require('path');
const cors = require('cors');
const fs = require('fs');
const https = require('https');
const crypto = require('crypto');
const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const TwitterStrategy = require('passport-twitter').Strategy;
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const multer = require('multer');
const helmet = require('helmet');
const compression = require('compression');
const sqlite3 = require('sqlite3').verbose();
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const API_PORT = process.env.API_PORT || 5000;

// Database setup
const db = new sqlite3.Database(process.env.DB_PATH || './database/ecrypt.db');

// Create tables if not exist
db.serialize(() => {
    // Users table
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE,
        email TEXT UNIQUE,
        password TEXT,
        display_name TEXT,
        avatar_url TEXT,
        provider TEXT,
        provider_id TEXT,
        wallet_address TEXT,
        is_verified BOOLEAN DEFAULT 0,
        is_admin BOOLEAN DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_login DATETIME
    )`);

    // Posts table (encrypted content)
    db.run(`CREATE TABLE IF NOT EXISTS posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        title TEXT,
        content_key TEXT,  // Reference to encrypted file
        excerpt TEXT,
        tags TEXT,
        is_encrypted BOOLEAN DEFAULT 1,
        encryption_key_hash TEXT,
        view_count INTEGER DEFAULT 0,
        like_count INTEGER DEFAULT 0,
        comment_count INTEGER DEFAULT 0,
        is_published BOOLEAN DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id)
    )`);

    // Likes table
    db.run(`CREATE TABLE IF NOT EXISTS likes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        post_id INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, post_id),
        FOREIGN KEY (user_id) REFERENCES users (id),
        FOREIGN KEY (post_id) REFERENCES posts (id)
    )`);

    // Comments table (encrypted)
    db.run(`CREATE TABLE IF NOT EXISTS comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        post_id INTEGER,
        content_key TEXT,
        is_encrypted BOOLEAN DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id),
        FOREIGN KEY (post_id) REFERENCES posts (id)
    )`);

    // Followers table
    db.run(`CREATE TABLE IF NOT EXISTS followers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        follower_id INTEGER,
        following_id INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(follower_id, following_id),
        FOREIGN KEY (follower_id) REFERENCES users (id),
        FOREIGN KEY (following_id) REFERENCES users (id)
    )`);
});

// Middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdnjs.cloudflare.com"],
            scriptSrc: ["'self'", "'unsafe-inline'", "https://apis.google.com"],
            fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdnjs.cloudflare.com"],
            imgSrc: ["'self'", "data:", "https:", "http:"],
            connectSrc: ["'self'", "http://localhost:5000"]
        }
    }
}));
app.use(compression());
app.use(cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.static(path.join(__dirname, '../frontend'), {
    maxAge: '1d'
}));

// Session configuration
app.use(session({
    secret: process.env.SESSION_SECRET || 'ecrypt-session-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

// Passport serialization
passport.serializeUser((user, done) => {
    done(null, user.id);
});

passport.deserializeUser((id, done) => {
    db.get('SELECT * FROM users WHERE id = ?', [id], (err, user) => {
        done(err, user);
    });
});

// Google OAuth Strategy (if configured)
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    passport.use(new GoogleStrategy({
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: '/auth/google/callback'
    },
    async (accessToken, refreshToken, profile, done) => {
        try {
            // Check if user exists
            db.get('SELECT * FROM users WHERE email = ? OR provider_id = ?', 
                [profile.emails[0].value, profile.id], (err, user) => {
                    
                if (err) return done(err);
                
                if (user) {
                    // Update last login
                    db.run('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?', [user.id]);
                    return done(null, user);
                } else {
                    // Create new user
                    const newUser = {
                        username: profile.emails[0].value.split('@')[0],
                        email: profile.emails[0].value,
                        display_name: profile.displayName,
                        avatar_url: profile.photos[0]?.value,
                        provider: 'google',
                        provider_id: profile.id,
                        is_verified: profile.emails[0].verified || false
                    };
                    
                    db.run(`INSERT INTO users (username, email, display_name, avatar_url, provider, provider_id, is_verified) 
                            VALUES (?, ?, ?, ?, ?, ?, ?)`,
                        [newUser.username, newUser.email, newUser.display_name, newUser.avatar_url, 
                         newUser.provider, newUser.provider_id, newUser.is_verified],
                        function(err) {
                            if (err) return done(err);
                            newUser.id = this.lastID;
                            return done(null, newUser);
                        }
                    );
                }
            });
        } catch (error) {
            return done(error);
        }
    }));
}

// Twitter/X OAuth Strategy (if configured)
if (process.env.TWITTER_CONSUMER_KEY && process.env.TWITTER_CONSUMER_SECRET) {
    passport.use(new TwitterStrategy({
        consumerKey: process.env.TWITTER_CONSUMER_KEY,
        consumerSecret: process.env.TWITTER_CONSUMER_SECRET,
        callbackURL: '/auth/twitter/callback',
        includeEmail: true
    },
    async (token, tokenSecret, profile, done) => {
        try {
            db.get('SELECT * FROM users WHERE provider_id = ?', [profile.id], (err, user) => {
                if (err) return done(err);
                
                if (user) {
                    db.run('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?', [user.id]);
                    return done(null, user);
                } else {
                    const newUser = {
                        username: profile.username,
                        email: profile.emails?.[0]?.value || `${profile.username}@twitter.com`,
                        display_name: profile.displayName,
                        avatar_url: profile.photos[0]?.value,
                        provider: 'twitter',
                        provider_id: profile.id,
                        is_verified: profile.verified || false
                    };
                    
                    db.run(`INSERT INTO users (username, email, display_name, avatar_url, provider, provider_id, is_verified) 
                            VALUES (?, ?, ?, ?, ?, ?, ?)`,
                        [newUser.username, newUser.email, newUser.display_name, newUser.avatar_url, 
                         newUser.provider, newUser.provider_id, newUser.is_verified],
                        function(err) {
                            if (err) return done(err);
                            newUser.id = this.lastID;
                            return done(null, newUser);
                        }
                    );
                }
            });
        } catch (error) {
            return done(error);
        }
    }));
}

// Encryption functions
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || crypto.randomBytes(32).toString('hex');
const ENCRYPTION_IV = process.env.ENCRYPTION_IV || crypto.randomBytes(16).toString('hex');

function encryptText(text, userKey) {
    const cipher = crypto.createCipheriv('aes-256-cbc', 
        Buffer.from(ENCRYPTION_KEY + userKey).slice(0, 32), 
        Buffer.from(ENCRYPTION_IV).slice(0, 16)
    );
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return encrypted;
}

function decryptText(encryptedText, userKey) {
    const decipher = crypto.createDecipheriv('aes-256-cbc',
        Buffer.from(ENCRYPTION_KEY + userKey).slice(0, 32),
        Buffer.from(ENCRYPTION_IV).slice(0, 16)
    );
    let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
}

function generateUserKey(userId) {
    return crypto.createHash('sha256').update(userId + ENCRYPTION_KEY).digest('hex').slice(0, 32);
}

// Authentication middleware
function isAuthenticated(req, res, next) {
    if (req.isAuthenticated()) {
        return next();
    }
    res.status(401).json({ error: 'Authentication required' });
}

function generateJWT(user) {
    return jwt.sign(
        {
            id: user.id,
            username: user.username,
            email: user.email,
            is_admin: user.is_admin
        },
        process.env.JWT_SECRET || 'jwt-secret',
        { expiresIn: '7d' }
    );
}

// File upload configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dir = process.env.UPLOAD_DIR || './uploads';
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1E9)}-${file.originalname}`;
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|gif|pdf|txt|md/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        
        if (extname && mimetype) {
            return cb(null, true);
        } else {
            cb(new Error('Only images, PDFs, and text files are allowed'));
        }
    }
});

// Routes

// Serve frontend
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Auth Routes
app.get('/auth/status', (req, res) => {
    if (req.isAuthenticated()) {
        res.json({
            authenticated: true,
            user: {
                id: req.user.id,
                username: req.user.username,
                email: req.user.email,
                display_name: req.user.display_name,
                avatar_url: req.user.avatar_url,
                is_admin: req.user.is_admin
            }
        });
    } else {
        res.json({ authenticated: false });
    }
});

app.get('/auth/google', passport.authenticate('google', {
    scope: ['profile', 'email']
}));

app.get('/auth/google/callback',
    passport.authenticate('google', { failureRedirect: '/login' }),
    (req, res) => {
        const token = generateJWT(req.user);
        res.redirect(`/?token=${token}&user=${encodeURIComponent(JSON.stringify(req.user))}`);
    }
);

app.get('/auth/twitter', passport.authenticate('twitter'));

app.get('/auth/twitter/callback',
    passport.authenticate('twitter', { failureRedirect: '/login' }),
    (req, res) => {
        const token = generateJWT(req.user);
        res.redirect(`/?token=${token}&user=${encodeURIComponent(JSON.stringify(req.user))}`);
    }
);

app.post('/auth/logout', (req, res) => {
    req.logout((err) => {
        if (err) return res.status(500).json({ error: 'Logout failed' });
        res.json({ success: true, message: 'Logged out successfully' });
    });
});

// User Routes
app.post('/api/users/register', async (req, res) => {
    try {
        const { username, email, password, display_name } = req.body;
        
        if (!username || !email || !password) {
            return res.status(400).json({ error: 'Missing required fields' });
        }
        
        // Check if user exists
        db.get('SELECT id FROM users WHERE email = ? OR username = ?', [email, username], async (err, row) => {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }
            
            if (row) {
                return res.status(400).json({ error: 'User already exists' });
            }
            
            // Hash password
            const hashedPassword = await bcrypt.hash(password, 10);
            
            // Create user
            db.run(`INSERT INTO users (username, email, password, display_name, provider) 
                    VALUES (?, ?, ?, ?, 'local')`,
                [username, email, hashedPassword, display_name || username],
                function(err) {
                    if (err) {
                        return res.status(500).json({ error: 'Failed to create user' });
                    }
                    
                    const userId = this.lastID;
                    const token = generateJWT({
                        id: userId,
                        username,
                        email,
                        is_admin: 0
                    });
                    
                    res.status(201).json({
                        success: true,
                        message: 'User created successfully',
                        token,
                        user: {
                            id: userId,
                            username,
                            email,
                            display_name: display_name || username
                        }
                    });
                }
            );
        });
    } catch (error) {
        res.status(500).json({ error: 'Registration failed' });
    }
});

app.post('/api/users/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
            if (err || !user) {
                return res.status(401).json({ error: 'Invalid credentials' });
            }
            
            // Check password
            const validPassword = await bcrypt.compare(password, user.password);
            if (!validPassword) {
                return res.status(401).json({ error: 'Invalid credentials' });
            }
            
            // Update last login
            db.run('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?', [user.id]);
            
            const token = generateJWT(user);
            
            res.json({
                success: true,
                message: 'Login successful',
                token,
                user: {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    display_name: user.display_name,
                    avatar_url: user.avatar_url,
                    is_admin: user.is_admin
                }
            });
        });
    } catch (error) {
        res.status(500).json({ error: 'Login failed' });
    }
});

// Post Routes with Encryption
app.post('/api/posts', isAuthenticated, upload.single('image'), async (req, res) => {
    try {
        const { title, content, tags, is_encrypted = true } = req.body;
        const userId = req.user.id;
        
        if (!title || !content) {
            return res.status(400).json({ error: 'Title and content are required' });
        }
        
        // Generate user-specific encryption key
        const userKey = generateUserKey(userId);
        
        // Encrypt content
        let encryptedContent;
        let contentKey;
        
        if (is_encrypted === 'true' || is_encrypted === true) {
            encryptedContent = encryptText(content, userKey);
            
            // Save encrypted content to file
            const encryptedDir = process.env.ENCRYPTED_DIR || './encrypted_posts';
            if (!fs.existsSync(encryptedDir)) fs.mkdirSync(encryptedDir, { recursive: true });
            
            contentKey = `post_${Date.now()}_${userId}_${crypto.randomBytes(8).toString('hex')}.enc`;
            const filePath = path.join(encryptedDir, contentKey);
            
            fs.writeFileSync(filePath, encryptedContent, 'utf8');
        } else {
            // Store plain text (not recommended for production)
            contentKey = content;
        }
        
        // Save post metadata to database
        const tagsArray = tags ? tags.split(',').map(tag => tag.trim()) : [];
        const tagsString = JSON.stringify(tagsArray);
        
        db.run(`INSERT INTO posts (user_id, title, content_key, excerpt, tags, is_encrypted, encryption_key_hash) 
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                userId,
                title,
                contentKey,
                content.substring(0, 200) + '...',
                tagsString,
                is_encrypted ? 1 : 0,
                is_encrypted ? crypto.createHash('sha256').update(userKey).digest('hex') : null
            ],
            function(err) {
                if (err) {
                    console.error('Database error:', err);
                    return res.status(500).json({ error: 'Failed to create post' });
                }
                
                const postId = this.lastID;
                
                res.status(201).json({
                    success: true,
                    message: 'Post created successfully',
                    post: {
                        id: postId,
                        title,
                        excerpt: content.substring(0, 200) + '...',
                        tags: tagsArray,
                        is_encrypted: is_encrypted ? 1 : 0,
                        created_at: new Date().toISOString()
                    }
                });
            }
        );
    } catch (error) {
        console.error('Error creating post:', error);
        res.status(500).json({ error: 'Failed to create post' });
    }
});

app.get('/api/posts', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const offset = (page - 1) * limit;
        
        // Get posts with user info
        db.all(`
            SELECT p.*, u.username, u.display_name, u.avatar_url 
            FROM posts p 
            JOIN users u ON p.user_id = u.id 
            WHERE p.is_published = 1 
            ORDER BY p.created_at DESC 
            LIMIT ? OFFSET ?
        `, [limit, offset], (err, rows) => {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }
            
            // Format response (don't include encrypted content)
            const posts = rows.map(row => ({
                id: row.id,
                title: row.title,
                excerpt: row.excerpt,
                tags: JSON.parse(row.tags || '[]'),
                user: {
                    id: row.user_id,
                    username: row.username,
                    display_name: row.display_name,
                    avatar_url: row.avatar_url
                },
                stats: {
                    views: row.view_count,
                    likes: row.like_count,
                    comments: row.comment_count
                },
                is_encrypted: row.is_encrypted,
                created_at: row.created_at,
                updated_at: row.updated_at
            }));
            
            // Get total count
            db.get('SELECT COUNT(*) as total FROM posts WHERE is_published = 1', (err, countRow) => {
                if (err) {
                    return res.status(500).json({ error: 'Database error' });
                }
                
                res.json({
                    success: true,
                    posts,
                    pagination: {
                        page,
                        limit,
                        total: countRow.total,
                        totalPages: Math.ceil(countRow.total / limit)
                    }
                });
            });
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch posts' });
    }
});

app.get('/api/posts/:id', isAuthenticated, async (req, res) => {
    try {
        const postId = req.params.id;
        const userId = req.user.id;
        
        db.get(`
            SELECT p.*, u.username, u.display_name, u.avatar_url 
            FROM posts p 
            JOIN users u ON p.user_id = u.id 
            WHERE p.id = ? AND p.is_published = 1
        `, [postId], async (err, row) => {
            if (err || !row) {
                return res.status(404).json({ error: 'Post not found' });
            }
            
            // Update view count
            db.run('UPDATE posts SET view_count = view_count + 1 WHERE id = ?', [postId]);
            
            // Prepare response
            const response = {
                id: row.id,
                title: row.title,
                tags: JSON.parse(row.tags || '[]'),
                user: {
                    id: row.user_id,
                    username: row.username,
                    display_name: row.display_name,
                    avatar_url: row.avatar_url
                },
                stats: {
                    views: row.view_count + 1,
                    likes: row.like_count,
                    comments: row.comment_count
                },
                is_encrypted: row.is_encrypted,
                created_at: row.created_at,
                updated_at: row.updated_at
            };
            
            // If post is encrypted, check if user can decrypt it
            if (row.is_encrypted) {
                // Only the post author can decrypt
                if (row.user_id === userId) {
                    try {
                        const userKey = generateUserKey(userId);
                        const encryptedDir = process.env.ENCRYPTED_DIR || './encrypted_posts';
                        const filePath = path.join(encryptedDir, row.content_key);
                        
                        if (fs.existsSync(filePath)) {
                            const encryptedContent = fs.readFileSync(filePath, 'utf8');
                            const decryptedContent = decryptText(encryptedContent, userKey);
                            response.content = decryptedContent;
                        } else {
                            response.content = '[Content unavailable]';
                        }
                    } catch (decryptError) {
                        response.content = '[Decryption failed]';
                    }
                } else {
                    response.content = '[Encrypted content - Author only]';
                }
            } else {
                response.content = row.content_key; // Plain text content
            }
            
            res.json({
                success: true,
                post: response
            });
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch post' });
    }
});

// Like/Unlike post
app.post('/api/posts/:id/like', isAuthenticated, async (req, res) => {
    try {
        const postId = req.params.id;
        const userId = req.user.id;
        
        // Check if already liked
        db.get('SELECT id FROM likes WHERE user_id = ? AND post_id = ?', [userId, postId], (err, like) => {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }
            
            if (like) {
                // Unlike
                db.run('DELETE FROM likes WHERE id = ?', [like.id], function(err) {
                    if (err) {
                        return res.status(500).json({ error: 'Failed to unlike' });
                    }
                    
                    db.run('UPDATE posts SET like_count = like_count - 1 WHERE id = ?', [postId]);
                    
                    res.json({
                        success: true,
                        liked: false,
                        message: 'Post unliked'
                    });
                });
            } else {
                // Like
                db.run('INSERT INTO likes (user_id, post_id) VALUES (?, ?)', [userId, postId], function(err) {
                    if (err) {
                        return res.status(500).json({ error: 'Failed to like' });
                    }
                    
                    db.run('UPDATE posts SET like_count = like_count + 1 WHERE id = ?', [postId]);
                    
                    res.json({
                        success: true,
                        liked: true,
                        message: 'Post liked'
                    });
                });
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to process like' });
    }
});

// Follow/Unfollow user
app.post('/api/users/:id/follow', isAuthenticated, async (req, res) => {
    try {
        const targetUserId = req.params.id;
        const followerId = req.user.id;
        
        if (targetUserId == followerId) {
            return res.status(400).json({ error: 'Cannot follow yourself' });
        }
        
        // Check if already following
        db.get('SELECT id FROM followers WHERE follower_id = ? AND following_id = ?', 
            [followerId, targetUserId], (err, follow) => {
            
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }
            
            if (follow) {
                // Unfollow
                db.run('DELETE FROM followers WHERE id = ?', [follow.id], function(err) {
                    if (err) {
                        return res.status(500).json({ error: 'Failed to unfollow' });
                    }
                    
                    res.json({
                        success: true,
                        following: false,
                        message: 'User unfollowed'
                    });
                });
            } else {
                // Follow
                db.run('INSERT INTO followers (follower_id, following_id) VALUES (?, ?)', 
                    [followerId, targetUserId], function(err) {
                    
                    if (err) {
                        return res.status(500).json({ error: 'Failed to follow' });
                    }
                    
                    res.json({
                        success: true,
                        following: true,
                        message: 'User followed'
                    });
                });
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to process follow' });
    }
});

// User profile
app.get('/api/users/:username', async (req, res) => {
    try {
        const username = req.params.username;
        
        db.get(`
            SELECT id, username, display_name, avatar_url, created_at,
                   (SELECT COUNT(*) FROM posts WHERE user_id = users.id AND is_published = 1) as post_count,
                   (SELECT COUNT(*) FROM followers WHERE following_id = users.id) as follower_count,
                   (SELECT COUNT(*) FROM followers WHERE follower_id = users.id) as following_count
            FROM users 
            WHERE username = ?
        `, [username], (err, user) => {
            if (err || !user) {
                return res.status(404).json({ error: 'User not found' });
            }
            
            res.json({
                success: true,
                user
            });
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch user' });
    }
});

// User's posts
app.get('/api/users/:username/posts', async (req, res) => {
    try {
        const username = req.params.username;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const offset = (page - 1) * limit;
        
        db.all(`
            SELECT p.* 
            FROM posts p 
            JOIN users u ON p.user_id = u.id 
            WHERE u.username = ? AND p.is_published = 1 
            ORDER BY p.created_at DESC 
            LIMIT ? OFFSET ?
        `, [username, limit, offset], (err, rows) => {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }
            
            const posts = rows.map(row => ({
                id: row.id,
                title: row.title,
                excerpt: row.excerpt,
                tags: JSON.parse(row.tags || '[]'),
                stats: {
                    views: row.view_count,
                    likes: row.like_count,
                    comments: row.comment_count
                },
                created_at: row.created_at
            }));
            
            res.json({
                success: true,
                posts,
                pagination: {
                    page,
                    limit,
                    total: rows.length,
                    totalPages: Math.ceil(rows.length / limit)
                }
            });
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch user posts' });
    }
});

// Admin endpoints (protected)
app.get('/api/admin/stats', isAuthenticated, async (req, res) => {
    try {
        if (!req.user.is_admin) {
            return res.status(403).json({ error: 'Admin access required' });
        }
        
        db.get(`
            SELECT 
                (SELECT COUNT(*) FROM users) as total_users,
                (SELECT COUNT(*) FROM posts) as total_posts,
                (SELECT COUNT(*) FROM posts WHERE DATE(created_at) = DATE('now')) as posts_today,
                (SELECT COUNT(*) FROM users WHERE DATE(created_at) = DATE('now')) as users_today
        `, (err, stats) => {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }
            
            res.json({
                success: true,
                stats
            });
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(err.status || 500).json({
        error: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong!'
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

// Create necessary directories
const dirs = [
    process.env.UPLOAD_DIR || './uploads',
    process.env.ENCRYPTED_DIR || './encrypted_posts',
    './database'
];

dirs.forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

// Start server
const server = app.listen(PORT, () => {
    console.log(`
    🚀 ECRYPT Server started!
    ==========================================
    🔗 Frontend: http://localhost:${PORT}
    🔧 API: http://localhost:${PORT}/api
    🔐 Auth: Google & Twitter/X OAuth
    💾 Database: ${process.env.DB_PATH || './database/ecrypt.db'}
    🔒 Encryption: AES-256-CBC enabled
    ==========================================
    👤 Developer: 0xEixa
    🐦 X: https://x.com/eixaid
    📱 Telegram: https://t.me/WeAreZorg
    📺 YouTube: cryptoxmart
    ==========================================
    `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received. Shutting down gracefully...');
    server.close(() => {
        console.log('Server closed.');
        db.close();
        process.exit(0);
    });
});

process.on('SIGINT', () => {
    console.log('SIGINT received. Shutting down gracefully...');
    server.close(() => {
        console.log('Server closed.');
        db.close();
        process.exit(0);
    });
});
