from flask import Flask, render_template, request, redirect, url_for, session, jsonify
from werkzeug.security import generate_password_hash, check_password_hash
import json
import os
from recommendation.engine import get_recommendations

app = Flask(__name__)
app.secret_key = 'letslearn_secret_key_2024'

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
USERS_FILE = os.path.join(BASE_DIR, 'data', 'users.json')
COURSES_FILE = os.path.join(BASE_DIR, 'data', 'courses.json')



def load_users():
    with open(USERS_FILE, 'r') as f:
        return json.load(f)

def save_users(users):
    with open(USERS_FILE, 'w') as f:
        json.dump(users, f, indent=2)

def load_courses():
    with open(COURSES_FILE, 'r') as f:
        return json.load(f)

def get_user(email):
    users = load_users()
    return next((u for u in users if u['email'] == email), None)



@app.route('/')
def index():
    return render_template('index.html')

@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        data = request.get_json()
        email = data.get('email', '').strip().lower()
        password = data.get('password', '')

        user = get_user(email)
        if user and check_password_hash(user['password'], password):
            session['user'] = {'email': user['email'], 'name': user['name']}
            return jsonify({'success': True})
        return jsonify({'success': False, 'message': 'Invalid email or password'}), 401

    return render_template('login.html')

@app.route('/register', methods=['POST'])
def register():
    data = request.get_json()
    name = data.get('name', '').strip()
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    if not name or not email or not password:
        return jsonify({'success': False, 'message': 'All fields are required'}), 400

    users = load_users()
    if any(u['email'] == email for u in users):
        return jsonify({'success': False, 'message': 'Email already registered'}), 409

    users.append({
        'email': email,
        'name': name,
        'password': generate_password_hash(password),
        'enrolled': [],
        'progress': {}
    })
    save_users(users)
    session['user'] = {'email': email, 'name': name}
    return jsonify({'success': True})

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('index'))



@app.route('/dashboard')
def dashboard():
    if 'user' not in session:
        return redirect(url_for('login'))
    return render_template('dashboard.html', user=session['user'])


@app.route('/api/courses')
def api_courses():
    courses = load_courses()
    return jsonify(courses)

@app.route('/api/recommend', methods=['POST'])
def api_recommend():
    if 'user' not in session:
        return jsonify({'error': 'Unauthorized'}), 401

    data = request.get_json()
    department = data.get('department', '')
    languages = data.get('languages', [])
    interests = data.get('interests', [])
    skills_raw = data.get('skills', '')
    skills = [s.strip() for s in skills_raw.split(',') if s.strip()] if skills_raw else []
    preferred_type = data.get('preferred_type', 'Both')

    result = get_recommendations(department, languages, interests, skills, preferred_type)
    return jsonify(result)

@app.route('/api/enroll', methods=['POST'])
def api_enroll():
    if 'user' not in session:
        return jsonify({'error': 'Unauthorized'}), 401

    data = request.get_json()
    course_id = data.get('course_id')
    email = session['user']['email']

    users = load_users()
    for user in users:
        if user['email'] == email:
            if course_id not in user.get('enrolled', []):
                user.setdefault('enrolled', []).append(course_id)
                user.setdefault('progress', {})[str(course_id)] = 0
            break
    save_users(users)
    return jsonify({'success': True})

@app.route('/api/progress', methods=['GET', 'POST'])
def api_progress():
    if 'user' not in session:
        return jsonify({'error': 'Unauthorized'}), 401

    email = session['user']['email']
    users = load_users()
    user = next((u for u in users if u['email'] == email), None)

    if request.method == 'POST':
        data = request.get_json()
        course_id = str(data.get('course_id'))
        progress = int(data.get('progress', 0))
        for u in users:
            if u['email'] == email:
                u.setdefault('progress', {})[course_id] = progress
                break
        save_users(users)
        return jsonify({'success': True})

    # GET — return enrolled courses with progress
    if not user:
        return jsonify([])

    all_courses = load_courses()
    enrolled_ids = user.get('enrolled', [])
    progress_map = user.get('progress', {})
    enrolled_courses = []
    for c in all_courses:
        if c['id'] in enrolled_ids:
            enrolled_courses.append({
                **c,
                'progress': progress_map.get(str(c['id']), 0)
            })
    return jsonify(enrolled_courses)


# ─── Run ──────────────────────────────────────────────────────────────────────

if __name__ == '__main__':
    app.run(debug=True, port=5000)
