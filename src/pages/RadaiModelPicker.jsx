import { useMemo } from "react";
import PropTypes from "prop-types";

// Chat composer model choice: pick a platform (Claude, OpenAI, Gemini...), then one of its newest models.
// "Free" (general chat) rotates across the free sources an administrator set up, paid Gemini Flash last.
const PLATFORMS = { free: "Free", auto: "Auto", anthropic: "Claude", openai: "OpenAI", gemini: "Gemini", ollama: "Self-hosted" };
const ORDER = ["free", "auto", "anthropic", "openai", "gemini", "ollama"];

const words = (text) => text.split("-").filter(Boolean).map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");

// "claude-opus-5-5" -> "Opus 5.5", "gpt-5.6-luna" -> "GPT-5.6 Luna", "gemini-3-flash-preview" -> "Gemini 3 Flash Preview".
export function modelName(row) {
  const id = String(row.model_id || "");
  if (row.provider === "auto") return "Auto (RADAI picks)";
  if (row.provider === "free") return "Free (rotates free sources)";
  if (row.provider === "anthropic") {
    const current = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/.exec(id);
    if (current) return `${words(current[1])} ${current[2]}${current[3] ? `.${current[3]}` : ""}`;
    const legacy = /^claude-(\d+)(?:-(\d))?-([a-z]+)/.exec(id);
    if (legacy) return `${words(legacy[3])} ${legacy[1]}${legacy[2] ? `.${legacy[2]}` : ""}`;
  }
  if (row.provider === "openai" && id.startsWith("gpt-")) {
    const [version, ...rest] = id.slice(4).split("-");
    return `GPT-${version}${rest.length ? ` ${words(rest.join("-"))}` : ""}`;
  }
  if (row.provider === "openai") return id.replace(/-/g, " ");
  if (row.provider === "gemini") return words(id);
  return row.label || id;
}

// Availability comes from the server: a provider that is out of credit or rate-limited is skipped for a while.
const unavailable = (row) => row.available === false;
const reasonOf = (rows) => rows.find(unavailable)?.unavailable_label || "Unavailable";

export default function RadaiModelPicker({ models, value, onChange, title, className }) {
  const groups = useMemo(() => {
    const byProvider = new Map();
    for (const row of models) {
      if (!byProvider.has(row.provider)) byProvider.set(row.provider, []);
      byProvider.get(row.provider).push(row);
    }
    return [...byProvider.entries()].sort(([a], [b]) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
  }, [models]);
  const provider = models.find((row) => row.model_id === value)?.provider || "";
  const options = groups.find(([id]) => id === provider)?.[1] || [];
  const choosePlatform = (next) => {
    const first = groups.find(([id]) => id === next)?.[1]?.[0];
    onChange(first ? first.model_id : "");
  };

  if (!models.length) {
    return (
      <select aria-label="Chat model" disabled value="" className={className}>
        <option value="">No model available</option>
      </select>
    );
  }
  return (
    <div className="flex min-w-0 shrink items-center gap-1"
      title={options.some(unavailable) && options.find((row) => row.model_id === value && unavailable(row))
        ? `${title ? `${title}
` : ""}${reasonOf(options)}: RADAI will answer with the next available model.`
        : title}>
      <select
        aria-label="AI platform"
        value={provider}
        onChange={(event) => choosePlatform(event.target.value)}
        className={`${className} max-w-[110px]`}
      >
        {!provider && <option value="">Platform</option>}
        {groups.map(([id, rows]) => <option key={id} value={id}>{PLATFORMS[id] || id}{rows.every(unavailable) ? ` · ${reasonOf(rows)}` : ""}</option>)}
      </select>
      {!["auto", "free"].includes(provider) && (
        <select
          id="ai-chat-model"
          aria-label="Chat model"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={`${className} max-w-[150px]`}
        >
          {!value && <option value="">Model</option>}
          {options.map((row, index) => (
            <option key={`${row.provider}:${row.model_id}`} value={row.model_id} title={row.model_id}>
              {modelName(row)}{index === 0 && models[0] === row ? " · default" : ""}{unavailable(row) ? ` · ${row.unavailable_label || "Unavailable"}` : ""}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

RadaiModelPicker.propTypes = {
  models: PropTypes.arrayOf(PropTypes.shape({
    provider: PropTypes.string, model_id: PropTypes.string, label: PropTypes.string,
    available: PropTypes.bool, unavailable_label: PropTypes.string,
  })).isRequired,
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  title: PropTypes.string,
  className: PropTypes.string,
};
