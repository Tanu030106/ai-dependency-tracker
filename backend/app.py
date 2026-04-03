from flask import Flask, request, jsonify
from flask_cors import CORS
from database import init_db, save_interaction, get_user_stats
from ai_engine import get_hints_and_answer, classify_difficulty
from scoring import calculate_dependency_score
import time

app = Flask(__name__)
CORS(app)  # Allows React frontend to connect

# Initialize database on startup
init_db()

@app.route('/api/query', methods=['POST'])
def handle_query():
    data = request.json
    user_id = data.get('user_id', 'guest')
    question = data.get('question', '')
    time_taken = data.get('time_taken', 0)  # seconds before asking AI

    # Step 1: Classify difficulty
    difficulty = classify_difficulty(question)

    # Step 2: Get user's dependency stats
    stats = get_user_stats(user_id)
    dependency_score = calculate_dependency_score(stats)

    # Step 3: Decide mode
    force_thinking = (difficulty == 'easy' and dependency_score < 60)

    # Step 4: Get AI-generated hints + answer
    hints, answer = get_hints_and_answer(question)

    # Step 5: Save this interaction
    save_interaction(user_id, question, difficulty, time_taken)

    return jsonify({
        'difficulty': difficulty,
        'force_thinking': force_thinking,
        'hints': hints,
        'answer': answer,
        'dependency_score': dependency_score,
        'warning': dependency_score < 50
    })

@app.route('/api/stats/<user_id>', methods=['GET'])
def get_stats(user_id):
    stats = get_user_stats(user_id)
    score = calculate_dependency_score(stats)
    return jsonify({'stats': stats, 'score': score})

@app.route('/api/hint-used', methods=['POST'])
def hint_used():
    data = request.json
    user_id = data.get('user_id', 'guest')
    save_interaction(user_id, '', '', 0, hint_used=True)
    return jsonify({'status': 'recorded'})

@app.route('/api/self-solved', methods=['POST'])
def self_solved():
    data = request.json
    user_id = data.get('user_id', 'guest')
    save_interaction(user_id, '', '', 0, self_solved=True)
    return jsonify({'status': 'recorded'})

if __name__ == '__main__':
    app.run(debug=True, port=5000)
