import { useEffect, useState } from "react";
import { fetchVideos } from "../api/index";
import TrendCard from "../components/TrendCard";
import Subscribe from "../components/Subscribe";
import Footer from "../components/Footer";

export default function Videos() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchVideos()
      .then((res) => setData(res.data.trends))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <div className="p-4 max-w-6xl mx-auto">
        <h2 className="mb-6 text-3xl font-bold text-tiktokBlue">
          Trending Videos
        </h2>
        {loading ? (
          <p className="text-gray-400">Loading…</p>
        ) : data.length === 0 ? (
          <p className="text-gray-400">No videos found.</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {data.map((v) => (
              <TrendCard
                key={v.id}
                tags={v.tags}
                created_at={v.created_at}
                submitted_by={v.submitted_by}
                title={v.title}
                url={v.url}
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
