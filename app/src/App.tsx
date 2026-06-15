import { Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import Register from './pages/Register'
import ProblemDetail from './pages/ProblemDetail'
import Categories from './pages/Categories'
import CategoryList from './pages/CategoryList'
import Favorites from './pages/Favorites'
import Settings from './pages/Settings'
import Workbooks from './pages/Workbooks'
import WorkbookList from './pages/WorkbookList'
import Solutions from './pages/Solutions'
import Print from './pages/Print'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/register" element={<Register />} />
      <Route path="/problem/:id" element={<ProblemDetail />} />
      <Route path="/problem/:id/solutions" element={<Solutions />} />
      <Route path="/categories" element={<Categories />} />
      <Route path="/category/:nodeId" element={<CategoryList />} />
      <Route path="/favorites" element={<Favorites />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="/workbooks" element={<Workbooks />} />
      <Route path="/workbook/:id" element={<WorkbookList />} />
      <Route path="/print" element={<Print />} />
    </Routes>
  )
}
