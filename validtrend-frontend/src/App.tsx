import { useEffect, useRef } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Footer, Header, TabBar } from "./components/Shell.tsx";
import { Providers, useMeta } from "./hooks.tsx";
import { Admin } from "./pages/Admin.tsx";
import { Board } from "./pages/Board.tsx";
import { DigestLink } from "./pages/DigestLink.tsx";
import { Developers, HowItWorks, NotFound, Privacy } from "./pages/Info.tsx";
import { CollectionPage, Lists } from "./pages/Lists.tsx";
import { Submit } from "./pages/Submit.tsx";
import { TrendView } from "./pages/TrendView.tsx";

export function App() {
  return (
    <Providers>
      <Layout />
    </Providers>
  );
}

function Layout() {
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  const meta = useMeta();
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Header />
      {meta?.has_demo && (
        <p className="demo-banner">
          <strong>Demo data is on.</strong> Anything marked “Demo” is invented, not a live trend.
        </p>
      )}
      <main id="main" ref={main} tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Board />} />
          <Route path="/t/:id" element={<TrendView />} />
          <Route path="/submit" element={<Submit />} />
          <Route path="/lists" element={<Lists />} />
          <Route path="/c/:id" element={<CollectionPage />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/developers" element={<Developers />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/digest/:action" element={<DigestLink />} />
          <Route path="/admin" element={<Admin />} />
          {/* Addresses from version 1. */}
          {["sound", "video", "hashtag", "topic"].map((type) => (
            <Route key={type} path={`/${type}s`} element={<Navigate to={`/?type=${type}`} replace />} />
          ))}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
      <TabBar />
    </>
  );
}
