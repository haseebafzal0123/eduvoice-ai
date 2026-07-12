import { useEffect, useState } from "react"
import { supabase } from "../lib/supabase"
import { useNavigate } from "react-router-dom"

function TeacherDashboard() {
  const navigate = useNavigate()
  const [complaints, setComplaints] = useState([])
  const [loading, setLoading] = useState(true)
  const [userName, setUserName] = useState("")
  const [responseText, setResponseText] = useState({})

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
      .select("full_name")
      .eq("id", userData.user.id)
      .single()

    if (profile) setUserName(profile.full_name)

    const { data: complaintsData, error } = await supabase
      .from("complaints")
      .select("*")
      .eq("teacher_id", userData.user.id)
      .order("created_at", { ascending: false })

    if (!error) setComplaints(complaintsData)
    setLoading(false)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate("/login")
  }

  const submitResponse = async (complaintId) => {
    const text = responseText[complaintId]
    if (!text) return

    await supabase
      .from("complaints")
      .update({ teacher_response: text })
      .eq("id", complaintId)

    loadDashboard()
  }

  const statusColor = (status) => {
    if (status === "pending") return "bg-yellow-100 text-yellow-800"
    if (status === "investigating") return "bg-blue-100 text-blue-800"
    if (status === "resolved") return "bg-green-100 text-green-800"
    return "bg-gray-100 text-gray-800"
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
          <h1 className="text-2xl font-bold text-purple-600">
            Welcome, {userName} 👨‍🏫
          </h1>
          <button
            onClick={handleLogout}
            className="text-sm bg-red-100 text-red-700 px-3 py-1 rounded"
          >
            Logout
          </button>
        </div>

        <div className="bg-white rounded-lg shadow p-4">
          <h2 className="text-lg font-semibold mb-3">
            Complaints Filed Against You
          </h2>

          {complaints.length === 0 ? (
            <p className="text-gray-500 text-sm">
              No complaints have been filed against you.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {complaints.map((c) => (
                <div
                  key={c.id}
                  className="border rounded p-3 flex flex-col gap-2"
                >
                  <div className="flex justify-between items-center">
                    <span className="font-medium">{c.category}</span>
                    <span
                      className={`text-xs px-2 py-1 rounded ${statusColor(
                        c.status
                      )}`}
                    >
                      {c.status}
                    </span>
                  </div>
                  <p className="text-sm text-gray-800">
                    {c.ai_rewritten_text || c.original_text}
                  </p>
                  <p className="text-xs text-gray-400">
                    {new Date(c.created_at).toLocaleDateString()}
                  </p>

                  {c.teacher_response ? (
                    <div className="bg-purple-50 p-2 rounded text-sm">
                      <strong>Your Response:</strong> {c.teacher_response}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <textarea
                        placeholder="Write your response/clarification..."
                        rows={2}
                        className="border p-2 rounded text-sm"
                        onChange={(e) =>
                          setResponseText({
                            ...responseText,
                            [c.id]: e.target.value,
                          })
                        }
                      />
                      <button
                        onClick={() => submitResponse(c.id)}
                        className="text-xs bg-purple-600 text-white px-3 py-1 rounded self-start"
                      >
                        Submit Response
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default TeacherDashboard