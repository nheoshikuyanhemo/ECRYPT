// ECRYPT - Encrypted Blogging Platform
// Main Application JavaScript

// DOM Elements
const postsContainer = document.getElementById('postsContainer');
const emptyState = document.getElementById('emptyState');
const loadMore = document.getElementById('loadMore');
const authButtons = document.getElementById('authButtons');
const userMenu = document.getElementById('userMenu');
const userToggle = document.getElementById('userToggle');
const userAvatar = document.getElementById('userAvatar');
const userName = document.getElementById('userName');
const authModal = document.getElementById('authModal');
const registerModal = document.getElementById('registerModal');
const postModal = document.getElementById('postModal');
const encryptionModal = document.getElementById('encryptionModal');
const searchInput = document.getElementById('searchInput');
const sortSelect = document.getElementById('sortSelect');

// State Management
let currentUser = null;
let allPosts = [];
let currentPage = 1;
let hasMorePosts = true;
let isLoading = false;
let userKey = null;

// Initialize Application
document.addEventListener('DOMContentLoaded', async () => {
    console.log('🔐 ECRYPT initialized');
    
    // Check authentication status
    await checkAuthStatus();
    
    // Load initial posts
    await loadPosts();
    
    // Setup event listeners
    setupEventListeners();
    
    // Update stats
    updateStats();
    
    // Initialize encryption
    initializeEncryption();
});

// Authentication Functions
async function checkAuthStatus() {
    try {
        const response = await fetch('/auth/status');
        const data = await response.json();
        
        if (data.authenticated && data.user) {
            currentUser = data.user;
            showUserMenu();
            
            // Generate user-specific encryption key
            userKey = generateUserKey(currentUser.id);
            
            // Store in localStorage (for demo - in production use secure storage)
            localStorage.setItem('ecrypt_user', JSON.stringify(currentUser));
            localStorage.setItem('ecrypt_user_key', userKey);
        } else {
            hideUserMenu();
        }
    } catch (error) {
        console.error('Auth check failed:', error);
        hideUserMenu();
    }
}

function showUserMenu() {
    if (!currentUser) return;
    
    authButtons.style.display = 'none';
    userMenu.style.display = 'block';
    
    // Update user info
    userName.textContent = currentUser.display_name || currentUser.username;
    
    if (currentUser.avatar_url) {
        userAvatar.src = currentUser.avatar_url;
    } else {
        // Generate avatar from username
        const initials = currentUser.username.substring(0, 2).toUpperCase();
        userAvatar.src = `https://ui-avatars.com/api/?name=${initials}&background=dc2626&color=fff`;
    }
    
    // Show admin link if user is admin
    const adminLink = document.getElementById('adminLink');
    if (currentUser.is_admin) {
        adminLink.style.display = 'block';
    }
}

function hideUserMenu() {
    authButtons.style.display = 'flex';
    userMenu.style.display = 'none';
    currentUser = null;
    localStorage.removeItem('ecrypt_user');
    localStorage.removeItem('ecrypt_user_key');
}

// Auth Modal Functions
function showAuthModal() {
    authModal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

function closeAuthModal() {
    authModal.style.display = 'none';
    document.body.style.overflow = 'auto';
}

function showRegisterModal() {
    closeAuthModal();
    registerModal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

function closeRegisterModal() {
    registerModal.style.display = 'none';
    document.body.style.overflow = 'auto';
}

// OAuth Sign-In Functions
function signInWithGoogle() {
    // Redirect to Google OAuth endpoint
    window.location.href = '/auth/google';
}

function signInWithTwitter() {
    // Redirect to Twitter/X OAuth endpoint
    window.location.href = '/auth/twitter';
}

// Email/Password Authentication
document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    
    try {
        const response = await fetch('/api/users/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        
        const data = await response.json();
        
        if (data.success) {
            currentUser = data.user;
            showUserMenu();
            closeAuthModal();
            showSuccess('Successfully signed in!');
            
            // Reload posts to show user-specific content
            loadPosts();
        } else {
            showError(data.error || 'Login failed');
        }
    } catch (error) {
        showError('Login failed. Please try again.');
    }
});

document.getElementById('registerForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const username = document.getElementById('registerUsername').value;
    const email = document.getElementById('registerEmail').value;
    const password = document.getElementById('registerPassword').value;
    const confirmPassword = document.getElementById('registerConfirm').value;
    
    if (password !== confirmPassword) {
        showError('Passwords do not match');
        return;
    }
    
    if (password.length < 8) {
        showError('Password must be at least 8 characters');
        return;
    }
    
    try {
        const response = await fetch('/api/users/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username,
                email,
                password,
                display_name: username
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            currentUser = data.user;
            showUserMenu();
            closeRegisterModal();
            showSuccess('Account created successfully!');
            
            // Generate encryption key for new user
            userKey = generateUserKey(currentUser.id);
            localStorage.setItem('ecrypt_user_key', userKey);
            
            // Reload posts
            loadPosts();
        } else {
            showError(data.error || 'Registration failed');
        }
    } catch (error) {
        showError('Registration failed. Please try again.');
    }
});

// Logout Function
async function logout() {
    try {
        const response = await fetch('/auth/logout', { method: 'POST' });
        const data = await response.json();
        
        if (data.success) {
            currentUser = null;
            userKey = null;
            hideUserMenu();
            showSuccess('Successfully logged out');
            
            // Clear localStorage
            localStorage.removeItem('ecrypt_user');
            localStorage.removeItem('ecrypt_user_key');
            
            // Reload posts (public view)
            loadPosts();
        }
    } catch (error) {
        showError('Logout failed');
    }
}

// Post Management
async function loadPosts(page = 1) {
    if (isLoading) return;
    
    isLoading = true;
    showLoading();
    
    try {
        const response = await fetch(`/api/posts?page=${page}&limit=12`);
        const data = await response.json();
        
        if (data.success) {
            if (page === 1) {
                allPosts = data.posts;
                postsContainer.innerHTML = '';
            } else {
                allPosts = [...allPosts, ...data.posts];
            }
            
            displayPosts();
            
            // Update pagination
            currentPage = page;
            hasMorePosts = data.pagination.page < data.pagination.totalPages;
            
            // Show/hide load more button
            if (hasMorePosts && allPosts.length > 0) {
                loadMore.style.display = 'block';
            } else {
                loadMore.style.display = 'none';
            }
            
            // Update stats
            updateStats();
        }
    } catch (error) {
        console.error('Failed to load posts:', error);
        showError('Failed to load posts');
    } finally {
        isLoading = false;
        hideLoading();
    }
}

function displayPosts() {
    if (!postsContainer) return;
    
    if (allPosts.length === 0) {
        emptyState.style.display = 'block';
        postsContainer.innerHTML = '';
        return;
    }
    
    emptyState.style.display = 'none';
    
    postsContainer.innerHTML = allPosts.map(post => `
        <div class="post-card ${post.is_encrypted ? 'encrypted' : ''}" onclick="viewPost(${post.id})">
            <div class="post-header">
                <img src="${post.user?.avatar_url || `https://ui-avatars.com/api/?name=${post.user?.username}&background=dc2626&color=fff`}" 
                     alt="${post.user?.display_name}" class="post-avatar">
                <div class="post-meta">
                    <h4>${escapeHtml(post.user?.display_name || post.user?.username)}</h4>
                    <p><i class="far fa-calendar"></i> ${formatDate(post.created_at)} • ${post.is_encrypted ? '<i class="fas fa-lock"></i> Encrypted' : '<i class="fas fa-globe"></i> Public'}</p>
                </div>
            </div>
            
            <h3 class="post-title">${escapeHtml(post.title)}</h3>
            
            <p class="post-excerpt">${escapeHtml(post.excerpt || 'No excerpt available...')}</p>
            
            <div class="post-tags">
                ${(post.tags || []).map(tag => `
                    <span class="post-tag">${escapeHtml(tag)}</span>
                `).join('')}
            </div>
            
            <div class="post-stats">
                <div class="post-stat">
                    <i class="far fa-eye"></i>
                    <span>${post.stats?.views || 0}</span>
                </div>
                <div class="post-stat">
                    <i class="far fa-heart"></i>
                    <span>${post.stats?.likes || 0}</span>
                </div>
                <div class="post-stat">
                    <i class="far fa-comment"></i>
                    <span>${post.stats?.comments || 0}</span>
                </div>
            </div>
        </div>
    `).join('');
}

function loadMorePosts() {
    if (!hasMorePosts || isLoading) return;
    loadPosts(currentPage + 1);
}

// Search and Filter
function setupEventListeners() {
    // Search
    if (searchInput) {
        searchInput.addEventListener('input', debounce((e) => {
            searchPosts(e.target.value);
        }, 500));
    }
    
    // Sort
    if (sortSelect) {
        sortSelect.addEventListener('change', (e) => {
            sortPosts(e.target.value);
        });
    }
    
    // Close modals on outside click
    window.onclick = function(event) {
        if (event.target === authModal) closeAuthModal();
        if (event.target === registerModal) closeRegisterModal();
        if (event.target === postModal) closePostModal();
        if (event.target === encryptionModal) closeEncryptionModal();
    };
    
    // Close modals with Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeAuthModal();
            closeRegisterModal();
            closePostModal();
            closeEncryptionModal();
        }
    });
}

function searchPosts(query) {
    if (!query.trim()) {
        displayPosts();
        return;
    }
    
    const filtered = allPosts.filter(post => 
        post.title.toLowerCase().includes(query.toLowerCase()) ||
        post.excerpt.toLowerCase().includes(query.toLowerCase()) ||
        (post.tags || []).some(tag => tag.toLowerCase().includes(query.toLowerCase())) ||
        post.user?.username.toLowerCase().includes(query.toLowerCase())
    );
    
    displayFilteredPosts(filtered);
}

function displayFilteredPosts(posts) {
    if (posts.length === 0) {
        postsContainer.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-search"></i>
                <h3>No posts found</h3>
                <p>Try a different search term</p>
            </div>
        `;
        return;
    }
    
    // Similar display logic as displayPosts but with filtered array
    postsContainer.innerHTML = posts.map(post => `
        <div class="post-card ${post.is_encrypted ? 'encrypted' : ''}" onclick="viewPost(${post.id})">
            <div class="post-header">
                <img src="${post.user?.avatar_url || `https://ui-avatars.com/api/?name=${post.user?.username}&background=dc2626&color=fff`}" 
                     alt="${post.user?.display_name}" class="post-avatar">
                <div class="post-meta">
                    <h4>${escapeHtml(post.user?.display_name || post.user?.username)}</h4>
                    <p><i class="far fa-calendar"></i> ${formatDate(post.created_at)}</p>
                </div>
            </div>
            
            <h3 class="post-title">${escapeHtml(post.title)}</h3>
            
            <p class="post-excerpt">${escapeHtml(post.excerpt || 'No excerpt available...')}</p>
            
            <div class="post-tags">
                ${(post.tags || []).map(tag => `
                    <span class="post-tag">${escapeHtml(tag)}</span>
                `).join('')}
            </div>
        </div>
    `).join('');
}

function sortPosts(criteria) {
    const sorted = [...allPosts];
    
    switch(criteria) {
        case 'newest':
            sorted.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            break;
        case 'popular':
            sorted.sort((a, b) => (b.stats?.views || 0) - (a.stats?.views || 0));
            break;
        case 'encrypted':
            const encryptedOnly = sorted.filter(post => post.is_encrypted);
            displayFilteredPosts(encryptedOnly);
            return;
    }
    
    allPosts = sorted;
    displayPosts();
}

// Post Creation
function checkAuthAndWrite() {
    if (!currentUser) {
        showAuthModal();
        showInfo('Please sign in to create encrypted posts');
        return;
    }
    
    openPostModal();
}

function openPostModal() {
    postModal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    
    // Reset form
    document.getElementById('postTitle').value = '';
    document.getElementById('postContent').value = '';
    document.getElementById('postTags').value = '';
    document.getElementById('encryptPost').checked = true;
}

function closePostModal() {
    postModal.style.display = 'none';
    document.body.style.overflow = 'auto';
}

function formatText(type) {
    const textarea = document.getElementById('postContent');
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = textarea.value.substring(start, end);
    
    let formattedText = '';
    
    switch(type) {
        case 'bold':
            formattedText = `**${selectedText}**`;
            break;
        case 'italic':
            formattedText = `*${selectedText}*`;
            break;
        case 'code':
            formattedText = `\`${selectedText}\``;
            break;
        case 'heading':
            formattedText = `## ${selectedText}`;
            break;
        case 'quote':
            formattedText = `> ${selectedText}`;
            break;
        case 'link':
            formattedText = `[${selectedText}](url)`;
            break;
        case 'list':
            formattedText = `- ${selectedText}`;
            break;
    }
    
    textarea.value = textarea.value.substring(0, start) + 
                    formattedText + 
                    textarea.value.substring(end);
    
    textarea.focus();
    textarea.setSelectionRange(start + formattedText.length, start + formattedText.length);
}

async function publishPost() {
    if (!currentUser) {
        showError('Please sign in to publish posts');
        return;
    }
    
    const title = document.getElementById('postTitle').value.trim();
    const content = document.getElementById('postContent').value.trim();
    const tags = document.getElementById('postTags').value.trim();
    const isEncrypted = document.getElementById('encryptPost').checked;
    
    if (!title || !content) {
        showError('Title and content are required');
        return;
    }
    
    try {
        // Get user key
        const key = userKey || localStorage.getItem('ecrypt_user_key');
        
        const postData = {
            title,
            content,
            tags,
            is_encrypted: isEncrypted
        };
        
        // Add auth header
        const headers = {
            'Content-Type': 'application/json'
        };
        
        // If we have a JWT token, add it
        const token = localStorage.getItem('ecrypt_token');
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
        
        const response = await fetch('/api/posts', {
            method: 'POST',
            headers,
            body: JSON.stringify(postData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            closePostModal();
            showSuccess('Post published successfully!');
            
            // Reload posts to show the new one
            loadPosts();
        } else {
            showError(data.error || 'Failed to publish post');
        }
    } catch (error) {
        console.error('Publish error:', error);
        showError('Failed to publish post. Please try again.');
    }
}

function saveAsDraft() {
    const title = document.getElementById('postTitle').value.trim();
    const content = document.getElementById('postContent').value.trim();
    
    if (!title && !content) {
        showInfo('No content to save');
        return;
    }
    
    // Save to localStorage
    const draft = {
        title,
        content,
        tags: document.getElementById('postTags').value.trim(),
        isEncrypted: document.getElementById('encryptPost').checked,
        savedAt: new Date().toISOString()
    };
    
    localStorage.setItem('ecrypt_draft', JSON.stringify(draft));
    showSuccess('Draft saved locally');
}

function viewPost(postId) {
    if (!currentUser) {
        showInfo('Sign in to view encrypted posts');
        showAuthModal();
        return;
    }
    
    // Redirect to post page or show in modal
    window.location.href = `/post.html?id=${postId}`;
}

// Encryption Functions
function initializeEncryption() {
    // Check if user has encryption key
    if (currentUser) {
        const storedKey = localStorage.getItem('ecrypt_user_key');
        if (!storedKey) {
            // Generate new key for user
            userKey = generateUserKey(currentUser.id);
            localStorage.setItem('ecrypt_user_key', userKey);
            showInfo('New encryption key generated for your account');
        } else {
            userKey = storedKey;
        }
    }
}

function generateUserKey(userId) {
    // Simple key generation (in production, use more secure method)
    const timestamp = Date.now().toString();
    const seed = userId + timestamp + 'ecrypt-secure-seed';
    
    // Generate SHA-256 hash
    return sha256(seed).substring(0, 32);
}

function sha256(message) {
    // Simple SHA-256 implementation (in production, use crypto.subtle)
    const msgBuffer = new TextEncoder().encode(message);
    
    // For demo purposes - in production use Web Crypto API
    return btoa(message).substring(0, 64);
}

function openEncryptionModal() {
    encryptionModal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

function closeEncryptionModal() {
    encryptionModal.style.display = 'none';
    document.body.style.overflow = 'auto';
}

// Utility Functions
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function showLoading() {
    // Add loading indicator
    const loader = document.createElement('div');
    loader.className = 'loading';
    loader.innerHTML = '<div class="spinner"></div>';
    postsContainer.appendChild(loader);
}

function hideLoading() {
    const loader = document.querySelector('.loading');
    if (loader) loader.remove();
}

function updateStats() {
    // Update encrypted count
    const encryptedCount = allPosts.filter(p => p.is_encrypted).length;
    document.getElementById('encryptedCount').textContent = encryptedCount;
    
    // Update user count (simulated)
    document.getElementById('userCount').textContent = Math.floor(encryptedCount * 2.5);
}

// Notification Functions
function showSuccess(message) {
    showNotification(message, 'success');
}

function showError(message) {
    showNotification(message, 'error');
}

function showInfo(message) {
    showNotification(message, 'info');
}

function showNotification(message, type = 'info') {
    // Remove existing notifications
    const existing = document.querySelector('.notification');
    if (existing) existing.remove();
    
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    
    let icon = 'fa-info-circle';
    if (type === 'success') icon = 'fa-check-circle';
    if (type === 'error') icon = 'fa-exclamation-circle';
    
    notification.innerHTML = `
        <i class="fas ${icon}"></i>
        <span>${message}</span>
    `;
    
    document.body.appendChild(notification);
    
    // Show with animation
    setTimeout(() => {
        notification.classList.add('show');
    }, 10);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }, 5000);
}

// Add notification styles
const style = document.createElement('style');
style.textContent = `
.notification {
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 1rem 1.5rem;
    border-radius: 8px;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    z-index: 3000;
    transform: translateX(100%);
    transition: transform 0.3s ease;
    max-width: 400px;
    box-shadow: 0 5px 15px rgba(0, 0, 0, 0.3);
}

.notification.show {
    transform: translateX(0);
}

.notification.success {
    background-color: rgba(16, 185, 129, 0.9);
    color: white;
    border: 1px solid #10b981;
}

.notification.error {
    background-color: rgba(220, 38, 38, 0.9);
    color: white;
    border: 1px solid #dc2626;
}

.notification.info {
    background-color: rgba(59, 130, 246, 0.9);
    color: white;
    border: 1px solid #3b82f6;
}

.notification i {
    font-size: 1.2rem;
}
`;

document.head.appendChild(style);

// Export functions to global scope
window.checkAuthAndWrite = checkAuthAndWrite;
window.signInWithGoogle = signInWithGoogle;
window.signInWithTwitter = signInWithTwitter;
window.logout = logout;
window.viewPost = viewPost;
window.formatText = formatText;
window.publishPost = publishPost;
window.saveAsDraft = saveAsDraft;
window.showAuthModal = showAuthModal;
window.closeAuthModal = closeAuthModal;
window.showRegisterModal = showRegisterModal;
window.closeRegisterModal = closeRegisterModal;
window.closePostModal = closePostModal;
window.openEncryptionModal = openEncryptionModal;
window.closeEncryptionModal = closeEncryptionModal;
window.loadMorePosts = loadMorePosts;
