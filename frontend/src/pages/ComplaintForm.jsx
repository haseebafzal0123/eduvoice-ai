import { useState, useEffect } from "react"
import { supabase } from "../lib/supabase"
import { useNavigate } from "react-router-dom"
import { rewriteComplaint, detectPriority } from "../lib/ai"

const categories = [
  "Teacher Behavior",
  "Unfair Grading",
  "Out-of-Syllabus Paper",
  "Administration Issues",
  "Lab Facilities",
  "Harassment",
  "Attendance Issues",
  "Hostel Problems",
]

function ComplaintForm() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)
  const [teachers, setTeachers] = useState([])

  const [formData, setFormData] = useState({
    teacherId: "",
    department: "",
    category: categories[0],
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

    const aiRewritten = await rewriteComplaint(
      formData.originalText,
      formData.category
    )

    const aiPriority = await detectPriority(
      formData.originalText,
      formData.category
    )

    const { error: insertError } = await supabase.from("complaints").insert({
      student_id: userData.user.id,
      teacher_id: formData.teacherId,
      teacher_name: selectedTeacher ? selectedTeacher.full_name : "",
      department: formData.department,
      category: formData.category,
      original_text: formData.originalText,
      ai_rewritten_text: aiRewritten || formData.originalText,
      priority: aiPriority,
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
      originalText: "",
    })

    setTimeout(() => {
      navigate("/student-dashboard")
    }, 2000)
  }

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white p-8 rounded-lg shadow-md w-full max-w-lg flex flex-col gap-4"
      >
        <h1 className="text-2xl font-bold text-blue-600 text-center">
          File a Complaint
        </h1>

        {error && (
          <p className="text-red-600 text-sm bg-red-50 p-2 rounded">{error}</p>
        )}

        {success && (
          <p className="text-green-600 text-sm bg-green-50 p-2 rounded">
            Complaint submitted successfully! Redirecting...
          </p>
        )}

        {teachers.length === 0 ? (
          <p className="text-sm text-yellow-700 bg-yellow-50 p-2 rounded">
            No teachers found in the system yet. Ask a teacher to sign up
            first.
          </p>
        ) : (
          <select
            name="teacherId"
            value={formData.teacherId}
            onChange={handleChange}
            required
            className="border p-2 rounded"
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
          className="border p-2 rounded"
        />

        <select
          name="category"
          value={formData.category}
          onChange={handleChange}
          className="border p-2 rounded"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <textarea
          name="originalText"
          placeholder="Describe your complaint in detail..."
          value={formData.originalText}
          onChange={handleChange}
          required
          rows={5}
          className="border p-2 rounded"
        />

        <p className="text-xs text-gray-500">
          ⚠️ Note: False or malicious complaints will be investigated and may
          result in disciplinary action against the complainant.
        </p>

        <button
          type="submit"
          disabled={loading || teachers.length === 0}
          className="bg-blue-600 text-white p-2 rounded hover:bg-blue-700"
        >
          {loading ? "Submitting..." : "Submit Complaint"}
        </button>
      </form>
    </div>
  )
}

export default ComplaintForm