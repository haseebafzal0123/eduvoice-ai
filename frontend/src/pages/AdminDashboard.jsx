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
      profiles.forEach((p) => {
        map[p.id] = p
      })
    }
    setStudentsMap(map)

    setLoading(false)
  }

  const getStats = () => {
    const total = complaints.length
    const pending = complaints.filter((c) => c.status === "pending").length
    const resolved = complaints.filter((c) => c.status === "resolved").length
    const falseVerdicts = complaints.filter((c) => c.verdict === "false").length

    const categoryCounts = {}
    complaints.forEach((c) => {
      categoryCounts[c.category] = (categoryCounts[c.category] || 0) + 1
    })

    const topCategory = Object.entries(categoryCounts).sort(
      (a, b) => b[1] - a[1]
    )[0]

    const deptCounts = {}
    complaints.forEach((c) => {
      deptCounts[c.department] = (deptCounts[c.department] || 0) + 1
    })

    const topDept = Object.entries(deptCounts).sort((a, b) => b[1] - a[1])[0]

    return {
      total,
      pending,
      resolved,
      falseVerdicts,
      topCategory: topCategory ? topCategory[0] : "N/A",
      topDept: topDept ? topDept[0] : "N/A",
    }
  }

  const getDuplicateCount = (teacherId, category) => {
    return complaints.filter(
      (c) => c.teacher_id === teacherId && c.category === category
    ).length
  }

  const updateStatus = async (id, status) => {
    await supabase.from("complaints").update({ status }).eq("id", id)
    loadComplaints()
  }

  const updateVerdict = async (id, verdict, studentId) => {
    await supabase.from("complaints").update({ verdict, status: "resolved" }).eq("id", id)

    if (verdict === "false") {
      const { data: profile } = await supabase
        .from("profiles")
        .select("false_complaint_count")
        .eq("id", studentId)
        .single()

      const newCount = (profile?.false_complaint_count || 0) + 1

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

  const stats = getStats()

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-red-600">
            Admin Dashboard
          </h1>
          <button
            onClick={handleLogout}
            className="text-sm bg-red-100 text-red-700 px-3 py-1 rounded"
          >
            Logout
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-6">
          <div className="bg-white rounded-lg shadow p-3 text-center">
            <p className="text-2xl font-bold text-gray-800">{stats.total}</p>
            <p className="text-xs text-gray-500">Total Complaints</p>
          </div>
          <div className="bg-white rounded-lg shadow p-3 text-center">
            <p className="text-2xl font-bold text-yellow-600">{stats.pending}</p>
            <p className="text-xs text-gray-500">Pending</p>
          </div>
          <div className="bg-white rounded-lg shadow p-3 text-center">
            <p className="text-2xl font-bold text-green-600">{stats.resolved}</p>
            <p className="text-xs text-gray-500">Resolved</p>
          </div>
          <div className="bg-white rounded-lg shadow p-3 text-center">
            <p className="text-2xl font-bold text-red-600">{stats.falseVerdicts}</p>
            <p className="text-xs text-gray-500">False Complaints</p>
          </div>
          <div className="bg-white rounded-lg shadow p-3 text-center">
            <p className="text-sm font-bold text-gray-800">{stats.topCategory}</p>
            <p className="text-xs text-gray-500">Top Category</p>
          </div>
          <div className="bg-white rounded-lg shadow p-3 text-center">
            <p className="text-sm font-bold text-gray-800">{stats.topDept}</p>
            <p className="text-xs text-gray-500">Top Department</p>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          {complaints.length === 0 ? (
            <p className="text-gray-500">No complaints yet.</p>
          ) : (
            complaints.map((c) => {
              const student = studentsMap[c.student_id]
              const falseCount = student?.false_complaint_count || 0
              const duplicateCount = getDuplicateCount(c.teacher_id, c.category)

              return (
                <div key={c.id} className="bg-white rounded-lg shadow p-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-medium">
                      {c.category}
                      {c.priority && (
                        <span className={`ml-2 text-xs px-2 py-0.5 rounded ${
                          c.priority === "High" ? "bg-red-100 text-red-700" :
                          c.priority === "Medium" ? "bg-yellow-100 text-yellow-700" :
                          "bg-gray-100 text-gray-700"
                        }`}>
                          {c.priority} Priority
                        </span>
                      )}
                    </span>
                    <span
                      className={`text-xs px-2 py-1 rounded ${statusColor(
                        c.status
                      )}`}
                    >
                      {c.status}
                    </span>
                  </div>

                  <p className="text-sm text-gray-600 mb-1">
                    Against: <strong>{c.teacher_name}</strong> ({c.department})
                  </p>

                  {duplicateCount > 1 && (
                    <p className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded inline-block mb-2">
                      Pattern detected: {duplicateCount} complaints of this type against this teacher
                    </p>
                  )}

                  <p className="text-xs mb-2">
                    Filed by: <strong>{student?.full_name || "Unknown"}</strong>
                    {falseCount > 0 && (
                      <span className="ml-2 bg-red-100 text-red-700 px-2 py-0.5 rounded font-semibold">
                        {falseCount} false complaint{falseCount > 1 ? "s" : ""} on record
                      </span>
                    )}
                  </p>

                  <p className="text-sm text-gray-800 mb-3">{c.original_text}</p>

                  {c.teacher_response && (
                    <div className="bg-purple-50 p-2 rounded text-sm mb-3">
                      <strong>Teacher's Response:</strong> {c.teacher_response}
                    </div>
                  )}

                  {c.verdict && (
                    <p className="text-xs font-semibold mb-2">
                      Verdict:{" "}
                      <span
                        className={
                          c.verdict === "false"
                            ? "text-red-600"
                            : "text-green-600"
                        }
                      >
                        {c.verdict.toUpperCase()}
                      </span>
                    </p>
                  )}

                  <div className="flex gap-2 flex-wrap">
                    <button
                      onClick={() => updateStatus(c.id, "investigating")}
                      className="text-xs bg-blue-100 text-blue-700 px-3 py-1 rounded"
                    >
                      Mark Investigating
                    </button>
                    <button
                      onClick={() => updateVerdict(c.id, "true", c.student_id)}
                      className="text-xs bg-green-100 text-green-700 px-3 py-1 rounded"
                    >
                      Mark TRUE (Valid Complaint)
                    </button>
                    <button
                      onClick={() => updateVerdict(c.id, "false", c.student_id)}
                      className="text-xs bg-red-100 text-red-700 px-3 py-1 rounded"
                    >
                      Mark FALSE (Penalty)
                    </button>
                    <button
                      onClick={() => handleDelete(c.id)}
                      className="text-xs bg-gray-200 text-gray-700 px-3 py-1 rounded"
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