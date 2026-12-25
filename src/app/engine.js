const compact = (v) =>
  String(v ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

export function pickRow(row, aliases = []) {
  const map = {};
  for (const [k, v] of Object.entries(row || {})) {
    const ck = compact(k);
    if (!(ck in map)) map[ck] = String(v ?? "").trim();
  }
  for (const a of aliases) {
    const val = map[compact(a)];
    if (val) return val;
  }
  return "";
}

export async function postApi(payload) {
  const res = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

function normalizeRules(rules) {
  if (!rules) return [];
  return Array.isArray(rules) ? rules : [rules];
}

function matchesCondition(rule, form = {}) {
  if (!rule?.field) return false;
  const raw = form[rule.field];
  const actual =
    typeof raw === "boolean"
      ? raw
        ? "yes"
        : "no"
      : String(raw ?? "")
          .trim()
          .toLowerCase();

  if (rule.equals !== undefined) {
    const expected = Array.isArray(rule.equals)
      ? rule.equals.map((v) => String(v).trim().toLowerCase())
      : [String(rule.equals).trim().toLowerCase()];
    return expected.includes(actual);
  }
  if (rule.notEquals !== undefined) {
    return actual !== String(rule.notEquals).trim().toLowerCase();
  }
  if (rule.notEmpty) {
    return Boolean(actual);
  }
  return false;
}

export function isFieldVisible(field, form = {}) {
  const rules = normalizeRules(field.visibleWhen);
  if (!rules.length) return true;
  return rules.some((rule) => matchesCondition(rule, form));
}

export function isFieldRequired(field, form = {}) {
  if (!isFieldVisible(field, form)) return false;
  if (field.readOnly || field.autoFill) return false;
  if (field.required) return true;
  return normalizeRules(field.requiredWhen).some((rule) =>
    matchesCondition(rule, form),
  );
}

export function getAllowedRows(options, user, accessRules = []) {
  const rule = accessRules[0];
  const aliases = rule
    ? [rule.userColumn, ...(rule.userAliases || [])].filter(Boolean)
    : ["username"];
  const me = String(user || "")
    .trim()
    .toLowerCase();

  return (options || []).filter((row) =>
    pickRow(row, aliases)
      .toLowerCase()
      .split(/[,;\n]+/)
      .map((u) => u.trim())
      .includes(me),
  );
}

export function applyLookup(form, value, options, lookup) {
  if (!lookup?.sourceKey) return { ...form };
  const sourceAliases = [
    lookup.sourceKey,
    ...(lookup.sourceAliases || []),
  ].filter(Boolean);
  const hit = (options || []).find(
    (r) => compact(pickRow(r, sourceAliases)) === compact(value),
  );

  const next = { ...form, [lookup.sourceKey]: value };
  for (const t of lookup.targets || []) {
    const aliases = [t.key, ...(t.aliases || [])].filter(Boolean);
    next[t.key] = hit ? pickRow(hit, aliases) : "";
  }
  return next;
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      resolve({
        name: file.name,
        mimeType: file.type || "application/octet-stream",
        data: base64,
      });
    };
    reader.onerror = () =>
      reject(new Error(`Failed to read file: ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export async function buildSavePayload(config, form) {
  const fieldOrder = config.fields.map((f) => f.key.toLowerCase());
  const record = {};
  const uploads = {};

  for (const f of config.fields) {
    if (!isFieldVisible(f, form)) {
      record[f.key] = "";
      continue;
    }

    const val = form[f.key];
    if (f.type === "file" && val instanceof File) {
      uploads[f.key] = await fileToBase64(val);
      record[f.key] = val.name;
    } else if (f.type === "checkbox") {
      record[f.key] = val ? "Yes" : "No";
    } else {
      record[f.key] = String(val ?? "").trim();
    }
  }

  const keyed = Object.fromEntries(
    Object.entries(record).map(([k, v]) => [k.toLowerCase(), v]),
  );

  return {
    action: "saveRecord",
    sheetName: config.sheetName,
    fieldOrder,
    record,
    row: fieldOrder.map((k) => keyed[k] || ""),
    uploads,
    uniqueFields: config.fields
      .filter((f) => f.unique)
      .map((f) => ({ key: f.key, label: f.label })),
    accessRules: config.accessRules || [],
  };
}
