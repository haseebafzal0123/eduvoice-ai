import { BrowserRouter, Routes, Route, Link } from "react-router-dom"
import Login from "./pages/Login"
import Signup from "./pages/Signup"
import StudentDashboard from "./pages/StudentDashboard"
import TeacherDashboard from "./pages/TeacherDashboard"
import AdminDashboard from "./pages/AdminDashboard"
import ComplaintForm from "./pages/ComplaintForm"
import ProtectedRoute from "./components/ProtectedRoute"
import { ToastProvider } from "./components/Toast"

function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-600 via-indigo-500 to-violet-600 flex flex-col items-center justify-center gap-6 p-4 text-center">
      <div className="animate-fade-in-up">
        <div className="text-6xl mb-4">🎓</div>
        <h1 className="text-5xl font-bold text-white mb-3 tracking-tight">EduVoice AI</h1>
        <p className="text-indigo-100 text-lg mb-8 max-w-md mx-auto">
          A safe, AI-powered platform for students to raise their voice —
          fairly, professionally, and responsibly.
        </p>
        <div className="flex gap-4 justify-center">
          <Link
            to="/login"
            className="px-6 py-3 bg-white text-indigo-600 rounded-xl font-semibold hover:bg-indigo-50 active:scale-95 transition-all shadow-lg"
          >
            Login
          </Link>
          <Link
            to="/signup"
            className="px-6 py-3 bg-indigo-900/40 backdrop-blur text-white border border-white/30 rounded-xl font-semibold hover:bg-indigo-900/60 active:scale-95 transition-all shadow-lg"
          >
            Get Started
          </Link>
        </div>
      </div>

      <div className="flex gap-8 mt-12 text-indigo-100 text-sm animate-fade-in">
        <div className="flex flex-col items-center gap-1">
          <span className="text-2xl">🤖</span>
          <span>AI-Powered</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <span className="text-2xl">🔒</span>
          <span>Anonymous</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <span className="text-2xl">⚖️</span>
          <span>Fair for All</span>
        </div>
      </div>
    </div>
  )
}
function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />

          <Route
            path="/student-dashboard"
            element={
              <ProtectedRoute>
                <StudentDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/teacher-dashboard"
            element={
              <ProtectedRoute>
                <TeacherDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin-dashboard"
            element={
              <ProtectedRoute>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/file-complaint"
            element={
              <ProtectedRoute>
                <ComplaintForm />
              </ProtectedRoute>
            }
          />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  )
}

export default App