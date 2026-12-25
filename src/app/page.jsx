"use client";
import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  applyLookup,
  buildSavePayload,
  getAllowedRows,
  isFieldRequired,
  isFieldVisible,
  pickRow,
  postApi,
} from "./engine";

// ===== EDIT ONLY THIS BLOCK PER PROJECT =====
const CONFIG = {
  title: "ROOF CONDITION UPDATE V2",
  sheetName: "records",
  fields: [
    {
      key: "SchoolSemisCode",
      label: "SchoolSemisCode",
      type: "text",
      required: true,
      unique: true,
    },
    {
      key: "Taluka",
      label: "Taluka",
      type: "text",
      required: true,
      autoFill: true,
    },
    {
      key: "SchoolName",
      label: "SchoolName",
      type: "text",
      required: true,
      autoFill: true,
    },
    {
      key: "Roof_Condition",
      label: "Roof Condition",
      type: "select",
      required: true,
      options: [
        "Cracks",
        "Water Leakage",
        "Broken Rooftop Flooring",
        "Structural Damage",
        "Other",
      ],
    },
    {
      key: "Justify_Other_Roof_Condition",
      label: "Justify Other Roof Condition",
      type: "textarea",
      visibleWhen: { field: "Roof_Condition", equals: "Other" },
      requiredWhen: { field: "Roof_Condition", equals: "Other" },
    },
    { key: "Remarks", label: "Remarks", type: "textarea", required: true },
  ],
  lookup: {
    sourceKey: "SchoolSemisCode",
    sourceAliases: ["schoolsemiscode", "semiscode", "semis_code", "semis"],
    targets: [
      { key: "Taluka", aliases: ["taluka", "tehsil", "ddo"] },
      { key: "SchoolName", aliases: ["schoolname", "school_name", "school"] },
    ],
  },
  accessRules: [
    {
      fieldKey: "SchoolSemisCode",
      sourceAliases: ["schoolsemiscode", "semiscode", "semis_code", "semis"],
      userColumn: "allowed_user",
      userAliases: ["allowed_users", "alloweduser", "username"],
    },
  ],
};
// =============================================

function FieldInput({ field, value, form, lookup, allowedRows, onChange }) {
  const req = isFieldRequired(field, form);
  const isLookup = lookup?.sourceKey === field.key;
  const lookupAliases = isLookup
    ? [lookup.sourceKey, ...(lookup.sourceAliases || [])]
    : [];

  if (isLookup) {
    return (
      <>
        <input
          list="lookup-options"
          type="text"
          value={value || ""}
          required={req}
          onChange={(e) => onChange(e.target.value)}
        />
        <datalist id="lookup-options">
          {allowedRows.map((r, i) => (
            <option key={i} value={pickRow(r, lookupAliases)} />
          ))}
        </datalist>
      </>
    );
  }

  if (field.type === "select") {
    return (
      <select
        value={value || ""}
        required={req}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">-- Select --</option>
        {(field.options || []).map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    );
  }

  if (field.type === "textarea") {
    return (
      <textarea
        rows={field.rows || 3}
        value={value || ""}
        required={req}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }

  if (field.type === "checkbox") {
    return (
      <input
        type="checkbox"
        style={{ width: "auto", justifySelf: "start" }}
        checked={Boolean(value)}
        required={req}
        onChange={(e) => onChange(e.target.checked)}
      />
    );
  }

  if (field.type === "file") {
    return (
      <input
        type="file"
        accept={field.accept || ""}
        required={req && !value}
        onChange={(e) => onChange(e.target.files?.[0] || null)}
      />
    );
  }

  return (
    <input
      type={field.type || "text"}
      value={value || ""}
      readOnly={Boolean(field.autoFill || field.readOnly)}
      required={req}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export default function FormPage() {
  const router = useRouter();
  const [state, setState] = useState({
    loading: true,
    busy: false,
    user: "",
    options: [],
  });
  const [form, setForm] = useState({});
  const [status, setStatus] = useState({ type: "", text: "" });
  const [formKey, setFormKey] = useState(0);

  async function refresh() {
    setState((s) => ({ ...s, loading: true }));
    try {
      const data = await postApi({
        action: "checkSession",
        sheetName: CONFIG.sheetName,
      });
      if (!data.valid) return router.replace("/login");
      setState({
        loading: false,
        busy: false,
        user: data.username,
        options: data.options || [],
      });
    } catch {
      setState((s) => ({ ...s, loading: false }));
      setStatus({
        type: "warn",
        text: "Could not refresh config from server.",
      });
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function onLogout() {
    await postApi({ action: "logout" });
    router.replace("/login");
  }

  function resetForm() {
    setForm({});
    setFormKey((k) => k + 1);
  }

  async function onSubmit(e) {
    e.preventDefault();
    setState((s) => ({ ...s, busy: true }));
    setStatus({ type: "", text: "" });
    try {
      const payload = await buildSavePayload(CONFIG, form);
      const data = await postApi(payload);
      if (data.valid === false) return router.replace("/login");
      if (data.ok) resetForm();
      setStatus({
        type: data.ok ? "ok" : "warn",
        text: data.message || (data.ok ? "Saved." : "Failed."),
      });
    } catch (err) {
      setStatus({
        type: "warn",
        text: err.message || "Network error while submitting.",
      });
    } finally {
      setState((s) => ({ ...s, busy: false }));
    }
  }

  if (state.loading) return <p className="loading-shell">Verifying login...</p>;

  const allowedRows = getAllowedRows(
    state.options,
    state.user,
    CONFIG.accessRules,
  );

  return (
    <main className="page-shell">
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "clamp(100px, 24vw, 220px)",
          overflow: "hidden",
          borderRadius: "10px",
          marginBottom: "10px",
          border: "1px solid #cbd5e1",
          backgroundColor: "#ffffff",
        }}
      >
        <Image
          src="/banner.png"
          alt={`${CONFIG.title} banner`}
          width={1200}
          height={260}
          sizes="(max-width: 768px) 100vw, 780px"
          preload
          style={{
            display: "block",
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "center",
          }}
        />
      </div>

      <header className="topbar card">
        <div>
          <h2>{CONFIG.title}</h2>
          <div className="topbar-meta">Logged in: {state.user}</div>
        </div>
        <div className="topbar-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={refresh}
            disabled={state.busy}
          >
            Refresh Config
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onLogout}
            disabled={state.busy}
          >
            Logout
          </button>
        </div>
      </header>

      <section className="card">
        <form key={formKey} className="form-grid" onSubmit={onSubmit}>
          {CONFIG.fields
            .filter((field) => isFieldVisible(field, form))
            .map((field) => {
              const req = isFieldRequired(field, form);
              return (
                <label key={field.key} className="field">
                  <span>
                    {field.label}
                    {req ? " *" : ""}
                  </span>
                  <FieldInput
                    field={field}
                    value={form[field.key]}
                    form={form}
                    lookup={CONFIG.lookup}
                    allowedRows={allowedRows}
                    onChange={(val) =>
                      setForm((prev) =>
                        CONFIG.lookup?.sourceKey === field.key
                          ? applyLookup(prev, val, state.options, CONFIG.lookup)
                          : { ...prev, [field.key]: val },
                      )
                    }
                  />
                </label>
              );
            })}
          {status.text && (
            <p
              className={`msg ${status.type === "ok" ? "msg-ok" : "msg-warn"}`}
            >
              {status.text}
            </p>
          )}

          <div className="form-actions">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={state.busy}
            >
              {state.busy ? "Submitting..." : "Submit Record"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={state.busy}
              onClick={() => {
                resetForm();
                setStatus({ type: "", text: "" });
              }}
            >
              Clear Form
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
