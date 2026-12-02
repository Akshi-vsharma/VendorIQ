import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Building2,
  ClipboardCheck,
  Plus,
  History,
  Settings,
  Search,
  ChevronRight,
  ShieldCheck,
  FileText,
  Clock,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Upload,
  Copy,
  RefreshCw,
  Menu,
  X,
  FlaskConical,
  Download,
} from "lucide-react";
import { format } from "date-fns";
import type {
  Decision,
  DocType,
  Run,
  Store,
  Vendor,
  VendorInput,
} from "./types";
import { duplicateInput, edgeScenarios, scenarios, seed } from "./data";
import { verify, executeVerification } from "./engine";
import { downloadDocument, extractSyntheticPdf, scenarioDocument } from "./pdf";
import "./style.css";
import "./workspace.css";
import "./topbar.css";
import "./floating-nav.css";
import { reviewVendor } from './review';
const KEY = "vendoriq.store.v2";
const LEGACY_KEY = "vendoriq.store.v1";
const documentTypes: DocType[] = [
  "Company registration certificate",
  "Tax registration certificate",
  "Bank proof",
  "Compliance certificate",
  "Other",
];
const blank: VendorInput = {
  legalName: "",
  tradingName: "",
  country: "India",
  registrationNumber: "",
  taxId: "",
  email: "",
  contactName: "",
  phone: "",
  bankHolder: "",
  bankName: "",
  bankCountry: "India",
  bankAccount: "",
  swift: "",
  address: "",
  documents: [],
};
const load = (): Store => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null") as Store;
    if (saved?.vendors && saved?.runs) return saved;
    // The advanced document policy requires compliance evidence and provenance.
    // Older demo records are intentionally reseeded instead of being silently
    // treated as verified under rules that did not exist when they were stored.
    if (localStorage.getItem(LEGACY_KEY)) localStorage.removeItem(LEGACY_KEY);
    return seed();
  } catch {
    return seed();
  }
};
const Badge = ({
  children,
  tone = "slate",
}: {
  children: React.ReactNode;
  tone?: string;
}) => <span className={`badge ${tone}`}>{children}</span>;
const statusTone = (s: string) =>
  s === "APPROVED" || s === "Passed"
    ? "green"
    : s === "REJECTED" || s === "Failed"
      ? "red"
      : "amber";
function App() {
  const [store, setStore] = useState(load);
  const [route, setRoute] = useState(location.hash.slice(1) || "overview");
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(store));
  }, [store]);
  useEffect(() => {
    const f = () => setRoute(location.hash.slice(1) || "overview");
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  const go = (r: string) => {
    location.hash = r;
    setMenu(false);
  };
  const update = (s: Store) => setStore(s);
  const detail = route.match(/^vendor\/(.+)$/)?.[1],
    runId = route.match(/^run\/(.+)$/)?.[1];
  let page: React.ReactNode;
  if (detail)
    page = (
      <VendorDetail
        vendor={store.vendors.find((v) => v.id === detail)}
        store={store}
        update={update}
        go={go}
      />
    );
  else if (runId)
    page = (
      <RunPage
        run={store.runs.find((r) => r.id === runId)}
        vendor={store.vendors.find(
          (v) => v.id === store.runs.find((r) => r.id === runId)?.vendorId,
        )}
        go={go}
      />
    );
  else
    page =
      route === "overview" ? (
        <Overview store={store} go={go} />
      ) : route === "vendors" ? (
        <Vendors store={store} go={go} />
      ) : route === "review" ? (
        <Review store={store} go={go} />
      ) : route === "new" ? (
        <NewSubmission store={store} update={update} go={go} />
      ) : route === "scenarios" ? (
        <ScenarioLibrary store={store} update={update} go={go} />
      ) : route === "runs" ? (
        <Runs store={store} go={go} />
      ) : (
        <SettingsPage store={store} update={update} />
      );
  return (
    <div className="shell">
      <aside className={menu ? "open" : ""}>
        <div className="brand">
          <div className="logo">
            <ShieldCheck />
          </div>
          <span>VendorIQ</span>
          <button className="mobile-close" onClick={() => setMenu(false)}>
            <X />
          </button>
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav>
          {[
            ["overview", LayoutDashboard, "Overview"],
            ["vendors", Building2, "Vendors"],
            ["review", ClipboardCheck, "Review Queue"],
            ["new", Plus, "New Submission"],
            ["scenarios", FlaskConical, "Demo Scenarios"],
            ["runs", History, "Run History"],
            ["settings", Settings, "Settings"],
          ].map(([r, I, l]: any) => (
            <button
              key={r}
              className={route === r ? "active" : ""}
              onClick={() => go(r)}
            >
              <I />
              {l}
              {r === "review" && (
                <i>
                  {
                    store.vendors.filter((v) => v.status === "PENDING REVIEW")
                      .length
                  }
                </i>
              )}
            </button>
          ))}
        </nav>
        <div className="sidefoot">
          <span>DM</span>
          <div>
            <b>Demo Manager</b>
            <small>Procurement workspace</small>
          </div>
        </div>
      </aside>
      <main>
        <header>
          <button className="hamb" onClick={() => setMenu(true)}>
            <Menu />
          </button>
          <div>
            <b>Procurement Operations</b>
            <small>Vendor verification workspace</small>
          </div>
          <div className="demo">
            <span></span> Demo mode · local rules
          </div>
        </header>
        {page}
      </main>
    </div>
  );
}
function PageHead({
  title,
  sub,
  action,
}: {
  title: string;
  sub: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="pagehead">
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      {action}
    </div>
  );
}
function Overview({ store, go }: { store: Store; go: (s: string) => void }) {
  const total = store.vendors.length,
    approved = store.vendors.filter((v) => v.status === "APPROVED").length,
    pending = store.vendors.filter((v) => v.status === "PENDING REVIEW").length,
    rejected = store.vendors.filter((v) => v.status === "REJECTED").length,
    high = store.vendors.filter((v) =>
      ["High", "Critical"].includes(v.risk),
    ).length;
  return (
    <div className="page overview-page">
      <PageHead
        title="Vendor operations"
        sub="Keep onboarding moving. Resolve exceptions before the next payment run."
        action={
          <button className="primary" onClick={() => go("new")}>
            <Plus /> New submission
          </button>
        }
      />
      <div className="review-strip">
        <div><span className="review-count">{pending}</span><div><b>Applications awaiting your review</b><p>{high ? `${high} high-risk cases need a closer look.` : "Review outstanding documents and account details."}</p></div></div>
        <button className="secondary" onClick={() => go("review")}>Open review queue</button>
      </div>
      <div className="metrics">
        {[
          ["Total vendors", total, Building2],
          ["Approved", approved, CheckCircle2],
          ["Pending review", pending, Clock],
          ["Rejected", rejected, XCircle],
          ["High risk", high, AlertTriangle],
        ].map(([l, n, I]: any) => (
          <div className="metric" key={l}>
            <div>
              <span>{l}</span>
              <strong>{n}</strong>
            </div>
            <I />
          </div>
        ))}
      </div>
      <div className="grid two">
        <section>
          <div className="sectionhead">
            <div>
              <h2>Latest applications</h2>
              <p>New vendors and their current review status</p>
            </div>
            <button className="link" onClick={() => go("runs")}>
              View all
            </button>
          </div>
          <VendorTable
            vendors={store.vendors.slice().reverse().slice(0, 6)}
            go={go}
          />
        </section>
        <section className="activity">
          <div className="sectionhead">
            <div>
              <h2>Onboarding activity</h2>
              <p>Recent decisions across your workspace</p>
            </div>
          </div>
          <div className="rate">
            <div
              style={
                { "--pct": `${total ? (approved / total) * 100 : 0}%` } as any
              }
            >
              <b>{total ? Math.round((approved / total) * 100) : 0}%</b>
              <span>approval rate</span>
            </div>
          </div>
          <h3>Recent activity</h3>
          <div className="activity-events">
          {store.vendors
            .slice(-4)
            .reverse()
            .map((v) => (
              <button key={v.id} onClick={() => go(`vendor/${v.id}`)}>
                <span className={`dot ${statusTone(v.status)}`}></span>
                <div>
                  <b>{v.input.legalName}</b>
                  <small>
                    {v.audit.at(-1)?.action} ·{" "}
                    {format(new Date(v.createdAt), "MMM d, h:mm a")}
                  </small>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
function VendorTable({
  vendors,
  go,
}: {
  vendors: Vendor[];
  go: (s: string) => void;
}) {
  return (
    <div className="tablewrap">
      <table>
        <thead>
          <tr>
            <th>Vendor</th>
            <th>Country</th>
            <th>Submitted</th>
            <th>Risk</th>
            <th>Status</th>
            <th>Issues</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {vendors.map((v) => (
            <tr key={v.id} onClick={() => go(`vendor/${v.id}`)}>
              <td>
                <b>{v.input.legalName}</b>
                <small>{v.id}</small>
              </td>
              <td>{v.input.country}</td>
              <td>{format(new Date(v.createdAt), "MMM d, yyyy")}</td>
              <td>
                <Badge
                  tone={
                    v.risk === "Low"
                      ? "green"
                      : v.risk === "Moderate"
                        ? "amber"
                        : "red"
                  }
                >
                  {v.risk}
                </Badge>
              </td>
              <td>
                <Badge tone={statusTone(v.status)}>{v.status}</Badge>
              </td>
              <td>{v.issues}</td>
              <td>
                <ChevronRight />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!vendors.length && <Empty />}
    </div>
  );
}
function Vendors({ store, go }: { store: Store; go: (s: string) => void }) {
  const [q, setQ] = useState(""),
    [status, setStatus] = useState("All"),
    [risk, setRisk] = useState("All"),
    [date, setDate] = useState("All time");
  const cutoff =
    date === "7 days"
      ? Date.now() - 7 * 86400000
      : date === "30 days"
        ? Date.now() - 30 * 86400000
        : 0;
  const list = store.vendors.filter(
    (v) =>
      (status === "All" || v.status === status) &&
      (risk === "All" || v.risk === risk) &&
      new Date(v.createdAt).getTime() >= cutoff &&
      v.input.legalName.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <div className="page">
      <PageHead
        title="Vendors"
        sub="All vendor profiles and verification outcomes."
        action={
          <button className="primary" onClick={() => go("new")}>
            <Plus /> Add vendor
          </button>
        }
      />
      <section>
        <div className="filters">
          <label className="search">
            <Search />
            <input
              placeholder="Search vendors"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option>All</option>
            <option>APPROVED</option>
            <option>PENDING REVIEW</option>
            <option>REJECTED</option>
          </select>
          <select value={risk} onChange={(e) => setRisk(e.target.value)}>
            <option>All</option>
            <option>Low</option>
            <option>Moderate</option>
            <option>High</option>
            <option>Critical</option>
          </select>
          <select value={date} onChange={(e) => setDate(e.target.value)}>
            <option>All time</option>
            <option>7 days</option>
            <option>30 days</option>
          </select>
        </div>
        <VendorTable vendors={list} go={go} />
      </section>
    </div>
  );
}
function Runs({ store, go }: { store: Store; go: (s: string) => void }) {
  return (
    <div className="page">
      <PageHead
        title="Run history"
        sub="Past reviews, findings, and decisions."
      />
      <section>
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Run</th>
                <th>Vendor</th>
                <th>Date & time</th>
                <th>Outcome</th>
                <th>Risk</th>
                <th>Checks</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {store.runs
                .slice()
                .reverse()
                .map((r) => {
                  const v = store.vendors.find((v) => v.id === r.vendorId);
                  return (
                    <tr key={r.id} onClick={() => go(`run/${r.id}`)}>
                      <td>
                        <b>{r.id}</b>
                      </td>
                      <td>{v?.input.legalName}</td>
                      <td>{format(new Date(r.at), "MMM d, yyyy · h:mm a")}</td>
                      <td>
                        <Badge tone={statusTone(r.decision)}>
                          {r.decision}
                        </Badge>
                      </td>
                      <td>
                        {r.risk} · {r.riskScore}
                      </td>
                      <td>
                        {r.stages.filter((s) => s.status === "Passed").length}{" "}
                        passed ·{" "}
                        {r.stages.filter((s) => s.status === "Warning").length}{" "}
                        warnings
                      </td>
                      <td>
                        <ChevronRight />
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
function NewSubmission({
  store,
  update,
  go,
}: {
  store: Store;
  update: (s: Store) => void;
  go: (s: string) => void;
}) {
  const [input, setInput] = useState<VendorInput>(blank),
    [errors, setErrors] = useState<string[]>([]),
    [uploadMessage, setUploadMessage] = useState("");
  const choose = (id: string) =>
    setInput(
      structuredClone(
        id === "duplicate"
          ? duplicateInput
          : scenarios.find((s) => s.id === id)!.input,
      ),
    );
  const set = (k: keyof VendorInput, v: unknown) => {
    setInput((x) => ({ ...x, [k]: v }));
    if (typeof k === "string") setErrors((x) => x.filter((e) => e !== k));
  };
  const submit = async () => {
    const e = [
      "legalName",
      "country",
      "registrationNumber",
      "taxId",
      "email",
      "bankHolder",
      "bankCountry",
      "bankAccount",
      "address",
    ].filter((k) => !String(input[k as keyof VendorInput] || "").trim());
    if (e.length) {
      setErrors(e);
      return;
    }
    const id = `VND-${(Math.max(0, ...store.vendors.map((v) => +v.id.split("-")[1])) + 1).toString().padStart(4, "0")}`;
    const run = await executeVerification(input, store, id, (stage) => setUploadMessage(`${stage.name}: ${stage.status}`));
    const vendor: Vendor = {
      id,
      input,
      createdAt: run.at,
      status: run.decision,
      riskScore: run.riskScore,
      risk: run.risk,
      issues: run.factors.length + run.missingDocs.length,
      runs: [run.id],
      notes: [],
      audit: [
        {
          at: run.at,
          actor: "Verification engine",
          action: "Application processed",
          reason: run.decision,
        },
      ],
    };
    update({
      ...store,
      vendors: [...store.vendors, vendor],
      runs: [...store.runs, run],
    });
    go(`run/${run.id}`);
  };
  const upload = async (files: FileList | null) => {
    if (!files) return;
    const docs = [];
    for (const file of [...files]) {
      try {
        const extracted = extractSyntheticPdf(
          new Uint8Array(await file.arrayBuffer()),
        );
        docs.push({
          id: crypto.randomUUID(),
          name: file.name,
          type: (extracted.extractedTaxId
            ? "Tax registration certificate"
            : extracted.expires
              ? "Compliance certificate"
              : extracted.extractedRegistrationNumber
                ? "Company registration certificate"
                : "Bank proof") as DocType,
          size: file.size,
          readable: true,
          mock: false,
          version: 1,
          ...extracted,
        });
      } catch {
        docs.push({
          id: crypto.randomUUID(),
          name: file.name,
          type: "Other" as DocType,
          size: file.size,
          readable: false,
          mock: false,
          version: 1,
        });
      }
    }
    set("documents", [...input.documents, ...docs]);
    const read = docs.filter((d) => d.readable).length;
    setUploadMessage(
      `${docs.length} file(s) added. ${read} read successfully; ${docs.length - read} need manual review.`,
    );
  };
  return (
    <div className="page">
      <PageHead
        title="New vendor submission"
        sub="Enter vendor details or load a reproducible demonstration case."
      />
      <div className="scenario">
        <div>
          <b>Demo scenario library</b>
          <span>Uses the same verification engine as manual submissions.</span>
        </div>
        {[
          ...scenarios,
          {
            id: "duplicate",
            title: "Duplicate vendor",
            expected: "Approval blocked",
          },
        ].map((s) => (
          <button key={s.id} onClick={() => choose(s.id)}>
            <b>{s.title}</b>
            <small>{s.expected}</small>
          </button>
        ))}
      </div>
      <div className="formgrid">
        <section>
          <h2>Company information</h2>
          <p className="muted">Fields marked * are required.</p>
          <div className="fields">
            {[
              ["legalName", "Legal company name *"],
              ["tradingName", "Trading name"],
              ["country", "Country of registration *"],
              ["registrationNumber", "Registration number *"],
              ["taxId", "Tax ID *"],
              ["email", "Vendor email *"],
              ["contactName", "Contact name"],
              ["phone", "Phone number"],
              ["address", "Business address *"],
            ].map(([k, l]) => (
              <label className={k === "address" ? "wide" : ""} key={k}>
                <span>{l}</span>
                {k === "country" ? (
                  <select
                    value={String(input[k as keyof VendorInput])}
                    onChange={(e) =>
                      set(k as keyof VendorInput, e.target.value)
                    }
                  >
                    <option>India</option>
                    <option>United States</option>
                    <option>United Kingdom</option>
                    <option>Singapore</option>
                    <option>Germany</option>
                  </select>
                ) : (
                  <input
                    type={k === "bankAccount" ? "password" : "text"}
                    autoComplete={k === "bankAccount" ? "off" : undefined}
                    className={errors.includes(k) ? "invalid" : ""}
                    value={String(input[k as keyof VendorInput])}
                    onChange={(e) =>
                      set(k as keyof VendorInput, e.target.value)
                    }
                  />
                )}
              </label>
            ))}
          </div>
        </section>
        <section>
          <h2>Bank details</h2>
          <div className="fields">
            {[
              ["bankHolder", "Account holder name *"],
              ["bankName", "Bank name"],
              ["bankCountry", "Bank country *"],
              ["bankAccount", "Account number / IBAN *"],
              ["swift", "SWIFT / BIC"],
            ].map(([k, l]) => (
              <label key={k}>
                <span>{l}</span>
                {k === "bankCountry" ? (
                  <select
                    value={input.bankCountry}
                    onChange={(e) => set("bankCountry", e.target.value)}
                  >
                    <option>India</option>
                    <option>United States</option>
                    <option>United Kingdom</option>
                    <option>Singapore</option>
                    <option>Germany</option>
                  </select>
                ) : (
                  <input
                    type={k === "bankAccount" ? "password" : "text"}
                    autoComplete={k === "bankAccount" ? "off" : undefined}
                    className={errors.includes(k) ? "invalid" : ""}
                    value={String(input[k as keyof VendorInput])}
                    onChange={(e) =>
                      set(k as keyof VendorInput, e.target.value)
                    }
                  />
                )}
              </label>
            ))}
          </div>
          <h2 className="mt">Documents</h2>
          <label className="drop">
            <Upload />
            <b>Upload vendor documents</b>
            <span>
              Add registration, tax, bank, and compliance documents.
            </span>
            <input
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={(e) => upload(e.target.files)}
            />
          </label>
          {uploadMessage && <p className="upload-message">{uploadMessage}</p>}
          <div className="files">
            {input.documents.map((d) => (
              <div key={d.id}>
                <FileText />
                <span>
                  <b>{d.name}</b>
                  <select
                    aria-label={`Document type for ${d.name}`}
                    value={d.type}
                    onChange={(e) =>
                      set(
                        "documents",
                        input.documents.map((x) =>
                          x.id === d.id
                            ? { ...x, type: e.target.value as DocType }
                            : x,
                        ),
                      )
                    }
                  >
                    {documentTypes.map((type) => (
                      <option key={type}>{type}</option>
                    ))}
                  </select>
                  <small>
                    {d.readable
                      ? "Ready for review"
                      : "Unreadable or unsupported — manual review required"}
                  </small>
                </span>
                <button
                  onClick={() =>
                    set(
                      "documents",
                      input.documents.filter((x) => x.id !== d.id),
                    )
                  }
                >
                  <X />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
      {errors.length > 0 && (
        <div className="errorbar">
          Complete all highlighted required fields before running verification.
        </div>
      )}
      <div className="submitbar">
        <span>
          <ShieldCheck /> You can review the findings before activating this vendor.
        </span>
        <button className="primary" onClick={submit}>
          Run verification <ChevronRight />
        </button>
      </div>
    </div>
  );
}
function ScenarioLibrary({
  store,
  update,
  go,
}: {
  store: Store;
  update: (s: Store) => void;
  go: (s: string) => void;
}) {
  const [results, setResults] = useState<Record<string, Run>>({});
  const [runningStage, setRunningStage] = useState("");
  const runCase = async (id: string) => {
    if (runningStage) return;
    const s = edgeScenarios.find((x) => x.id === id)!;
    const previous = store.vendors.find(v => v.input.taxId === s.input.taxId && v.input.bankAccount === s.input.bankAccount);
    const vendorId = previous?.id || `VND-${(Math.max(0, ...store.vendors.map((v) => +v.id.split("-")[1])) + 1).toString().padStart(4, "0")}`;
    const input = structuredClone(previous?.input || s.input);
    input.documents = input.documents.filter(d => d.supersedes !== 'replaced');
    const isolated =
      id === "bank-change"
        ? {
            vendors: seed().vendors.filter(
              (v) => v.input.taxId === input.taxId,
            ),
            runs: [],
          }
        : ({ vendors: [], runs: [] } as Store);
    setRunningStage("Application received");
    const run = await executeVerification(input, isolated, vendorId, (stage) => setRunningStage(`${stage.name}: ${stage.status}`));
    setRunningStage("");
    const vendor: Vendor = {
      id: vendorId,
      input,
      createdAt: previous?.createdAt || run.at,
      status: run.decision,
      riskScore: run.riskScore,
      risk: run.risk,
      issues:
        run.factors.filter((f) => f.contribution > 0).length +
        run.missingDocs.length,
      runs: [...(previous?.runs || []), run.id],
      notes: previous?.notes || [],
      audit: [
        ...(previous?.audit || []),
        {
          at: run.at,
          actor: "Verification engine",
          action: "Scenario executed",
          reason: s.context,
          updatedStatus: run.decision,
        },
      ],
    };
    update({
      ...store,
      vendors: previous ? store.vendors.map(v => v.id === vendorId ? {...vendor, input: previous.input} : v) : [...store.vendors, vendor],
      runs: [...store.runs, run],
    });
    setResults((x) => ({ ...x, [id]: run }));
  };
  return (
    <div className="page">
      <PageHead
        title="Demo scenarios"
        sub="Explore common onboarding cases using sample vendors."
        action={
          <button
            className="secondary"
            onClick={() => {
              update(seed());
              setResults({});
            }}
          >
            Reset isolated demo data
          </button>
        }
      />
      {runningStage && <p role="status">{runningStage}</p>}
      <div className="scenario-grid">
        {edgeScenarios.map((s) => {
          const matchingVendor = store.vendors.find(v => v.input.taxId === s.input.taxId && v.input.bankAccount === s.input.bankAccount);
          const actual = matchingVendor ? store.runs.find(r => r.id === matchingVendor.runs.at(-1)) : results[s.id];
          const pass =
            actual &&
            (s.id === "resubmission"
              ? actual.decision === "PENDING REVIEW" || (actual.decision === "APPROVED" && actual.risk === "Low")
              : actual.decision === s.expected &&
                actual.risk === s.expectedRisk);
          return (
            <section key={s.id}>
              <div className="scenario-title">
                <FlaskConical />
                <div>
                  <h2>{s.title}</h2>
                  <p>{s.context}</p>
                </div>
              </div>
              <div className="expect">
                <span>Expected</span>
                <b>
                  {s.expected} · {s.expectedRisk}
                </b>
                {actual && (
                  <Badge tone={pass ? "green" : "red"}>
                    {pass ? "Matches" : "Does not match"}
                  </Badge>
                )}
              </div>
              <div className="scenario-docs">
                {s.input.documents.map((d) => (
                  <button key={d.id} onClick={() => downloadDocument(d)}>
                    <Download /> {d.name}
                  </button>
                ))}
              </div>
              <div className="scenario-actions">
                <button className="primary" disabled={!!runningStage} onClick={() => runCase(s.id)}>
                  Run verification
                </button>
                {actual && (
                  <button
                    className="secondary"
                    onClick={() => go(`run/${actual.id}`)}
                  >
                    Actual: {actual.decision} / {actual.risk}
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
function RunPage({
  run,
  vendor,
  go,
}: {
  run?: Run;
  vendor?: Vendor;
  go: (s: string) => void;
}) {
  const [open, setOpen] = useState(0),
    [visible] = useState(10);
  if (!run || !vendor) return <Empty />;
  const done = visible >= run.stages.length;
  return (
    <div className="page">
      <PageHead
        title="Verification run"
        sub={`${run.id} · ${vendor.input.legalName}`}
        action={
          done ? (
            <button
              className="secondary"
              onClick={() => go(`vendor/${vendor.id}`)}
            >
              Open vendor profile
            </button>
          ) : (
            <Badge tone="blue">Verification running</Badge>
          )
        }
      />
      <div className="runlayout">
        <section className="pipeline">
          <div className="sectionhead">
            <div>
              <h2>
                {done ? "Verification complete" : "Executing verification"}
              </h2>
              <p>
                {done
                  ? "Every stage is recorded below."
                  : "Deterministic checks are running against this submission."}
              </p>
            </div>
            <b>
              {Math.round(
                (Math.min(visible, run.stages.length) / run.stages.length) *
                  100,
              )}
              %
            </b>
          </div>
          <div className="progress">
            <i
              style={{
                width: `${(Math.min(visible, run.stages.length) / run.stages.length) * 100}%`,
              }}
            />
          </div>
          {run.stages.map((s, i) => {
            const waiting = i >= visible,
              running = i === visible - 1 && !done;
            return (
              <div
                className={`stage ${open === i ? "expanded" : ""}`}
                key={s.id}
              >
                <button
                  onClick={() => setOpen(open === i ? -1 : i)}
                  disabled={waiting}
                >
                  <span
                    className={`stageicon ${waiting ? "waiting" : running ? "running" : statusTone(s.status)}`}
                  >
                    {waiting ? (
                      <Clock />
                    ) : running ? (
                      <RefreshCw />
                    ) : s.status === "Passed" ? (
                      <CheckCircle2 />
                    ) : s.status === "Failed" ? (
                      <XCircle />
                    ) : (
                      <AlertTriangle />
                    )}
                  </span>
                  <div>
                    <b>{s.name}</b>
                    <small>
                      {waiting
                        ? "Waiting"
                        : running
                          ? "Running checks…"
                          : s.explanation}
                    </small>
                  </div>
                  <Badge
                    tone={
                      waiting
                        ? "slate"
                        : running
                          ? "blue"
                          : statusTone(s.status)
                    }
                  >
                    {waiting ? "Waiting" : running ? "Running" : s.status}
                  </Badge>
                  <ChevronRight />
                </button>
                {open === i && !waiting && !running && (
                  <div className="stagebody">
                    <div className="explain-grid">
                      <span>
                        <b>What was checked</b>
                        {s.name}
                      </span>
                      <span>
                        <b>What was found</b>
                        {s.explanation}
                      </span>
                      <span>
                        <b>Rule applied</b>
                        {s.status === "Passed"
                          ? "Configured acceptance criteria were satisfied."
                          : "Unresolved or conflicting evidence blocks automatic approval."}
                      </span>
                      <span>
                        <b>Why it matters</b>
                        {s.id === "duplicate"
                          ? "Duplicate payees and unverified payment changes can redirect funds."
                          : s.id === "identity" || s.id === "bank"
                            ? "Payments must be tied to the evidenced legal entity."
                            : "Incomplete or unverifiable evidence creates operational and compliance risk."}
                      </span>
                      <span>
                        <b>Next action</b>
                        {s.findings[0]?.action ||
                          run.nextActions[0] ||
                          "Continue standard onboarding."}
                      </span>
                    </div>
                    {s.evidence?.length ? (
                      <div>
                        <b>Evidence</b>
                        {s.evidence.map((e, j) => (
                          <code key={j}>{e}</code>
                        ))}
                      </div>
                    ) : null}
                    {s.findings.map((f, j) => (
                      <div className="finding" key={j}>
                        <b>{f.title}</b>
                        <span>{f.detail}</span>
                      </div>
                    ))}
                    <small>Completed in {s.duration} ms</small>
                  </div>
                )}
              </div>
            );
          })}
        </section>
        <aside className="decision">
          <span>FINAL OUTCOME</span>
          <Badge tone={statusTone(run.decision)}>{run.decision}</Badge>
          <div
            className={`score ${run.risk === "Low" ? "green" : run.risk === "Moderate" ? "amber" : "red"}`}
          >
            <strong>{run.riskScore}</strong>
            <span>
              / 100
              <br />
              {run.risk} risk
            </span>
          </div>
          <p>{run.summary}</p>
          <hr />
          <h3>Decision basis</h3>
          <ul>
            {run.factors.length ? (
              run.factors.map((f) => (
                <li key={f.title}>
                  <span>+{f.contribution}</span>
                  <div>
                    <b>{f.title}</b>
                    <small>{f.detail}</small>
                  </div>
                </li>
              ))
            ) : (
              <li>
                <CheckCircle2 />
                <div>
                  <b>No risk factors</b>
                  <small>All automatic approval conditions were met.</small>
                </div>
              </li>
            )}
          </ul>
        </aside>
      </div>
    </div>
  );
}
function Review({ store, go }: { store: Store; go: (s: string) => void }) {
  const pending = store.vendors.filter((v) => v.status === "PENDING REVIEW" && !v.changeResolution);
  return (
    <div className="page">
      <PageHead
        title="Review queue"
        sub="Cases requiring a documented human decision."
      />
      <div className="queueintro">
        <div>
          <ClipboardCheck />
          <span>
            <b>{pending.length} cases need attention</b>
            <small>Highest-risk cases first</small>
          </span>
        </div>
        <p>
          Overrides require a reason and are written to the vendor audit trail.
        </p>
      </div>
      <section>
        <VendorTable
          vendors={pending.sort((a, b) => b.riskScore - a.riskScore)}
          go={go}
        />
      </section>
    </div>
  );
}
function emailFor(v: Vendor, r?: Run) {
  const items = [
    ...(r?.missingDocs || []).map((x) => x),
    ...(r?.factors || []).map((f) => f.action).filter(Boolean),
  ];
  return `Subject: Information required to complete your vendor onboarding\n\nDear ${v.input.contactName || "Vendor Team"},\n\nThank you for submitting ${v.input.legalName}'s vendor application. To complete our review, please help us with the following:\n\n${[...new Set(items)].map((x) => `• ${x}`).join("\n")}\n\nPlease reply with the requested information or updated documents. This request is part of our standard verification process and does not imply any adverse finding.\n\nKind regards,\nProcurement Operations`;
}
function VendorDetail({
  vendor,
  store,
  update,
  go,
}: {
  vendor?: Vendor;
  store: Store;
  update: (s: Store) => void;
  go: (s: string) => void;
}) {
  const [tab, setTab] = useState("report"),
    [reason, setReason] = useState(""),
    [note, setNote] = useState(""),
    [email, setEmail] = useState(""),
    [evidence, setEvidence] = useState("");
  if (!vendor) return <Empty />;
  const run = store.runs.find((r) => r.id === vendor.runs.at(-1));
  const priorRun = store.runs.find(r => r.id === vendor.runs.at(-2));
  const resolvedIssues = priorRun?.factors.filter(f => f.severity !== "info" && !run?.factors.some(current => current.title === f.title)) || [];
  const criticalBank = run?.factors.some(
    (f) => f.title === "Existing vendor with changed payment destination",
  );
  const saveAction = (decision: Decision, _action: string) => {
    try {
      update(reviewVendor(store, vendor.id, decision, reason, evidence, note));
      setReason(''); setEvidence(''); setNote('');
    } catch (error) { window.alert(error instanceof Error ? error.message : 'Review could not be saved.'); }
  };
  const resubmit = (newDocs: any[]) => {
    const replacedTypes = new Set(newDocs.map((d) => d.type));
    const old = vendor.input.documents.map((d) =>
      replacedTypes.has(d.type) ? { ...d, supersedes: "replaced" } : d,
    );
    const input = { ...vendor.input, documents: [...old, ...newDocs] };
    const effective = {
      ...input,
      documents: input.documents.filter((d) => d.supersedes !== "replaced"),
    };
    const newRun = verify(
      effective,
      { ...store, vendors: store.vendors.filter((v) => v.id !== vendor.id) },
      vendor.id,
    );
    const v = {
      ...vendor,
      input,
      runs: [...vendor.runs, newRun.id],
      status: newRun.decision,
      risk: newRun.risk,
      riskScore: newRun.riskScore,
      issues:
        newRun.factors.filter((f) => f.contribution > 0).length +
        newRun.missingDocs.length,
      audit: [
        ...vendor.audit,
        {
          at: newRun.at,
          actor: "Demo Manager",
          action: "Documents resubmitted and verification rerun",
          reason: `Added ${newDocs.map((d) => d.name).join(", ")}`,
          previousStatus: vendor.status,
          updatedStatus: newRun.decision,
        },
      ],
    };
    update({
      ...store,
      vendors: store.vendors.map((x) => (x.id === v.id ? v : x)),
      runs: [...store.runs, newRun],
    });
  };
  const upload = async (files: FileList | null) => {
    if (!files) return;
    const parsed = [];
    for (const f of [...files]) {
      try {
        const x = extractSyntheticPdf(new Uint8Array(await f.arrayBuffer()));
        parsed.push({
          id: crypto.randomUUID(),
          name: f.name,
          type: (x.extractedTaxId
            ? "Tax registration certificate"
            : x.expires
              ? "Compliance certificate"
              : x.extractedRegistrationNumber
                ? "Company registration certificate"
                : "Bank proof") as DocType,
          size: f.size,
          readable: true,
          version: 2,
          ...x,
        });
      } catch {
        parsed.push({
          id: crypto.randomUUID(),
          name: f.name,
          type: "Other" as DocType,
          size: f.size,
          readable: false,
          version: 2,
        });
      }
    }
    resubmit(parsed);
  };
  const completeDemo = () =>
    resubmit([
      scenarioDocument(
        "Bank proof",
        "silverline-bank-v2.pdf",
        [`LEGAL_NAME: ${vendor.input.legalName}`],
        2,
      ),
      scenarioDocument(
        "Compliance certificate",
        "silverline-compliance-v2.pdf",
        [`LEGAL_NAME: ${vendor.input.legalName}`, "EXPIRY: 2028-12-31"],
        2,
      ),
    ]);
  const mail = email || emailFor(vendor, run);
  return (
    <div className="page">
      <div className="vendorhead">
        <button className="back" onClick={() => go("vendors")}>
          ‹ Vendors
        </button>
        <div>
          <div className="avatar">
            {vendor.input.legalName.slice(0, 2).toUpperCase()}
          </div>
          <span>
            <h1>{vendor.input.legalName}</h1>
            <p>
              {vendor.id} · {vendor.input.country} · Created{" "}
              {format(new Date(vendor.createdAt), "MMM d, yyyy")}
            </p>
          </span>
        </div>
        <Badge tone={statusTone(vendor.status)}>{vendor.status}</Badge>
      </div>
      <div className="tabs">
        {["report", "profile", "documents", "history", "follow-up"].map((t) => (
          <button
            className={tab === t ? "active" : ""}
            onClick={() => setTab(t)}
            key={t}
          >
            {t.replace("-", " ")}
          </button>
        ))}
      </div>
      {tab === "report" && (
        <div className="grid report">
          <section>
          <h2>Decision report</h2>
          {vendor.changeResolution && <div className="successbox">Bank-change request completed. Payment details updated on {vendor.changeResolution.targetVendorId}; no additional approved vendor was created.</div>}
          {resolvedIssues.length > 0 && <div className="successbox"><div><b>Resolved since the previous review</b><ul>{resolvedIssues.map(f => <li key={f.title}>{f.title}</li>)}</ul></div></div>}
            <div className="reportscore">
              <strong>{run?.riskScore}</strong>
              <span>
                <b>{run?.risk} risk</b>
                <small>Explainable score out of 100</small>
              </span>
            </div>
            <p>{run?.summary}</p>
            <h3>Risk factors</h3>
            {run?.factors.length ? (
              run.factors.map((f) => (
                <div className="factor" key={f.title}>
                  <span>+{f.contribution}</span>
                  <div>
                    <b>{f.title}</b>
                    <p>{f.detail}</p>
                    <small>Recommended: {f.action}</small>
                  </div>
                </div>
              ))
            ) : (
              <div className="successbox">
                <CheckCircle2 /> No risk factors were identified.
              </div>
            )}
            <h3>Next actions</h3>
            <ul className="actions">
              {run?.nextActions.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </section>
          <section className="reviewbox">
            <h2>Manual review decision</h2>
            <p>
              A reason is mandatory and will be preserved in the audit history.
            </p>
            <label>
              <span>Reviewer note</span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Internal note (optional)"
              />
            </label>
            <label>
              <span>Decision reason *</span>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Explain the evidence behind this decision"
              />
            </label>
            {criticalBank && (
              <label>
                <span>Independent verification evidence *</span>
                <textarea
                  value={evidence}
                  onChange={(e) => setEvidence(e.target.value)}
                  placeholder="Record callback to the previously trusted contact, ticket, and result"
                />
              </label>
            )}
            <div>
              <button
                className="approve"
                disabled={!reason || (!!criticalBank && !evidence)}
                onClick={() =>
                  saveAction("APPROVED", "Approved after manual review")
                }
              >
                Approve
              </button>
              <button
                className="reject"
                disabled={!reason}
                onClick={() =>
                  saveAction("REJECTED", "Rejected after manual review")
                }
              >
                Reject
              </button>
              <button
                className="secondary"
                disabled={!reason}
                onClick={() =>
                  saveAction("PENDING REVIEW", "Requested more information")
                }
              >
                Request info
              </button>
            </div>
          </section>
        </div>
      )}
      {tab === "profile" && (
        <section>
          <h2>Vendor profile</h2>
          <div className="profile">
            {Object.entries(vendor.input)
              .filter(([k]) => k !== "documents")
              .map(([k, v]) => (
                <div key={k}>
                  <span>{k.replace(/([A-Z])/g, " $1")}</span>
                  <b>
                    {k === "bankAccount"
                      ? `••••${String(v).slice(-4)}`
                      : String(v) || "—"}
                  </b>
                </div>
              ))}
          </div>
        </section>
      )}
      {tab === "documents" && (
        <section>
          <div className="sectionhead">
            <div>
              <h2>Documents and versions</h2>
              <p>
                Upload corrections against this application; affected checks and
                dependent decisions rerun automatically.
              </p>
            </div>
            <div>
              <label className="secondary">
                <Upload /> Upload correction
                <input
                  hidden
                  type="file"
                  multiple
                  accept=".pdf"
                  onChange={(e) => upload(e.target.files)}
                />
              </label>
              {vendor.input.legalName.startsWith("Silverline") && (
                <button className="primary" onClick={completeDemo}>
                  Apply demo resubmission
                </button>
              )}
            </div>
          </div>
          <div className="docgrid">
            {vendor.input.documents.map((d) => (
              <div key={d.id} className={d.supersedes ? "superseded" : ""}>
                <FileText />
                <span>
                  <b>{d.name}</b>
                  <small>
                    {d.type} · version {d.version || 1}
                    {d.expires ? ` · expires ${d.expires}` : ""}
                  </small>
                </span>
                <Badge
                  tone={d.supersedes ? "slate" : d.readable ? "green" : "amber"}
                >
                  {d.supersedes
                    ? "Superseded"
                    : d.readable
                      ? "Readable"
                      : "Unverified"}
                </Badge>
              </div>
            ))}
          </div>
        </section>
      )}
      {tab === "history" && (
        <section>
          <h2>Audit trail</h2>
          <div className="timeline">
            {vendor.audit
              .slice()
              .reverse()
              .map((a, i) => (
                <div key={i}>
                  <i></i>
                  <span>
                    <b>{a.action}</b>
                    <p>{a.reason}</p>
                    {a.previousStatus && (
                      <p>
                        {a.previousStatus} → {a.updatedStatus}
                      </p>
                    )}
                    {a.evidence && <p>Evidence: {a.evidence}</p>}
                    <small>
                      {a.actor} ·{" "}
                      {format(new Date(a.at), "MMM d, yyyy · h:mm a")}
                    </small>
                  </span>
                </div>
              ))}
          </div>
          <h3>Previous runs</h3>
          {vendor.runs.map((id) => (
            <button
              className="runlink"
              onClick={() => go(`run/${id}`)}
              key={id}
            >
              {id}
              <ChevronRight />
            </button>
          ))}
        </section>
      )}
      {tab === "follow-up" && (
        <section className="email">
          <div className="sectionhead">
            <div>
              <h2>Vendor follow-up draft</h2>
              <p>
                Locally generated from unresolved findings. No email will be
                sent.
              </p>
            </div>
            <div>
              <button
                className="secondary"
                onClick={() => navigator.clipboard.writeText(mail)}
              >
                <Copy /> Copy
              </button>
              <button
                className="secondary"
                onClick={() => setEmail(emailFor(vendor, run))}
              >
                <RefreshCw /> Regenerate
              </button>
            </div>
          </div>
          <textarea value={mail} onChange={(e) => setEmail(e.target.value)} />
        </section>
      )}
    </div>
  );
}
function SettingsPage({
  store,
  update,
}: {
  store: Store;
  update: (s: Store) => void;
}) {
  return (
    <div className="page">
      <PageHead
        title="Settings"
        sub="Verification policy and local demo data."
      />
      <section>
        <h2>Risk thresholds</h2>
        <div className="thresholds">
          <div>
            <b>0–24</b>
            <Badge tone="green">Low</Badge>
          </div>
          <div>
            <b>25–49</b>
            <Badge tone="amber">Moderate</Badge>
          </div>
          <div>
            <b>50–74</b>
            <Badge tone="red">High</Badge>
          </div>
          <div>
            <b>75–100</b>
            <Badge tone="red">Critical</Badge>
          </div>
        </div>
        <p className="muted">
          Risk levels help prioritize reviews. Each decision also considers
          missing information and unresolved findings.
        </p>
      </section>
      <section>
        <h2>Demo environment</h2>
        <p>
          Records are saved in this browser. Resetting restores the sample vendors
          and removes your local changes.
        </p>
        <button className="secondary" onClick={() => update(seed())}>
          Reset seeded demo data
        </button>
      </section>
    </div>
  );
}
function Empty() {
  return (
    <div className="empty">
      <FileText />
      <b>Nothing to show</b>
      <span>No matching records were found.</span>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
