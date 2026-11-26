import { useEffect, useRef, useState } from 'react';
import {
  BrowserRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import CommunityMapPage from './pages/CommunityMapPage';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';
import PrivacyPage from './pages/PrivacyPage';
import './styles/civicpilot.css';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function AppShell() {
  const uploadInputRef = useRef(null);
  const [sessionIssues, setSessionIssues] = useState([]);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const handleGetStarted = () => {
    if (pathname === '/') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => {
        uploadInputRef.current?.click();
      }, 240);
      return;
    }
    navigate('/', { state: { triggerUpload: Date.now() } });
  };

  const handleJobStarted = (job) => {
    setSessionIssues((prev) => [
      {
        id: job.id,
        title: job.title,
        category: job.category,
        categoryLabel: job.categoryLabel,
        location: job.location,
        locality: job.locality || 'Neighbourhood Report',
        status: 'Queued (New)',
        lat: typeof job.lat === 'number' ? job.lat : 47.6085,
        lng: typeof job.lng === 'number' ? job.lng : -122.3345,
        isCluster: false,
        reportCount: 1,
        aiConfidence: job.confidence,
        reportedAgo: 'Just now',
        reportedAt: new Date().toISOString(),
        departmentName: job.departmentName,
        summary: `Queued for ${job.departmentName}. ${job.emailSubject}`,
      },
      ...prev,
    ]);
  };

  return (
    <div className="cp-app">
      <ScrollToTop />
      <Navbar onGetStarted={handleGetStarted} />
      <main className="cp-main" key={pathname}>
        <Routes>
          <Route
            path="/"
            element={
              <HomePage
                uploadInputRef={uploadInputRef}
                onJobStarted={handleJobStarted}
              />
            }
          />
          <Route
            path="/map"
            element={<CommunityMapPage sessionIssues={sessionIssues} />}
          />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route
            path="*"
            element={
              <HomePage
                uploadInputRef={uploadInputRef}
                onJobStarted={handleJobStarted}
              />
            }
          />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
