import { Routes, Route, Link, useLocation } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import ImportPage from './pages/Import';
import ProfileEditor from './pages/ProfileEditor';
import GroupEditor from './pages/GroupEditor';
import Settings from './pages/Settings';

const navItems = [
  { path: '/', label: 'Dashboard' },
  { path: '/import', label: 'Import' },
  { path: '/settings', label: 'Settings' },
];

export default function App() {
  const location = useLocation();

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b border-surface-800 bg-surface-900/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold tracking-tight">
            <span className="text-blue-400">Terminal</span> Manager
          </h1>
          <nav className="flex gap-1">
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  location.pathname === item.path
                    ? 'bg-surface-700 text-white'
                    : 'text-surface-400 hover:text-white hover:bg-surface-800'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/profiles/new" element={<ProfileEditor />} />
          <Route path="/profiles/:id/edit" element={<ProfileEditor />} />
          <Route path="/groups/new" element={<GroupEditor />} />
          <Route path="/groups/:id/edit" element={<GroupEditor />} />
          <Route path="/import" element={<ImportPage />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
    </div>
  );
}
