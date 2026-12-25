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
  title: "DDO REVISION V2",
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
      key: "DDO_CODE",
      label: "DDO Code",
      type: "text",
      required: true,
      autoFill: true,
    },
    {
      key: "School_Name",
      label: "School Name",
      type: "text",
      required: true,
      autoFill: true,
    },
    {
      key: "Employee_Number",
      label: "Employee Number(P.ID)",
      type: "text",
      required: true,
    },
    {
      key: "DDO_NAME",
      label: "DDO Name",
      type: "text",
      required: true,
      autoFill: true,
    },
    {
      key: "Designation",
      label: "Designation",
      type: "text",
      required: true,
      autoFill: true,
    },
    {
      key: "BPS",
      label: "BPS",
      type: "text",
      required: true,
    },
    {
      key: "CNIC",
      label: "CNIC",
      type: "text",
      required: true,
      autoFill: true,
    },
    {
      key: "Date_of_Birth",
      label: "Date of Birth",
      type: "text",
      required: true,
      autoFill: true,
    },
    {
      key: "Date_of_Retirement",
      label: "Date of Retirement",
      type: "date",
      required: true,
    },
    {
      key: "Remarks",
      label: "Remarks",
      type: "textarea",

      visibleWhen: { field: "DDO_CODE", notEmpty: true },
      requiredWhen: { field: "DDO_CODE", notEmpty: true },
    },
  ],
  lookups: [
    {
      sourceKey: "SchoolSemisCode",
      sourceAliases: ["schoolsemiscode", "semiscode", "semis_code", "semis"],
      targets: [
        {
          key: "School_Name",
          aliases: ["schoolname", "school_name", "School_Name", "school"],
        },
        {
          key: "DDO_CODE",
          aliases: ["ddo_code", "DDO_Code", "DDO", "ddo"],
        },
      ],
    },
    {
      sourceKey: "Employee_Number",
      sourceAliases: [
        "employeenumber",
        "employee_id",
        "emp_id",
        "employee_number",
        "employeeid",
      ],
      targets: [
        { key: "DDO_NAME", aliases: ["ddo_name", "DDO", "ddo"] },
        {
          key: "Designation",
          aliases: ["designation", "job_title", "position"],
        },
        { key: "CNIC", aliases: ["CNIC", "cnic"] },
        { key: "Date_of_Birth", aliases: ["date_of_birth", "dob"] },
        { key: "Date_of_Retirement", aliases: ["date_of_retirement", "dor"] },
      ],
    },
  ],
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

function FieldInput({ field, value, form, lookups, allowedRows, onChange }) {
  const req = isFieldRequired(field, form);
  const matchedLookup = (lookups || []).find((l) => l.sourceKey === field.key);
  const lookupAliases = matchedLookup
    ? [matchedLookup.sourceKey, ...(matchedLookup.sourceAliases || [])]
    : [];

  if (matchedLookup) {
    const listId = `lookup-options-${field.key}`;
    return (
      <>
        <input
          list={listId}
          type="text"
          value={value || ""}
          required={req}
          onChange={(e) => onChange(e.target.value)}
        />
        <datalist id={listId}>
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
                    lookups={CONFIG.lookups}
                    allowedRows={allowedRows}
                    onChange={(val) =>
                      setForm((prev) => {
                        const matchedLookup = (CONFIG.lookups || []).find(
                          (l) => l.sourceKey === field.key,
                        );
                        return matchedLookup
                          ? applyLookup(prev, val, state.options, matchedLookup)
                          : { ...prev, [field.key]: val };
                      })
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
