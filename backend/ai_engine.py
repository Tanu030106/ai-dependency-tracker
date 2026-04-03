from google import genai
import os
from dotenv import load_dotenv

load_dotenv()
client = genai.Client(api_key=os.getenv('GEMINI_API_KEY'))

def classify_difficulty(question):
    try:
        prompt = f"""
        Classify this question as 'easy' or 'hard' for a student.
        Easy = basic math, simple facts, direct recall
        Hard = complex reasoning, multi-step problems, analysis
        Question: "{question}"
        Reply with ONLY one word: easy OR hard
        """
        response = client.models.generate_content(
            model='gemini-2.0-flash',
            contents=prompt
        )
        result = response.text.strip().lower()
        return 'easy' if 'easy' in result else 'hard'
    except:
        return 'easy'

def get_hints_and_answer(question):
    try:
        prompt = f"""
        For this question: "{question}"
        Provide a response in this EXACT format:
        HINT1: [First small clue, don't give away answer]
        HINT2: [Bigger clue, partial breakdown]
        HINT3: [Almost complete breakdown]
        ANSWER: [Complete final answer]
        Make hints progressive — each one reveals more.
        Keep hints encouraging and Socratic (guide, don't tell).
        """
        response = client.models.generate_content(
            model='gemini-2.0-flash',
            contents=prompt
        )
        text = response.text.strip()
        lines = text.split('\n')
        hints = []
        answer = ""
        for line in lines:
            if line.startswith('HINT1:'):
                hints.append(line.replace('HINT1:', '').strip())
            elif line.startswith('HINT2:'):
                hints.append(line.replace('HINT2:', '').strip())
            elif line.startswith('HINT3:'):
                hints.append(line.replace('HINT3:', '').strip())
            elif line.startswith('ANSWER:'):
                answer = line.replace('ANSWER:', '').strip()
        return hints if hints else ["Think about what you already know about this topic."], \
               answer if answer else "Keep trying! You're almost there."
    except Exception as e:
        print(f"AI Error: {e}")
        return ["Break the problem into smaller parts.",
                "Think about similar problems you've solved before.",
                "What information do you already have?"], \
               "Please try again — AI is currently unavailable."
