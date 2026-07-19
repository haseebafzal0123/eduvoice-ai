import { useEffect, useState } from "react"
import { supabase } from "../lib/supabase"
import { useNavigate, Link } from "react-router-dom"
import NoticeModal from "../components/NoticeModal"

function StudentDashboard() {
  const navigate = useNavigate()
  const [complaints, setComplaints] = useState([])
  const [loading, setLoading] = useState(true)
  const [userName, setUserName] = useState("")
  const [falseCount, setFalseCount] = useState(0)
  const [pendingNotice, setPendingNotice] = useState(null)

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

    if (!error && complaintsData) {
      const unread = complaintsData.find(function (c) {
        return c.admin_note_student && c.notice_ack_student === false
      })
      if (unread) setPendingNotice(unread)
    }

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
        style: "bg-green-50 text-green-700 border-l-4 border-green-500",
      }
    }
    if (c.verdict === "false") {
      return {
        text: "Your complaint was investigated and found FALSE. This has been recorded on your account. Repeated false complaints may lead to disciplinary action.",
        style: "bg-red-50 text-red-700 border-l-4 border-red-500",
      }
    }
    return {
      text: "Your complaint has been resolved.",
      style: "bg-gray-50 text-gray-700 border-l-4 border-gray-400",
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-gray-500 text-sm">Loading your dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <>
      {pendingNotice ? (
        <NoticeModal
          complaint={pendingNotice}
          recipientType="student"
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
              <h1 className="text-2xl font-bold text-gray-800">Hi, {userName}</h1>
              <p className="text-sm text-gray-500">Student Dashboard</p>
            </div>
            <button
              onClick={handleLogout}
              className="text-sm bg-white border border-red-200 text-red-600 px-4 py-2 rounded-lg hover:bg-red-50 transition-all"
            >
              Logout
            </button>
          </div>

          {falseCount > 0 && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-4 rounded-xl mb-5 flex items-start gap-2">
              <span className="text-lg">warning</span>
              <span>
                You have <strong>{falseCount}</strong> false complaint
                {falseCount > 1 ? "s" : ""} on record. Please file complaints
                responsibly to avoid disciplinary action.
              </span>
            </div>
          )}

          <Link
            to="/file-complaint"
            className="inline-flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-xl mb-6 hover:bg-indigo-700 active:scale-95 transition-all shadow-md shadow-indigo-200"
          >
            <span className="text-lg">+</span> File New Complaint
          </Link>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
            <h2 className="text-lg font-semibold mb-4 text-gray-800">Your Complaints</h2>

            {complaints.length === 0 ? (
              <div className="text-center py-10 text-gray-400">
                <p className="text-sm">You haven't filed any complaints yet.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {complaints.map(function (c) {
                  const verdict = getVerdictInfo(c)
                  return (
                    <div
                      key={c.id}
                      className="border border-gray-100 rounded-xl p-4 flex flex-col gap-2 hover:shadow-md transition-shadow"
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-800">{c.category}</span>
                        <span
                          className={
                            "text-xs px-2.5 py-1 rounded-full font-medium " +
                            statusColor(c.status)
                          }
                        >
                          {c.status}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500">
                        Against: {c.teacher_name} ({c.department})
                      </p>
                      <p className="text-sm text-gray-700">{c.original_text}</p>

                      {c.evidence_url ? (
                        <button
                          onClick={function () {
                            window.open(c.evidence_url, "_blank")
                          }}
                          className="text-xs text-indigo-600 underline bg-transparent border-0 p-0 cursor-pointer"
                        >
                          View Evidence
                        </button>
                      ) : null}

                      {c.admin_note_student ? (
                        <div className="bg-rose-50 p-3 rounded-lg text-xs">
                          <strong className="text-rose-700">University Notice:</strong>{" "}
                          <span className="text-rose-700">{c.admin_note_student}</span>
                        </div>
                      ) : null}

                      {verdict ? (
                        <div className={"p-3 rounded-lg text-xs " + verdict.style}>
                          {verdict.text}
                        </div>
                      ) : null}

                      <div className="flex justify-between items-center mt-1">
                        <p className="text-xs text-gray-400">
                          {new Date(c.created_at).toLocaleDateString()}
                        </p>

                        {c.status === "pending" ? (
                          <button
                            onClick={function () {
                              handleDelete(c.id)
                            }}
                            className="text-xs text-red-500 hover:text-red-700 hover:underline transition-colors"
                          >
                            Delete
                          </button>
                        ) : null}
                      </div>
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

export default StudentDashboard