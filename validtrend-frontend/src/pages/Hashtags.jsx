import { useEffect, useState } from "react";
import { fetchHashtags } from "../api/index";
import TrendCard from "../components/TrendCard";
import Subscribe from "../components/Subscribe";
import Footer from "../components/Footer";

export default function Hashtags() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHashtags()
      .then((res) => setData(res.data.trends))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen">
      <div className="p-4 max-w-6xl mx-auto">
        <h2 className="mb-6 text-3xl font-bold text-tiktokBlue">
          Trending Hashtags
        </h2>

        {loading ? (
          <p className="text-gray-400">Loading…</p>
        ) : data.length === 0 ? (
          <p className="text-gray-400">No hashtags found.</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {data.map((h) => (
              <TrendCard
                key={h.id}
                tags={h.tags}
                created_at={h.created_at}
                submitted_by={h.submitted_by}
                title={h.title}
                url={h.url}
              />
            ))}
          </div>
        )}
        <Subscribe />
      </div>
      <Footer />
    </div>
  );
}
