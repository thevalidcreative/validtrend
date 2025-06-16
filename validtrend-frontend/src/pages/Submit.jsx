import { useState } from "react";
import { submitTrend } from "../api";
import { motion } from "framer-motion";
import Subscribe from "../components/Subscribe";
import Footer from "../components/Footer";

/* ─────────────── Helpers ─────────────── */
const isTikTokUrl = (url) =>
  /^https?:\/\/(www\.)?tiktok\.com\//i.test(url.trim());

/* ─────────── Component ─────────── */
export default function Submit() {
  const [form, setForm] = useState({
    title: "",
    url: "",
    tags: "",
    type: "video",
    submitted_by: "",
    description: "",
  });
  const [agree, setAgree] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess(false);

    /* Basic validation */
    if (form.title.trim().length < 4) {
      return setError("Title must be at least 4 characters long.");
    }
    if (!isTikTokUrl(form.url)) {
      return setError("URL must be a valid TikTok link.");
    }
    if (!agree) {
      return setError("You must confirm the rules first.");
    }

    setLoading(true);

    const payload = {
      ...form,
      tags: form.tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
    };

    try {
      await submitTrend(payload);
      setSuccess(true);
      setForm({
        title: "",
        url: "",
        tags: "",
        description: "",
        type: "video",
        submitted_by: "",
      });
      setAgree(false);
    } catch {
      setError("Failed to submit. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <section className="min-h-screen bg-black py-20 px-4 text-white">
        <div className="mx-auto max-w-2xl space-y-10">
          {/* Header */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="text-center"
          >
            <h1 className="text-4xl font-bold text-tiktokBlue">
              Submit a Trending Item
            </h1>
            <p className="mt-4 text-neutral-400">
              Found a trend? Share it—once posted, it’s live instantly.
            </p>
          </motion.div>

          {/* Rules & Guidelines */}
          <div className="rounded-2xl bg-neutral-900 p-6 text-sm leading-relaxed text-neutral-300 shadow-lg">
            <h2 className="mb-3 text-lg font-semibold text-white">Rules</h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                Post <b>real</b> TikTok trends only—no spam, farmed views, or
                click‑bait.
              </li>
              <li>
                URL must be a valid TikTok link (video, sound, hashtag, or topic
                page).
              </li>
              <li>
                <b>No self‑promotion:</b> do not advertise your profile,
                products, or services. Violators will be IP‑banned.
              </li>
              <li>
                Tags: max&nbsp;5, lowercase, comma‑separated, relevant to the
                trend.
              </li>
              <li>Absolutely no hateful, explicit, or copyrighted content.</li>
              <li>
                One submission per unique trend—duplicates will be removed
                automatically.
              </li>
              <li>
                All submissions go live instantly—<b>double‑check</b> your
                details before posting.
              </li>
              <li>
                Abuse, automation, or any attempt to game the system results in
                immediate account and IP ban without warning.
              </li>
              <li>
                We log all activity; severe violations may be reported to TikTok
                to protect the creator community.
              </li>
            </ul>
          </div>

          {/* Form */}
          <form
            onSubmit={handleSubmit}
            className="space-y-6 rounded-2xl bg-neutral-900 p-6 shadow-xl"
          >
            {/* Title */}
            <div>
              <label className="mb-1 block text-sm font-medium">
                Title<span className="text-tiktokRed">*</span>
              </label>
              <p className="mb-1 text-xs text-neutral-400">
                Short and descriptive. Example: “AI Voiceover Sound”.
              </p>
              <input
                type="text"
                name="title"
                value={form.title}
                onChange={handleChange}
                required
                className="w-full rounded-lg border border-neutral-700 bg-black px-4 py-3 focus:outline-none focus:ring-2 focus:ring-tiktokBlue"
              />
            </div>

            {/* URL */}
            <div>
              <label className="mb-1 block text-sm font-medium">
                TikTok URL<span className="text-tiktokRed">*</span>
              </label>
              <input
                type="url"
                name="url"
                value={form.url}
                onChange={handleChange}
                required
                placeholder="https://www.tiktok.com/..."
                className="w-full rounded-lg border border-neutral-700 bg-black px-4 py-3 focus:outline-none focus:ring-2 focus:ring-tiktokBlue"
              />
            </div>
            <div>
              <label className="mb-2 block font-medium">
                Description (optional)
              </label>
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                rows={4}
                maxLength={200}
                placeholder="Explain why this trend matters..."
                className="w-full rounded-lg border border-neutral-700 bg-black px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-tiktokBlue resize-none"
              />
              <p className="mt-1 text-right text-xs text-neutral-500">
                {form.description.length}/200 characters
              </p>
            </div>
            {/* Tags */}
            <div>
              <label className="mb-1 block text-sm font-medium">
                Tags (comma‑separated)
              </label>
              <p className="mb-1 text-xs text-neutral-400">
                Max 5. Example: funny, viral, tech
              </p>
              <input
                type="text"
                name="tags"
                value={form.tags}
                onChange={handleChange}
                className="w-full rounded-lg border border-neutral-700 bg-black px-4 py-3 focus:outline-none focus:ring-2 focus:ring-tiktokBlue"
              />
            </div>

            {/* Type */}
            <div>
              <label className="mb-1 block text-sm font-medium">
                Trend Type
              </label>
              <select
                name="type"
                value={form.type}
                onChange={handleChange}
                className="w-full rounded-lg border border-neutral-700 bg-black px-4 py-3 focus:outline-none focus:ring-2 focus:ring-tiktokBlue"
              >
                <option value="video">Video</option>
                <option value="sound">Sound</option>
                <option value="hashtag">Hashtag</option>
                <option value="topic">Topic</option>
              </select>
            </div>

            {/* Submitted By */}
            <div>
              <label className="mb-1 block text-sm font-medium">
                Submitted By (optional)
              </label>
              <input
                type="text"
                name="submitted_by"
                value={form.submitted_by}
                onChange={handleChange}
                placeholder="Your name or @handle"
                className="w-full rounded-lg border border-neutral-700 bg-black px-4 py-3 focus:outline-none focus:ring-2 focus:ring-tiktokBlue"
              />
            </div>

            {/* Confirmation */}
            <div className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={agree}
                onChange={(e) => setAgree(e.target.checked)}
                className="mt-1 rounded border-neutral-600 bg-black text-tiktokBlue focus:ring-tiktokBlue"
                required
              />
              <span className="text-xs text-neutral-300">
                I’ve read the rules and confirm this submission is accurate.
              </span>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-tiktokBlue py-3 font-semibold text-black transition hover:scale-105 disabled:opacity-50"
            >
              {loading ? "Submitting…" : "Submit Trend"}
            </button>

            {/* Feedback Messages */}
            {success && (
              <p className="pt-2 text-center text-green-400">
                Trend submitted successfully!
              </p>
            )}
            {error && <p className="pt-2 text-center text-red-500">{error}</p>}
          </form>
          <Subscribe />
        </div>
      </section>
      <Footer />
    </>
  );
}
