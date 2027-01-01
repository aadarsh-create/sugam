import { grade } from "../insights.js";

/** Evidence under each part: reading level before and after, and the fact guard result. */
export default function Proof({ orig, part, lang }) {
  const f = part.facts;
  const before = lang === "en" ? grade(orig) : null;
  const after = lang === "en" ? grade(part.text) : null;
  return (
    <div className="proof">
      {before !== null && after !== null && <span className="badge">Reading level: grade {before} to grade {after}</span>}
      {f && f.total > 0 && (
        <span className={"badge " + (f.missing.length ? "warn" : "good")}>Facts preserved: {f.kept} of {f.total}</span>
      )}
      {f?.missing?.length > 0 && <p className="msg">Check these against the original, the rewrite may have dropped them: {f.missing.join(", ")}.</p>}
    </div>
  );
}
