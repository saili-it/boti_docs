import { Routes, Route } from 'react-router'
import './App.css'

function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Routes>
        <Route path="/" element={<HomePage />} />
      </Routes>
    </div>
  )
}

function HomePage() {
  return (
    <div className="container mx-auto px-4 py-12">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-primary-900 mb-4">
          Boti School Management Platform
        </h1>
        <p className="text-xl text-gray-600 mb-8">
          A comprehensive solution for school administration
        </p>
        <div className="bg-white rounded-lg shadow-lg p-8">
          <h2 className="text-2xl font-semibold text-gray-800 mb-4">
            🚀 Backend Setup Complete
          </h2>
          <p className="text-gray-600 mb-4">
            The backend API is running on http://localhost:3000
          </p>
          <div className="bg-blue-50 border border-blue-200 rounded p-4 text-left">
            <h3 className="font-semibold text-blue-900 mb-2">Available Endpoints:</h3>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• GET /health - Health check</li>
              <li>• GET /api/v1 - API version info</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

export default App
