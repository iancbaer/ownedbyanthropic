import { useState } from "react";
import { getInitials } from "../utils";

interface PortraitProps {
  src: string | null;
  name: string;
  size?: "card" | "table" | "dossier";
  rank?: number;
}

export function Portrait({ src, name, size = "card", rank }: PortraitProps) {
  const [failed, setFailed] = useState(false);

  if (size === "table") {
    return (
      <div className="table-avatar">
        {src && !failed ? (
          <img
            src={src}
            alt={`Official portrait of ${name}`}
            loading="lazy"
            onError={() => setFailed(true)}
          />
        ) : (
          <div className="table-avatar-fallback" aria-hidden="true">
            {getInitials(name)}
          </div>
        )}
      </div>
    );
  }

  if (size === "dossier") {
    return (
      <div className="dossier-portrait">
        {src && !failed ? (
          <img
            src={src}
            alt={`Official portrait of ${name}`}
            onError={() => setFailed(true)}
          />
        ) : (
          <div className="portrait-fallback" aria-hidden="true">
            {getInitials(name)}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="portrait-frame">
      {src && !failed ? (
        <img
          src={src}
          alt={`Official portrait of ${name}`}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="portrait-fallback" aria-hidden="true">
          {getInitials(name)}
        </div>
      )}
      {typeof rank === "number" && <span className="rank-badge">#{rank}</span>}
    </div>
  );
}
