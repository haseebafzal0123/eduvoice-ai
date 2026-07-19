import { useEffect, useState } from "react"
import { supabase } from "../lib/supabase"
import { useNavigate } from "react-router-dom"
import NoticeModal from "../components/NoticeModal"
import { professionalizeResponse } from "../lib/ai"

function TeacherDashboard() {
  const navigate = useNavigate()
  const [complaints, setComplaints] = useState([])
  const [loading, setLoading] = useState(true)
  const [userName, setUserName] = useState("")
  const [responseText, setResponseText] = useState({})
  const [pendingNotice, setPendingNotice] = useState(null)
  const [submitting, setSubmitting] = useState({})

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

    if (!error && complaintsData) {
      const unread = complaintsData.find(function (c) {
        return c.admin_note_teacher && c.notice_ack_teacher === false
      })
      if (unread) setPendingNotice(unread)
    }

    setLoading(false)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate("/login")
  }

  const submitResponse = async (complaintId) => {
    const text = responseText[complaintId]
    if (!text) return

    setSubmitting(Object.assign({}, submitting, { [complaintId]: true }))

    const professional = await professionalizeResponse(text)

    await supabase
      .from("complaints")
      .update({ teacher_response: professional || text })
      .eq("id", complaintId)

    setSubmitting(Object.assign({}, submitting, { [complaintId]: false }))
    loadDashboard()
  }

  const statusColor = (status) => {
    if (status === "pending") return "bg-amber-100 text-amber-800"
    if (status === "investigating") return "bg-blue-100 text-blue-800"
    if (status === "resolved") return "bg-emerald-100 text-emerald-800"
    return "bg-slate-100 text-slate-800"
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-violet-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-500 text-sm">Loading dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <>
      {pendingNotice ? (
        <NoticeModal
          complaint={pendingNotice}
          recipientType="teacher"
          onClose={() => {
            setPendingNotice(null)
            loadDashboard()
          }}
        />
      ) : null}

      <div className="min-h-screen bg-slate-50 p-4 md:p-6">
        <div className="max-w-3xl mx-auto animate-fade-in-up">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-800">
                Welcome, {userName}
              </h1>
              <p className="text-sm text-slate-500">Teacher Dashboard</p>
            </div>
            <button
              onClick={handleLogout}
              className="text-sm bg-white border border-rose-200 text-rose-600 px-4 py-2 rounded-lg hover:bg-rose-50 transition-all"
            >
              Logout
            </button>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
            <h2 className="text-lg font-semibold mb-4 text-slate-800">
              Complaints Filed Against You
            </h2>

            {complaints.length === 0 ? (
              <div className="text-center py-10 text-slate-400">
                <p className="text-sm">No complaints have been filed against you.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {complaints.map(function (c) {
                  const isSubmitting = submitting[c.id]
                  return (
                    <div
                      key={c.id}
                      className="border border-slate-100 rounded-xl p-4 flex flex-col gap-2 hover:shadow-md transition-shadow"
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-slate-800">{c.category}</span>
                        <span
                          className={
                            "text-xs px-2.5 py-1 rounded-full font-medium " +
                            statusColor(c.status)
                          }
                        >
                          {c.status}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700">
                        {c.ai_rewritten_text ? c.ai_rewritten_text : c.original_text}
                      </p>
                      <p className="text-xs text-slate-400">
                        {new Date(c.created_at).toLocaleDateString()}
                      </p>

                      {c.admin_note_teacher ? (
                        <div className="bg-amber-50 p-3 rounded-lg text-xs">
                          <strong className="text-amber-700">University Notice:</strong>{" "}
                          <span className="text-amber-700">{c.admin_note_teacher}</span>
                        </div>
                      ) : null}

                      {c.teacher_response ? (
                        <div className="bg-violet-50 p-3 rounded-lg text-sm">
                          <strong className="text-violet-700">Your Response:</strong>{" "}
                          <span className="text-violet-600">{c.teacher_response}</span>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          <label className="text-xs text-slate-500">
                            Your response will only be visible to the administration.
                          </label>
                          <textarea
                            placeholder="Write your response/clarification..."
                            rows={2}
                            value={responseText[c.id] || ""}
                            className="border border-slate-200 p-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent transition"
                            onChange={function (e) {
                              setResponseText(
                                Object.assign({}, responseText, {
                                  [c.id]: e.target.value,
                                })
                              )
                            }}
                          />
                          <button
                            onClick={function () {
                              submitResponse(c.id)
                            }}
                            disabled={isSubmitting}
                            className="text-xs bg-violet-600 text-white px-4 py-2 rounded-lg self-start hover:bg-violet-700 active:scale-95 transition-all disabled:opacity-60"
                          >
                            {isSubmitting ? "Submitting..." : "Submit Response"}
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

export default TeacherDashboard