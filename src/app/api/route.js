import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const COOKIE = "app_session";

async function callGas(payload) {
  const url = process.env.GAS_WEB_APP_URL;
  if (!url) {
    throw new Error("Missing GAS_WEB_APP_URL in environment.");
  }
  const res = await fetch(url, {
    method: "POST",
    redirect: "follow",
    cache: "no-store",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

function getCookieSession(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const store = await cookies();
    const action = String(body.action || "").toLowerCase();

    if (action === "logout") {
      store.delete(COOKIE);
      return NextResponse.json({ ok: true });
    }

    if (action === "login") {
      const data = await callGas({
        action: "login",
        username: String(body.username || "").trim(),
        password: String(body.password || ""),
      });
      if (!data.success || !data.token) {
        return NextResponse.json(
          { ok: false, message: data.message || "Login failed." },
          { status: 401 },
        );
      }
      const username = String(data.username || body.username || "").trim();
      const encoded = Buffer.from(
        JSON.stringify({ token: data.token, username }),
        "utf8",
      ).toString("base64url");
      store.set(COOKIE, encoded, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
      });
      return NextResponse.json({
        ok: true,
        username,
        options: data.options || [],
      });
    }

    const session = getCookieSession(store.get(COOKIE)?.value);
    if (!session?.token) {
      return NextResponse.json(
        { ok: false, valid: false, message: "Not logged in." },
        { status: 401 },
      );
    }

    const data = await callGas({ ...body, token: session.token });
    if (data.valid === false) {
      store.delete(COOKIE);
      return NextResponse.json(
        {
          ok: false,
          valid: false,
          message: data.message || "Session expired.",
        },
        { status: 401 },
      );
    }

    return NextResponse.json({
      ok: Boolean(data.success ?? data.valid),
      valid: data.valid,
      username: data.username || session.username,
      options: data.options || [],
      message: data.message,
      data,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err.message || "Server error." },
      { status: 500 },
    );
  }
}
