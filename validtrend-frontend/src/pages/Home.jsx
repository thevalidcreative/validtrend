import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import Subscribe from "../components/Subscribe";
import TrendCard from "../components/TrendCard";
import {
  fetchHashtags,
  fetchSounds,
  fetchTopics,
  fetchVideos,
} from "../api/index";
import Footer from "../components/Footer";
import {
  TrendingUp,
  Globe,
  HeartHandshake,
  Upload,
  PencilLine,
  CheckCheck,
  Rocket,
} from "lucide-react";
import { Music, Video, Hash, Sparkles } from "lucide-react";

export default function Home() {
  const [sounds, setSounds] = useState([]);
  const [videos, setVideos] = useState([]);
  const [hashtags, setHashtags] = useState([]);
  const [topics, setTopics] = useState([]);

  useEffect(() => {
    fetchHashtags()
      .then((res) => setHashtags(res.data.trends))
      .catch(console.error);

    fetchSounds()
      .then((res) => setSounds(res.data.trends))
      .catch(console.error);

    fetchTopics()
      .then((res) => setTopics(res.data.trends))
      .catch(console.error);

    fetchVideos()
      .then((res) => setVideos(res.data.trends))
      .catch(console.error);
  }, []);

  return (
    <>
      <title>ValidTrend - Catch TikTok Trends First</title>
      <div className="p-4 max-w-6xl mx-auto">
        {/* Hero Section */}
        <section className="relative flex min-h-[70vh] items-center justify-center overflow-hidden bg-gradient-to-br from-tiktokRed/80 via-black to-tiktokBlue/80 py-24 text-center">
          <div className="relative z-10 max-w-4xl px-4">
            <motion.h1
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.8 }}
              className="text-5xl font-extrabold leading-tight sm:text-7xl"
            >
              Spot TikTok trends <span className="text-tiktokBlue">before</span>{" "}
              they go viral.
            </motion.h1>

            <motion.p
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1, delay: 0.2 }}
              className="mt-6 text-lg text-neutral-200 sm:text-xl"
            >
              ValidTrend is a community board where creators share trending
              sounds, videos, hashtags, and topics so you never miss what's
              next.
            </motion.p>

            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1, delay: 0.4 }}
              className="mt-10 flex flex-wrap justify-center gap-4"
            >
              <Link
                to="/sounds"
                className="rounded-full bg-tiktokBlue px-8 py-3 font-semibold text-black hover:scale-105"
              >
                Explore Trends
              </Link>
              <Link
                to="/submit"
                className="rounded-full border border-white px-8 py-3 font-semibold text-white hover:bg-white/10"
              >
                Submit a Trend
              </Link>
            </motion.div>
          </div>
        </section>

        {/* Quick Trending Preview */}
        {/* Live Trend Preview */}
        <motion.section
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="bg-black py-16"
        >
          <div className="mx-auto max-w-6xl px-4">
            <motion.h2
              initial={{ y: 20, opacity: 0 }}
              whileInView={{ y: 0, opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="mb-10 text-center text-4xl font-bold text-tiktokBlue"
            >
              Live Trend Preview
            </motion.h2>

            {/* 4‑column responsive grid */}
            <motion.div
              variants={{
                visible: {
                  transition: { staggerChildren: 0.15, delayChildren: 0.2 },
                },
              }}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              className="grid gap-10 lg:grid-cols-4"
            >
              {/* Column helper */}
              {[
                {
                  icon: Music,
                  label: "Sounds",
                  data: sounds,
                  link: "/sounds",
                },
                {
                  icon: Video,
                  label: "Videos",
                  data: videos,
                  link: "/videos",
                },
                {
                  icon: Hash,
                  label: "Hashtags",
                  data: hashtags,
                  link: "/hashtags",
                },
                {
                  icon: Sparkles,
                  label: "Topics",
                  data: topics,
                  link: "/topics",
                },
              ].map(({ icon: Icon, label, data, link }) => (
                <motion.div
                  key={label}
                  variants={{
                    hidden: { opacity: 0, y: 30 },
                    visible: { opacity: 1, y: 0 },
                  }}
                >
                  {/* Heading */}
                  <div className="mb-4 flex items-center gap-2">
                    <Icon className="h-6 w-6 text-tiktokBlue" />
                    <h3 className="text-xl font-semibold text-white">
                      {label}
                    </h3>
                  </div>

                  {/* Trend list */}
                  <div className="space-y-3">
                    {data.map((item) => (
                      <motion.div
                        key={item.id}
                        whileHover={{ translateX: 4 }}
                        transition={{ type: "spring", stiffness: 200 }}
                      >
                        <TrendCard
                          tags={item.tags}
                          created_at={item.created_at}
                          submitted_by={item.submitted_by}
                          title={item.title}
                          url={item.url}
                        />
                      </motion.div>
                    ))}

                    {/* View‑all link */}
                    <Link
                      to={link}
                      className="block pt-2 text-sm font-medium text-tiktokBlue hover:underline"
                    >
                      View all {label.toLowerCase()} →
                    </Link>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </motion.section>

        {/* Submit Trend Section */}
        <section
          id="submit"
          className="relative bg-neutral-900 py-20 text-center text-white"
        >
          <div className="mx-auto max-w-2xl px-4">
            <h2 className="text-3xl font-bold">Share a Trend</h2>
            <p className="mt-4 text-neutral-400">
              Found something blowing up? Help the community and get credited.
            </p>
            <Link
              to="/submit"
              className="mt-8 inline-block rounded-full bg-tiktokRed px-10 py-3 font-semibold text-black hover:scale-105"
            >
              Submit Now
            </Link>
          </div>
        </section>
        {/* ABOUT VALIDTREND */}
        <section className="bg-neutral-950 py-24 text-white">
          <div className="mx-auto max-w-6xl px-4">
            <motion.h2
              initial={{ y: 20, opacity: 0 }}
              whileInView={{ y: 0, opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="mb-12 text-center text-4xl font-extrabold"
            >
              Why Creators ❤️ ValidTrend
            </motion.h2>

            <div className="grid gap-10 md:grid-cols-3">
              {[
                {
                  icon: TrendingUp,
                  title: "Real‑Time Trend Radar",
                  desc: "Community‑powered feed updated the moment a new sound, hashtag, or video starts climbing.",
                  color: "text-tiktokBlue",
                },
                {
                  icon: Globe,
                  title: "Global & Niche Filters",
                  desc: "Drill down by region or topic so you never miss trends that matter to your audience.",
                  color: "text-tiktokRed",
                },
                {
                  icon: HeartHandshake,
                  title: "100% Human‑Curated",
                  desc: "No bots, no spam. Every post is shared by real creators and auto‑verified for authenticity.",
                  color: "text-tiktokBlue",
                },
              ].map(({ icon: Icon, title, desc, color }) => (
                <motion.div
                  key={title}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5 }}
                  className="flex flex-col items-start gap-4 rounded-2xl bg-neutral-900 p-6 shadow-lg"
                >
                  <Icon className={`h-10 w-10 ${color}`} />
                  <h3 className="text-xl font-semibold">{title}</h3>
                  <p className="text-sm text-neutral-400">{desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="bg-black py-24">
          <div className="mx-auto max-w-6xl px-4 text-white">
            <motion.h2
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="mb-12 text-center text-4xl font-extrabold"
            >
              Submit a Trend in 3 Steps
            </motion.h2>

            <div className="grid gap-10 md:grid-cols-3">
              {[
                {
                  icon: Upload,
                  title: "1 • Grab the Link",
                  desc: "Copy the TikTok URL of the sound, video, hashtag, or topic you discovered.",
                },
                {
                  icon: PencilLine,
                  title: "2 • Add Details",
                  desc: "Give it a clear title, a short description (≤200 chars), and up to five tags.",
                },
                {
                  icon: CheckCheck,
                  title: "3 • Post Instantly",
                  desc: "Agree to the rules and hit Submit. Your trend goes live for creators worldwide.",
                },
              ].map(({ icon: Icon, title, desc }, i) => (
                <motion.div
                  key={title}
                  initial={{ opacity: 0, y: 40 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: i * 0.15 }}
                  className="flex flex-col items-start gap-4 rounded-2xl border border-neutral-800 bg-neutral-900 p-6"
                >
                  <Icon className="h-10 w-10 text-tiktokRed" />
                  <h3 className="text-lg font-semibold">{title}</h3>
                  <p className="text-sm text-neutral-400">{desc}</p>
                </motion.div>
              ))}
            </div>

            <div className="mt-12 flex justify-center">
              <Link
                to="/submit"
                className="rounded-full bg-tiktokBlue px-10 py-4 text-lg font-bold text-black transition hover:scale-105"
              >
                Share Your First Trend
              </Link>
            </div>
          </div>
        </section>

        {/* SOCIAL PROOF / METRICS */}
        <section className="bg-neutral-950 py-20 text-white">
          <div className="mx-auto grid max-w-4xl grid-cols-2 gap-10 text-center sm:grid-cols-4">
            {[
              { label: "Trends Shared", value: 1280 },
              { label: "Active Creators", value: 540 },
              { label: "Daily Visits", value: 7200 },
              { label: "Regions Covered", value: 23 },
            ].map(({ label, value }) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5 }}
                className="flex flex-col gap-1"
              >
                <span className="text-3xl font-extrabold text-tiktokBlue">
                  {value.toLocaleString()}
                </span>
                <span className="text-xs uppercase tracking-wide text-neutral-400">
                  {label}
                </span>
              </motion.div>
            ))}
          </div>
        </section>

        {/* ROCKET CTA */}
        <section className="bg-gradient-to-r from-tiktokBlue via-black to-tiktokRed py-24 text-center">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            whileInView={{ scale: 1, opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="mx-auto max-w-3xl text-white"
          >
            <Rocket className="mx-auto mb-4 h-12 w-12 text-white" />
            <h2 className="mb-4 text-4xl font-extrabold">
              Ready to level‑up your TikTok strategy?
            </h2>
            <p className="mb-8 text-neutral-200">
              Join creators worldwide who rely on ValidTrend for instant trend
              discovery. It’s free and takes 30 seconds.
            </p>
            <Link
              to="/sounds"
              className="rounded-full bg-black px-12 py-4 text-lg font-semibold text-tiktokBlue transition hover:scale-105"
            >
              Explore Now
            </Link>
          </motion.div>
        </section>

        {/* Subscribe Section */}
        <Subscribe />
      </div>
      {/* Footer */}
      <Footer />
    </>
  );
}
