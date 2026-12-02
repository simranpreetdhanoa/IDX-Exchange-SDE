import { Route, Routes, useLocation } from 'react-router';
import ErrorBoundary from './components/ErrorBoundary';
import ListingsPage from './pages/ListingsPage';
import PropertyDetailPage from './pages/PropertyDetailPage';

// Week 8: the address decides which page to show
export default function App() {
  const location = useLocation();

  return (
    // Week 9: the safety net around every page. key = the address, so going to another page
    // (e.g. the browser's Back button) gives a fresh boundary and the friendly screen goes away.
    <ErrorBoundary key={location.pathname}>
      <Routes>
        <Route path="/" element={<ListingsPage />} />
        <Route path="/property/:id" element={<PropertyDetailPage />} />
        <Route path="*" element={<p className="listings-status">Page not found.</p>} />
      </Routes>
    </ErrorBoundary>
  );
}
