import { useEffect, useState } from "react"
import { supabase } from "../lib/supabase"
import { useNavigate } from "react-router-dom"

function AdminDashboard() {
  const navigate = useNavigate()
  const [complaints, setComplaints] = useState([])
  const [studentsMap, setStudentsMap] = useState({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadComplaints()
  }, [])

  const loadComplaints = async () => {
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user) {
      navigate("/login")
      return
    }

    const { data, error } = await supabase
      .from("complaints")
      .select("*")
      .order("created_at", { ascending: false })

    if (!error) setComplaints(data)

    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, false_complaint_count")
      .eq("role", "student")

    const map = {}
    if (profiles) {
      profiles.forEach(function (p) {
        map[p.id] = p
      })
    }
    setStudentsMap(map)

    setLoading(false)
  }

  const getStats = () => {
    const total = complaints.length
    const pending = complaints.filter(function (c) {
      return c.status === "pending"
    }).length
    const resolved = complaints.filter(function (c) {
      return c.status === "resolved"
    }).length
    const falseVerdicts = complaints.filter(function (c) {
      return c.verdict === "false"
    }).length

    const categoryCounts = {}
    complaints.forEach(function (c) {
      categoryCounts[c.category] = (categoryCounts[c.category] || 0) + 1
    })
    const topCategoryEntries = Object.entries(categoryCounts).sort(function (a, b) {
      return b[1] - a[1]
    })
    const topCategory = topCategoryEntries[0]

    const deptCounts = {}
    complaints.forEach(function (c) {
      deptCounts[c.department] = (deptCounts[c.department] || 0) + 1
    })
    const topDeptEntries = Object.entries(deptCounts).sort(function (a, b) {
      return b[1] - a[1]
    })
    const topDept = topDeptEntries[0]

    return {
      total: total,
      pending: pending,
      resolved: resolved,
      falseVerdicts: falseVerdicts,
      topCategory: topCategory ? topCategory[0] : "N/A",
      topDept: topDept ? topDept[0] : "N/A",
    }
  }

  const getDuplicateCount = (teacherId, category) => {
    return complaints.filter(function (c) {
      return c.teacher_id === teacherId && c.category === category
    }).length
  }

  const updateStatus = async (id, status) => {
    await supabase.from("complaints").update({ status: status }).eq("id", id)
    loadComplaints()
  }

  const updateVerdict = async (id, verdict, studentId) => {
    await supabase
      .from("complaints")
      .update({ verdict: verdict, status: "resolved" })
      .eq("id", id)

    if (verdict === "false") {
      const { data: profile } = await supabase
        .from("profiles")
        .select("false_complaint_count")
        .eq("id", studentId)
        .single()

      const newCount = (profile && profile.false_complaint_count ? profile.false_complaint_count : 0) + 1

      await supabase
        .from("profiles")
        .update({ false_complaint_count: newCount })
        .eq("id", studentId)
    }

    loadComplaints()
  }

  const handleDelete = async (id) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this complaint? This cannot be undone."
    )
    if (!confirmDelete) return

    await supabase.from("complaints").delete().eq("id", id)
    loadComplaints()
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate("/login")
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
          <div className="w-10 h-10 border-4 border-rose-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-500 text-sm">Loading admin dashboard...</p>
        </div>
      </div>
    )
  }

  const stats = getStats()

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="max-w-4xl mx-auto animate-fade-in-up">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Admin Dashboard</h1>
            <p className="text-sm text-slate-500">Manage all complaints</p>
          </div>
          <button
            onClick={handleLogout}
            className="text-sm bg-white border border-rose-200 text-rose-600 px-4 py-2 rounded-lg hover:bg-rose-50 transition-all"
          >
            Logout
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-6">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 text-center">
            <p className="text-2xl font-bold text-slate-800">{stats.total}</p>
            <p className="text-xs text-slate-500">Total Complaints</p>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 text-center">
            <p className="text-2xl font-bold text-amber-600">{stats.pending}</p>
            <p className="text-xs text-slate-500">Pending</p>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 text-center">
            <p className="text-2xl font-bold text-emerald-600">{stats.resolved}</p>
            <p className="text-xs text-slate-500">Resolved</p>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 text-center">
            <p className="text-2xl font-bold text-rose-600">{stats.falseVerdicts}</p>
            <p className="text-xs text-slate-500">False Complaints</p>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 text-center">
            <p className="text-sm font-bold text-slate-800">{stats.topCategory}</p>
            <p className="text-xs text-slate-500">Top Category</p>
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 text-center">
            <p className="text-sm font-bold text-slate-800">{stats.topDept}</p>
            <p className="text-xs text-slate-500">Top Department</p>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          {complaints.length === 0 ? (
            <div className="text-center py-10 text-slate-400 bg-white rounded-2xl border border-slate-100">
              <p className="text-sm">No complaints yet.</p>
            </div>
          ) : (
            complaints.map(function (c) {
              const student = studentsMap[c.student_id]
              const falseCount = student && student.false_complaint_count ? student.false_complaint_count : 0
              const duplicateCount = getDuplicateCount(c.teacher_id, c.category)

              return (
                <div
                  key={c.id}
                  className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 hover:shadow-md transition-shadow"
                >
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-medium text-slate-800">
                      {c.category}
                      {c.priority ? (
                        <span
                          className={
                            "ml-2 text-xs px-2.5 py-1 rounded-full font-medium " +
                            (c.priority === "High"
                              ? "bg-rose-100 text-rose-700"
                              : c.priority === "Medium"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-slate-100 text-slate-700")
                          }
                        >
                          {c.priority} Priority
                        </span>
                      ) : null}
                    </span>
                    <span
                      className={
                        "text-xs px-2.5 py-1 rounded-full font-medium " + statusColor(c.status)
                      }
                    >
                      {c.status}
                    </span>
                  </div>

                  <p className="text-sm text-slate-500 mb-1">
                    Against: <strong className="text-slate-700">{c.teacher_name}</strong> ({c.department})
                  </p>

                  {duplicateCount > 1 ? (
                    <p className="text-xs bg-orange-50 text-orange-700 px-3 py-1.5 rounded-lg inline-block mb-2">
                      Pattern detected: {duplicateCount} complaints of this type against this teacher
                    </p>
                  ) : null}

                  <p className="text-xs mb-2 text-slate-500">
                    Filed by: <strong className="text-slate-700">{student ? student.full_name : "Unknown"}</strong>
                    {falseCount > 0 ? (
                      <span className="ml-2 bg-rose-100 text-rose-700 px-2.5 py-1 rounded-full font-medium">
                        {falseCount} false complaint{falseCount > 1 ? "s" : ""} on record
                      </span>
                    ) : null}
                  </p>

                  <p className="text-sm text-slate-700 mb-3">
                    {c.ai_rewritten_text ? c.ai_rewritten_text : c.original_text}
                  </p>

                  {c.evidence_url ? (
                    <button
                      onClick={() => window.open(c.evidence_url, "_blank")}
                      className="text-xs text-indigo-600 underline mb-3 inline-block bg-transparent border-0 p-0 cursor-pointer"
                    >
                      View Evidence
                    </button>
                  ) : null}

                  {c.teacher_response ? (
                    <div className="bg-violet-50 p-3 rounded-lg text-sm mb-3">
                      <strong className="text-violet-700">Teacher's Response:</strong>{" "}
                      <span className="text-violet-600">{c.teacher_response}</span>
                    </div>
                  ) : null}

                  {c.verdict ? (
                    <p className="text-xs font-semibold mb-2">
                      Verdict:{" "}
                      <span className={c.verdict === "false" ? "text-rose-600" : "text-emerald-600"}>
                        {c.verdict.toUpperCase()}
                      </span>
                    </p>
                  ) : null}

                  <div className="flex gap-2 flex-wrap">
                    <button
                      onClick={function () {
                        updateStatus(c.id, "investigating")
                      }}
                      className="text-xs bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg hover:bg-blue-100 transition-colors"
                    >
                      Mark Investigating
                    </button>
                    <button
                      onClick={function () {
                        updateVerdict(c.id, "true", c.student_id)
                      }}
                      className="text-xs bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-lg hover:bg-emerald-100 transition-colors"
                    >
                      Mark TRUE (Valid)
                    </button>
                    <button
                      onClick={function () {
                        updateVerdict(c.id, "false", c.student_id)
                      }}
                      className="text-xs bg-rose-50 text-rose-700 px-3 py-1.5 rounded-lg hover:bg-rose-100 transition-colors"
                    >
                      Mark FALSE (Penalty)
                    </button>
                    <button
                      onClick={function () {
                        handleDelete(c.id)
                      }}
                      className="text-xs bg-slate-100 text-slate-700 px-3 py-1.5 rounded-lg hover:bg-slate-200 transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}

export default AdminDashboard