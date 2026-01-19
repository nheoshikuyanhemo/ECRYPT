from flask import Flask, jsonify, request
from flask_cors import CORS
import json
import os
from datetime import datetime
import hashlib
import base64

app = Flask(__name__)
CORS(app, supports_credentials=True)

# Simple in-memory storage for API
users = {}
posts = []
comments = {}

@app.route('/')
def index():
    return jsonify({
        "name": "ECRYPT API",
        "version": "1.0.0",
        "description": "Encrypted Blogging Platform API",
        "author": "0xEixa",
        "endpoints": {
            "auth": "/api/auth/*",
            "posts": "/api/posts/*",
            "users": "/api/users/*"
        }
    })

@app.route('/api/auth/status', methods=['GET'])
def auth_status():
    # Simple auth simulation
    user_id = request.headers.get('X-User-Id')
    if user_id and user_id in users:
        return jsonify({
            "authenticated": True,
            "user": users[user_id]
        })
    return jsonify({"authenticated": False})

@app.route('/api/auth/register', methods=['POST'])
def register():
    data = request.json
    user_id = hashlib.sha256(data['email'].encode()).hexdigest()[:16]
    
    users[user_id] = {
        "id": user_id,
        "username": data.get('username'),
        "email": data['email'],
        "display_name": data.get('display_name', data.get('username')),
        "created_at": datetime.now().isoformat()
    }
    
    return jsonify({
        "success": True,
        "user": users[user_id],
        "message": "Registration successful"
    }), 201

@app.route('/api/posts', methods=['GET'])
def get_posts():
    page = int(request.args.get('page', 1))
    limit = int(request.args.get('limit', 20))
    
    # Filter only public posts
    public_posts = [p for p in posts if p.get('is_published', True)]
    
    # Pagination
    start = (page - 1) * limit
    end = start + limit
    paginated_posts = public_posts[start:end]
    
    # Remove encrypted content for list view
    for post in paginated_posts:
        if 'content' in post and post.get('is_encrypted'):
            post['content'] = '[ENCRYPTED CONTENT]'
    
    return jsonify({
        "success": True,
        "posts": paginated_posts,
        "pagination": {
            "page": page,
            "limit": limit,
            "total": len(public_posts),
            "total_pages": (len(public_posts) + limit - 1) // limit
        }
    })

@app.route('/api/posts', methods=['POST'])
def create_post():
    data = request.json
    user_id = request.headers.get('X-User-Id')
    
    if not user_id:
        return jsonify({"error": "Authentication required"}), 401
    
    # Simple encryption simulation (base64 for demo)
    content = data.get('content', '')
    is_encrypted = data.get('is_encrypted', True)
    
    if is_encrypted:
        encrypted_content = base64.b64encode(content.encode()).decode()
    else:
        encrypted_content = content
    
    new_post = {
        "id": len(posts) + 1,
        "user_id": user_id,
        "title": data['title'],
        "content": encrypted_content,
        "excerpt": content[:200] + '...' if len(content) > 200 else content,
        "tags": data.get('tags', []),
        "is_encrypted": is_encrypted,
        "view_count": 0,
        "like_count": 0,
        "comment_count": 0,
        "is_published": True,
        "created_at": datetime.now().isoformat(),
        "updated_at": datetime.now().isoformat()
    }
    
    posts.append(new_post)
    
    # Prepare response (don't send encrypted content)
    response_post = new_post.copy()
    if is_encrypted:
        response_post['content'] = '[ENCRYPTED - AUTHOR ONLY]'
    
    return jsonify({
        "success": True,
        "post": response_post,
        "message": "Post created successfully"
    }), 201

@app.route('/api/posts/<int:post_id>', methods=['GET'])
def get_post(post_id):
    user_id = request.headers.get('X-User-Id')
    
    post = next((p for p in posts if p['id'] == post_id), None)
    if not post:
        return jsonify({"error": "Post not found"}), 404
    
    # Update view count
    post['view_count'] += 1
    
    # Prepare response
    response_post = post.copy()
    
    # Only show content if user is author or post is not encrypted
    if post.get('is_encrypted'):
        if user_id == post['user_id']:
            # Decrypt for author
            try:
                response_post['content'] = base64.b64decode(post['content']).decode()
            except:
                response_post['content'] = '[Decryption failed]'
        else:
            response_post['content'] = '[ENCRYPTED CONTENT - AUTHOR ONLY]'
    
    return jsonify({
        "success": True,
        "post": response_post
    })

@app.route('/api/posts/<int:post_id>/like', methods=['POST'])
def like_post(post_id):
    user_id = request.headers.get('X-User-Id')
    
    if not user_id:
        return jsonify({"error": "Authentication required"}), 401
    
    post = next((p for p in posts if p['id'] == post_id), None)
    if not post:
        return jsonify({"error": "Post not found"}), 404
    
    # Simple like logic
    post['like_count'] += 1
    
    return jsonify({
        "success": True,
        "liked": True,
        "like_count": post['like_count'],
        "message": "Post liked"
    })

if __name__ == '__main__':
    port = int(os.environ.get('API_PORT', 5000))
    print(f"🔧 ECRYPT API Server starting on port {port}...")
    app.run(debug=False, port=port, host='0.0.0.0')
