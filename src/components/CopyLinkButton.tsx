import { useState, type MouseEvent } from "react";
import { Check, Link2 } from "lucide-react";

const CANONICAL_ORIGIN = "https://ownedbyanthropic.com";

export function getShareUrl(path: string): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${CANONICAL_ORIGIN}${cleanPath}`;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

interface CopyLinkButtonProps {
  path: string;
  label?: string;
  variant?: "chip" | "icon" | "banner";
  ariaLabel?: string;
}

export function CopyLinkButton({
  path,
  label = "Copy link",
  variant = "chip",
  ariaLabel,
}: CopyLinkButtonProps) {
  const [copied, setCopied] = useState(false);
  const fullUrl = getShareUrl(path);

  const handleClick = async (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    const ok = await copyText(fullUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  if (variant === "banner") {
    return (
      <div className="share-bar">
        <div className="share-bar-left">
          <div className="share-bar-label">Shareable Disclosure Link</div>
          <a
            href={path}
            className="share-bar-url mono"
            onClick={(e) => e.preventDefault()}
            title={fullUrl}
          >
            ownedbyanthropic.com{path}
          </a>
        </div>
        <button
          type="button"
          className={`btn ${copied ? "btn-copied" : "btn-primary"}`}
          onClick={handleClick}
          aria-label={ariaLabel || `Copy link ${fullUrl}`}
        >
          {copied ? <Check size={14} /> : <Link2 size={14} />}
          {copied ? "Copied!" : "Copy Link"}
        </button>
      </div>
    );
  }

  if (variant === "icon") {
    return (
      <button
        type="button"
        className={`copy-chip copy-chip-icon ${copied ? "copied" : ""}`}
        onClick={handleClick}
        title={copied ? "Copied share link!" : `Copy ${fullUrl}`}
        aria-label={ariaLabel || `Copy share link ${fullUrl}`}
      >
        {copied ? <Check size={13} /> : <Link2 size={13} />}
        <span>{copied ? "Copied" : "Link"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`copy-chip ${copied ? "copied" : ""}`}
      onClick={handleClick}
      title={copied ? "Copied!" : `Copy ${fullUrl}`}
      aria-label={ariaLabel || `Copy link ${fullUrl}`}
    >
      {copied ? <Check size={12} /> : <Link2 size={12} />}
      <span>{copied ? "Copied!" : label}</span>
    </button>
  );
}
