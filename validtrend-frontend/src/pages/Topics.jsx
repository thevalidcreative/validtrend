import { useEffect, useState } from "react";
import { fetchTopics } from "../api/index";
import TrendCard from "../components/TrendCard";
import Subscribe from "../components/Subscribe";
import Footer from "../components/Footer";

export default function Topics() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchTopics()
      .then((res) => setData(res.data.trends))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen">
      <div className="p-4 max-w-6xl mx-auto">
        <h2 className="mb-6 text-3xl font-bold text-tiktokBlue">
          Emerging Topics
        </h2>

        {loading ? (
          <p className="text-gray-400">Loading…</p>
        ) : data.length === 0 ? (
          <p className="text-gray-400">No topics found.</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {data.map((t) => (
              <TrendCard
                key={t.id}
                tags={t.tags}
                created_at={t.created_at}
                submitted_by={t.submitted_by}
                title={t.title}
                url={t.url}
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
