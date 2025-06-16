import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import Home from "./pages/Home";
import Sounds from "./pages/Sounds";
import Videos from "./pages/Videos";
import Hashtags from "./pages/Hashtags";
import Topics from "./pages/Topics";
import Submit from "./pages/Submit";

function App() {
  return (
    <div className="min-h-screen bg-black text-white">
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/sounds" element={<Sounds />} />
        <Route path="/videos" element={<Videos />} />
        <Route path="/hashtags" element={<Hashtags />} />
        <Route path="/topics" element={<Topics />} />
        <Route path="/submit" element={<Submit />} />
      </Routes>
    </div>
  );
}

export default App;
