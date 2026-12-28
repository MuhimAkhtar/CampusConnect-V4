import { useCallback, useEffect, useRef, useState } from "react";

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

export async function api(path, { method = "GET", body } = {}) {
  const form = body instanceof FormData;
  let res;
  try {
    res = await fetch("/api" + path, {
      method,
      headers: { "X-CampusConnect": "1", ...(body && !form ? { "Content-Type": "application/json" } : {}) },
      body: form ? body : body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("No connection. Check your internet and try again.", 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/auth/")) dispatchEvent(new Event("cc-logout"));
    throw new ApiError(data?.error || (res.status === 413 ? "The file is too big." : "Something went wrong. Please try again."), res.status);
  }
  return data;
}

const kept = new Map(); // last answer per address, shown at once while a fresh one loads
export const forget = () => kept.clear();

export function useLoad(path) {
  const [state, setState] = useState(() => ({ path, data: path ? kept.get(path) : undefined }));
  const turn = useRef(0);
  const reload = useCallback(async () => {
    if (!path) return;
    const mine = ++turn.current;
    try {
      const data = await api(path);
      kept.set(path, data);
      if (mine === turn.current) setState({ path, data });
    } catch (error) {
      if (mine === turn.current) setState((s) => ({ path, data: s.path === path ? s.data : undefined, error }));
    }
  }, [path]);
  useEffect(() => {
    if (path) setState((s) => (s.path === path ? s : { path, data: kept.get(path) ?? s.data, stale: true }));
    reload();
    return () => { turn.current++; };
  }, [path, reload]);
  const setData = useCallback((data) => setState((s) => ({ ...s, data: typeof data === "function" ? data(s.data) : data })), []);
  return { data: state.data, error: state.data ? undefined : state.error, reload, setData };
}

/** Phone photos are often 5 to 10 MB. Make them small before the upload. */
export async function shrink(file, side = 1600) {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.82));
    return blob && blob.size < file.size ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file; // the server checks it anyway
  }
}
export const MAX_UPLOAD = 4.2 * 1024 * 1024; // Vercel stops requests above 4.5 MB
