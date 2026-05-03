"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ConnectionStatus } from "@/lib/platforms/creds";

type Field = { key: string; label: string; required?: boolean; secret?: boolean };

export function SettingsForm({
  title,
  platform,
  status,
  fields,
  helpUrl,
  helpText,
}: {
  title: string;
  platform: "naver" | "coupang";
  status: ConnectionStatus;
  fields: Field[];
  helpUrl: string;
  helpText: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((f) => [f.key, ""])),
  );

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform, config: values }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error ?? "저장 실패");
      setMessage({ kind: "ok", text: "저장됐습니다." });
      setValues(Object.fromEntries(fields.map((f) => [f.key, ""])));
      start(() => router.refresh());
    } catch (e) {
      setMessage({ kind: "err", text: e instanceof Error ? e.message : "저장 실패" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-lg border border-border p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <span className={`inline-block h-2.5 w-2.5 rounded-full ${status.connected ? "bg-green-500" : "bg-zinc-300"}`} />
            {title}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            상태:{" "}
            {status.connected ? (
              <span className="text-green-700">연결됨 ({status.source === "db" ? "DB" : "환경변수"})</span>
            ) : (
              <span className="text-amber-700">미연동 — 아래 자격증명을 입력하세요</span>
            )}
          </p>
        </div>
        <a href={helpUrl} target="_blank" rel="noreferrer" className="text-xs text-accent hover:underline">
          공식 발급처 ↗
        </a>
      </div>

      <p className="mt-3 text-xs text-muted-foreground leading-relaxed">{helpText}</p>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {fields.map((f) => {
          const cur = status.fields.find((s) => s.key === f.key);
          return (
            <label key={f.key} className="block">
              <span className="block text-sm font-medium mb-1">
                {f.label}
                {f.required && <span className="text-red-600"> *</span>}
                {cur?.set && <span className="ml-2 text-xs font-normal text-muted-foreground">현재: {cur.preview}</span>}
              </span>
              <input
                type={f.secret ? "password" : "text"}
                value={values[f.key]}
                onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                placeholder={cur?.set ? "변경하려면 새 값 입력 (비워두면 유지)" : "입력"}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-mono"
                autoComplete="off"
              />
            </label>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between">
        {message && (
          <p className={`text-sm ${message.kind === "ok" ? "text-green-700" : "text-red-600"}`}>{message.text}</p>
        )}
        <button
          onClick={save}
          disabled={saving || pending}
          className="ml-auto rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
        >
          {saving ? "저장 중…" : "저장"}
        </button>
      </div>
    </div>
  );
}
