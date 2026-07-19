const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY

export async function processComplaint(originalText, category) {
  const prompt = `You are an assistant that processes student complaints for a university system.

Given the complaint below (which may be in Urdu, English, or Roman Urdu), do two things:
1. Rewrite it into professional, clear, formal English (1-3 sentences). Keep the original meaning and facts exactly the same. Do not add new accusations. Remove abusive language but preserve seriousness.
2. Classify its urgency as exactly one word: High, Medium, or Low.
   - If category is "Harassment", urgency MUST be "High".
   - High: safety issues, serious misconduct, repeated severe problems
   - Medium: unfair grading, syllabus issues, moderate behavioral issues, administration issues
   - Low: minor inconvenience, general suggestions, lab facility complaints

Category: ${category}
Original complaint: "${originalText}"

Respond ONLY in this exact JSON format, nothing else, no markdown backticks, no explanation:
{"rewritten": "professional version here", "priority": "High or Medium or Low"}`

  try {
    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.3,
        }),
      }
    )

    const data = await response.json()
    const rawText = data?.choices?.[0]?.message?.content

    if (!rawText) {
      console.error("Groq response issue:", data)
      return { rewritten: null, priority: "Medium" }
    }

    const cleaned = rawText.replace(/```json|```/g, "").trim()
    const parsed = JSON.parse(cleaned)

    return {
      rewritten: parsed.rewritten || null,
      priority: ["High", "Medium", "Low"].includes(parsed.priority)
        ? parsed.priority
        : "Medium",
    }
  } catch (err) {
    console.error("AI processing failed:", err)
    return { rewritten: null, priority: "Medium" }
  }
}
export async function professionalizeNote(rawMessage, recipientType) {
  const prompt = `You are drafting an official university notice. Rewrite the message below into a formal, professional, respectful tone suitable for an official university communication to a ${recipientType}.

Keep the core meaning and facts exactly the same. Do not add new information. Do not mention any names of other people involved. Keep it concise (2-4 sentences).

Original message: "${rawMessage}"

Respond ONLY with the rewritten official notice text, nothing else, no preamble.`

  try {
    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.3,
        }),
      }
    )

    const data = await response.json()
    const text = data && data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : null

    return text ? text.trim() : null
  } catch (err) {
    console.error("Professionalize note failed:", err)
    return null
  }
}
export async function professionalizeResponse(rawMessage) {
  const prompt = `Rewrite the following response from a teacher, given in reply to a student complaint, into professional, clear, and respectful language suitable for an official administrative record. Keep the original meaning and facts exactly the same. Do not add new information. Keep it concise (2-4 sentences).

Original response: "${rawMessage}"

Respond ONLY with the rewritten professional text, nothing else, no preamble.`

  try {
    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.3,
        }),
      }
    )

    const data = await response.json()
    const text = data && data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : null

    return text ? text.trim() : null
  } catch (err) {
    console.error("Professionalize response failed:", err)
    return null
  }
}