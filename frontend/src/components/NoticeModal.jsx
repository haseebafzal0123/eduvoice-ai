import { supabase } from "../lib/supabase"

function NoticeModal({ complaint, recipientType, onClose }) {
  const isTeacher = recipientType === "teacher"
  const isValid = complaint.verdict === "true"

  const message = isTeacher
    ? complaint.admin_note_teacher
    : complaint.admin_note_student

  const ackColumn = isTeacher ? "notice_ack_teacher" : "notice_ack_student"

  const handleAcknowledge = async () => {
    await supabase
      .from("complaints")
      .update({ [ackColumn]: true })
      .eq("id", complaint.id)
    onClose()
  }

  const showAsWarning = isTeacher ? isValid : !isValid

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 animate-fade-in-up">
        <div className="flex flex-col items-center text-center mb-4">
          <div
            className={
              "w-14 h-14 rounded-full flex items-center justify-center text-2xl mb-3 " +
              (showAsWarning ? "bg-rose-100" : "bg-emerald-100")
            }
          >
            {showAsWarning ? "warning" : "notice"}
          </div>
          <h2 className="text-xl font-bold text-slate-800">
            Official University Notice
          </h2>
        </div>

        <div
          className={
            "p-4 rounded-xl text-sm mb-5 " +
            (showAsWarning
              ? "bg-rose-50 text-rose-800"
              : "bg-emerald-50 text-emerald-800")
          }
        >
          <p>
            {message
              ? message
              : "The administration has reviewed a matter related to your account. Please check your dashboard for further details."}
          </p>
        </div>

        <button
          onClick={handleAcknowledge}
          className="w-full bg-indigo-600 text-white py-2.5 rounded-xl font-medium hover:bg-indigo-700 active:scale-95 transition-all"
        >
          I Acknowledge This Notice
        </button>
      </div>
    </div>
  )
}

export default NoticeModal