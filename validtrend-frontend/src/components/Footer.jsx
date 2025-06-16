import { Github, Linkedin } from "lucide-react";

function Footer() {
  return (
    <footer className="bg-neutral-900 py-10 text-neutral-400">
      <div className="mx-auto max-w-6xl px-4 flex flex-col items-center gap-6 sm:flex-row sm:justify-between">
        {/* Left Section: Copyright */}
        <div className="text-center sm:text-left text-sm">
          © {new Date().getFullYear()}{" "}
          <span className="text-white font-medium">ValidTrend</span> — Built for
          creators.
        </div>

        {/* Right Section: Socials */}
        <div className="flex gap-5">
          <a
            href="https://www.linkedin.com/in/thevalidcode"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white transition-colors"
          >
            <Linkedin className="h-5 w-5" />
          </a>
          <a
            href="https://github.com/thevalidcode/validtrends"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white transition-colors"
          >
            <Github className="h-5 w-5" />
          </a>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
