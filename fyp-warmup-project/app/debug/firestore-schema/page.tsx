"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { fetchFirestoreSchema } from "@/lib/api";
import { RequireAuth } from "@/lib/require-auth";
import { PageHeader } from "@/app/components/PageHeader";

type SchemaCollection = {
  name: string;
  sampledDocumentCount: number;
  sampleDocumentIds: string[];
  fields: Record<string, string[]>;
  subcollections: SchemaCollection[];
};

type SchemaResponse = {
  collectionCount: number;
  collections: SchemaCollection[];
};

function CollectionSchemaCard({ collection, depth = 0 }: { collection: SchemaCollection; depth?: number }) {
  return (
    <article
      className={
        depth === 0
          ? "bento-card bento-grid rounded-[2rem] p-6 sm:p-8"
          : "rounded-[1.5rem] border border-slate-200 bg-white/60 p-4"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={depth === 0 ? "text-lg font-semibold text-slate-950" : "text-sm font-semibold text-slate-900"}>
          {depth === 0 ? collection.name : `↳ ${collection.name}`}
        </h2>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
          {collection.sampledDocumentCount} sampled doc{collection.sampledDocumentCount === 1 ? "" : "s"}
        </span>
      </div>

      {Object.keys(collection.fields).length > 0 ? (
        <div className="mt-4 grid gap-2">
          {Object.entries(collection.fields).map(([field, types]) => (
            <div
              key={field}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-sm"
            >
              <span className="font-mono text-slate-900">{field}</span>
              <span className="font-mono text-xs text-slate-500">{types.join(" | ")}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-500">No documents sampled from this collection.</p>
      )}

      <p className="mt-4 text-xs text-slate-400">
        Sample document IDs: {collection.sampleDocumentIds.join(", ") || "none"}
      </p>

      {collection.subcollections.length > 0 ? (
        <div className="mt-4 grid gap-3 border-l-2 border-slate-200 pl-4">
          {collection.subcollections.map((sub) => (
            <CollectionSchemaCard key={sub.name} collection={sub} depth={depth + 1} />
          ))}
        </div>
      ) : null}
    </article>
  );
}

export default function FirestoreSchemaDebugPage() {
  const { idToken } = useAuth();
  const [schema, setSchema] = useState<SchemaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!idToken) return;

    setLoading(true);
    try {
      const response = await fetchFirestoreSchema(idToken);
      setSchema(await response.json());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [idToken]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <RequireAuth>
      <main className="bento-shell min-h-screen px-4 py-4 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
          <PageHeader
            eyebrow="Debug"
            title="Firestore schema"
            description="Inspects the live Firebase database and infers each collection's field names and types from a sample of documents, including per-user subcollections nested under users/{uid}."
            actions={[
              <button
                type="button"
                onClick={() => void refresh()}
                disabled={loading}
                className="bento-pill px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-60"
              >
                {loading ? "Refreshing…" : "Refresh"}
              </button>,
              <Link href="/dashboard" className="bento-pill px-4 py-2 text-sm font-semibold text-slate-700">
                Back to dashboard
              </Link>,
            ]}
          />

          {error ? (
            <div className="rounded-[1.5rem] border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              {error}
            </div>
          ) : null}

          {loading && !schema ? <p className="text-sm text-slate-500">Extracting schema...</p> : null}

          {schema ? (
            <>
              <p className="text-sm text-slate-500">
                {schema.collectionCount} collection{schema.collectionCount === 1 ? "" : "s"} found.
              </p>

              <div className="grid gap-4">
                {schema.collections.map((collection) => (
                  <CollectionSchemaCard key={collection.name} collection={collection} />
                ))}
              </div>

              <article className="bento-card bento-grid rounded-[2rem] p-6 sm:p-8">
                <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-500">Raw response</p>
                <pre className="mt-4 max-h-[70vh] overflow-auto rounded-[1rem] bg-slate-50 p-4 text-xs leading-5">
                  {JSON.stringify(schema, null, 2)}
                </pre>
              </article>
            </>
          ) : null}
        </div>
      </main>
    </RequireAuth>
  );
}
