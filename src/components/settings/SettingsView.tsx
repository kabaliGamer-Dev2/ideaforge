import { Copy, Trash2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import StatusPill, { type StatusTone } from "@/components/shell/StatusPill";
import ViewHeader from "@/components/shell/ViewHeader";
import Button from "@/components/shared/Button";
import Dialog from "@/components/shared/Dialog";
import IconButton from "@/components/shared/IconButton";
import Notice from "@/components/shared/Notice";
import Sheet from "@/components/shared/Sheet";
import Skeleton from "@/components/shared/Skeleton";
import { getHealth, toFailure, type Health } from "@/lib/api";
import { copyText } from "@/lib/clipboard";
import { formatHealthTime } from "@/lib/format";
import { clearSessionId, getSessionId } from "@/lib/session";
import type { ToastState, ViewId } from "@/lib/workspace";

type HealthState =
  | { status: "loading" }
  | { status: "ready"; data: Health }
  | { status: "error"; message: string };

function SectionShell({
  id,
  numeral,
  title,
  children,
}: {
  id: string;
  numeral: string;
  title: string;
  children: ReactNode;
}) {
  const headingId = `${id}-heading`;
  return (
    <section className="if-setting" aria-labelledby={headingId} id={id}>
      <div className="if-setting__rule">
        <span className="if-section__tab" aria-hidden="true">
          {numeral}
        </span>
      </div>
      <div className="if-setting__grid">
        <h2 className="if-setting__title" id={headingId}>
          {title}
        </h2>
        <div className="if-setting__content">{children}</div>
      </div>
    </section>
  );
}

function SpecRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="if-spec__row">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function statusOf(health: HealthState): { tone: StatusTone; label: string } {
  if (health.status === "loading") return { tone: "idle", label: "Checking…" };
  if (health.status === "error") return { tone: "error", label: "Unavailable" };
  return health.data.llm_configured
    ? { tone: "live", label: "Configured" }
    : { tone: "warning", label: "Not configured" };
}

function storageOf(health: HealthState): { tone: StatusTone; label: string } {
  if (health.status === "loading") return { tone: "idle", label: "Checking…" };
  if (health.status === "error") return { tone: "error", label: "Unavailable" };
  return health.data.db_configured
    ? { tone: "live", label: "Configured" }
    : { tone: "warning", label: "Not configured" };
}

export default function SettingsView({
  onReset,
  onNotify,
  onNavigate,
}: {
  onReset: () => void;
  onNotify: (message: string, tone: ToastState["tone"]) => void;
  onNavigate: (view: ViewId) => void;
}) {
  const [sessionId, setSessionId] = useState(() => getSessionId());
  const [health, setHealth] = useState<HealthState>({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const [clearOpen, setClearOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setHealth({ status: "loading" });
    getHealth(controller.signal)
      .then((data) => setHealth({ status: "ready", data }))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setHealth({ status: "error", message: toFailure(error).message });
      });
    return () => controller.abort();
  }, [reloadKey]);

  async function copySession(): Promise<void> {
    const ok = await copyText(sessionId);
    if (ok) onNotify("Copied session id", "success");
    else onNotify("Copy isn't available in this browser.", "error");
  }

  const llm = statusOf(health);
  const storage = storageOf(health);
  const dbOff = health.status === "ready" && !health.data.db_configured;

  return (
    <div className="if-view if-settings">
      <ViewHeader
        meta="06 / SETTINGS"
        title="Settings"
        lead="What the system actually is — one managed provider, an honest session model, and live workspace status."
      />

      <div className="if-grid if-settings__body">
        <div className="if-settings__sections">
          <SectionShell id="if-settings-provider" numeral="01" title="Provider">
            <dl className="if-spec">
              <SpecRow label="Provider" value="NVIDIA (managed)" />
              <SpecRow
                label="API key"
                value="Not required — no key is entered or stored in this app"
              />
              <SpecRow label="Policy" value="One managed provider" />
            </dl>
            <Notice tone="info" title="No provider settings">
              Generation runs on the managed provider only. This interface exposes no model picker
              and no key field, and requests never carry a user key.
            </Notice>
          </SectionShell>

          <SectionShell id="if-settings-session" numeral="02" title="Session">
            <div className="if-session">
              <div className="if-session__row">
                <code className="if-session__id">{sessionId.length > 0 ? sessionId : "unavailable"}</code>
                <IconButton
                  label="Copy session id"
                  icon={<Copy size={16} strokeWidth={1.75} aria-hidden="true" />}
                  onClick={copySession}
                />
              </div>
              <p className="if-field__hint">
                Stored in sessionStorage for this browser tab. The workspace itself is in-memory: a
                reload starts a fresh sheet, and only this id survives.
              </p>
              <Button
                variant="danger"
                size="sm"
                icon={<Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />}
                onClick={() => setClearOpen(true)}
              >
                Clear session
              </Button>
            </div>
          </SectionShell>

          <SectionShell id="if-settings-workspace" numeral="03" title="Workspace status">
            {health.status === "loading" ? (
              <div className="if-session">
                <p className="if-statusline" role="status">
                  Checking the server…
                </p>
                <Skeleton lines={3} />
              </div>
            ) : health.status === "error" ? (
              <Notice
                tone="warning"
                title="Status unavailable"
                action={{ label: "Retry", onClick: () => setReloadKey((value) => value + 1) }}
              >
                {health.message}
              </Notice>
            ) : (
              <>
                <dl className="if-spec">
                  <SpecRow
                    label="Service"
                    value={`${health.data.service} · v${health.data.version}`}
                  />
                  <SpecRow
                    label="LLM"
                    value={<StatusPill tone={llm.tone} label={llm.label} />}
                  />
                  <SpecRow
                    label="Workspace storage"
                    value={<StatusPill tone={storage.tone} label={storage.label} />}
                  />
                  <SpecRow
                    label="Checked"
                    value={
                      <time className="if-session__id" dateTime={health.data.time} title={health.data.time}>
                        {formatHealthTime(health.data.time)}
                      </time>
                    }
                  />
                </dl>
                <p className="if-field__hint">
                  “Configured” means a key is present, not that the provider is reachable: if it
                  rejects the key, generation falls back to templates and the Ideas view labels the
                  source.
                </p>
                {dbOff ? (
                  <Notice tone="warning" title="Workspace storage is off">
                    Saving an idea needs workspace storage configured on the server. Until then,
                    saving returns an error and the mentor stays locked — the interface reports that
                    failure instead of faking a saved state.
                  </Notice>
                ) : null}
              </>
            )}
          </SectionShell>

          <SectionShell id="if-settings-about" numeral="04" title="About">
            <dl className="if-spec">
              <SpecRow label="Application" value="IdeaForge — the digital project atelier" />
              <SpecRow label="Build" value="demo build · no auth, no tracking" />
              <SpecRow
                label="Version"
                value={health.status === "ready" ? health.data.version : "—"}
              />
              <SpecRow label="Design system" value="Botanical Intelligence" />
            </dl>
            <Button variant="secondary" size="sm" onClick={() => onNavigate("guide")}>
              Read the Guide
            </Button>
          </SectionShell>
        </div>

        <aside className="if-settings__ledger">
          <Sheet paperStack className="if-systemledger">
            <p className="if-systemledger__plate">System ledger</p>
            <dl className="if-systemledger__rows">
              <div className="if-systemledger__row">
                <dt>Provider</dt>
                <dd>NVIDIA (managed)</dd>
              </div>
              <div className="if-systemledger__row">
                <dt>Session</dt>
                <dd>Browser tab</dd>
              </div>
              <div className="if-systemledger__row">
                <dt>Workspace</dt>
                <dd>In-memory</dd>
              </div>
            </dl>
            <p className="if-systemledger__foot">
              Live health detail is in §03 above; nothing here is stored or shared.
            </p>
          </Sheet>
        </aside>
      </div>

      <Dialog
        open={clearOpen}
        title="Clear this browser session?"
        onClose={() => setClearOpen(false)}
        actions={
          <>
            <Button variant="secondary" data-autofocus onClick={() => setClearOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setClearOpen(false);
                clearSessionId();
                setSessionId(getSessionId());
                onReset();
              }}
            >
              Clear session
            </Button>
          </>
        }
      >
        Clears this browser session’s id and any unsaved generation. Saved workspace ideas are not
        deleted. You will return to the Atelier with a fresh sheet.
      </Dialog>
    </div>
  );
}
