import { useState } from "react";
import { subscribe } from "../api/index";

export default function Subscribe() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState({});

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ type: "loading" });

    try {
      const res = await subscribe({ email });
      if (res.status === 200) {
        setStatus({ type: "success", message: "Subscribed successfully." });
      } else {
        setStatus({ type: "error", message: "Please try again later." });
      }
      setEmail("");
    } catch (err) {
      console.error(err);
      setStatus({
        type: "error",
        message: `Error subscribing to newsletter: ${err.message}`,
      });
    }
  };

  return (
    <section className="bg-black py-16">
      <div className="mx-auto max-w-xl px-4 text-center">
        <h2 className="mb-4 text-3xl font-bold text-white">
          Weekly Trend Digest
        </h2>
        <p className="mb-8 text-neutral-400">
          Join 1,000+ creators receiving the freshest TikTok trends every
          Friday.
        </p>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4 sm:flex-row sm:justify-center"
        >
          <input
            type="email"
            name="email"
            required
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
            className="w-full rounded-md bg-neutral-800 px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-tiktokBlue"
          />
          <button
            type="submit"
            className="rounded-md bg-tiktokBlue px-8 py-3 font-semibold text-black hover:bg-tiktokRed"
          >
            {status.type === "loading" ? "Subscribing..." : "Subscribe"}
          </button>

          {status &&
            status.type &&
            (status.type === "success" || status.type === "error") && (
              <p
                className={`pt-2 text-center ${
                  status.type === "success" ? "text-green-400" : "text-red-500"
                }`}
              >
                {status.message}
              </p>
            )}
        </form>
      </div>
    </section>
  );
}
