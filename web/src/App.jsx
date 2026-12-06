import { useCallback, useEffect, useState } from "react";
import PingCliPage from "./components/PingCliPage";
import StoryTab from "./components/StoryTab";
import DiagramTab from "./components/DiagramTab";
import TraceTab from "./components/TraceTab";
import TalkTrack from "./components/TalkTrack";
import TopMenu, { applyFontSize } from "./top-menu/TopMenu";
import ShelfLink from "./components/ShelfLink";
import VerifyMark from "./components/VerifyMark.jsx";
import ErrorBoundary from "./components/ErrorBoundary";
import ModeModal from "./mode-modal/ModeModal.jsx";
import { getJson, resetWorkspace, setMode } from "./api";

export const TABS = [
  { id: "commands", label: "Commands", title: "PingCLI" },
  { id: "story", label: "Story", title: "The story" },
  { id: "diagram", label: "Diagram", title: "How one command travels" },
  { id: "trace", label: "Trace", title: "Hops of the last run" },
  { id: "talk", label: "Talk track", title: "Talk track" },
];
// The Real-or-mock modal's lines (it replaced the long simulation text). It never claims a mode before the server has said so: until /api/info answers
// (or if it fails) the mode is null and the modal shows nothing. The server still sends a `banner` string in /api/info (its tests pin it); the page no longer reads it.
export const MODE_LINES = {
  mock: "No pingcli binary runs and nothing leaves this machine. Every output is canned, shaped like pingcli 1.2.0 output, with made-up ids and .example hosts; the token request is simulated.",
  real: "The pingcli binary you configured runs against YOUR PingOne environment with your worker client credentials; the page flags a version other than 1.2.0. Only the 14 allow-listed commands can run: read-only, apart from a skill install that writes to a temporary folder. The client secret is write-only. Trace hops inside pingcli are described, not observed.",
};
// Presenter mode: which talk-track sections go with which tab.
const SAY = { commands: ["Install, configure, authenticate", "Read the directory"], story: ["Open"], diagram: ["Follow the hops"], trace: ["Follow the hops"] };

const tabFromHash = () => {
  const h = window.location.hash.replace("#", "");
  if (/^scenario-[a-z0-9-]{1,40}$/.test(h)) return "story";
  return TABS.some((t) => t.id === h) ? h : "commands";
};

export default function App() {
  const [vertical, setVertical] = useState("airlines");
  const [story, setStory] = useState(null);
  const [info, setInfo] = useState(undefined); // undefined = loading, null = failed
  const [tab, setTab] = useState(tabFromHash);
  const [presenter, setPresenter] = useState(false);
  const [dataSignal, setDataSignal] = useState(0); // bump = every panel reloads its data
  const [resetSignal, setResetSignal] = useState(0); // bump = diagram positions and the run view go back to the start
  const [notice, setNotice] = useState("");
  const [lastRun, setLastRun] = useState(null);
  const [focusKey, setFocusKey] = useState(null);
  const [switching, setSwitching] = useState(false);
  const [theme, setTheme] = useState(() => { try { const t = localStorage.getItem("pingcli-lab.theme"); if (t === "dark" || t === "light") return t; } catch { /* blocked */ } return "auto"; });
  const [fontStep, setFontStep] = useState(() => { try { const f = localStorage.getItem("pingcli-lab.font"); return ["S", "M", "L"].includes(f) ? f : "M"; } catch { return "M"; } });
  useEffect(() => {
    const dark = theme === "dark" || (theme === "auto" && window.matchMedia?.("(prefers-color-scheme: dark)").matches);
    // Always name the theme: the shared sheet goes dark under prefers-color-scheme: dark unless data-theme="light" is set.
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try { if (theme === "auto") localStorage.removeItem("pingcli-lab.theme"); else localStorage.setItem("pingcli-lab.theme", theme); } catch { /* blocked */ }
  }, [theme]);
  useEffect(() => {
    applyFontSize(fontStep);
    try { localStorage.setItem("pingcli-lab.font", fontStep); } catch { /* blocked */ }
  }, [fontStep]);

  const loadInfo = useCallback(() => getJson(`/api/info?vertical=${encodeURIComponent(vertical)}`).then(setInfo, () => setInfo(null)), [vertical]);
  useEffect(() => { loadInfo(); }, [loadInfo, dataSignal]);
  useEffect(() => { getJson(`/api/story?vertical=${encodeURIComponent(vertical)}`).then(setStory, () => setStory(null)); }, [vertical, dataSignal]);
  useEffect(() => {
    const on = () => setTab(tabFromHash());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  useEffect(() => {
    const on = (e) => {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === "p" || e.key === "P") setPresenter((v) => !v);
      else if (e.key === "Escape") setPresenter(false);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  const go = (id) => { setTab(id); try { window.history.replaceState(null, "", `#${id}`); } catch { /* ignore */ } };

  // Rule 19: switch server-side, then reload every panel's data (no page reload, no restart). 409 = Real not configured.
  const switchTo = async (source) => {
    if (!info || info.mode === source) return;
    setSwitching(true);
    const res = await setMode(source).catch(() => ({ ok: false, status: 0, body: {} }));
    setSwitching(false);
    if (!res.ok) { setNotice(res.status === 409 ? `Real is not configured: ${res.body?.detail || "see the how-to"}` : (res.body?.detail || "Could not switch mode.")); return; }
    setLastRun(null);
    setDataSignal((n) => n + 1);
    setNotice(`Switched to ${source === "real" ? "Real" : "Mock"}: all data reloaded.`);
  };

  const reset = async () => {
    const ok = await resetWorkspace().catch(() => false);
    setLastRun(null);
    setResetSignal((n) => n + 1);
    setNotice(ok ? "Reset: the run in flight stopped, the output, trace and diagram positions are back to the start." : "Reset failed on the server; the view was reset.");
  };

  const openCommand = (key) => { setFocusKey(key); go("commands"); };

  const real = info?.mode === "real";
  const current = TABS.find((t) => t.id === tab);
  return (
    <div className={`app${presenter ? " app--presenter" : ""}`}>
      <header className="shell-bar">
        <span className="shell-brand"><span className="shell-logo" aria-hidden="true">P</span> {story?.cast?.castOrg ? `${story.cast.castOrg} — PingCLI Lab` : "PingCLI Lab"} <span className="shell-badge" data-testid="mode-badge">{info ? (real ? "Real" : "Mock") : "..."}</span></span>
        <nav className="shell-nav" aria-label="Lab sections">
          {TABS.map((t) => <a key={t.id} href={`#${t.id}`} aria-current={tab === t.id ? "page" : undefined} data-testid={`nav-${t.id}`} onClick={(e) => { e.preventDefault(); go(t.id); }}>{t.label}</a>)}
        </nav>
        <span className="shell-right">
          <TopMenu
            mode={{ value: info?.mode === "real" ? "real" : "mock", onChange: switchTo, realAvailable: info ? info.realAvailable : null, realHint: info?.realHowTo || undefined }}
            vertical={{ value: vertical, onChange: setVertical, options: story ? story.verticals : ["airlines"] }}
            theme={{ value: theme, onChange: setTheme }}
            fontSize={{ value: fontStep, onChange: setFontStep }}
            present={{ active: presenter, onToggle: () => setPresenter((v) => !v) }}
            talkTrack={{ active: tab === "talk", onToggle: () => go("talk") }}
            help={{ href: "https://github.com/curtismu7/pingcli-LAB#readme" }}
            onReset={reset}
          >
            <ShelfLink />
            <VerifyMark id="pingcli-lab" />
          </TopMenu>
        </span>
      </header>
      <main className="page">
        <div className="page-head">
          <h1>{current.title}</h1>
          <div className="page-tools">
            {!presenter && story && (
              <label className="inline">Vertical{" "}
                <select value={vertical} onChange={(e) => setVertical(e.target.value)} data-testid="vertical">
                  {story.verticals.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </label>
            )}
          </div>
        </div>
        <p className="sr-only" role="status" aria-live="polite">{notice}</p>
        {notice && !presenter && <p className="muted" data-testid="notice">{notice}</p>}
        {info === null && <p className="error" role="alert">Could not reach the lab server. Is it running?</p>}
        {presenter && story && tab !== "talk" && (
          <aside className="presenter-say" data-testid="presenter-say" aria-label="Talk track">
            {story.talkTrack.filter((t) => (SAY[tab] || ["Open"]).includes(t.title)).map((t) => <p key={t.title}><strong>{t.title}.</strong> {t.say}</p>)}
          </aside>
        )}
        {/* Mock only: the cast is invented, so Real never says it runs the visitor's own environment. */}
        {tab === "commands" && !presenter && story && info?.mode === "mock" && <p className="lede" data-testid="brand-intro">{story.intro}</p>}
        <div role="region" aria-label={current.label}>
          {/* Kept mounted on every tab, so a run streams on while the presenter shows the trace or the diagram. */}
          <div hidden={tab !== "commands"}><ErrorBoundary resetKey={`${dataSignal}-${resetSignal}`} title="The command panel could not be shown" testId="commands-error"><PingCliPage info={info} vertical={vertical} dataSignal={dataSignal} resetSignal={resetSignal} presenter={presenter} onRunDone={setLastRun} focusKey={focusKey} /></ErrorBoundary></div>
          {tab === "story" && (story ? <ErrorBoundary><StoryTab story={story} onOpenCommand={openCommand} /></ErrorBoundary> : <p className="muted">Loading...</p>)}
          {tab === "diagram" && <ErrorBoundary resetKey={resetSignal}><DiagramTab vertical={vertical} resetSignal={resetSignal} run={lastRun} /></ErrorBoundary>}
          {tab === "trace" && <ErrorBoundary resetKey={lastRun}><TraceTab run={lastRun} /></ErrorBoundary>}
          {tab === "talk" && (story ? <TalkTrack talk={story.talkTrack} /> : <p className="muted">Loading...</p>)}
        </div>
        <p className="muted foot">Talk track: <a href="#talk" onClick={(e) => { e.preventDefault(); go("talk"); }}>on screen</a> or <code>docs/talk-track.md</code>. Keys: P presenter, Esc leave.</p>
      </main>
      <ModeModal mode={info ? (real ? "real" : "mock") : null} lines={{ mock: MODE_LINES.mock, real: MODE_LINES.real }} storageKey="pcli-mode" />
    </div>
  );
}
