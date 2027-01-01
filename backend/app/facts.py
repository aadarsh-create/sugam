"""Fact guard: check that numbers, acronyms and named terms survive a rewrite."""
import re


def extract(text: str) -> set[str]:
    facts = set(re.findall(r"(?<![A-Za-z])\d+(?:[.,]\d+)*(?![A-Za-z])", text))
    facts |= set(re.findall(r"\b(?:[A-Z][a-z]?\d*){2,}\b", text))  # formulas such as H2O, CO2, NaCl
    facts |= set(re.findall(r"\b[A-Z]{2,}\b", text))  # acronyms such as ATP
    for sent in re.split(r"(?<=[.!?])\s+", text):  # capitalised words, ignoring each sentence's first word
        rest = sent.split(" ", 1)[1] if " " in sent else ""
        facts |= set(re.findall(r"\b[A-Z][a-z]{2,}\b", rest))
    return facts


def check(original: str, rewritten: str) -> dict:
    facts = extract(original)
    low = rewritten.lower()
    missing = sorted(f for f in facts if f.lower() not in low)
    return {"kept": len(facts) - len(missing), "total": len(facts), "missing": missing}
