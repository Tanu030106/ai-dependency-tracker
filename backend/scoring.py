def calculate_dependency_score(stats):
    """
    Score: 0-100
    Higher score = MORE INDEPENDENT (good)
    Lower score = MORE DEPENDENT on AI (bad)
    """
    if stats['total'] == 0:
        return 75  # Default neutral score

    score = 100  # Start at perfect

    # Penalty 1: If average time before asking is too short (< 30 seconds)
    if stats['avg_time'] < 10:
        score -= 35  # Heavy penalty — didn't try at all
    elif stats['avg_time'] < 30:
        score -= 20
    elif stats['avg_time'] < 60:
        score -= 10

    # Penalty 2: Too many hints used (dependency behavior)
    hint_ratio = stats['hints_used'] / max(stats['total'], 1)
    if hint_ratio > 0.8:
        score -= 20
    elif hint_ratio > 0.5:
        score -= 10

    # Penalty 3: Too many easy questions asked to AI
    easy_ratio = stats['easy_questions'] / max(stats['total'], 1)
    if easy_ratio > 0.7:
        score -= 20
    elif easy_ratio > 0.4:
        score -= 10

    return max(0, min(100, score))  # Clamp between 0-100

def get_score_label(score):
    if score >= 80:
        return "🟢 Excellent Independent Thinker"
    elif score >= 60:
        return "🟡 Moderate AI Reliance"
    elif score >= 40:
        return "🟠 High AI Dependency"
    else:
        return "🔴 Critical Over-Reliance on AI"
