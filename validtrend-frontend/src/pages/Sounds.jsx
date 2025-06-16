import { useEffect, useState } from "react";
import { fetchSounds } from "../api/index";
import TrendCard from "../components/TrendCard";
import Subscribe from "../components/Subscribe";
import Footer from "../components/Footer";

export default function Sounds() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSounds()
      .then((res) => setData(res.data.trends))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <div className="p-4 max-w-6xl mx-auto">
        <h2 className="mb-6 text-3xl font-bold text-tiktokBlue">
          Trending Sounds
        </h2>
        {loading ? (
          <p className="text-gray-400">Loading…</p>
        ) : data.length === 0 ? (
          <p className="text-gray-400">No sounds found.</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {data.map((s) => (
              <TrendCard
                key={s.id}
                tags={s.tags}
                created_at={s.created_at}
                submitted_by={s.submitted_by}
                title={s.title}
                url={s.url}
              />
            ))}
          </div>
        )}
        <Subscribe />
      </div>
      <Footer />
    </>
  );
}
