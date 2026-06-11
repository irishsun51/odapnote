import { Routes, Route } from 'react-router-dom'
import Register from './pages/Register'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<p className="p-6">목록 (Task 9)</p>} />
      <Route path="/register" element={<Register />} />
    </Routes>
  )
}
