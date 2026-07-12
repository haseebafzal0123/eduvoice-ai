const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY

export async function rewriteComplaint(originalText, category) {
  const prompt = `You are an assistant that rewrites informal student complaints (which may be in Urdu, English, or Roman Urdu) into professional, clear, formal English suitable for a university administration report.

Rules:
- Keep the original meaning and facts exactly the same. Do not add new accusations or details.
- Remove abusive or offensive language, but preserve the seriousness of the complaint.
- Write 1-3 sentences, formal tone.
- Do not include any preamble like "Here is the rewritten complaint" - only output the rewritten text itself.

Category: ${category}
Original complaint: "${originalText}"

Rewritten professional complaint:`

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    )

    const data = await response.json()

    const rewritten = data?.candidates?.[0]?.content?.parts?.[0]?.text

    if (!rewritten) {
      console.error("Gemini response issue:", data)
      return null
    }

    return rewritten.trim()
  } catch (err) {
    console.error("AI rewrite failed:", err)
    return null
  }
}
export async function detectPriority(originalText, category) {
  const prompt = `Classify the urgency of this student complaint into exactly one word: High, Medium, or Low.

Rules:
- High: harassment, safety issues, serious misconduct, repeated severe problems
- Medium: unfair grading, syllabus issues, moderate behavioral issues
- Low: minor inconvenience, general suggestions

Category: ${category}
Complaint: "${originalText}"

Respond with ONLY one word: High, Medium, or Low.`

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    )

    const data = await response.json()
    const result = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim()

    if (result && ["High", "Medium", "Low"].includes(result)) {
      return result
    }
    return "Medium"
  } catch (err) {
    console.error("Priority detection failed:", err)
    return "Medium"
  }
}