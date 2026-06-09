<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST');
header('Access-Control-Allow-Headers: Content-Type');

session_start();

// Database configuration
$host = 'localhost';
$dbname = 'foodrecipeesdb';
$username = 'root';
$password = '';

try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8", $username, $password);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
} catch(PDOException $e) {
    die(json_encode(['error' => 'Database connection failed']));
}

$action = isset($_GET['action']) ? $_GET['action'] : '';

// Handle different actions
switch($action) {
    case 'checkAuth':
        if(isset($_SESSION['user_id'])) {
            echo json_encode([
                'logged_in' => true,
                'user' => [
                    'user_id' => $_SESSION['user_id'],
                    'full_name' => $_SESSION['full_name'],
                    'email' => $_SESSION['email'],
                    'role' => $_SESSION['role']
                ]
            ]);
        } else {
            echo json_encode(['logged_in' => false]);
        }
        break;
        
    case 'login':
        $email = $_POST['email'];
        $password = $_POST['password'];
        
        $stmt = $pdo->prepare("SELECT * FROM users WHERE email = ?");
        $stmt->execute([$email]);
        $user = $stmt->fetch();
        
        if($user && password_verify($password, $user['password'])) {
            $_SESSION['user_id'] = $user['user_id'];
            $_SESSION['full_name'] = $user['full_name'];
            $_SESSION['email'] = $user['email'];
            $_SESSION['role'] = $user['role'];
            
            echo json_encode([
                'success' => true,
                'user' => [
                    'user_id' => $user['user_id'],
                    'full_name' => $user['full_name'],
                    'role' => $user['role']
                ]
            ]);
        } else {
            echo json_encode(['success' => false, 'message' => 'Invalid credentials']);
        }
        break;
        
    case 'register':
        $full_name = $_POST['full_name'];
        $email = $_POST['email'];
        $password = password_hash($_POST['password'], PASSWORD_DEFAULT);
        
        $stmt = $pdo->prepare("SELECT * FROM users WHERE email = ?");
        $stmt->execute([$email]);
        if($stmt->rowCount() > 0) {
            echo json_encode(['success' => false, 'message' => 'Email already exists']);
            break;
        }
        
        $stmt = $pdo->prepare("INSERT INTO users (full_name, email, password, role) VALUES (?, ?, ?, 'user')");
        if($stmt->execute([$full_name, $email, $password])) {
            echo json_encode(['success' => true]);
        } else {
            echo json_encode(['success' => false, 'message' => 'Registration failed']);
        }
        break;
        
    case 'logout':
        session_destroy();
        echo json_encode(['success' => true]);
        break;
        
    case 'getCategories':
        $stmt = $pdo->query("SELECT * FROM categories ORDER BY category_name");
        echo json_encode($stmt->fetchAll());
        break;
        
    case 'getRecentRecipes':
        $stmt = $pdo->query("SELECT * FROM recipes ORDER BY created_at DESC LIMIT 6");
        echo json_encode($stmt->fetchAll());
        break;
        
    case 'getRecipesByCategory':
        $category_id = $_GET['category_id'];
        $stmt = $pdo->prepare("SELECT * FROM recipes WHERE category_id = ? ORDER BY created_at DESC");
        $stmt->execute([$category_id]);
        $recipes = $stmt->fetchAll();
        
        $stmt = $pdo->prepare("SELECT category_name FROM categories WHERE category_id = ?");
        $stmt->execute([$category_id]);
        $category = $stmt->fetch();
        
        echo json_encode(['recipes' => $recipes, 'category' => $category['category_name']]);
        break;
        
    case 'getRecipe':
        $recipe_id = $_GET['recipe_id'];
        
        // Get recipe details
        $stmt = $pdo->prepare("SELECT * FROM recipes WHERE recipe_id = ?");
        $stmt->execute([$recipe_id]);
        $recipe = $stmt->fetch();
        
        // Get ingredients
        $stmt = $pdo->prepare("SELECT * FROM ingredients WHERE recipe_id = ?");
        $stmt->execute([$recipe_id]);
        $recipe['ingredients'] = $stmt->fetchAll();
        
        echo json_encode($recipe);
        break;
        
    case 'getRating':
        $recipe_id = $_GET['recipe_id'];
        
        // Get average rating
        $stmt = $pdo->prepare("SELECT AVG(rating) as avg_rating, COUNT(*) as total FROM ratings WHERE recipe_id = ?");
        $stmt->execute([$recipe_id]);
        $result = $stmt->fetch();
        
        $data = [
            'avg_rating' => round($result['avg_rating'], 1),
            'total_ratings' => $result['total'],
            'user_rating' => 0
        ];
        
        // Get user's rating if logged in
        if(isset($_SESSION['user_id'])) {
            $stmt = $pdo->prepare("SELECT rating FROM ratings WHERE recipe_id = ? AND user_id = ?");
            $stmt->execute([$recipe_id, $_SESSION['user_id']]);
            $userRating = $stmt->fetch();
            if($userRating) {
                $data['user_rating'] = $userRating['rating'];
            }
        }
        
        echo json_encode($data);
        break;
        
    case 'getReviews':
        $recipe_id = $_GET['recipe_id'];
        $stmt = $pdo->prepare("SELECT r.*, u.full_name FROM reviews r JOIN users u ON r.user_id = u.user_id WHERE r.recipe_id = ? ORDER BY r.created_at DESC");
        $stmt->execute([$recipe_id]);
        echo json_encode($stmt->fetchAll());
        break;
        
    case 'rate':
        if(!isset($_SESSION['user_id'])) {
            echo json_encode(['success' => false, 'message' => 'Not logged in']);
            break;
        }
        
        $recipe_id = $_POST['recipe_id'];
        $rating = $_POST['rating'];
        $user_id = $_SESSION['user_id'];
        
        $stmt = $pdo->prepare("INSERT INTO ratings (user_id, recipe_id, rating) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE rating = ?");
        $stmt->execute([$user_id, $recipe_id, $rating, $rating]);
        echo json_encode(['success' => true]);
        break;
        
    case 'addReview':
        if(!isset($_SESSION['user_id'])) {
            echo json_encode(['success' => false, 'message' => 'Not logged in']);
            break;
        }
        
        $recipe_id = $_POST['recipe_id'];
        $comment = $_POST['comment'];
        $user_id = $_SESSION['user_id'];
        
        $stmt = $pdo->prepare("INSERT INTO reviews (user_id, recipe_id, comment) VALUES (?, ?, ?)");
        $stmt->execute([$user_id, $recipe_id, $comment]);
        echo json_encode(['success' => true]);
        break;
        
    case 'toggleFavorite':
        if(!isset($_SESSION['user_id'])) {
            echo json_encode(['success' => false, 'message' => 'Not logged in']);
            break;
        }
        
        $recipe_id = $_POST['recipe_id'];
        $user_id = $_SESSION['user_id'];
        
        $stmt = $pdo->prepare("SELECT * FROM favorites WHERE user_id = ? AND recipe_id = ?");
        $stmt->execute([$user_id, $recipe_id]);
        
        if($stmt->rowCount() > 0) {
            $stmt = $pdo->prepare("DELETE FROM favorites WHERE user_id = ? AND recipe_id = ?");
            $stmt->execute([$user_id, $recipe_id]);
            echo json_encode(['success' => true, 'action' => 'removed']);
        } else {
            $stmt = $pdo->prepare("INSERT INTO favorites (user_id, recipe_id) VALUES (?, ?)");
            $stmt->execute([$user_id, $recipe_id]);
            echo json_encode(['success' => true, 'action' => 'added']);
        }
        break;
        
    case 'checkFavorite':
        if(!isset($_SESSION['user_id'])) {
            echo json_encode(['is_favorite' => false]);
            break;
        }
        
        $recipe_id = $_GET['recipe_id'];
        $user_id = $_SESSION['user_id'];
        
        $stmt = $pdo->prepare("SELECT * FROM favorites WHERE user_id = ? AND recipe_id = ?");
        $stmt->execute([$user_id, $recipe_id]);
        echo json_encode(['is_favorite' => $stmt->rowCount() > 0]);
        break;
        
    case 'getFavorites':
        if(!isset($_SESSION['user_id'])) {
            echo json_encode([]);
            break;
        }
        
        $user_id = $_SESSION['user_id'];
        $stmt = $pdo->prepare("SELECT r.* FROM favorites f JOIN recipes r ON f.recipe_id = r.recipe_id WHERE f.user_id = ? ORDER BY f.added_at DESC");
        $stmt->execute([$user_id]);
        echo json_encode($stmt->fetchAll());
        break;
        
    case 'search':
        $query = $_GET['query'];
        $sql = "SELECT DISTINCT r.*, c.category_name 
                FROM recipes r 
                JOIN categories c ON r.category_id = c.category_id 
                LEFT JOIN ingredients i ON r.recipe_id = i.recipe_id 
                WHERE r.recipe_name LIKE ? 
                OR i.ingredient_name LIKE ? 
                OR c.category_name LIKE ?
                ORDER BY r.created_at DESC";
        $searchTerm = "%$query%";
        $stmt = $pdo->prepare($sql);
        $stmt->execute([$searchTerm, $searchTerm, $searchTerm]);
        echo json_encode($stmt->fetchAll());
        break;
        
    case 'contact':
        $full_name = $_POST['full_name'];
        $email = $_POST['email'];
        $subject = $_POST['subject'];
        $message = $_POST['message'];
        
        $stmt = $pdo->prepare("INSERT INTO contact_messages (full_name, email, subject, message) VALUES (?, ?, ?, ?)");
        $stmt->execute([$full_name, $email, $subject, $message]);
        echo json_encode(['success' => true]);
        break;
        
    case 'getStats':
        if(!isset($_SESSION['user_id']) || $_SESSION['role'] != 'admin') {
            echo json_encode(['error' => 'Unauthorized']);
            break;
        }
        
        $stats = [];
        $stmt = $pdo->query("SELECT COUNT(*) as count FROM recipes");
        $stats['total_recipes'] = $stmt->fetch()['count'];
        
        $stmt = $pdo->query("SELECT COUNT(*) as count FROM categories");
        $stats['total_categories'] = $stmt->fetch()['count'];
        
        $stmt = $pdo->query("SELECT COUNT(*) as count FROM users");
        $stats['total_users'] = $stmt->fetch()['count'];
        
        $stmt = $pdo->query("SELECT COUNT(*) as count FROM reviews");
        $stats['total_reviews'] = $stmt->fetch()['count'];
        
        echo json_encode($stats);
        break;
        
    case 'getAllRecipes':
        if(!isset($_SESSION['user_id']) || $_SESSION['role'] != 'admin') {
            echo json_encode(['error' => 'Unauthorized']);
            break;
        }
        
        $stmt = $pdo->query("SELECT r.*, c.category_name FROM recipes r JOIN categories c ON r.category_id = c.category_id ORDER BY r.created_at DESC");
        echo json_encode($stmt->fetchAll());
        break;
        
    case 'addRecipe':
        if(!isset($_SESSION['user_id']) || $_SESSION['role'] != 'admin') {
            echo json_encode(['success' => false, 'message' => 'Unauthorized']);
            break;
        }
        
        $data = json_decode(file_get_contents('php://input'), true);
        
        $stmt = $pdo->prepare("INSERT INTO recipes (recipe_name, category_id, image, preparation_time, cooking_time, serving_size, difficulty, instructions, created_by) VALUES (?, ?, 'default.jpg', ?, ?, ?, ?, ?, ?)");
        $stmt->execute([
            $data['recipe_name'],
            $data['category_id'],
            $data['preparation_time'],
            $data['cooking_time'],
            $data['serving_size'],
            $data['difficulty'],
            $data['instructions'],
            $_SESSION['user_id']
        ]);
        
        $recipe_id = $pdo->lastInsertId();
        
        foreach($data['ingredients'] as $ingredient) {
            $stmt = $pdo->prepare("INSERT INTO ingredients (recipe_id, ingredient_name, quantity) VALUES (?, ?, ?)");
            $stmt->execute([$recipe_id, $ingredient['name'], $ingredient['quantity']]);
        }
        
        echo json_encode(['success' => true]);
        break;
        
    case 'deleteRecipe':
        if(!isset($_SESSION['user_id']) || $_SESSION['role'] != 'admin') {
            echo json_encode(['success' => false, 'message' => 'Unauthorized']);
            break;
        }
        
        $recipe_id = $_POST['recipe_id'];
        $stmt = $pdo->prepare("DELETE FROM recipes WHERE recipe_id = ?");
        $stmt->execute([$recipe_id]);
        echo json_encode(['success' => true]);
        break;
        
    default:
        echo json_encode(['error' => 'Invalid action']);
}
?>