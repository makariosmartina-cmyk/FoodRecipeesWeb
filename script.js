let currentUser = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
    loadPage('home');
    
    // Close modals when clicking outside
    window.onclick = function(event) {
        if (event.target.classList.contains('modal')) {
            event.target.style.display = 'none';
        }
    }
});

// Check authentication
async function checkAuth() {
    try {
        const response = await fetch('api.php?action=checkAuth');
        const data = await response.json();
        if (data.logged_in) {
            currentUser = data.user;
            updateNav();
        }
    } catch(e) {
        console.error('Auth check failed:', e);
    }
}

// Update navigation based on auth status
function updateNav() {
    const authLinks = document.getElementById('authLinks');
    if (!authLinks) return;
    
    if (currentUser) {
        if (currentUser.role === 'admin') {
            authLinks.innerHTML = `
                <li><a href="#" onclick="loadPage('admin'); return false;">⚙️ Admin Panel</a></li>
                <li><a href="#" onclick="loadPage('favorites'); return false;">❤️ Favorites</a></li>
                <li><a href="#" onclick="logout(); return false;">🚪 Logout (${currentUser.full_name})</a></li>
            `;
        } else {
            authLinks.innerHTML = `
                <li><a href="#" onclick="loadPage('favorites'); return false;">❤️ Favorites</a></li>
                <li><a href="#" onclick="logout(); return false;">🚪 Logout (${currentUser.full_name})</a></li>
            `;
        }
    } else {
        authLinks.innerHTML = `
            <li><a href="#" onclick="showLogin(); return false;">🔐 Login</a></li>
            <li><a href="#" onclick="showRegister(); return false;">📝 Register</a></li>
        `;
    }
}

// Page loader - FIXED
async function loadPage(page, params = {}) {
    const mainContent = document.getElementById('mainContent');
    if (!mainContent) return;
    
    mainContent.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i> Loading...</div>';
    
    let content = '';
    try {
        switch(page) {
            case 'home':
                content = await loadHome();
                break;
            case 'categories':
                content = await loadCategories();
                break;
            case 'category':
                content = await loadCategory(params.id);
                break;
            case 'recipe':
                content = await loadRecipe(params.id);
                break;
            case 'search':
                content = await loadSearch(params.query || '');
                break;
            case 'contact':
                content = loadContact();
                break;
            case 'favorites':
                content = await loadFavorites();
                break;
            case 'admin':
                content = await loadAdmin();
                break;
            default:
                content = await loadHome();
        }
        mainContent.innerHTML = content;
        window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch(e) {
        console.error('Page load error:', e);
        mainContent.innerHTML = '<div class="container"><div class="alert alert-error">Error loading page. Please refresh.</div></div>';
    }
}

// Load Homepage - FIXED
async function loadHome() {
    try {
        const response = await fetch('api.php?action=getCategories');
        const categories = await response.json();
        
        const recipesResponse = await fetch('api.php?action=getRecentRecipes');
        const recipes = await recipesResponse.json();
        
        return `
            <div class="hero">
                <div class="hero-content">
                    <h1>Welcome to RecipeHub</h1>
                    <p>Discover, Cook, and Share Amazing Recipes</p>
                    <div class="search-box">
                        <input type="text" id="homeSearchInput" placeholder="Search recipes by name, ingredient, or category..." />
                        <button onclick="performSearch()"><i class="fas fa-search"></i> Search</button>
                    </div>
                </div>
            </div>
            
            <div class="container">
                <h2 class="section-title">Recipe Categories</h2>
                <div class="categories-grid">
                    ${categories.map(cat => `
                        <div class="category-card" onclick="loadPage('category', {id: ${cat.category_id}})">
                            <div class="category-icon">🍽️</div>
                            <h3>${escapeHtml(cat.category_name)}</h3>
                            <p>${escapeHtml(cat.description || 'Delicious recipes')}</p>
                        </div>
                    `).join('')}
                </div>
            </div>
            
            <div class="container">
                <h2 class="section-title">Recent Recipes</h2>
                <div class="recipes-grid">
                    ${recipes.map(recipe => `
                        <div class="recipe-card" onclick="loadPage('recipe', {id: ${recipe.recipe_id}})">
                            <div class="recipe-image-placeholder">🍲</div>
                            <div class="recipe-info">
                                <h3>${escapeHtml(recipe.recipe_name)}</h3>
                                <div class="recipe-meta">
                                    <span>⏱️ Prep: ${recipe.preparation_time} min</span>
                                    <span>🍳 Cook: ${recipe.cooking_time} min</span>
                                </div>
                                <div class="recipe-meta">
                                    <span>👥 Serves: ${recipe.serving_size}</span>
                                    <span class="difficulty ${recipe.difficulty.toLowerCase()}">${recipe.difficulty}</span>
                                </div>
                                <button class="btn">View Recipe →</button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    } catch(e) {
        return '<div class="container"><div class="alert alert-error">Failed to load homepage</div></div>';
    }
}

// Load Categories Page
async function loadCategories() {
    try {
        const response = await fetch('api.php?action=getCategories');
        const categories = await response.json();
        
        return `
            <div class="container">
                <h1>All Recipe Categories</h1>
                <p>Browse our collection of delicious recipes by category</p>
                <div class="categories-grid" style="margin-top: 2rem;">
                    ${categories.map(cat => `
                        <div class="category-card" onclick="loadPage('category', {id: ${cat.category_id}})">
                            <div class="category-icon">🍽️</div>
                            <h3>${escapeHtml(cat.category_name)}</h3>
                            <p>${escapeHtml(cat.description || 'Explore delicious recipes')}</p>
                            <button class="btn">Browse →</button>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    } catch(e) {
        return '<div class="container"><div class="alert alert-error">Failed to load categories</div></div>';
    }
}

// Load Category Recipes - FIXED
async function loadCategory(categoryId) {
    try {
        const response = await fetch(`api.php?action=getRecipesByCategory&category_id=${categoryId}`);
        const data = await response.json();
        
        if (!data.recipes || data.recipes.length === 0) {
            return `
                <div class="container">
                    <h1>${escapeHtml(data.category || 'Category')}</h1>
                    <p>No recipes found in this category yet.</p>
                    <button class="btn" onclick="loadPage('home')">Back to Home</button>
                </div>
            `;
        }
        
        return `
            <div class="container">
                <h1>${escapeHtml(data.category)}</h1>
                <p>Found ${data.recipes.length} delicious recipes</p>
                <div class="recipes-grid" style="margin-top: 2rem;">
                    ${data.recipes.map(recipe => `
                        <div class="recipe-card" onclick="loadPage('recipe', {id: ${recipe.recipe_id}})">
                            <div class="recipe-image-placeholder">🍲</div>
                            <div class="recipe-info">
                                <h3>${escapeHtml(recipe.recipe_name)}</h3>
                                <div class="recipe-meta">
                                    <span>⏱️ ${recipe.preparation_time + recipe.cooking_time} min total</span>
                                    <span>👥 Serves ${recipe.serving_size}</span>
                                </div>
                                <span class="difficulty ${recipe.difficulty.toLowerCase()}">${recipe.difficulty}</span>
                                <button class="btn">View Recipe →</button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    } catch(e) {
        return '<div class="container"><div class="alert alert-error">Failed to load category</div></div>';
    }
}

// Load Single Recipe - FIXED
async function loadRecipe(recipeId) {
    try {
        const response = await fetch(`api.php?action=getRecipe&recipe_id=${recipeId}`);
        const recipe = await response.json();
        
        const ratingResponse = await fetch(`api.php?action=getRating&recipe_id=${recipeId}`);
        const rating = await ratingResponse.json();
        
        const reviewsResponse = await fetch(`api.php?action=getReviews&recipe_id=${recipeId}`);
        const reviews = await reviewsResponse.json();
        
        let isFavorite = false;
        if (currentUser) {
            const favResponse = await fetch(`api.php?action=checkFavorite&recipe_id=${recipeId}`);
            const favData = await favResponse.json();
            isFavorite = favData.is_favorite;
        }
        
        return `
            <div class="container">
                <div class="recipe-detail">
                    <button class="btn" onclick="loadPage('home')" style="margin-bottom: 1rem;">← Back to Home</button>
                    
                    <h1>${escapeHtml(recipe.recipe_name)}</h1>
                    
                    <div class="info-grid">
                        <div>⏱️ Preparation: ${recipe.preparation_time} min</div>
                        <div>🍳 Cooking: ${recipe.cooking_time} min</div>
                        <div>👥 Serves: ${recipe.serving_size} people</div>
                        <div>📊 Difficulty: ${recipe.difficulty}</div>
                    </div>
                    
                    ${currentUser ? `
                        <div class="rating-section">
                            <div class="star-rating">
                                ${[1,2,3,4,5].map(star => `
                                    <span class="star ${rating.user_rating >= star ? 'active' : ''}" onclick="rateRecipe(${recipeId}, ${star})">★</span>
                                `).join('')}
                            </div>
                            <p>Average rating: ${rating.avg_rating || 0}/5 (${rating.total_ratings || 0} ratings)</p>
                        </div>
                        
                        <button class="btn" onclick="toggleFavorite(${recipeId})" style="margin: 1rem 0;">
                            ${isFavorite ? '❤️ Remove from Favorites' : '🤍 Add to Favorites'}
                        </button>
                    ` : `
                        <div class="alert alert-info">
                            <a href="#" onclick="showLogin(); return false;">Login</a> to rate recipes and save to favorites
                        </div>
                    `}
                    
                    <h2>📝 Ingredients</h2>
                    <ul class="ingredients-list">
                        ${recipe.ingredients && recipe.ingredients.length > 0 ? 
                            recipe.ingredients.map(ing => `
                                <li>✓ ${escapeHtml(ing.quantity)} - ${escapeHtml(ing.ingredient_name)}</li>
                            `).join('') : 
                            '<li>No ingredients listed</li>'
                        }
                    </ul>
                    
                    <h2>👨‍🍳 Cooking Instructions</h2>
                    <div class="instructions">${escapeHtml(recipe.instructions || 'No instructions available').replace(/\n/g, '<br/>')}</div>
                    
                    <div class="reviews-section">
                        <h2>💬 Reviews & Comments (${reviews.length})</h2>
                        ${currentUser ? `
                            <form onsubmit="submitReview(event, ${recipeId})" style="margin: 1rem 0;">
                                <textarea id="reviewText" rows="3" placeholder="Share your thoughts about this recipe..." required style="width: 100%; padding: 0.5rem;"></textarea>
                                <button type="submit" class="btn" style="margin-top: 0.5rem;">Submit Review</button>
                            </form>
                        ` : ''}
                        
                        <div id="reviewsList">
                            ${reviews.map(review => `
                                <div class="review-card">
                                    <div class="review-author">👤 ${escapeHtml(review.full_name)}</div>
                                    <div class="review-date">📅 ${new Date(review.created_at).toLocaleDateString()}</div>
                                    <p>${escapeHtml(review.comment)}</p>
                                </div>
                            `).join('')}
                            ${reviews.length === 0 ? '<p>No reviews yet. Be the first to review!</p>' : ''}
                        </div>
                    </div>
                </div>
            </div>
        `;
    } catch(e) {
        return '<div class="container"><div class="alert alert-error">Recipe not found</div></div>';
    }
}

// Load Search Results - FIXED
async function loadSearch(query) {
    if (!query || query.trim() === '') {
        return loadHome();
    }
    
    try {
        const response = await fetch(`api.php?action=search&query=${encodeURIComponent(query)}`);
        const recipes = await response.json();
        
        return `
            <div class="container">
                <h1>🔍 Search Results for "${escapeHtml(query)}"</h1>
                <p>Found ${recipes.length} recipes matching your search</p>
                
                <div class="search-box" style="margin: 2rem 0;">
                    <input type="text" id="searchPageInput" value="${escapeHtml(query)}" placeholder="Search recipes..." />
                    <button onclick="performPageSearch()">Search</button>
                </div>
                
                <div class="recipes-grid">
                    ${recipes.map(recipe => `
                        <div class="recipe-card" onclick="loadPage('recipe', {id: ${recipe.recipe_id}})">
                            <div class="recipe-info">
                                <h3>${escapeHtml(recipe.recipe_name)}</h3>
                                <p>📂 Category: ${escapeHtml(recipe.category_name)}</p>
                                <div class="recipe-meta">
                                    <span>⏱️ ${recipe.preparation_time + recipe.cooking_time} min total</span>
                                    <span>👥 Serves ${recipe.serving_size}</span>
                                </div>
                                <span class="difficulty ${recipe.difficulty.toLowerCase()}">${recipe.difficulty}</span>
                                <button class="btn">View Recipe →</button>
                            </div>
                        </div>
                    `).join('')}
                    ${recipes.length === 0 ? '<p style="text-align: center; grid-column: 1/-1;">No recipes found. Try a different search term!</p>' : ''}
                </div>
            </div>
        `;
    } catch(e) {
        return '<div class="container"><div class="alert alert-error">Search failed</div></div>';
    }
}

// Load Favorites - FIXED
async function loadFavorites() {
    if (!currentUser) {
        showLogin();
        return '<div class="container"><div class="alert alert-info">Please login to view your favorites</div></div>';
    }
    
    try {
        const response = await fetch('api.php?action=getFavorites');
        const favorites = await response.json();
        
        return `
            <div class="container">
                <h1>❤️ My Favorite Recipes</h1>
                <p>You have ${favorites.length} saved ${favorites.length === 1 ? 'recipe' : 'recipes'}</p>
                
                <div class="recipes-grid" style="margin-top: 2rem;">
                    ${favorites.map(recipe => `
                        <div class="recipe-card" onclick="loadPage('recipe', {id: ${recipe.recipe_id}})">
                            <div class="recipe-info">
                                <h3>${escapeHtml(recipe.recipe_name)}</h3>
                                <div class="recipe-meta">
                                    <span>⏱️ ${recipe.preparation_time + recipe.cooking_time} min</span>
                                    <span>👥 Serves ${recipe.serving_size}</span>
                                </div>
                                <button class="btn">View Recipe →</button>
                            </div>
                        </div>
                    `).join('')}
                    ${favorites.length === 0 ? '<p style="text-align: center; grid-column: 1/-1;">You haven\'t added any favorites yet. <a href="#" onclick="loadPage(\'home\'); return false;">Browse recipes</a> to add some!</p>' : ''}
                </div>
            </div>
        `;
    } catch(e) {
        return '<div class="container"><div class="alert alert-error">Failed to load favorites</div></div>';
    }
}

// Load Admin Panel - FIXED
async function loadAdmin() {
    if (!currentUser || currentUser.role !== 'admin') {
        showAlert('Access denied. Admin only.', 'error');
        loadPage('home');
        return '';
    }
    
    try {
        const statsResponse = await fetch('api.php?action=getStats');
        const stats = await statsResponse.json();
        
        const recipesResponse = await fetch('api.php?action=getAllRecipes');
        const recipes = await recipesResponse.json();
        
        const categoriesResponse = await fetch('api.php?action=getCategories');
        const categories = await categoriesResponse.json();
        
        return `
            <div class="container">
                <h1>⚙️ Admin Dashboard</h1>
                <p>Welcome back, ${escapeHtml(currentUser.full_name)}!</p>
                
                <div class="admin-stats">
                    <div class="stat-card">
                        <div class="stat-number">${stats.total_recipes || 0}</div>
                        <div>Total Recipes</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-number">${stats.total_categories || 0}</div>
                        <div>Categories</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-number">${stats.total_users || 0}</div>
                        <div>Users</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-number">${stats.total_reviews || 0}</div>
                        <div>Reviews</div>
                    </div>
                </div>
                
                <div class="recipe-detail" style="margin-bottom: 2rem; padding: 1.5rem;">
                    <h2>➕ Add New Recipe</h2>
                    <form onsubmit="addRecipe(event)">
                        <div class="form-group">
                            <label>Recipe Name</label>
                            <input type="text" id="recipeName" required />
                        </div>
                        <div class="form-group">
                            <label>Category</label>
                            <select id="recipeCategory">
                                ${categories.map(cat => `<option value="${cat.category_id}">${escapeHtml(cat.category_name)}</option>`).join('')}
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Preparation Time (minutes)</label>
                            <input type="number" id="prepTime" required />
                        </div>
                        <div class="form-group">
                            <label>Cooking Time (minutes)</label>
                            <input type="number" id="cookTime" required />
                        </div>
                        <div class="form-group">
                            <label>Serving Size</label>
                            <input type="number" id="servingSize" required />
                        </div>
                        <div class="form-group">
                            <label>Difficulty</label>
                            <select id="difficulty">
                                <option value="Easy">Easy</option>
                                <option value="Medium">Medium</option>
                                <option value="Hard">Hard</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Ingredients (one per line, format: Quantity - Name)</label>
                            <textarea id="ingredients" rows="5" placeholder="Example:&#10;2 cups - Flour&#10;1 cup - Sugar&#10;3 - Eggs" required></textarea>
                        </div>
                        <div class="form-group">
                            <label>Instructions</label>
                            <textarea id="instructions" rows="5" placeholder="Step by step cooking instructions..." required></textarea>
                        </div>
                        <button type="submit" class="btn">➕ Add Recipe</button>
                    </form>
                </div>
                
                <div>
                    <h2>📋 Manage Recipes</h2>
                    <table class="admin-table">
                        <thead>
                            <tr><th>ID</th><th>Name</th><th>Category</th><th>Actions</th></tr>
                        </thead>
                        <tbody>
                            ${recipes.map(recipe => `
                                <tr>
                                    <td>${recipe.recipe_id}</td>
                                    <td>${escapeHtml(recipe.recipe_name)}</td>
                                    <td>${escapeHtml(recipe.category_name)}</td>
                                    <td>
                                        <button class="btn" onclick="deleteRecipe(${recipe.recipe_id})" style="background: #dc3545;">Delete</button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    } catch(e) {
        return '<div class="container"><div class="alert alert-error">Failed to load admin panel</div></div>';
    }
}

// Contact Page
function loadContact() {
    return `
        <div class="container">
            <div class="recipe-detail" style="max-width: 600px; margin: 0 auto; padding: 2rem;">
                <h1>📧 Contact Us</h1>
                <p>Have questions, suggestions, or feedback? We'd love to hear from you!</p>
                
                <form onsubmit="sendMessage(event)">
                    <div class="form-group">
                        <label>Full Name *</label>
                        <input type="text" id="contactName" required />
                    </div>
                    <div class="form-group">
                        <label>Email *</label>
                        <input type="email" id="contactEmail" required />
                    </div>
                    <div class="form-group">
                        <label>Subject *</label>
                        <input type="text" id="contactSubject" required />
                    </div>
                    <div class="form-group">
                        <label>Message *</label>
                        <textarea id="contactMessage" rows="5" required></textarea>
                    </div>
                    <button type="submit" class="btn">Send Message ✉️</button>
                </form>
            </div>
        </div>
    `;
}

// Helper Functions
function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}

function toggleMenu() {
    const navMenu = document.getElementById('navMenu');
    if (navMenu) {
        navMenu.classList.toggle('active');
    }
}

function showLogin() {
    const modal = document.getElementById('loginModal');
    if (modal) modal.style.display = 'block';
}

function showRegister() {
    const modal = document.getElementById('registerModal');
    if (modal) modal.style.display = 'block';
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.style.display = 'none';
}

// Search Functions - FIXED
function performSearch() {
    const searchInput = document.getElementById('homeSearchInput');
    if (searchInput && searchInput.value.trim()) {
        loadPage('search', {query: searchInput.value.trim()});
    }
}

function performPageSearch() {
    const searchInput = document.getElementById('searchPageInput');
    if (searchInput && searchInput.value.trim()) {
        loadPage('search', {query: searchInput.value.trim()});
    }
}

// Authentication Functions
async function login(event) {
    event.preventDefault();
    const form = event.target;
    const email = form.querySelector('input[type="email"]').value;
    const password = form.querySelector('input[type="password"]').value;
    
    try {
        const response = await fetch('api.php?action=login', {
            method: 'POST',
            headers: {'Content-Type': 'application/x-www-form-urlencoded'},
            body: `email=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}`
        });
        const data = await response.json();
        
        if (data.success) {
            currentUser = data.user;
            updateNav();
            closeModal('loginModal');
            loadPage('home');
            showAlert('✅ Login successful! Welcome back!', 'success');
        } else {
            showAlert('❌ ' + data.message, 'error');
        }
    } catch(e) {
        showAlert('Login failed. Please try again.', 'error');
    }
}

async function register(event) {
    event.preventDefault();
    const form = event.target;
    const inputs = form.querySelectorAll('input');
    
    if (inputs[2].value !== inputs[3].value) {
        showAlert('Passwords do not match', 'error');
        return;
    }
    
    if (inputs[2].value.length < 6) {
        showAlert('Password must be at least 6 characters', 'error');
        return;
    }
    
    try {
        const response = await fetch('api.php?action=register', {
            method: 'POST',
            headers: {'Content-Type': 'application/x-www-form-urlencoded'},
            body: `full_name=${encodeURIComponent(inputs[0].value)}&email=${encodeURIComponent(inputs[1].value)}&password=${encodeURIComponent(inputs[2].value)}`
        });
        const data = await response.json();
        
        if (data.success) {
            closeModal('registerModal');
            showAlert('✅ Registration successful! Please login.', 'success');
            showLogin();
        } else {
            showAlert('❌ ' + data.message, 'error');
        }
    } catch(e) {
        showAlert('Registration failed. Please try again.', 'error');
    }
}

async function logout() {
    try {
        await fetch('api.php?action=logout');
        currentUser = null;
        updateNav();
        loadPage('home');
        showAlert('✅ Logged out successfully', 'success');
    } catch(e) {
        console.error('Logout error:', e);
    }
}

// Recipe Actions
async function rateRecipe(recipeId, rating) {
    if (!currentUser) {
        showLogin();
        return;
    }
    
    try {
        await fetch('api.php?action=rate', {
            method: 'POST',
            headers: {'Content-Type': 'application/x-www-form-urlencoded'},
            body: `recipe_id=${recipeId}&rating=${rating}`
        });
        loadPage('recipe', {id: recipeId});
        showAlert('Rating saved!', 'success');
    } catch(e) {
        showAlert('Failed to save rating', 'error');
    }
}

async function toggleFavorite(recipeId) {
    if (!currentUser) {
        showLogin();
        return;
    }
    
    try {
        await fetch('api.php?action=toggleFavorite', {
            method: 'POST',
            headers: {'Content-Type': 'application/x-www-form-urlencoded'},
            body: `recipe_id=${recipeId}`
        });
        loadPage('recipe', {id: recipeId});
    } catch(e) {
        showAlert('Failed to update favorites', 'error');
    }
}

async function submitReview(event, recipeId) {
    event.preventDefault();
    if (!currentUser) {
        showLogin();
        return;
    }
    
    const comment = document.getElementById('reviewText').value;
    if (!comment.trim()) {
        showAlert('Please enter a review', 'error');
        return;
    }
    
    try {
        await fetch('api.php?action=addReview', {
            method: 'POST',
            headers: {'Content-Type': 'application/x-www-form-urlencoded'},
            body: `recipe_id=${recipeId}&comment=${encodeURIComponent(comment)}`
        });
        loadPage('recipe', {id: recipeId});
        showAlert('Review submitted!', 'success');
    } catch(e) {
        showAlert('Failed to submit review', 'error');
    }
}

// Contact Message
async function sendMessage(event) {
    event.preventDefault();
    
    const name = document.getElementById('contactName').value;
    const email = document.getElementById('contactEmail').value;
    const subject = document.getElementById('contactSubject').value;
    const message = document.getElementById('contactMessage').value;
    
    try {
        const response = await fetch('api.php?action=contact', {
            method: 'POST',
            headers: {'Content-Type': 'application/x-www-form-urlencoded'},
            body: `full_name=${encodeURIComponent(name)}&email=${encodeURIComponent(email)}&subject=${encodeURIComponent(subject)}&message=${encodeURIComponent(message)}`
        });
        const data = await response.json();
        
        if (data.success) {
            showAlert('✅ Message sent successfully! We\'ll get back to you soon.', 'success');
            loadPage('home');
        } else {
            showAlert('Failed to send message', 'error');
        }
    } catch(e) {
        showAlert('Failed to send message', 'error');
    }
}

// Admin Actions
async function addRecipe(event) {
    event.preventDefault();
    
    const ingredientsText = document.getElementById('ingredients').value;
    const ingredients = ingredientsText.split('\n')
        .map(line => {
            const parts = line.split('-');
            return {quantity: parts[0]?.trim() || '', name: parts[1]?.trim() || ''};
        })
        .filter(ing => ing.name);
    
    if (ingredients.length === 0) {
        showAlert('Please add at least one ingredient', 'error');
        return;
    }
    
    const recipeData = {
        recipe_name: document.getElementById('recipeName').value,
        category_id: document.getElementById('recipeCategory').value,
        preparation_time: parseInt(document.getElementById('prepTime').value),
        cooking_time: parseInt(document.getElementById('cookTime').value),
        serving_size: parseInt(document.getElementById('servingSize').value),
        difficulty: document.getElementById('difficulty').value,
        ingredients: ingredients,
        instructions: document.getElementById('instructions').value
    };
    
    try {
        const response = await fetch('api.php?action=addRecipe', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(recipeData)
        });
        const data = await response.json();
        
        if (data.success) {
            showAlert('✅ Recipe added successfully!', 'success');
            loadPage('admin');
        } else {
            showAlert('Failed to add recipe', 'error');
        }
    } catch(e) {
        showAlert('Failed to add recipe', 'error');
    }
}

async function deleteRecipe(recipeId) {
    if (confirm('Are you sure you want to delete this recipe? This action cannot be undone.')) {
        try {
            const response = await fetch('api.php?action=deleteRecipe', {
                method: 'POST',
                headers: {'Content-Type': 'application/x-www-form-urlencoded'},
                body: `recipe_id=${recipeId}`
            });
            const data = await response.json();
            
            if (data.success) {
                showAlert('✅ Recipe deleted successfully!', 'success');
                loadPage('admin');
            } else {
                showAlert('Failed to delete recipe', 'error');
            }
        } catch(e) {
            showAlert('Failed to delete recipe', 'error');
        }
    }
}

// Alert System
function showAlert(message, type) {
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type}`;
    alertDiv.innerHTML = message;
    alertDiv.style.cssText = `
        position: fixed;
        top: 80px;
        right: 20px;
        z-index: 3000;
        max-width: 350px;
        padding: 1rem;
        border-radius: 5px;
        animation: slideIn 0.3s ease;
    `;
    
    if (type === 'success') {
        alertDiv.style.background = '#d4edda';
        alertDiv.style.color = '#155724';
        alertDiv.style.border = '1px solid #c3e6cb';
    } else {
        alertDiv.style.background = '#f8d7da';
        alertDiv.style.color = '#721c24';
        alertDiv.style.border = '1px solid #f5c6cb';
    }
    
    document.body.appendChild(alertDiv);
    
    setTimeout(() => {
        alertDiv.style.opacity = '0';
        setTimeout(() => alertDiv.remove(), 300);
    }, 3000);
}

// Add animation style
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    .category-icon {
        font-size: 3rem;
        text-align: center;
        padding: 1rem;
    }
    .recipe-image-placeholder {
        font-size: 4rem;
        text-align: center;
        padding: 2rem;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
    }
    .alert-info {
        background: #d1ecf1;
        color: #0c5460;
        border: 1px solid #bee5eb;
        padding: 1rem;
        border-radius: 5px;
        margin: 1rem 0;
    }
`;
document.head.appendChild(style);