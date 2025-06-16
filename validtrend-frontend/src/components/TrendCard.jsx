import { motion } from "framer-motion";

export default function TrendCard({
  title,
  url,
  tags = [],
  submitted_by,
  created_at,
  description = "",
}) {
  return (
    <motion.a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className="group flex flex-col gap-4 rounded-2xl border border-neutral-800 bg-gradient-to-br from-neutral-900 to-black p-5 shadow transition-all hover:shadow-lg"
    >
      {/* Title */}
      <h3 className="text-lg font-extrabold text-white group-hover:text-tiktokBlue sm:text-xl">
        {title}
      </h3>

      {/* Optional Description */}
      {description && (
        <p className="text-sm text-neutral-300 leading-snug">
          {description.length > 200
            ? description.slice(0, 197) + "..."
            : description}
        </p>
      )}

      {/* Tags */}
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {tags.map((tag, index) => (
            <span
              key={index}
              className="rounded-full bg-neutral-800 px-3 py-1 text-xs text-white hover:bg-tiktokBlue/20"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {/* Footer */}
      <div className="mt-auto flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between text-xs text-neutral-500">
        <span>
          Submitted by:{" "}
          <strong className="text-white">{submitted_by || "Anonymous"}</strong>
        </span>
        <span>{new Date(created_at).toLocaleDateString()}</span>
      </div>
    </motion.a>
  );
}
