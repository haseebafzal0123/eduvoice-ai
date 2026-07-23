import { useState, useEffect } from "react"
import { supabase } from "../lib/supabase"
import { useNavigate } from "react-router-dom"
import { processComplaint } from "../lib/ai"

const categories = [
  "Teacher Behavior",
  "Unfair Grading",
  "Out-of-Syllabus Paper",
  "Administration Issues",
  "Lab Facilities",
  "Harassment",
  "Attendance Issues",
  "Hostel Problems",
  "Other",
]

function ComplaintForm() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)
  const [teachers, setTeachers] = useState([])
  const [evidenceFile, setEvidenceFile] = useState(null)

  const [formData, setFormData] = useState({
    teacherId: "",
    department: "",
    category: categories[0],
    otherCategory: "",
    originalText: "",
  })

  useEffect(() => {
    loadTeachers()
  }, [])

  const loadTeachers = async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, department")
      .eq("role", "teacher")

    if (!error && data) {
      setTeachers(data)
      if (data.length > 0) {
        setFormData((prev) => ({ ...prev, teacherId: data[0].id }))
      }
    }
  }

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value })
  }

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      // 5MB size limit check
      if (file.size > 5 * 1024 * 1024) {
        setError("File size must be less than 5MB.")
        e.target.value = ""
        return
      }
      setEvidenceFile(file)
      setError("")
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError("")

    const { data: userData, error: userError } = await supabase.auth.getUser()

    if (userError || !userData.user) {
      setError("You must be logged in to file a complaint.")
      setLoading(false)
      return
    }

    const selectedTeacher = teachers.find((t) => t.id === formData.teacherId)

    // Step 1: Agar file selected hai, pehle usay upload karo
    let evidenceUrl = null
    if (evidenceFile) {
      const fileExt = evidenceFile.name.split(".").pop()
      const fileName = `${userData.user.id}-${Date.now()}.${fileExt}`

      const { error: uploadError } = await supabase.storage
        .from("complaint-evidence")
        .upload(fileName, evidenceFile)

      if (uploadError) {
        setError("File upload failed: " + uploadError.message)
        setLoading(false)
        return
      }

      const { data: publicUrlData } = supabase.storage
        .from("complaint-evidence")
        .getPublicUrl(fileName)

      evidenceUrl = publicUrlData.publicUrl
    }

    // Step 2: AI processing
    const finalCategory =
      formData.category === "Other" && formData.otherCategory.trim()
        ? formData.otherCategory.trim()
        : formData.category

    const aiResult = await processComplaint(formData.originalText, finalCategory)

    // Step 3: Complaint insert karo
    const { error: insertError } = await supabase.from("complaints").insert({
      student_id: userData.user.id,
      teacher_id: formData.teacherId,
      teacher_name: selectedTeacher ? selectedTeacher.full_name : "",
      department: formData.department,
      category: finalCategory,
      original_text: formData.originalText,
      ai_rewritten_text: aiResult.rewritten || formData.originalText,
      priority: aiResult.priority,
      evidence_url: evidenceUrl,
      status: "pending",
    })

    if (insertError) {
      setError(insertError.message)
      setLoading(false)
      return
    }

    setLoading(false)
    setSuccess(true)

    setFormData({
      teacherId: teachers.length > 0 ? teachers[0].id : "",
      department: "",
      category: categories[0],
      otherCategory: "",
      originalText: "",
    })
    setEvidenceFile(null)

    setTimeout(() => {
      navigate("/student-dashboard")
    }, 2000)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 flex items-center justify-center p-4 py-10">
      <div className="w-full max-w-lg animate-fade-in-up">
        <div className="flex flex-col items-center mb-6">
          <div className="bg-indigo-600 w-14 h-14 rounded-2xl mb-3 flex items-center justify-center text-2xl shadow-lg shadow-indigo-200">
            📋
          </div>
          <h1 className="text-2xl font-bold text-slate-800">File a Complaint</h1>
          <p className="text-sm text-slate-500">Your voice matters — use it responsibly</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white p-8 rounded-2xl shadow-xl shadow-slate-200/50 flex flex-col gap-4 border border-slate-100"
        >
          {error && (
            <p className="text-rose-600 text-sm bg-rose-50 p-3 rounded-lg animate-fade-in">
              {error}
            </p>
          )}

          {success && (
            <p className="text-emerald-600 text-sm bg-emerald-50 p-3 rounded-lg animate-fade-in">
              ✅ Complaint submitted successfully! Redirecting...
            </p>
          )}

          {teachers.length === 0 ? (
            <p className="text-sm text-amber-700 bg-amber-50 p-3 rounded-lg">
              No teachers found in the system yet. Ask a teacher to sign up first.
            </p>
          ) : (
            <select
              name="teacherId"
              value={formData.teacherId}
              onChange={handleChange}
              required
              className="w-full border border-slate-200 px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition bg-white"
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name} {t.department ? `(${t.department})` : ""}
                </option>
              ))}
            </select>
          )}

          <input
            type="text"
            name="department"
            placeholder="Department (where issue occurred)"
            value={formData.department}
            onChange={handleChange}
            required
            className="w-full border border-slate-200 px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
          />

          <select
            name="category"
            value={formData.category}
            onChange={handleChange}
            className="w-full border border-slate-200 px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition bg-white"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          {formData.category === "Other" ? (
            <input
              type="text"
              name="otherCategory"
              placeholder="Please specify your complaint category"
              value={formData.otherCategory}
              onChange={handleChange}
              required
              className="w-full border border-slate-200 px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
            />
          ) : null}

          <textarea
            name="originalText"
            placeholder="Describe your complaint in detail..."
            value={formData.originalText}
            onChange={handleChange}
            required
            rows={5}
            className="w-full border border-slate-200 px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
          />

          <div>
            <label className="text-sm text-slate-600 mb-1 block">
              Attach Evidence (optional — image or PDF, max 5MB)
            </label>
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={handleFileChange}
              className="w-full border border-slate-200 px-4 py-2.5 rounded-xl text-sm file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:text-sm"
            />
            {evidenceFile && (
              <p className="text-xs text-emerald-600 mt-1">
                Selected: {evidenceFile.name}
              </p>
            )}
          </div>

          <p className="text-xs text-slate-400 bg-slate-50 p-3 rounded-lg">
            ⚠️ False or malicious complaints will be investigated and may
            result in disciplinary action against the complainant.
          </p>

          <button
            type="submit"
            disabled={loading || teachers.length === 0}
            className="bg-indigo-600 text-white py-2.5 rounded-xl font-medium hover:bg-indigo-700 active:scale-95 transition-all disabled:opacity-60 shadow-md shadow-indigo-200"
          >
            {loading ? "Submitting..." : "Submit Complaint"}
          </button>
        </form>
      </div>
    </div>
  )
}

export default ComplaintForm
