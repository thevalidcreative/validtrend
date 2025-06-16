import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X } from "lucide-react";

const navLinks = [
  { to: "/", label: "Home" },
  { to: "/sounds", label: "Sounds" },
  { to: "/videos", label: "Videos" },
  { to: "/hashtags", label: "Hashtags" },
  { to: "/topics", label: "Topics" },
  { to: "/submit", label: "Submit" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);

  const linkClasses = (isActive) =>
    `relative block py-2 px-4 text-sm font-medium tracking-wide transition-colors duration-200 md:inline ${
      isActive ? "text-tiktokBlue" : "text-white"
    } hover:text-tiktokBlue`;

  return (
    <nav className="sticky top-0 z-50 w-full bg-black/80 backdrop-blur-md shadow-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        {/* Logo / Brand */}
        <Link
          to="/"
          className="text-2xl font-extrabold tracking-tight text-tiktokRed transition-transform hover:scale-105 md:text-3xl"
        >
          Valid<span className="text-white">Trend</span>
        </Link>

        {/* Desktop Navigation */}
        <div className="hidden items-center gap-6 md:flex">
          {navLinks.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => linkClasses(isActive)}
            >
              {label}
              {/* Underline effect on hover */}
              <motion.div
                layoutId="underline"
                className="h-[1.5px] w-full origin-left scale-x-0 bg-tiktokBlue transition-transform duration-200 group-hover:scale-x-100"
              />
            </NavLink>
          ))}
        </div>

        {/* Mobile menu toggle button */}
        <button
          onClick={() => setOpen(!open)}
          className="rounded-md p-2 text-white transition hover:text-tiktokBlue md:hidden focus:outline-none focus:ring-2 focus:ring-tiktokBlue"
          aria-label="Toggle menu"
        >
          {open ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            className="overflow-hidden md:hidden"
          >
            <ul className="flex flex-col divide-y divide-neutral-800 bg-black/95 px-4 pb-4">
              {navLinks.map(({ to, label }) => (
                <motion.li
                  key={to}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  transition={{ duration: 0.2 }}
                >
                  <NavLink
                    to={to}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) => linkClasses(isActive)}
                  >
                    {label}
                  </NavLink>
                </motion.li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
