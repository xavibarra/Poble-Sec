import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import NavBar from './components/NavBar'
import Inici from './pages/Inici'
import Cobros from './pages/Cobros'
import Gastos from './pages/Gastos'
import Categories from './pages/Categories'
import Grafics from './pages/Grafics'
import Barres from './pages/Barres'
import Ajuntament from './pages/Ajuntament'
import Patrocinadors from './pages/Patrocinadors'
import Pressupost from './pages/Pressupost'

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col">
        <NavBar />
        <main className="flex-1 container mx-auto px-4 py-6 max-w-6xl">
          <Routes>
            <Route path="/" element={<Inici />} />
            <Route path="/cobros" element={<Cobros />} />
            <Route path="/gastos" element={<Gastos />} />
            <Route path="/barres" element={<Barres />} />
            <Route path="/ajuntament" element={<Ajuntament />} />
            <Route path="/patrocinadors" element={<Patrocinadors />} />
            <Route path="/pressupost" element={<Pressupost />} />
            <Route path="/categories" element={<Categories />} />
            <Route path="/grafics" element={<Grafics />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <footer className="text-center text-xs text-gray-600 py-4 border-t border-gray-900">
          Comissió de Festes · Poble Sec Sitges
        </footer>
      </div>
    </BrowserRouter>
  )
}
