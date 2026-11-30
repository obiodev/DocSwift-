"use client";
import { useEffect, useState } from "react";
import { useSession, signIn } from "next-auth/react";

const STEP_LABEL = {
  pageview_hr:          "Visite d'une page HR",
  trial_started:        "Essai gratuit lancé",
  trial_completed:      "Essai gratuit terminé",
  lead_submitted:       "Email laissé",
  plan_clicked:         "Clic sur un plan",
  checkout_opened:      "Page de paiement Stripe ouverte",
  subscription_created: "Abonnement créé",
};

const card = { background: "#0D1117", border: "1px solid #1E2733", borderRadius: 14, padding: 18 };

function Table({ title, rows }) {
  return (
    <div style={card}>
      <h3 style={{ margin: "0 0 10px", fontSize: 14, color: "#C0CBE0" }}>{title}</h3>
      {!rows?.length ? <p style={{ color: "#6B7A99", fontSize: 13, margin: 0 }}>Aucune donnée.</p> : (
        <table style={{ width: "100%", fontSize: 13, borderCollapse: "collapse" }}>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} style={{ borderTop: "1px solid #1E2733" }}>
                <td style={{ padding: "5px 0", color: "#C0CBE0", wordBreak: "break-all" }}>{r.name}</td>
                <td style={{ padding: "5px 0", textAlign: "end", fontWeight: 700 }}>{r.n}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function AdminStatsPage() {
  const { status } = useSession();
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => { if (status === "unauthenticated") signIn(undefined, { callbackUrl: "/admin/stats" }); }, [status]);

  useEffect(() => {
    if (status !== "authenticated") return;
    fetch(`/api/admin/analytics?days=${days}`)
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error === "FORBIDDEN" ? "Accès réservé à l'administrateur." : (j.detail ?? j.error)); return j; })
      .then((j) => { setError(""); setData(j); })
      .catch((e) => setError(e.message));
  }, [status, days]);

  const maxDaily = Math.max(1, ...(data?.daily ?? []).map((d) => d.visitors));
  const top = data?.funnel?.[0]?.visitors || 0;

  return (
    <div style={{ minHeight: "100vh", background: "#07090F", color: "#F0F4FF", fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif", padding: "28px 16px" }}>
      <div style={{ maxWidth: 1000, margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
          <h1 style={{ margin: 0, fontSize: 24 }}>Statistiques de visite</h1>
          <div style={{ display: "flex", gap: 6 }}>
            {[7, 30, 90].map((d) => (
              <button key={d} onClick={() => setDays(d)}
                style={{ background: d === days ? "#F97316" : "transparent", color: d === days ? "#fff" : "#8892AA", border: "1px solid #1E2733", borderRadius: 8, padding: "6px 12px", cursor: "pointer", fontWeight: 700 }}>
                {d} jours
              </button>
            ))}
          </div>
        </div>
        <p style={{ color: "#6B7A99", fontSize: 13, marginTop: 0 }}>
          Mesure maison, sans cookie : un visiteur est compté une fois par jour. Les robots sont exclus. Données collectées depuis la mise en place de l’outil.
        </p>

        {error && <p style={{ color: "#FCA5A5" }}>{error}</p>}
        {!data && !error && <p style={{ color: "#6B7A99" }}>Chargement…</p>}

        {data && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12, marginBottom: 16 }}>
              <div style={card}><div style={{ color: "#6B7A99", fontSize: 12 }}>Visiteurs</div><div style={{ fontSize: 30, fontWeight: 900 }}>{data.totals.visitors}</div></div>
              <div style={card}><div style={{ color: "#6B7A99", fontSize: 12 }}>Pages vues</div><div style={{ fontSize: 30, fontWeight: 900 }}>{data.totals.pageviews}</div></div>
              <div style={card}><div style={{ color: "#6B7A99", fontSize: 12 }}>Abonnements créés</div><div style={{ fontSize: 30, fontWeight: 900, color: "#10B981" }}>{data.funnel.at(-1).visitors}</div></div>
            </div>

            <div style={{ ...card, marginBottom: 16 }}>
              <h3 style={{ margin: "0 0 12px", fontSize: 14, color: "#C0CBE0" }}>Tunnel de vente (visiteurs uniques)</h3>
              {data.funnel.map((s) => (
                <div key={s.step} style={{ marginBottom: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 3 }}>
                    <span>{STEP_LABEL[s.step]}</span>
                    <span><strong>{s.visitors}</strong>{top ? <span style={{ color: "#6B7A99" }}> · {Math.round((s.visitors / top) * 100)} %</span> : null}</span>
                  </div>
                  <div style={{ height: 8, background: "#1E2733", borderRadius: 99, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${top ? (s.visitors / top) * 100 : 0}%`, background: "#F97316" }} />
                  </div>
                </div>
              ))}
            </div>

            <div style={{ ...card, marginBottom: 16 }}>
              <h3 style={{ margin: "0 0 12px", fontSize: 14, color: "#C0CBE0" }}>Visiteurs par jour</h3>
              <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 120 }}>
                {data.daily.map((d) => (
                  <div key={d.date} title={`${d.date} : ${d.visitors} visiteurs, ${d.views} pages`}
                    style={{ flex: 1, minWidth: 4, height: `${(d.visitors / maxDaily) * 100}%`, background: "#3B82F6", borderRadius: "3px 3px 0 0" }} />
                ))}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 12 }}>
              <Table title="Pages les plus vues" rows={data.topPages} />
              <Table title="Sites d'origine" rows={data.topReferrers} />
              <Table title="Campagnes (utm_source)" rows={data.topSources} />
              <Table title="Pays" rows={data.countries} />
              <Table title="Appareils" rows={data.devices} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
