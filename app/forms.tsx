import { useState } from "react";
import { cities, diets, allergens, type Profile } from "@/lib/profile";
import { Genie } from "./art";
export function Login() {
  const [signup, set] = useState(false),
    [err, error] = useState(""),
    [loading, work] = useState(false);
  return (
    <form
      className="form"
      onSubmit={async (e) => {
        e.preventDefault();
        work(true);
        error("");
        try {
          const res = await fetch(
            "/api/auth/" + (signup ? "sign-up" : "sign-in") + "/email",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(
                Object.fromEntries(new FormData(e.currentTarget)),
              ),
            },
          );
          if (res.ok) location.reload();
          else
            error(
              (await res.json()).message || "Check your email and password.",
            );
        } catch {
          error("Could not connect. Please try again.");
        } finally {
          work(false);
        }
      }}
    >
      <Genie size={60} />
      <h2>{signup ? "Create your account" : "Welcome back"}</h2>
      <p>
        Your account has its own cart and orders. Guest items stay in the guest
        session.
      </p>
      {signup && (
        <label>
          Name
          <input name="name" required autoComplete="name" maxLength={60} />
        </label>
      )}
      <label>
        Email
        <input name="email" required type="email" autoComplete="email" />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          minLength={8}
          autoComplete={signup ? "new-password" : "current-password"}
          required
          placeholder="At least 8 characters"
        />
      </label>
      {err && <p role="alert">{err}</p>}
      <button className="primary" disabled={loading}>
        {signup ? "Create account" : "Sign in"}
      </button>
      <button
        type="button"
        className="link"
        onClick={() => {
          set(!signup);
          error("");
        }}
      >
        {signup ? "Already registered? Sign in" : "New here? Create an account"}
      </button>
    </form>
  );
}
export function Preferences({
  initial,
  save,
  busy,
}: {
  initial: Profile;
  save: (p: Profile) => void;
  busy: boolean;
}) {
  const [p, set] = useState(initial);
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        save(p);
      }}
    >
      <h2>Your preferences</h2>
      <p>Genie applies these limits to every order.</p>
      <div className="pair">
        <label>
          City
          <select
            value={p.city}
            onChange={(e) =>
              set({
                ...p,
                city: e.target.value as Profile["city"],
                lat: undefined,
                lng: undefined,
              })
            }
          >
            {cities.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Diet
          <select
            value={p.diet}
            onChange={(e) =>
              set({ ...p, diet: e.target.value as Profile["diet"] })
            }
          >
            {diets.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Delivery address
        <input
          required
          maxLength={180}
          value={p.address}
          onChange={(e) => set({ ...p, address: e.target.value })}
        />
      </label>
      <details>
        <summary>Map coordinates for ETA</summary>
        <p>Leave both blank to use your city centre.</p>
        <div className="pair">
          {(["lat", "lng"] as const).map((k) => (
            <label key={k}>
              {k === "lat" ? "Latitude" : "Longitude"}
              <input
                type="number"
                step="any"
                required={p.lat !== undefined || p.lng !== undefined}
                value={p[k] ?? ""}
                onChange={(e) =>
                  set({
                    ...p,
                    [k]:
                      e.target.value === ""
                        ? undefined
                        : Number(e.target.value),
                  })
                }
              />
            </label>
          ))}
        </div>
      </details>
      <label>
        Budget per order (₹)
        <input
          type="number"
          required
          min="1"
          max="100000"
          value={p.budget || ""}
          onChange={(e) => set({ ...p, budget: Number(e.target.value) })}
        />
      </label>
      <fieldset>
        <legend>Allergens to avoid</legend>
        <div className="wrap">
          {allergens.map((a) => (
            <button
              type="button"
              key={a}
              className="pill"
              aria-pressed={p.allergens.includes(a)}
              onClick={() =>
                set({
                  ...p,
                  allergens: p.allergens.includes(a)
                    ? p.allergens.filter((x) => x !== a)
                    : [...p.allergens, a],
                })
              }
            >
              {a.replace("_", " ")}
            </button>
          ))}
        </div>
      </fieldset>
      <p>Saving clears the current cart and pending approval.</p>
      <button disabled={busy} className="primary">
        Save preferences
      </button>
    </form>
  );
}
