const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');
const crypto = require('crypto');
require('dotenv').config();

const db = new sqlite3.Database(process.env.DB_PATH || './database/ecrypt.db');

async function setupDatabase() {
    console.log('🔧 Setting up ECRYPT database...\n');
    
    // Create admin user
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@ecrypt.com';
    const adminUsername = process.env.ADMIN_USERNAME || 'eixa';
    const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123';
    
    try {
        // Hash admin password
        const hashedPassword = await bcrypt.hash(adminPassword, 10);
        
        // Check if admin exists
        db.get('SELECT id FROM users WHERE email = ?', [adminEmail], async (err, row) => {
            if (err) {
                console.error('❌ Database error:', err);
                process.exit(1);
            }
            
            if (row) {
                console.log('✅ Admin user already exists');
            } else {
                // Create admin user
                db.run(`INSERT INTO users (username, email, password, display_name, is_admin, is_verified) 
                        VALUES (?, ?, ?, ?, 1, 1)`,
                    [adminUsername, adminEmail, hashedPassword, '0xEixa'],
                    function(err) {
                        if (err) {
                            console.error('❌ Failed to create admin user:', err);
                            process.exit(1);
                        }
                        
                        console.log('✅ Admin user created successfully!');
                        console.log(`👤 Username: ${adminUsername}`);
                        console.log(`📧 Email: ${adminEmail}`);
                        console.log(`🔑 Password: ${adminPassword}`);
                        console.log('\n⚠️  IMPORTANT: Change the password immediately after first login!');
                    }
                );
            }
        });
        
        // Create sample encrypted posts
        setTimeout(() => {
            createSamplePosts();
        }, 1000);
        
    } catch (error) {
        console.error('❌ Setup failed:', error);
        process.exit(1);
    }
}

function createSamplePosts() {
    console.log('\n📝 Creating sample encrypted posts...');
    
    const samplePosts = [
        {
            title: "Welcome to ECRYPT",
            content: "# Welcome to ECRYPT\n\n**ECRYPT** is a secure, encrypted blogging platform where you own your content completely.\n\n## Features:\n- 🔒 End-to-end encryption\n- 👤 Decentralized identity\n- 📝 Secure posting\n- 🔗 Social integration\n- 💾 Full ownership\n\nYour content is encrypted with your unique key. Only you can decrypt it.",
            tags: ["welcome", "encryption", "security"],
            userId: 1 // Admin user
        },
        {
            title: "Understanding End-to-End Encryption",
            content: "## What is End-to-End Encryption?\n\nEnd-to-end encryption (E2EE) ensures that only you and the intended recipient can read the content.\n\n### How it works on ECRYPT:\n1. Each user has a unique encryption key\n2. Content is encrypted BEFORE saving\n3. Keys are never stored on our servers\n4. Only you can decrypt your content\n\n> Your privacy is our priority.",
            tags: ["encryption", "privacy", "security"],
            userId: 1
        },
        {
            title: "Getting Started with Secure Blogging",
            content: "## Your First Encrypted Post\n\n1. **Sign up** using Google, X, or email\n2. **Create** your first encrypted post\n3. **Share** with your audience\n4. **Manage** your content securely\n\n### Tips:\n- Always verify your encryption status\n- Backup your recovery keys\n- Use strong, unique passwords\n- Enable 2FA when available\n\n```javascript\n// Example of secure content\nconst encrypted = encrypt(content, userKey);\nsaveToBlockchain(encrypted);\n```",
            tags: ["tutorial", "beginners", "security"],
            userId: 1
        }
    ];
    
    let createdCount = 0;
    
    samplePosts.forEach((post, index) => {
        setTimeout(() => {
            // Generate encryption key for user
            const userKey = crypto.createHash('sha256')
                .update(post.userId + (process.env.ENCRYPTION_KEY || 'default-key'))
                .digest('hex')
                .slice(0, 32);
            
            // Simple encryption for demo (in production, use proper encryption)
            const encryptedContent = Buffer.from(post.content).toString('base64');
            const contentKey = `sample_post_${index + 1}.enc`;
            
            // Save to encrypted directory
            const fs = require('fs');
            const path = require('path');
            const encryptedDir = process.env.ENCRYPTED_DIR || './encrypted_posts';
            
            if (!fs.existsSync(encryptedDir)) {
                fs.mkdirSync(encryptedDir, { recursive: true });
            }
            
            const filePath = path.join(encryptedDir, contentKey);
            fs.writeFileSync(filePath, encryptedContent);
            
            // Insert into database
            db.run(`INSERT INTO posts (user_id, title, content_key, excerpt, tags, is_encrypted, encryption_key_hash) 
                    VALUES (?, ?, ?, ?, ?, 1, ?)`,
                [
                    post.userId,
                    post.title,
                    contentKey,
                    post.content.substring(0, 200) + '...',
                    JSON.stringify(post.tags),
                    crypto.createHash('sha256').update(userKey).digest('hex')
                ],
                function(err) {
                    if (err) {
                        console.error(`❌ Failed to create sample post ${index + 1}:`, err);
                        return;
                    }
                    
                    createdCount++;
                    console.log(`✅ Created sample post: "${post.title}"`);
                    
                    if (createdCount === samplePosts.length) {
                        console.log('\n🎉 Setup completed successfully!');
                        console.log('==========================================');
                        console.log('🚀 Start the server with: npm start');
                        console.log('🌐 Access at: http://localhost:3000');
                        console.log('🔐 Admin login: Use the credentials above');
                        console.log('==========================================\n');
                        db.close();
                    }
                }
            );
        }, index * 500);
    });
}

// Run setup
setupDatabase();
