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
function matchesCondition(value, cond) {
  if (!cond) return true;
  const val = String(value ?? "").trim();

  const wantsNotEmpty = Boolean(cond.notEmpty ?? cond.notempty);
  const wantsEmpty = Boolean(cond.isEmpty ?? cond.isempty);

  if (wantsNotEmpty) return val.length > 0;
  if (wantsEmpty) return val.length === 0;
  if (Array.isArray(cond.in)) return cond.in.includes(val);
  if (cond.matches) return new RegExp(cond.matches, "i").test(val);
  if (cond.equals !== undefined) return val === String(cond.equals);
  return true;
}

export function isFieldVisible(field, form) {
  if (!field.visibleWhen) return true;
  return matchesCondition(form[field.visibleWhen.field], field.visibleWhen);
}

export function isFieldRequired(field, form) {
  if (field.requiredWhen) {
    return matchesCondition(form[field.requiredWhen.field], field.requiredWhen);
  }
  return Boolean(field.required);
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
