import { useEffect, useState } from "react"
import { supabase } from "../lib/supabase"
import { useNavigate } from "react-router-dom"
import { professionalizeNote } from "../lib/ai"

function AdminDashboard() {
  const navigate = useNavigate()
  const [complaints, setComplaints] = useState([])
  const [studentsMap, setStudentsMap] = useState({})
  const [loading, setLoading] = useState(true)
  const [teacherNoteDraft, setTeacherNoteDraft] = useState({})
  const [studentNoteDraft, setStudentNoteDraft] = useState({})
  const [sendingNote, setSendingNote] = useState({})
  const [editingTeacherNote, setEditingTeacherNote] = useState({})
  const [editingStudentNote, setEditingStudentNote] = useState({})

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
      .select("id, full_name, false_complaint_count, warning_count")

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
      const profile = studentsMap[studentId]
      const newCount = (profile && profile.false_complaint_count ? profile.false_complaint_count : 0) + 1

      await supabase
        .from("profiles")
        .update({ false_complaint_count: newCount })
        .eq("id", studentId)
    }

    loadComplaints()
  }

  const sendTeacherNotice = async (complaint) => {
    const raw = teacherNoteDraft[complaint.id]
    if (!raw) return

    setSendingNote(Object.assign({}, sendingNote, { [complaint.id + "-teacher"]: true }))

    const professional = await professionalizeNote(raw, "teacher")

    await supabase
      .from("complaints")
      .update({
        admin_note_teacher: professional || raw,
        notice_ack_teacher: false,
      })
      .eq("id", complaint.id)

    // Increment teacher warning count only on first send (not resend)
    if (!complaint.admin_note_teacher) {
      const teacherProfile = studentsMap[complaint.teacher_id]
      const newWarningCount = (teacherProfile && teacherProfile.warning_count ? teacherProfile.warning_count : 0) + 1

      await supabase
        .from("profiles")
        .update({ warning_count: newWarningCount })
        .eq("id", complaint.teacher_id)
    }

    setSendingNote(Object.assign({}, sendingNote, { [complaint.id + "-teacher"]: false }))
    setTeacherNoteDraft(Object.assign({}, teacherNoteDraft, { [complaint.id]: "" }))
    setEditingTeacherNote(Object.assign({}, editingTeacherNote, { [complaint.id]: false }))
    loadComplaints()
  }

  const sendStudentNotice = async (complaint) => {
    const raw = studentNoteDraft[complaint.id]
    if (!raw) return

    setSendingNote(Object.assign({}, sendingNote, { [complaint.id + "-student"]: true }))

    const professional = await professionalizeNote(raw, "student")

    await supabase
      .from("complaints")
      .update({
        admin_note_student: professional || raw,
        notice_ack_student: false,
      })
      .eq("id", complaint.id)

    setSendingNote(Object.assign({}, sendingNote, { [complaint.id + "-student"]: false }))
    setStudentNoteDraft(Object.assign({}, studentNoteDraft, { [complaint.id]: "" }))
    setEditingStudentNote(Object.assign({}, editingStudentNote, { [complaint.id]: false }))
    loadComplaints()
  }

  const startEditTeacherNote = (complaint) => {
    setTeacherNoteDraft(Object.assign({}, teacherNoteDraft, { [complaint.id]: complaint.admin_note_teacher }))
    setEditingTeacherNote(Object.assign({}, editingTeacherNote, { [complaint.id]: true }))
  }

  const startEditStudentNote = (complaint) => {
    setStudentNoteDraft(Object.assign({}, studentNoteDraft, { [complaint.id]: complaint.admin_note_student }))
    setEditingStudentNote(Object.assign({}, editingStudentNote, { [complaint.id]: true }))
  }

  const deleteTeacherNote = async (complaintId) => {
    await supabase
      .from("complaints")
      .update({ admin_note_teacher: null, notice_ack_teacher: true })
      .eq("id", complaintId)
    loadComplaints()
  }

  const deleteStudentNote = async (complaintId) => {
    await supabase
      .from("complaints")
      .update({ admin_note_student: null, notice_ack_student: true })
      .eq("id", complaintId)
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
              const teacher = studentsMap[c.teacher_id]
              const falseCount = student && student.false_complaint_count ? student.false_complaint_count : 0
              const teacherWarnings = teacher && teacher.warning_count ? teacher.warning_count : 0
              const duplicateCount = getDuplicateCount(c.teacher_id, c.category)
              const isSendingTeacher = sendingNote[c.id + "-teacher"]
              const isSendingStudent = sendingNote[c.id + "-student"]
              const isEditingTeacher = editingTeacherNote[c.id]
              const isEditingStudent = editingStudentNote[c.id]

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
                    {teacherWarnings > 0 ? (
                      <span className="ml-2 bg-amber-100 text-amber-700 px-2.5 py-1 rounded-full font-medium">
                        {teacherWarnings} warning{teacherWarnings > 1 ? "s" : ""} on record
                      </span>
                    ) : null}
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
                      onClick={function () {
                        window.open(c.evidence_url, "_blank")
                      }}
                      className="text-xs text-indigo-600 underline mb-3 inline-block bg-transparent border-0 p-0 cursor-pointer"
                    >
                      View Evidence (Admin Only)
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

                  <div className="flex gap-2 flex-wrap mb-3">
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

                  {c.verdict === "true" ? (
                    <div className="border-t border-slate-100 pt-3 mt-2">
                      {c.admin_note_teacher && !isEditingTeacher ? (
                        <div>
                          <div className="bg-amber-50 p-3 rounded-lg text-xs mb-2">
                            <strong className="text-amber-700">Notice sent to teacher:</strong>{" "}
                            <span className="text-amber-700">{c.admin_note_teacher}</span>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={function () {
                                startEditTeacherNote(c)
                              }}
                              className="text-xs bg-slate-100 text-slate-700 px-3 py-1.5 rounded-lg hover:bg-slate-200"
                            >
                              Edit / Resend
                            </button>
                            <button
                              onClick={function () {
                                deleteTeacherNote(c.id)
                              }}
                              className="text-xs bg-rose-50 text-rose-600 px-3 py-1.5 rounded-lg hover:bg-rose-100"
                            >
                              Delete Notice
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          <label className="text-xs font-medium text-slate-600">
                            {isEditingTeacher
                              ? "Edit notice to teacher (will be re-sent)"
                              : "Send warning notice to teacher (AI will make it official)"}
                          </label>
                          <textarea
                            placeholder="e.g. this complaint was found valid, please be careful next time..."
                            rows={2}
                            value={teacherNoteDraft[c.id] || ""}
                            onChange={function (e) {
                              setTeacherNoteDraft(
                                Object.assign({}, teacherNoteDraft, { [c.id]: e.target.value })
                              )
                            }}
                            className="border border-slate-200 p-2 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={function () {
                                sendTeacherNotice(c)
                              }}
                              disabled={isSendingTeacher}
                              className="text-xs bg-amber-600 text-white px-3 py-1.5 rounded-lg self-start hover:bg-amber-700 disabled:opacity-60"
                            >
                              {isSendingTeacher ? "Sending..." : "Send Notice to Teacher"}
                            </button>
                            {isEditingTeacher ? (
                              <button
                                onClick={function () {
                                  setEditingTeacherNote(
                                    Object.assign({}, editingTeacherNote, { [c.id]: false })
                                  )
                                }}
                                className="text-xs bg-slate-100 text-slate-700 px-3 py-1.5 rounded-lg self-start hover:bg-slate-200"
                              >
                                Cancel
                              </button>
                            ) : null}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : null}

                  {c.verdict === "false" ? (
                    <div className="border-t border-slate-100 pt-3 mt-2">
                      {c.admin_note_student && !isEditingStudent ? (
                        <div>
                          <div className="bg-rose-50 p-3 rounded-lg text-xs mb-2">
                            <strong className="text-rose-700">Notice sent to student:</strong>{" "}
                            <span className="text-rose-700">{c.admin_note_student}</span>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={function () {
                                startEditStudentNote(c)
                              }}
                              className="text-xs bg-slate-100 text-slate-700 px-3 py-1.5 rounded-lg hover:bg-slate-200"
                            >
                              Edit / Resend
                            </button>
                            <button
                              onClick={function () {
                                deleteStudentNote(c.id)
                              }}
                              className="text-xs bg-rose-50 text-rose-600 px-3 py-1.5 rounded-lg hover:bg-rose-100"
                            >
                              Delete Notice
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          <label className="text-xs font-medium text-slate-600">
                            {isEditingStudent
                              ? "Edit notice to student (will be re-sent)"
                              : "Send warning notice to student (AI will make it official)"}
                          </label>
                          <textarea
                            placeholder="e.g. this complaint was found false, this counts as a strike..."
                            rows={2}
                            value={studentNoteDraft[c.id] || ""}
                            onChange={function (e) {
                              setStudentNoteDraft(
                                Object.assign({}, studentNoteDraft, { [c.id]: e.target.value })
                              )
                            }}
                            className="border border-slate-200 p-2 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={function () {
                                sendStudentNotice(c)
                              }}
                              disabled={isSendingStudent}
                              className="text-xs bg-rose-600 text-white px-3 py-1.5 rounded-lg self-start hover:bg-rose-700 disabled:opacity-60"
                            >
                              {isSendingStudent ? "Sending..." : "Send Notice to Student"}
                            </button>
                            {isEditingStudent ? (
                              <button
                                onClick={function () {
                                  setEditingStudentNote(
                                    Object.assign({}, editingStudentNote, { [c.id]: false })
                                  )
                                }}
                                className="text-xs bg-slate-100 text-slate-700 px-3 py-1.5 rounded-lg self-start hover:bg-slate-200"
                              >
                                Cancel
                              </button>
                            ) : null}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : null}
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