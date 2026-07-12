import { useEffect, useState } from "react"
import { supabase } from "../lib/supabase"
import { useNavigate, Link } from "react-router-dom"

function StudentDashboard() {
  const navigate = useNavigate()
  const [complaints, setComplaints] = useState([])
  const [loading, setLoading] = useState(true)
  const [userName, setUserName] = useState("")
  const [falseCount, setFalseCount] = useState(0)

  useEffect(() => {
    loadDashboard()
  }, [])

  const loadDashboard = async () => {
    const { data: userData } = await supabase.auth.getUser()

    if (!userData.user) {
      navigate("/login")
      return
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, false_complaint_count")
      .eq("id", userData.user.id)
      .single()

    if (profile) {
      setUserName(profile.full_name)
      setFalseCount(profile.false_complaint_count || 0)
    }

    const { data: complaintsData, error } = await supabase
      .from("complaints")
      .select("*")
      .eq("student_id", userData.user.id)
      .order("created_at", { ascending: false })

    if (!error) setComplaints(complaintsData)
    setLoading(false)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate("/login")
  }

  const handleDelete = async (id) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this complaint? This cannot be undone."
    )
    if (!confirmDelete) return

    await supabase.from("complaints").delete().eq("id", id)
    loadDashboard()
  }

  const statusColor = (status) => {
    if (status === "pending") return "bg-yellow-100 text-yellow-800"
    if (status === "investigating") return "bg-blue-100 text-blue-800"
    if (status === "resolved") return "bg-green-100 text-green-800"
    return "bg-gray-100 text-gray-800"
  }

  const getVerdictInfo = (c) => {
    if (c.status !== "resolved") {
      return null
    }
    if (c.verdict === "true") {
      return {
        text: "Your complaint was investigated and found VALID. Action has been taken.",
        style: "bg-green-50 text-green-700",
      }
    }
    if (c.verdict === "false") {
      return {
        text: "Your complaint was investigated and found FALSE. This has been recorded on your account. Repeated false complaints may lead to disciplinary action.",
        style: "bg-red-50 text-red-700",
      }
    }
    return {
      text: "Your complaint has been resolved.",
      style: "bg-gray-50 text-gray-700",
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>Loading...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-3xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-blue-600">
            Welcome, {userName}
          </h1>
          <button
            onClick={handleLogout}
            className="text-sm bg-red-100 text-red-700 px-3 py-1 rounded"
          >
            Logout
          </button>
        </div>

        {falseCount > 0 && (
          <div className="bg-red-100 text-red-700 text-sm p-3 rounded mb-4">
            Warning: You have {falseCount} false complaint(s) on record. Please file complaints responsibly to avoid disciplinary action.
          </div>
        )}

        <Link
          to="/file-complaint"
          className="inline-block bg-blue-600 text-white px-4 py-2 rounded mb-6 hover:bg-blue-700"
        >
          + File New Complaint
        </Link>

        <div className="bg-white rounded-lg shadow p-4">
          <h2 className="text-lg font-semibold mb-3">Your Complaints</h2>

          {complaints.length === 0 ? (
            <p className="text-gray-500 text-sm">
              You haven't filed any complaints yet.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {complaints.map((c) => {
                const verdict = getVerdictInfo(c)
                return (
                  <div key={c.id} className="border rounded p-3 flex flex-col gap-1">
                    <div className="flex justify-between items-center">
                      <span className="font-medium">{c.category}</span>
                      <span className={`text-xs px-2 py-1 rounded ${statusColor(c.status)}`}>
                        {c.status}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600">
                      Against: {c.teacher_name} ({c.department})
                    </p>
                    <p className="text-sm text-gray-800">{c.original_text}</p>

                    {c.teacher_response && (
                      <div className="bg-purple-50 p-2 rounded text-xs mt-1">
                        <strong>Teacher's Response:</strong> {c.teacher_response}
                      </div>
                    )}

                    {verdict && (
                      <div className={`p-2 rounded text-xs mt-1 ${verdict.style}`}>
                        {verdict.text}
                      </div>
                    )}

                    <p className="text-xs text-gray-400">
                      {new Date(c.created_at).toLocaleDateString()}
                    </p>

                    {c.status === "pending" && (
                      <button
                        onClick={() => handleDelete(c.id)}
                        className="text-xs text-red-600 underline self-start mt-1"
                      >
                        Delete Complaint
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default StudentDashboard