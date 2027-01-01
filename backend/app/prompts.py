STYLE_RULES = {
    "short": "Use short sentences (under 15 words). One idea per sentence. Paragraphs of 2-3 sentences at most.",
    "calm": "Use a calm, encouraging, neutral tone. No exclamation marks, idioms, sarcasm or piled-up jargon.",
    "plain": "Swap hard words for everyday words. Explain any unavoidable technical term in one plain sentence.",
}

ANGLES = {
    "analogy": "an everyday analogy the learner already knows from daily life",
    "example": "one small worked example with concrete numbers or a concrete situation",
    "steps": "a numbered step-by-step walkthrough",
    "story": "a tiny story (4-5 sentences) that shows the idea in action",
}


def _lang_rule(lang: str) -> str:
    if lang == "English":
        return "Write in English."
    return (
        f"Write in {lang}. Keep key technical terms in English in brackets after their first mention, "
        "so the learner can still follow their class. Keep every number as digits 0-9, and keep every name, formula and acronym in its original English spelling."
    )


def reshape(passage: str, styles: list[str], lang: str, keep: list[str] | None = None) -> str:
    rules = "\n".join(f"- {STYLE_RULES[s]}" for s in styles)
    must = f"Your last attempt dropped these. Include every one exactly as written: {', '.join(keep)}.\n" if keep else ""
    return f"""You are Sugam, a reading companion for learners who find standard textbooks hard to access.
Rewrite the passage for this learner.
Style rules:
{rules}
{_lang_rule(lang)}
Hard rules: never add, drop or change a fact, number, name or formula. Do not add opinions.
{must}Then write 2 quick multiple-choice checkpoint questions (3 options each) that test understanding of THIS passage only, in the same language. "answer" is the 0-based index of the correct option. "hint" is one gentle sentence pointing back to the idea.
Return JSON only: {{"text": "...", "questions": [{{"q": "...", "options": ["...", "...", "..."], "answer": 0, "hint": "..."}}]}}

PASSAGE:
{passage}"""


def reexplain(passage: str, styles: list[str], lang: str, angle: str) -> str:
    rules = "\n".join(f"- {STYLE_RULES[s]}" for s in styles)
    return f"""The learner did not understand the passage after the first explanation. Do NOT repeat it.
Explain the same idea again using {ANGLES[angle]}.
Style rules:
{rules}
{_lang_rule(lang)}
Keep every fact correct. 70-110 words. Return only the explanation text.

PASSAGE:
{passage}"""


def ask(question: str, passages: list[dict], lang: str) -> str:
    ctx = "\n\n".join(f"[P{p['idx']}]\n{p['text']}" for p in passages)
    return f"""You answer questions about ONE chapter, using ONLY the passages below.
If the passages do not contain the answer, set "found" to false and say, kindly and in one sentence, that this isn't covered in the chapter. Never guess or use outside knowledge.
{_lang_rule(lang)} Use short, plain sentences.
"used" lists the numbers of the passages you actually relied on (e.g. [3, 5]).
Return JSON only: {{"found": true, "answer": "...", "used": [0]}}

PASSAGES:
{ctx}

QUESTION: {question}"""


def concept_map(chapter_text: str, lang: str) -> str:
    return f"""Build a concept map of this chapter. Parts are marked [S0], [S1], ...
Return 6-12 nodes (the main ideas) and the edges that show how they connect.
Labels: at most 5 words each, {_lang_rule(lang)} No quotes or brackets in labels.
"chunk" = the number of the part where that idea is mainly explained.
Edge "label" is 1-3 words (e.g. "causes", "part of") or "".
Return JSON only: {{"nodes": [{{"id": "a", "label": "...", "chunk": 0}}], "edges": [{{"from": "a", "to": "b", "label": "..."}}]}}

CHAPTER:
{chapter_text}"""
