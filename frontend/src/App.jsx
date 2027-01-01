import { BrowserRouter, Navigate, Route, Routes, Link } from "react-router-dom";
import { PrefsProvider } from "./prefs.jsx";
import Shell from "./components/Shell.jsx";
import Home from "./pages/Home.jsx";
import Reader from "./pages/Reader.jsx";
import Ask from "./pages/Ask.jsx";
import MapPage from "./pages/MapPage.jsx";

const NotFound = () => (
  <section className="narrow">
    <h1>That page does not exist</h1>
    <p><Link to="/">Go back to your chapters</Link></p>
  </section>
);

export default function App() {
  return (
    <BrowserRouter>
      <PrefsProvider>
        <Shell>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/chapter/:id" element={<Navigate to="read" replace />} />
            <Route path="/chapter/:id/read" element={<Reader />} />
            <Route path="/chapter/:id/ask" element={<Ask />} />
            <Route path="/chapter/:id/map" element={<MapPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Shell>
      </PrefsProvider>
    </BrowserRouter>
  );
}
