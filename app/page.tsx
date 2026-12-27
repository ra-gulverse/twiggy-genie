"use client";
import { useEffect, useState, useRef } from "react";
import {
  MapPin,
  ChevronDown,
  ShoppingBag,
  SlidersHorizontal,
  Plus,
  Minus,
  Compass,
  MessageCircle,
  ReceiptText,
  LogOut,
  ArrowUp,
  ArrowRight,
  Menu,
  X,
  Clock3,
  Star,
  Flame,
  Leaf,
  Sparkles,
  Wallet,
  UserRound,
  ChevronRight,
  ShieldCheck,
  RotateCcw,
  Search,
  CheckCircle2,
} from "lucide-react";
import { Genie, Basket, Photo } from "./art";
import { Login, Preferences } from "./forms";
import { Dictate, Speak } from "./voice";
import { mealPrompt } from "@/lib/suggestions";
import { defaults, type Profile } from "@/lib/profile";
import type { Answer } from "@/lib/agent";
import type { Food, Preview, Cart, Order, Result, Tool } from "@/lib/contracts";
type Panel = "cart" | "nav" | "profile" | "login" | "checkout" | "";
type Page = "Genie chat" | "Explore" | "My orders";
type Turn = {
  q: string;
  a?: Answer;
  answer: string;
  trace: string[];
  model?: string;
};
const blank: Cart = {
  items: [],
  total: 0,
  version: 0,
  eta_minutes: 0,
  address: "",
  city: "",
  restaurant: "",
};
async function shop<T extends Tool>(
  name: T,
  args: Record<string, unknown> = {},
): Promise<Result<T>> {
  const init = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, args }),
  };
  let r = await fetch("/api/shop", init);
  if (
    r.status === 503 &&
    (name === "search_restaurants" || name === "get_menu")
  )
    r = await fetch("/catalog", init);
  const data = await r.json();
  if (!r.ok) throw Error(data.error);
  return data;
}
const errorText = (e: unknown) =>
  e instanceof Error ? e.message : "Connection failed.";
const active = (o: Order) => !["CANCELLED", "DELIVERED"].includes(o.status);
const strip = (name: string) =>
  name.replace(/ \((Regular|Special|Combo|Large)\)$/, "");
const prompts = [
  ["Something spicy", "Show me something spicy"],
  ["Under ₹300", "Find a meal under ₹300"],
  ["Quick bites", "Show me food within 25 minutes"],
];
export default function Home() {
  const [occasion, setOccasion] = useState<[string, string]>([
    "Surprise me",
    "Surprise me with a meal",
  ]);
  const [profile, setProfile] = useState<Profile>(defaults),
    [user, setUser] = useState("");
  const [page, go] = useState<Page>("Genie chat"),
    [panel, open] = useState<Panel>("");
  const [orders, setOrders] = useState<Order[]>([]),
    [cart, setCart] = useState<Cart>(blank);
  const [picks, recommend] = useState<Food[]>([]),
    [listing, list] = useState<Result<"search_restaurants">>();
  const [menu, showMenu] = useState<Result<"get_menu">>(),
    [query, search] = useState(""),
    [rating, rate] = useState(false),
    [price, limit] = useState("");
  const [preview, review] = useState<Preview>(),
    [second, challenge] = useState("");
  const [busy, working] = useState(false),
    [notice, warn] = useState(""),
    [ready, loaded] = useState(false);
  const [limited, browseOnly] = useState(false);
  const [turns, chat] = useState<Turn[]>([]),
    [text, type] = useState("");
  const feed = useRef<HTMLDivElement>(null),
    started = useRef(false),
    modal = useRef<HTMLDialogElement>(null);
  const count = cart.items.reduce((a, b) => a + b.quantity, 0);
  async function load() {
    let r = await fetch("/api/shop");
    setOccasion(mealPrompt(new Date()));
    if (r.status === 503) {
      const s = await shop("search_restaurants");
      list(s);
      recommend(s.featured.slice(0, 3));
      browseOnly(true);
      return;
    }
    if (r.status === 401) {
      const guest = await fetch("/api/guest", { method: "POST" });
      if (!guest.ok) throw Error("Could not start a guest session.");
      r = await fetch("/api/shop");
    }
    if (!r.ok) throw Error("Could not load your profile.");
    const d = await r.json();
    setProfile(d.profile);
    setUser(d.name ?? "");
    setOrders(d.orders);
    setCart(d.cart);
    const s = await shop("search_restaurants");
    list(s);
    recommend(
      [
        ...s.featured,
        ...s.matches.filter(
          (x) => !s.featured.some((y) => strip(x.name) === strip(y.name)),
        ),
      ].slice(0, 3),
    );
    loaded(true);
  }
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      void load().catch((e) => warn(errorText(e)));
    }
  }, []);
  useEffect(() => {
    if (panel) modal.current?.showModal();
    else modal.current?.close();
  }, [panel]);
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }, [turns]);
  useEffect(() => {
    if (!orders.some(active)) return;
    const handle = setInterval(() => {
      void Promise.all(
        orders
          .filter(active)
          .map((o) => shop("track_order", { order_id: o.order_id })),
      )
        .then((fresh) =>
          setOrders((prev) =>
            prev.map((o) => fresh.find((x) => x.order_id === o.order_id) ?? o),
          ),
        )
        .catch(() => {});
    }, 15000);
    return () => clearInterval(handle);
  }, [orders]);
  async function perform(fn: () => Promise<void>) {
    if (busy) return;
    working(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      warn(errorText(e));
    } finally {
      working(false);
    }
  }
  function reset() {
    review(undefined);
    challenge("");
  }
  function navigate(p: Page) {
    go(p);
    open("");
    warn("");
    if (feed.current) feed.current.scrollTop = 0;
  }
  function change(dish_id: string, quantity?: number) {
    void perform(async () => {
      const next = await shop("add_to_cart", {
        dish_id,
        quantity: quantity ?? 1,
        mode: quantity === undefined ? "add" : "set",
      });
      setCart(next);
      reset();
    });
  }
  function checkout() {
    void perform(async () => {
      const b = await shop("preview_order");
      setCart(b);
      review(b);
      challenge("");
      open("checkout");
    });
  }
  function approve() {
    if (!preview) return;
    void perform(async () => {
      const r = await shop("place_order", {
        confirmation_id: preview.confirmation_id,
        approved: true,
        ...(second
          ? { second_confirmation_id: second, second_approved: true }
          : {}),
      });
      if (r.second_confirmation_id) {
        challenge(r.second_confirmation_id);
        return;
      }
      if (r.order) {
        setOrders([r.order, ...orders]);
        setCart(blank);
        reset();
        navigate("My orders");
        chat([]);
      }
    });
  }
  function send(raw: string) {
    const q = raw.trim();
    if (!q || busy || !ready) return;
    type("");
    const msg: Turn = { q, trace: [], answer: "" };
    const update = () => chat([...turns, { ...msg, trace: [...msg.trace] }]);
    update();
    void perform(async () => {
      const prev = turns.at(-1)?.a?.foods;
      const index = /\b(second|2nd)\b/i.test(q)
        ? 1
        : /\b(third|3rd)\b/i.test(q)
          ? 2
          : /^(add|order|get|i.ll take) (it|that|the first|first)/i.test(q)
            ? 0
            : -1;
      const selection = prev?.[index]?.id;
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: q, selection }),
      });
      if (!r.ok || !r.body)
        throw Error("Unable to reach Genie. Reload and try again.");
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        const lines = (buffer + part.value).split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const event = JSON.parse(line);
          if (event.error) {
            msg.answer = event.error;
            update();
            return;
          }
          if (event.tool) msg.trace.push(event.tool);
          if (event.delta) msg.answer += event.delta;
          if (event.result) {
            const a: Answer = event.result;
            msg.a = a;
            msg.model =
              event.metrics.mode === "gemini" ? "Gemini Flash" : "Local rules";
            if (a.cart) {
              setCart(a.cart);
              reset();
            }
            if (a.preview) review(a.preview);
            if (a.order)
              setOrders((old) =>
                old.map((o) =>
                  o.order_id === a.order?.order_id ? a.order : o,
                ),
              );
          }
          update();
        }
      }
    });
  }
  function browse() {
    void perform(async () => {
      const filters = {
        query: query || undefined,
        min_rating: rating ? 4 : undefined,
        max_price: price ? Number(price) : undefined,
      };
      if (menu)
        showMenu(
          await shop("get_menu", {
            ...filters,
            restaurant_id: menu.restaurant.id,
          }),
        );
      else list(await shop("search_restaurants", filters));
    });
  }
  const cards = (foods: Food[]) => (
    <div className="cards">
      {foods.map((f) => (
        <article key={f.id} className="food">
          <Photo food={f} />
          <div className="rating">
            <Star size={12} fill="currentColor" />
            {f.rating.toFixed(1)}
          </div>
          <div className="info">
            <h3 title={f.name}>
              <i className={"mark " + f.veg_type} />
              {f.name}
            </h3>
            <p>{f.restaurant}</p>
            <div className="row">
              <strong>₹{f.price}</strong>
              <small>
                <Clock3 size={13} />
                {f.eta_minutes} min
              </small>
              <button
                className="add"
                disabled={busy || limited}
                aria-label={"Add " + f.name}
                onClick={() => change(f.id)}
              >
                <Plus size={19} />
              </button>
            </div>
            <details>
              <summary>Diet & allergens</summary>
              <small>
                {f.veg_type}
                {f.jain_friendly ? " · Jain" : ""} · Spice {f.spice_level}/5
                <br />
                Listed allergens · {f.allergens.join(", ") || "None"}
              </small>
            </details>
          </div>
        </article>
      ))}
    </div>
  );
  const nav = (
    <div className="rail">
      <div className="logo">
        <Genie size={43} />
        <b>
          Twiggy <em>Genie</em>
        </b>
      </div>
      <button
        className="primary"
        onClick={() => {
          navigate("Genie chat");
          chat([]);
          type("");
        }}
      >
        <Plus size={19} />
        New chat
      </button>
      <nav>
        {(["Genie chat", "Explore", "My orders"] as const).map((p, i) => {
          const Icon = [MessageCircle, Compass, ReceiptText][i];
          return (
            <button
              key={p}
              className={p === page ? "selected" : ""}
              onClick={() => navigate(p)}
            >
              <Icon size={19} />
              {p}
              {i === 2 && orders.some(active) && <i className="live" />}
            </button>
          );
        })}
        <button disabled={limited} onClick={() => open("profile")}>
          <SlidersHorizontal size={18} />
          Preferences
        </button>
      </nav>
      <div className="grow" />
      <button
        disabled={limited}
        className="prefbox"
        onClick={() => open("profile")}
      >
        <b>
          My preferences <ChevronRight size={15} />
        </b>
        <span>
          <Leaf size={15} />
          {profile.diet}
        </span>
        <span>
          <Wallet size={15} />₹{profile.budget} per order
        </span>
        {profile.allergens.length > 0 && (
          <span>Avoid {profile.allergens.join(", ")}</span>
        )}
      </button>
      <button
        disabled={limited}
        className="account"
        onClick={() => open(user ? "profile" : "login")}
      >
        <span className="avatar">
          <UserRound size={19} />
        </span>
        <span>
          {user || "Sign in"}
          <small>{user ? "Manage profile" : "Save your orders"}</small>
        </span>
        <ChevronRight size={17} />
      </button>
      {user && (
        <button
          className="logout"
          onClick={async () => {
            await fetch("/api/auth/sign-out", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: "{}",
            });
            location.reload();
          }}
        >
          <LogOut size={15} />
          Sign out
        </button>
      )}
    </div>
  );
  const bill = (b: Cart, edit = false) => (
    <>
      <h3>{b.restaurant}</h3>
      {b.items.map((f) => (
        <div className="line" key={f.id}>
          <b>
            <i className={"mark " + f.veg_type} />
            {f.name}
          </b>
          <div className="row">
            {edit ? (
              <div className="step">
                <button
                  disabled={busy}
                  aria-label={"Decrease " + f.name}
                  onClick={() => change(f.id, f.quantity - 1)}
                >
                  <Minus size={14} />
                </button>
                {f.quantity}
                <button
                  disabled={busy}
                  aria-label={"Increase " + f.name}
                  onClick={() => change(f.id, f.quantity + 1)}
                >
                  <Plus size={14} />
                </button>
              </div>
            ) : (
              <span>
                {f.quantity} × ₹{f.price}
              </span>
            )}
            <b>₹{f.price * f.quantity}</b>
          </div>
        </div>
      ))}
      <div className="row total">
        <b>Total</b>
        <b>₹{b.total}</b>
      </div>
      <p className="row">
        <Clock3 size={16} /> {b.eta_minutes} min · {b.address}, {b.city}
      </p>
    </>
  );
  const bag = (
    <div className="bag">
      <div className="bagtitle">
        <ShoppingBag size={21} />
        <h2>Your cart</h2>
        <span>{count}</span>
      </div>
      {!count ? (
        <div className="empty">
          <Basket />
          <h3>Your cart is empty</h3>
          <p>
            Ask Genie for a suggestion or
            <br /> explore nearby restaurants.
          </p>
          <button className="link" onClick={() => navigate("Explore")}>
            Explore menu <ArrowRight size={15} />
          </button>
        </div>
      ) : (
        <div className="bill">
          {bill(cart, true)}
          <button className="primary" disabled={busy} onClick={checkout}>
            Review order <ArrowRight size={17} />
          </button>
        </div>
      )}
      <div className="grow" />
      <div className="safety">
        <ShieldCheck size={19} />
        Diet & allergen checks on
      </div>
    </div>
  );
  const alert = notice && (
    <div role="alert">
      {notice}
      <button onClick={() => warn("")}>
        <X size={17} />
      </button>
    </div>
  );
  return (
    <div className="shell">
      <aside className="left">{nav}</aside>
      <main>
        <header>
          <button
            className="mobile"
            aria-label="Navigation"
            onClick={() => open("nav")}
          >
            <Menu />
          </button>
          <button
            disabled={limited}
            className="location"
            onClick={() => open("profile")}
          >
            <MapPin size={20} />
            <span>
              <small>Deliver to</small>
              <b>
                {profile.address}, {profile.city}
              </b>
            </span>
            <ChevronDown size={15} />
          </button>
          <div className="grow" />
          <button
            disabled={limited}
            className="diet"
            onClick={() => open("profile")}
          >
            <Leaf size={15} />
            {profile.diet}
          </button>
          <button
            className="mobilebag"
            onClick={() => open("cart")}
            aria-label="Open cart"
          >
            <ShoppingBag size={21} />
            {count}
          </button>
        </header>
        {limited && (
          <div className="limited" role="status">
            Browse only · Ordering and accounts are unavailable until server
            setup is complete.
          </div>
        )}
        {!panel && alert}
        <section ref={feed} className="feed">
          {page === "Genie chat" ? (
            turns.length === 0 ? (
              <div className="welcome">
                <Genie size={84} />
                <h1>
                  What are you <em>craving?</em>
                </h1>
                <p>Tell me what sounds good. I’ll find a meal that fits.</p>
                <div className="wrap prompts">
                  {[...prompts, occasion].map(([title, q], i) => {
                    const Icon = [Flame, Wallet, Clock3, Sparkles][i];
                    return (
                      <button
                        key={title}
                        className="pill"
                        disabled={busy || !ready}
                        onClick={() => send(q)}
                      >
                        <Icon size={16} />
                        {title}
                      </button>
                    );
                  })}
                </div>
                <div className="sectionTitle">
                  <h2>Genie’s picks</h2>
                  <button className="link" onClick={() => navigate("Explore")}>
                    See all <ChevronRight size={16} />
                  </button>
                </div>
                {picks.length ? (
                  cards(picks)
                ) : (
                  <p>
                    {ready
                      ? "No matches in your budget. Try editing your preferences."
                      : "Checking local menus…"}
                  </p>
                )}
              </div>
            ) : (
              <div className="conversation">
                {turns.map((m, i) => (
                  <div key={i}>
                    <div className="question">{m.q}</div>
                    <div className="from">
                      <Genie size={35} />
                      Genie <small>{m.model}</small>
                      {m.a && (
                        <Speak
                          text={[
                            m.answer,
                            ...(m.a.foods ?? []).map(
                              (food) => food.name + " for ₹" + food.price,
                            ),
                          ].join(". ")}
                        />
                      )}
                    </div>
                    <p aria-live="polite">
                      {m.answer ||
                        (m.trace.length
                          ? "Running " +
                            m.trace.at(-1)?.replaceAll("_", " ") +
                            "…"
                          : "Looking into that…")}
                    </p>
                    {!!m.trace.length && (
                      <details className="trace">
                        <summary>
                          {m.trace.length} tool{" "}
                          {m.trace.length === 1 ? "call" : "calls"}
                        </summary>
                        {m.trace.map((t, j) => (
                          <div key={j}> ↳ {t.replaceAll("_", " ")}</div>
                        ))}
                      </details>
                    )}
                    {m.a?.foods?.length ? cards(m.a.foods) : null}
                    {m.a?.preview &&
                      preview &&
                      preview.confirmation_id ===
                        m.a.preview.confirmation_id && (
                        <button
                          className="primary"
                          onClick={() => open("checkout")}
                        >
                          Review ₹{preview.total} order
                        </button>
                      )}
                  </div>
                ))}
              </div>
            )
          ) : page === "Explore" ? (
            <div className="explore">
              <h2>{menu?.restaurant.name || "Explore nearby"}</h2>
              {menu && (
                <button
                  className="link"
                  onClick={() => {
                    showMenu(undefined);
                    search("");
                  }}
                >
                  ← All restaurants
                </button>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  browse();
                }}
              >
                <input
                  disabled={busy}
                  placeholder={
                    menu ? "Search dishes" : "Dish, cuisine or restaurant"
                  }
                  aria-label="Search menu"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Max ₹"
                  aria-label="Max price"
                  value={price}
                  onChange={(e) => limit(e.target.value)}
                />
                <button
                  type="button"
                  className="pill"
                  aria-pressed={rating}
                  onClick={() => rate(!rating)}
                >
                  ★ 4+
                </button>
                <button className="primary" aria-label="Search" disabled={busy}>
                  <Search size={18} />
                </button>
              </form>
              {menu ? (
                menu.dishes.length ? (
                  cards(menu.dishes)
                ) : (
                  <p>No matching dishes.</p>
                )
              ) : (
                <div className="places">
                  {listing?.restaurants.map((r) => (
                    <button
                      key={r.id}
                      onClick={() =>
                        void perform(async () => {
                          showMenu(
                            await shop("get_menu", {
                              restaurant_id: r.id,
                              max_price: price ? Number(price) : undefined,
                            }),
                          );
                          search("");
                          rate(false);
                          feed.current?.scrollTo(0, 0);
                        })
                      }
                    >
                      <Photo food={{ name: "", cuisine: r.cuisine }} />
                      <div>
                        <b>{r.name}</b>
                        <p>
                          {r.cuisine} · {r.distance_km} km
                        </p>
                        <small>
                          ★ {r.rating} · From {r.eta_minutes} min
                        </small>
                      </div>
                      <ChevronRight size={17} />
                    </button>
                  ))}
                  {!listing?.restaurants.length && (
                    <p>No matching restaurants.</p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="orderList">
              <h2>My orders</h2>
              {!orders.length && <p>Your orders will appear here.</p>}
              {orders.map((o) => (
                <article key={o.order_id}>
                  <div className="row">
                    <b>{o.restaurant}</b>
                    <small>#{o.order_id.slice(0, 8)}</small>
                  </div>
                  <strong>{o.status.replaceAll("_", " ")}</strong>
                  <p>
                    {new Date(o.created_at).toLocaleString()} · ₹{o.total}
                  </p>
                  {active(o) && (
                    <>
                      <progress
                        value={
                          [
                            "PLACED",
                            "ACCEPTED",
                            "PREPARING",
                            "OUT_FOR_DELIVERY",
                          ].indexOf(o.status) + 1
                        }
                        max={5}
                      />
                      <p>
                        Estimated arrival ·{" "}
                        {new Date(
                          Date.parse(o.created_at) + o.eta_minutes * 60000,
                        ).toLocaleTimeString()}
                      </p>
                    </>
                  )}
                  <p>
                    {o.items.map((f) => f.quantity + " × " + f.name).join(", ")}
                  </p>
                  <p>
                    {o.address}, {o.city}
                  </p>
                  <div className="row">
                    {active(o) && (
                      <button
                        className="link"
                        onClick={() =>
                          void perform(async () => {
                            const current = await shop("track_order", {
                              order_id: o.order_id,
                            });
                            setOrders(
                              orders.map((x) => (x === o ? current : x)),
                            );
                          })
                        }
                      >
                        <RotateCcw size={15} />
                        Refresh status
                      </button>
                    )}
                    {["PLACED", "ACCEPTED"].includes(o.status) && (
                      <button
                        className="link"
                        disabled={busy}
                        onClick={() => {
                          if (confirm("Cancel this order?"))
                            void perform(async () => {
                              const current = await shop("cancel_order", {
                                order_id: o.order_id,
                              });
                              setOrders(
                                orders.map((x) => (x === o ? current : x)),
                              );
                            });
                        }}
                      >
                        Cancel order
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        {page === "Genie chat" && (
          <footer>
            <form
              className="composer"
              onSubmit={(e) => {
                e.preventDefault();
                send(text);
              }}
            >
              <Sparkles size={21} />
              <input
                disabled={limited}
                value={text}
                onChange={(e) => type(e.target.value)}
                maxLength={600}
                aria-label="Message Genie"
                placeholder="Ask Genie for a meal…"
              />
              <Dictate disabled={busy || !ready} onText={type} error={warn} />
              <button
                className="send"
                aria-label="Send message"
                disabled={busy || !text.trim() || !ready}
              >
                <ArrowUp size={22} />
              </button>
            </form>
            <small>
              Genie checks your preferences. You confirm before ordering.
            </small>
          </footer>
        )}
      </main>
      <aside className="right">{bag}</aside>
      <dialog
        ref={modal}
        onCancel={() => open("")}
        onClick={(e) => {
          if (e.target === modal.current) open("");
        }}
      >
        <div className="dialog">
          <button
            className="close"
            onClick={() => {
              open("");
              warn("");
            }}
            aria-label="Close"
          >
            <X size={20} />
          </button>
          {panel === "nav" ? (
            nav
          ) : panel === "cart" ? (
            bag
          ) : panel === "login" ? (
            <Login />
          ) : panel === "profile" ? (
            <Preferences
              initial={profile}
              busy={busy}
              save={(p) =>
                void perform(async () => {
                  const r = await fetch("/api/shop", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ name: "profile", args: p }),
                  });
                  if (!r.ok)
                    throw Error("Check your preferences and coordinates.");
                  reset();
                  chat([]);
                  showMenu(undefined);
                  search("");
                  limit("");
                  rate(false);
                  await load();
                  open("");
                })
              }
            />
          ) : panel === "checkout" && preview ? (
            <div className="bill">
              <h2>{second ? "Confirm high-value order" : "Review order"}</h2>
              {bill(preview)}
              <p>
                {second
                  ? "This order exceeds ₹2,000. Approve this amount a second time to place it."
                  : preview.requires_second_approval
                    ? "Above ₹2,000. Two separate approvals required."
                    : "Simulated delivery. No payment will be taken."}
              </p>
              <button disabled={busy} className="primary" onClick={approve}>
                <CheckCircle2 size={18} />
                {second
                  ? "Approve again & place"
                  : preview.requires_second_approval
                    ? "Approve amount"
                    : "Place order"}{" "}
                · ₹{preview.total}
              </button>
            </div>
          ) : null}
          {panel && alert}
        </div>
      </dialog>
    </div>
  );
}

